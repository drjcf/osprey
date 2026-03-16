const Anthropic = require('@anthropic-ai/sdk');
const { getSecret } = require('./secretManager');
const { buildPatientSystemPrompt, buildFollowUpPatientPrompt } = require('../prompts/patientSystem');

let client = null;

/**
 * Gets or creates the Anthropic client (lazy initialization).
 * @returns {Anthropic}
 */
function getClient() {
  if (!client) {
    client = new Anthropic({ apiKey: getSecret('osprey-anthropic-api-key') });
  }
  return client;
}

/**
 * Parses the Patient AI response to extract examAction and rapport update.
 * Strips metadata lines from the text sent to HeyGen.
 *
 * @param {string} fullText - Raw response from Claude
 * @returns {{ cleanText: string, examAction: string|null, rapportScore: number|null, rapportReason: string|null }}
 */
function parsePatientResponse(fullText) {
  let cleanText = fullText;
  let examAction = null;
  let rapportScore = null;
  let rapportReason = null;

  // Extract EXAM_ACTION
  const examMatch = fullText.match(/EXAM_ACTION:\s*(\{[^}]+\})/);
  if (examMatch) {
    try {
      const parsed = JSON.parse(examMatch[1]);
      examAction = parsed.action || null;
    } catch (err) {
      console.warn('[PatientAI] Failed to parse EXAM_ACTION JSON:', err.message);
    }
    cleanText = cleanText.replace(/\n?EXAM_ACTION:\s*\{[^}]+\}/, '').trim();
  }

  // Extract RAPPORT_UPDATE
  const rapportMatch = fullText.match(/RAPPORT_UPDATE:\s*(\{[^}]+\})/);
  if (rapportMatch) {
    try {
      const parsed = JSON.parse(rapportMatch[1]);
      rapportScore = typeof parsed.score === 'number' ? Math.min(5, Math.max(0, parsed.score)) : null;
      rapportReason = parsed.reason || null;
    } catch (err) {
      console.warn('[PatientAI] Failed to parse RAPPORT_UPDATE JSON:', err.message);
    }
    cleanText = cleanText.replace(/\n?RAPPORT_UPDATE:\s*\{[^}]+\}/, '').trim();
  }

  return { cleanText, examAction, rapportScore, rapportReason };
}

/**
 * Streams a patient AI response for a student utterance.
 * Writes SSE events to the Express response object.
 *
 * @param {Object} params
 * @param {string} params.utterance - Student's transcribed speech
 * @param {Array} params.conversationHistory - Prior turns in Claude format [{role, content}]
 * @param {Object} params.caseDoc - Full case document
 * @param {number} params.rapportScore - Current rapport score (0-5)
 * @param {import('express').Response} params.res - Express response for SSE writing
 * @returns {Promise<void>}
 */
async function streamPatientResponse({ utterance, conversationHistory, caseDoc, rapportScore, res, mode, previousSession }) {
  let systemPrompt;
  if (mode === 'followup' && previousSession && caseDoc.followUp) {
    systemPrompt = buildFollowUpPatientPrompt(caseDoc, rapportScore, previousSession, caseDoc.followUp);
  } else {
    systemPrompt = buildPatientSystemPrompt(caseDoc, rapportScore);
  }

  const messages = [
    ...conversationHistory,
    { role: 'user', content: utterance },
  ];

  let fullText = '';

  try {
    const stream = getClient().messages.stream({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 300,
      system: systemPrompt,
      messages,
    });

    stream.on('text', (text) => {
      fullText += text;
      // Only send visible text tokens (skip metadata lines as they build up)
      if (!text.includes('EXAM_ACTION') && !text.includes('RAPPORT_UPDATE')) {
        res.write(`event: token\ndata: ${JSON.stringify({ text })}\n\n`);
      }
    });

    await stream.finalMessage();

    const { cleanText, examAction, rapportScore: updatedRapport, rapportReason } = parsePatientResponse(fullText);

    // Determine which hidden facts were released by checking the response
    const hiddenFactsReleased = [];
    if (caseDoc.hpi && caseDoc.hpi.hidden) {
      for (const [key, info] of Object.entries(caseDoc.hpi.hidden)) {
        // Simple heuristic: if key concepts from the fact appear in the response
        const factWords = info.fact.toLowerCase().split(/\s+/).filter((w) => w.length > 4);
        const responseLC = cleanText.toLowerCase();
        const matches = factWords.filter((w) => responseLC.includes(w));
        if (matches.length >= 2) {
          hiddenFactsReleased.push(key);
        }
      }
    }

    res.write(`event: complete\ndata: ${JSON.stringify({
      fullText: cleanText,
      examAction,
      updatedRapportScore: updatedRapport !== null ? updatedRapport : rapportScore,
      hiddenFactsReleased,
    })}\n\n`);
  } catch (err) {
    console.error('[PatientAI] Streaming error:', err.message);
    res.write(`event: error\ndata: ${JSON.stringify({
      message: 'Patient AI service error',
      code: 'PATIENT_AI_ERROR',
    })}\n\n`);
  }
}

module.exports = { streamPatientResponse, parsePatientResponse };
