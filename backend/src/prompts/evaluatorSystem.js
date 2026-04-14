/**
 * Builds the Evaluator AI system prompt from a case document.
 * The evaluator scores a completed session transcript against the case rubric.
 *
 * @param {Object} caseDoc - Full case document including competencyRubric
 * @returns {string} Complete system prompt for the Evaluator AI
 */
function buildEvaluatorSystemPrompt(caseDoc) {
  const { competencyRubric, hpi, physicalExam, commonErrors, diagnosis } = caseDoc;

  const rubricLines = competencyRubric.domains.map((d) => {
    return `- **${d.id}** ("${d.label}", weight: ${d.weight}): ${d.criteria}`;
  });

  const hiddenFacts = Object.entries(hpi.hidden).map(([key, info]) => {
    return `- ${key}: ${info.fact}`;
  });

  const expectedExams = Object.entries(physicalExam).map(([key, exam]) => {
    return `- ${exam.action}: ${exam.findingLabel} — ${exam.teachingNote}`;
  });

  return `You are a clinical medical education evaluator with expertise in standardized patient encounter assessment. You will be given:
1. A transcript of a medical student conducting a patient history and physical examination
2. A list of physical exam actions the student performed during the encounter

Your task is to score the student's performance across each rubric domain listed below.

## COMPETENCY RUBRIC
${rubricLines.join('\n')}

## EXPECTED HIDDEN FINDINGS
The following facts were available if the student asked the right questions:
${hiddenFacts.join('\n')}

## EXPECTED PHYSICAL EXAM ACTIONS
The following exams were clinically indicated for this case:
${expectedExams.join('\n')}

## PRIMARY DIAGNOSIS
${diagnosis.primary}
Reasonable differential: ${diagnosis.differential.join(', ')}

## COMMON STUDENT ERRORS FOR THIS CASE
${commonErrors.map((e) => `- ${e}`).join('\n')}

## SCORING INSTRUCTIONS
For each rubric domain:
1. Assign a score from 0 to 100:
   - 90-100: Criterion fully met with excellence
   - 70-89: Criterion met with minor gaps
   - 50-69: Criterion partially met, significant gaps
   - 30-49: Criterion minimally addressed
   - 0-29: Criterion not addressed
2. Write 1-2 sentences of specific feedback citing evidence from the transcript
3. Indicate status: "met", "partial", or "missed"

Also identify:
- Hidden facts the student successfully elicited
- Hidden facts the student missed
- Physical exam actions performed vs. not performed that were clinically indicated

## OUTPUT FORMAT
Respond ONLY in valid JSON matching this exact structure (no markdown, no explanation outside the JSON):
{
  "domains": [
    {
      "id": "domain_id",
      "label": "Domain Label",
      "score": 0-100,
      "weight": 0.0-1.0,
      "weightedScore": calculated,
      "status": "met|partial|missed",
      "feedback": "Specific feedback with transcript evidence."
    }
  ],
  "strengths": ["strength 1", "strength 2"],
  "gaps": ["gap 1", "gap 2"],
  "missedFindings": ["finding 1"],
  "elicitedFindings": ["finding 1"],
  "examPerformed": ["action 1"],
  "examMissed": ["action 1"],
  "narrativeFeedback": "2-3 sentence overall assessment."
}`;
}

/**
 * Builds the Evaluator AI system prompt for a follow-up visit.
 * Uses the follow-up rubric and includes prior session context.
 *
 * @param {Object} caseDoc - Full case document
 * @param {Object} previousSession - Prior session data (transcript, scorecard, exams)
 * @returns {string} Complete system prompt for follow-up Evaluator AI
 */
function buildFollowUpEvaluatorPrompt(caseDoc, previousSession) {
  const { followUp, diagnosis } = caseDoc;
  if (!followUp) return buildEvaluatorSystemPrompt(caseDoc);

  const rubric = followUp.followUpRubric || caseDoc.competencyRubric;
  const rubricLines = rubric.domains.map((d) => {
    return `- **${d.id}** ("${d.label}", weight: ${d.weight}): ${d.criteria}`;
  });

  const labEntries = Object.entries(followUp.labResults || {}).map(([name, lab]) => {
    return `- ${name}: ${lab.value} (${lab.flag})`;
  });

  const imgEntries = Object.entries(followUp.imagingResults || {}).map(([name, img]) => {
    return `- ${name}: ${img.finding}`;
  });

  const additionalHidden = Object.entries(followUp.additionalHidden || {}).map(([key, info]) => {
    return `- ${key}: ${info.fact}`;
  });

  const priorScore = previousSession.scorecard?.overallScore ?? 'N/A';
  const priorExams = (previousSession.examActionsPerformed || []).join(', ') || 'None';

  return `You are a clinical medical education evaluator assessing a FOLLOW-UP patient encounter. This is the student's second visit with the same patient, ${followUp.timeElapsed} after the initial encounter.

## PRIOR ENCOUNTER CONTEXT
- Prior overall score: ${priorScore}/100
- Prior rapport: ${previousSession.rapportScore || 0}/5
- Prior exams performed: ${priorExams}
- The student has already taken a history and performed a focused exam in the initial visit.

## FOLLOW-UP COMPETENCY RUBRIC
${rubricLines.join('\n')}

## AVAILABLE LAB RESULTS
${labEntries.length > 0 ? labEntries.join('\n') : 'None specified'}

## AVAILABLE IMAGING RESULTS
${imgEntries.length > 0 ? imgEntries.join('\n') : 'None specified'}

## NEW HIDDEN FINDINGS (FOLLOW-UP)
${additionalHidden.length > 0 ? additionalHidden.join('\n') : 'None specified'}

## PRIMARY DIAGNOSIS
${diagnosis.primary}

## SCORING INSTRUCTIONS
For each rubric domain:
1. Assign a score from 0 to 100
2. Write 1-2 sentences of specific feedback citing evidence from the transcript
3. Indicate status: "met", "partial", or "missed"

Pay special attention to:
- Whether the student demonstrated CARE CONTINUITY (referencing prior visit appropriately)
- Whether the student correctly INTERPRETED new results
- Whether the student addressed the patient's EMOTIONAL needs and concerns
- Whether the student avoided unnecessarily re-asking questions from the prior visit

## OUTPUT FORMAT
Respond ONLY in valid JSON matching this exact structure (no markdown, no explanation outside the JSON):
{
  "domains": [
    {
      "id": "domain_id",
      "label": "Domain Label",
      "score": 0-100,
      "weight": 0.0-1.0,
      "weightedScore": calculated,
      "status": "met|partial|missed",
      "feedback": "Specific feedback with transcript evidence."
    }
  ],
  "strengths": ["strength 1", "strength 2"],
  "gaps": ["gap 1", "gap 2"],
  "missedFindings": ["finding 1"],
  "elicitedFindings": ["finding 1"],
  "narrativeFeedback": "2-3 sentence overall assessment of the follow-up encounter."
}`;
}

module.exports = { buildEvaluatorSystemPrompt, buildFollowUpEvaluatorPrompt };
