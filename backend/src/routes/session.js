const express = require('express');
const admin = require('firebase-admin');

const router = express.Router();

/**
 * POST /api/session
 * Creates a new encounter session.
 * Supports modes: "initial" (default), "retry", "followup".
 */
router.post('/', async (req, res) => {
  const { caseId, mode = 'initial', previousSessionId } = req.body;
  const userId = req.user.uid;

  if (!caseId) {
    return res.status(400).json({ error: 'caseId is required' });
  }

  try {
    const db = admin.firestore();
    let attemptNumber = 1;
    let rapportScore = 0;
    let previousScorecard = null;

    // Validate previous session for retry/followup
    if ((mode === 'retry' || mode === 'followup') && previousSessionId) {
      const prevDoc = await db.collection('osprey_sessions').doc(previousSessionId).get();
      if (!prevDoc.exists) {
        return res.status(404).json({ error: 'Previous session not found' });
      }
      const prevData = prevDoc.data();
      if (prevData.userId !== userId) {
        return res.status(403).json({ error: 'Previous session belongs to another user' });
      }
      if (prevData.caseId !== caseId) {
        return res.status(400).json({ error: 'Previous session is for a different case' });
      }

      attemptNumber = (prevData.attemptNumber || 1) + 1;
      previousScorecard = prevData.scorecard || null;

      // Carry forward rapport for follow-up visits
      if (mode === 'followup') {
        rapportScore = prevData.rapportScore || 0;
      }
    }

    const sessionRef = db.collection('osprey_sessions').doc();
    const sessionData = {
      sessionId: sessionRef.id,
      userId,
      caseId,
      mode,
      previousSessionId: previousSessionId || null,
      attemptNumber,
      startedAt: admin.firestore.FieldValue.serverTimestamp(),
      endedAt: null,
      status: 'active',
      transcript: [],
      examActionsPerformed: [],
      rapportScore,
      scorecard: null,
    };

    await sessionRef.set(sessionData);

    // Return session + previous scorecard for retry mode sidebar
    const response = { session: { ...sessionData, sessionId: sessionRef.id } };
    if (previousScorecard) {
      response.previousScorecard = previousScorecard;
    }

    res.status(201).json(response);
  } catch (err) {
    console.error('[Session] Create error:', err.message);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

/**
 * GET /api/session/:id
 * Retrieves a session by ID.
 */
router.get('/:id', async (req, res) => {
  try {
    const doc = await admin.firestore().collection('osprey_sessions').doc(req.params.id).get();
    if (!doc.exists) {
      return res.status(404).json({ error: 'Session not found' });
    }
    const data = doc.data();
    if (data.userId !== req.user.uid) {
      return res.status(403).json({ error: 'Access denied' });
    }
    res.json({ session: data });
  } catch (err) {
    console.error('[Session] Get error:', err.message);
    res.status(500).json({ error: 'Failed to load session' });
  }
});

/**
 * GET /api/session/:id/history
 * Returns all sessions for the same user + case, ordered by attempt number.
 * Used to show attempt history and score progression.
 */
router.get('/:id/history', async (req, res) => {
  try {
    // First get the referenced session to find caseId
    const doc = await admin.firestore().collection('osprey_sessions').doc(req.params.id).get();
    if (!doc.exists) {
      return res.status(404).json({ error: 'Session not found' });
    }
    const data = doc.data();
    if (data.userId !== req.user.uid) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Query all sessions for this user + case
    const snapshot = await admin.firestore()
      .collection('osprey_sessions')
      .where('userId', '==', req.user.uid)
      .where('caseId', '==', data.caseId)
      .where('status', '==', 'completed')
      .get();

    const sessions = snapshot.docs
      .map((d) => {
        const s = d.data();
        return {
          sessionId: d.id,
          mode: s.mode || 'initial',
          attemptNumber: s.attemptNumber || 1,
          startedAt: s.startedAt,
          endedAt: s.endedAt,
          overallScore: s.scorecard?.overallScore ?? null,
          rapportScore: s.rapportScore,
        };
      })
      .sort((a, b) => (a.attemptNumber || 0) - (b.attemptNumber || 0));

    res.json({ history: sessions, caseId: data.caseId });
  } catch (err) {
    console.error('[Session] History error:', err.message);
    res.status(500).json({ error: 'Failed to load session history' });
  }
});

/**
 * PATCH /api/session/:id
 * Updates session state (transcript append, status change, etc.).
 */
router.patch('/:id', async (req, res) => {
  const { transcript, examActionsPerformed, rapportScore, status } = req.body;

  try {
    const sessionRef = admin.firestore().collection('osprey_sessions').doc(req.params.id);
    const doc = await sessionRef.get();

    if (!doc.exists) {
      return res.status(404).json({ error: 'Session not found' });
    }
    if (doc.data().userId !== req.user.uid) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const updates = {};
    if (transcript) updates.transcript = transcript;
    if (examActionsPerformed) updates.examActionsPerformed = examActionsPerformed;
    if (typeof rapportScore === 'number') updates.rapportScore = rapportScore;
    if (status) {
      updates.status = status;
      if (status === 'completed' || status === 'abandoned') {
        updates.endedAt = admin.firestore.FieldValue.serverTimestamp();
      }
    }

    await sessionRef.update(updates);
    res.json({ ok: true });
  } catch (err) {
    console.error('[Session] Update error:', err.message);
    res.status(500).json({ error: 'Failed to update session' });
  }
});

module.exports = router;
