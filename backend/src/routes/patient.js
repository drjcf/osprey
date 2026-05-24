const express = require('express');
const admin = require('firebase-admin');
const { streamPatientResponse } = require('../services/patientAI');
const { getCase } = require('../services/caseLoader');

const router = express.Router();

/**
 * POST /api/patient/respond
 * Streams a Patient AI response as SSE for a student utterance.
 * Supports follow-up mode by loading previous session context.
 */
router.post('/respond', async (req, res) => {
  const { sessionId, caseId, utterance, conversationHistory, rapportScore, mode, previousSessionId } = req.body;

  if (!caseId || !utterance) {
    return res.status(400).json({ error: 'caseId and utterance are required' });
  }

  let caseDoc;
  try {
    caseDoc = await getCase(caseId);
  } catch (err) {
    return res.status(404).json({ error: err.message });
  }

  // Load previous session for follow-up mode
  let previousSession = null;
  if (mode === 'followup' && previousSessionId) {
    try {
      const prevDoc = await admin.firestore().collection('osprey_sessions').doc(previousSessionId).get();
      if (prevDoc.exists) {
        previousSession = prevDoc.data();
      }
    } catch (err) {
      console.warn('[Patient] Failed to load previous session:', err.message);
    }
  }

  // Set up SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  await streamPatientResponse({
    utterance,
    conversationHistory: conversationHistory || [],
    caseDoc,
    rapportScore: rapportScore || 0,
    res,
    mode: mode || 'initial',
    previousSession,
  });

  res.end();
});

module.exports = router;
