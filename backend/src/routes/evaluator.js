const express = require('express');
const { scoreSession, scoreFollowUpSession } = require('../services/evaluatorAI');
const { getCase } = require('../services/caseLoader');
const admin = require('firebase-admin');

const router = express.Router();

/**
 * POST /api/evaluator/score
 * Scores a completed session transcript against the case rubric.
 * Supports follow-up mode with a separate rubric and prior session context.
 */
router.post('/score', async (req, res) => {
  const { sessionId, caseId, transcript, examActionsPerformed, mode, previousSessionId } = req.body;

  if (!sessionId || !caseId || !transcript) {
    return res.status(400).json({ error: 'sessionId, caseId, and transcript are required' });
  }

  let caseDoc;
  try {
    caseDoc = await getCase(caseId);
  } catch (err) {
    return res.status(404).json({ error: err.message });
  }

  try {
    let scorecard;

    if (mode === 'followup' && previousSessionId && caseDoc.followUp) {
      // Load previous session for context
      let previousSession = {};
      try {
        const prevDoc = await admin.firestore().collection('sessions').doc(previousSessionId).get();
        if (prevDoc.exists) previousSession = prevDoc.data();
      } catch (err) {
        console.warn('[Evaluator] Failed to load previous session:', err.message);
      }

      scorecard = await scoreFollowUpSession({
        transcript,
        caseDoc,
        examActionsPerformed: examActionsPerformed || [],
        previousSession,
      });
    } else {
      scorecard = await scoreSession({
        transcript,
        caseDoc,
        examActionsPerformed: examActionsPerformed || [],
      });
    }

    // Write scorecard to session document in Firestore
    scorecard.sessionId = sessionId;
    try {
      await admin.firestore().collection('sessions').doc(sessionId).update({
        scorecard,
        status: 'completed',
        endedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    } catch (dbErr) {
      console.error('[Evaluator] Failed to write scorecard to Firestore:', dbErr.message);
    }

    res.json({ scorecard });
  } catch (err) {
    console.error('[Evaluator] Scoring error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
