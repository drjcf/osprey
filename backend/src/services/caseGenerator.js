const Anthropic = require('@anthropic-ai/sdk');
const { getSecret } = require('./secretManager');
const { buildCaseGeneratorPrompt, buildCaseRefinerPrompt } = require('../prompts/caseGeneratorSystem');
const { validateCaseData } = require('../schemas/case.schema');

let client = null;

/**
 * Gets or creates the Anthropic client.
 * @returns {Anthropic}
 */
function getClient() {
  if (!client) {
    client = new Anthropic({ apiKey: getSecret('osprey-anthropic-api-key') });
  }
  return client;
}

/**
 * Parses Claude's response text into a JSON object.
 * Handles markdown code fences if present.
 */
function parseJsonResponse(text) {
  const cleaned = text
    .trim()
    .replace(/^```json?\s*\n?/, '')
    .replace(/\n?```\s*$/, '');

  try {
    return JSON.parse(cleaned);
  } catch (err) {
    // Try to find JSON object in the response
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
    throw new Error(`Failed to parse AI response as JSON: ${err.message}`);
  }
}

/**
 * Generates a complete case from a scenario description.
 *
 * @param {Object} params
 * @param {string} params.scenario - Free-text clinical scenario description
 * @param {string} [params.difficulty] - Target difficulty level
 * @param {string} [params.targetYear] - Target student year
 * @param {string[]} [params.focusDomains] - Domains to emphasize
 * @param {number} [params.numHiddenFacts] - Target hidden fact count
 * @param {number} [params.numPhysicalExams] - Target exam finding count
 * @returns {Promise<{ case: Object, validation: Object, notes: string }>}
 */
async function generateCase({
  scenario,
  difficulty,
  targetYear,
  focusDomains,
  numHiddenFacts,
  numPhysicalExams,
}) {
  const systemPrompt = buildCaseGeneratorPrompt({ numHiddenFacts, numPhysicalExams });

  let userMessage = scenario;
  if (difficulty) userMessage += `\n\nTarget difficulty: ${difficulty}`;
  if (targetYear) userMessage += `\nTarget student year: ${targetYear}`;
  if (focusDomains?.length) userMessage += `\nFocus domains: ${focusDomains.join(', ')}`;

  const response = await getClient().messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4000,
    system: systemPrompt,
    messages: [{ role: 'user', content: userMessage }],
  });

  const responseText = response.content[0].text;
  const caseData = parseJsonResponse(responseText);

  // Validate the generated case
  const validation = validateCaseData(caseData);

  // Build notes about the generation
  const notes = buildGenerationNotes(caseData, validation);

  return { case: caseData, validation, notes };
}

/**
 * Refines a specific section of an existing case.
 *
 * @param {Object} params
 * @param {Object} params.caseData - Current full case JSON
 * @param {string} params.section - Section to modify
 * @param {string} params.instruction - What to change
 * @returns {Promise<{ case: Object, validation: Object, changes: string[] }>}
 */
async function refineCase({ caseData, section, instruction }) {
  const systemPrompt = buildCaseRefinerPrompt(caseData, section, instruction);

  const response = await getClient().messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4000,
    system: systemPrompt,
    messages: [{ role: 'user', content: 'Apply the requested change and return the updated case.' }],
  });

  const responseText = response.content[0].text;
  const updatedCase = parseJsonResponse(responseText);

  const validation = validateCaseData(updatedCase);
  const changes = detectChanges(caseData, updatedCase);

  return { case: updatedCase, validation, changes };
}

/**
 * Builds human-readable notes about a generated case.
 */
function buildGenerationNotes(caseData, validation) {
  const parts = [];

  const hiddenCount = Object.keys(caseData.hpi?.hidden || {}).length;
  const examCount = Object.keys(caseData.physicalExam || {}).length;
  const domainCount = caseData.competencyRubric?.domains?.length || 0;

  parts.push(`Generated ${caseData.metadata?.difficulty || 'unknown'} difficulty case.`);
  parts.push(`${hiddenCount} hidden fact(s), ${examCount} exam finding(s), ${domainCount} rubric domain(s).`);

  if (!validation.valid) {
    parts.push('Note: Generated case has validation errors — review and fix in the Form Editor.');
  }
  if (validation.warnings.length > 0) {
    parts.push(`${validation.warnings.length} warning(s) — check placeholder assets.`);
  }

  parts.push('You may want to customize the patient personality, avatar ID, and assign real exam assets.');

  return parts.join(' ');
}

/**
 * Detects high-level changes between old and new case data.
 */
function detectChanges(oldCase, newCase) {
  const changes = [];

  // Check top-level sections
  const sections = ['patient', 'chiefComplaint', 'hpi', 'pmh', 'socialHistory', 'familyHistory', 'physicalExam', 'diagnosis', 'competencyRubric', 'commonErrors', 'metadata'];
  for (const section of sections) {
    if (JSON.stringify(oldCase[section]) !== JSON.stringify(newCase[section])) {
      changes.push(section);
    }
  }

  return changes;
}

module.exports = { generateCase, refineCase };
