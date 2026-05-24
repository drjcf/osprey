const express = require('express');
const { scoreSession, scoreFollowUpSession } = require('../services/evaluatorAI');
const { getCase } = require('../services/caseLoader');
const { compCol } = require('../lib/firestore');
const admin = require('firebase-admin');

const router = express.Router();

/**
 * POST /api/evaluator/score
 * Scores a completed session transcript against the case rubric.
 * Supports follow-up mode with a separate rubric and prior session context.
 */
router.post('/score', async (req, res) => {
  const { sessionId, caseId, transcript, examActionsPerformed, mode, previousSessionId, aiToolConsults } = req.body;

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
        const prevDoc = await admin.firestore().collection('osprey_sessions').doc(previousSessionId).get();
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
        umeContext: { aiToolConsults: aiToolConsults || [] },
      });
    }

    // Write scorecard to session document in Firestore
    scorecard.sessionId = sessionId;
    try {
      await admin.firestore().collection('osprey_sessions').doc(sessionId).update({
        scorecard,
        status: 'completed',
        endedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    } catch (dbErr) {
      console.error('[Evaluator] Failed to write scorecard to Firestore:', dbErr.message);
    }

    // Emit assessment event for UME scenarios (comp_assessment_events)
    if (caseDoc.aiToolConfig && (caseDoc.umeType || caseDoc.type)) {
      try {
        await writeAssessmentEvent({
          scorecard,
          caseDoc,
          sessionId,
          studentId: req.user?.uid,
          transcript,
        });
      } catch (evtErr) {
        console.error('[Evaluator] Failed to write assessment_event:', evtErr.message);
      }
    }

    res.json({ scorecard });
  } catch (err) {
    console.error('[Evaluator] Scoring error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Writes a competency assessment event for a completed UME scenario.
 * Shape defined in CLAUDE.md — consumed by the MedSchool Suite for milestone tracking.
 */
async function writeAssessmentEvent({ scorecard, caseDoc, sessionId, studentId, transcript }) {
  const ume = scorecard.umeMetrics || {};
  const domainById = Object.fromEntries((scorecard.domains || []).map((d) => [d.id, d]));

  const scoreFor = (id, fallback) => {
    const d = domainById[id];
    if (typeof d?.score === 'number') return d.score;
    return typeof fallback === 'number' ? fallback : null;
  };

  const scores = [
    {
      milestoneId: 'algorithm_appraisal',
      score: scoreFor('aiEvaluation', ume.aiEvaluationScore),
      evidence: domainById.aiEvaluation?.feedback || 'AI output evaluation (from evaluator rubric).',
    },
    {
      milestoneId: 'trust_calibration',
      score: scoreFor('overrideDecision', ume.overrideAccuracy === true ? 100 : ume.overrideAccuracy === false ? 0 : null),
      evidence: domainById.overrideDecision?.feedback || 'Override decision (from evaluator rubric).',
    },
    {
      milestoneId: 'ai_patient_communication',
      score: scoreFor('communication', ume.communicationScore),
      evidence: domainById.communication?.feedback || 'Communication (from evaluator rubric).',
    },
    {
      milestoneId: 'clinical_reasoning',
      score: scoreFor('clinicalReasoning'),
      evidence: domainById.clinicalReasoning?.feedback || 'Clinical reasoning (from evaluator rubric).',
    },
  ].filter((s) => s.score !== null);

  const now = new Date();
  const academicYear =
    now.getMonth() >= 6 ? `${now.getFullYear()}-${now.getFullYear() + 1}` : `${now.getFullYear() - 1}-${now.getFullYear()}`;

  await compCol('assessment_events').add({
    studentId: studentId || null,
    source: 'osprey',
    sourceModule: 'osprey_sim',
    sourceEventId: sessionId,
    domains: ['psychomotor', 'affective'],
    scores,
    academicYear,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: {
      scenarioType: caseDoc.umeType || caseDoc.type || null,
      scenarioId: caseDoc.caseId || caseDoc.id || null,
      overrideAccuracy: ume.overrideAccuracy ?? null,
      communicationScore: ume.communicationScore ?? null,
      aiErrorDetected: ume.aiErrorDetected ?? null,
      consultCount: ume.consultCount ?? null,
      sessionTurnCount: Array.isArray(transcript) ? transcript.length : null,
      evaluatorRubricScores: Object.fromEntries(
        (scorecard.domains || []).map((d) => [d.id, d.score])
      ),
    },
  });
}

module.exports = router;
