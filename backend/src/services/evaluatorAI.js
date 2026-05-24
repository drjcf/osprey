const Anthropic = require('@anthropic-ai/sdk');
const { getSecret } = require('./secretManager');
const {
  buildEvaluatorSystemPrompt,
  buildFollowUpEvaluatorPrompt,
  buildUMEEvaluatorSection,
} = require('../prompts/evaluatorSystem');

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
 * Scores a completed session transcript against the case rubric.
 *
 * @param {Object} params
 * @param {Array} params.transcript - Full session transcript (array of turn objects)
 * @param {Object} params.caseDoc - Full case document including competencyRubric
 * @param {Array<string>} params.examActionsPerformed - List of exam action keys performed
 * @returns {Promise<Object>} Validated scorecard document
 * @throws {Error} If Claude response fails JSON validation
 */
async function scoreSession({ transcript, caseDoc, examActionsPerformed, umeContext }) {
  let systemPrompt = buildEvaluatorSystemPrompt(caseDoc);

  // UME extensions — appended only when the case/scenario has an aiToolConfig
  const aiToolConfig = caseDoc.aiToolConfig || umeContext?.aiToolConfig;
  const umeType = caseDoc.umeType || caseDoc.type || umeContext?.umeType;
  const rubric = caseDoc.umeRubric || caseDoc.rubric || umeContext?.rubric;
  if (aiToolConfig && umeType) {
    systemPrompt += buildUMEEvaluatorSection({
      aiToolConfig,
      aiToolConsults: umeContext?.aiToolConsults || [],
      umeType,
      rubric: rubric || {},
    });
  }

  const transcriptText = transcript
    .map((t) => `[Turn ${t.turn}] ${t.role.toUpperCase()}: ${t.text}`)
    .join('\n');

  const userMessage = `## SESSION TRANSCRIPT
${transcriptText}

## PHYSICAL EXAM ACTIONS PERFORMED
${examActionsPerformed.length > 0 ? examActionsPerformed.join(', ') : 'None'}

Please score this encounter now.`;

  try {
    const response = await getClient().messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    });

    const responseText = response.content[0].text.trim();

    // Strip markdown code fences if present
    const jsonText = responseText.replace(/^```json?\s*\n?/, '').replace(/\n?```\s*$/, '');

    let scorecard;
    try {
      scorecard = JSON.parse(jsonText);
    } catch (parseErr) {
      console.error('[EvaluatorAI] JSON parse failed:', parseErr.message);
      console.error('[EvaluatorAI] Raw response:', responseText.substring(0, 500));
      throw new Error('Evaluator returned invalid JSON. Please retry.');
    }

    // Calculate overall weighted score
    let overallScore = 0;
    if (scorecard.domains && Array.isArray(scorecard.domains)) {
      for (const domain of scorecard.domains) {
        domain.weightedScore = Math.round(domain.score * domain.weight * 100) / 100;
        overallScore += domain.weightedScore;
      }
    }
    scorecard.overallScore = Math.round(overallScore);
    scorecard.generatedAt = new Date().toISOString();

    return scorecard;
  } catch (err) {
    if (err.message.includes('invalid JSON')) throw err;
    console.error('[EvaluatorAI] API error:', err.message);
    throw new Error('Evaluator AI service error');
  }
}

/**
 * Scores a follow-up session using the follow-up rubric and prior session context.
 */
async function scoreFollowUpSession({ transcript, caseDoc, examActionsPerformed, previousSession }) {
  const systemPrompt = buildFollowUpEvaluatorPrompt(caseDoc, previousSession);

  const transcriptText = transcript
    .map((t) => `[Turn ${t.turn}] ${t.role.toUpperCase()}: ${t.text}`)
    .join('\n');

  const userMessage = `## FOLLOW-UP SESSION TRANSCRIPT
${transcriptText}

## PHYSICAL EXAM ACTIONS PERFORMED
${examActionsPerformed.length > 0 ? examActionsPerformed.join(', ') : 'None'}

Please score this follow-up encounter now.`;

  try {
    const response = await getClient().messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    });

    const responseText = response.content[0].text.trim();
    const jsonText = responseText.replace(/^```json?\s*\n?/, '').replace(/\n?```\s*$/, '');

    let scorecard;
    try {
      scorecard = JSON.parse(jsonText);
    } catch (parseErr) {
      console.error('[EvaluatorAI] Follow-up JSON parse failed:', parseErr.message);
      throw new Error('Evaluator returned invalid JSON. Please retry.');
    }

    let overallScore = 0;
    if (scorecard.domains && Array.isArray(scorecard.domains)) {
      for (const domain of scorecard.domains) {
        domain.weightedScore = Math.round(domain.score * domain.weight * 100) / 100;
        overallScore += domain.weightedScore;
      }
    }
    scorecard.overallScore = Math.round(overallScore);
    scorecard.generatedAt = new Date().toISOString();
    scorecard.mode = 'followup';

    return scorecard;
  } catch (err) {
    if (err.message.includes('invalid JSON')) throw err;
    console.error('[EvaluatorAI] Follow-up API error:', err.message);
    throw new Error('Evaluator AI service error');
  }
}

module.exports = { scoreSession, scoreFollowUpSession };
