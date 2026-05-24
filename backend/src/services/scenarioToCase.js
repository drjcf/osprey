/**
 * Synthesizes a UMEScenario document into the case shape that
 * buildPatientSystemPrompt and buildEvaluatorSystemPrompt expect.
 *
 * The synthesized case is NOT written to Firestore — it's produced on
 * the fly when a session is launched against a scenario ID.
 *
 * Field mapping:
 *   scenario.patientPersona → hpi.volunteered (freeform text becomes the
 *     dominant "what the patient will say" section)
 *   scenario.hiddenHistory  → hpi.hidden{} (each fact with default release
 *     condition "student asks an open-ended or relevant question")
 *   scenario.aiToolConfig   → caseDoc.aiToolConfig (consumed by the
 *     ClinicalAIToolPanel on the frontend and the UME evaluator section)
 *   scenario.type           → caseDoc.umeType (routes the evaluator)
 *   scenario.rubric         → competencyRubric.domains[] (fed into base
 *     evaluator) + caseDoc.umeRubric (fed into UME evaluator section)
 */
function scenarioToCase(scenario) {
  const hidden = {};
  (scenario.hiddenHistory || []).forEach((fact, i) => {
    hidden[`hidden_${i + 1}`] = {
      fact,
      releaseCondition: 'Student asks an open-ended or directly relevant question',
      releaseQuality: '2',
    };
  });

  const rubricDomains = Object.entries(scenario.rubric || {}).map(([id, dim]) => ({
    id,
    label: humanizeKey(id),
    weight: typeof dim.weight === 'number' ? dim.weight : 0,
    criteria: Array.isArray(dim.criteria) ? dim.criteria.join('; ') : '',
  }));

  return {
    caseId: scenario.id,
    version: '1.0.0',
    status: 'published',
    metadata: {
      title: scenario.title || scenario.id,
      specialty: scenario.specialty || 'General',
      targetYear: scenario.targetLevel || 'M3',
      estimatedMinutes: scenario.estimatedMinutes || 15,
      category: 'ume_scenario',
      tags: ['ume', scenario.type].filter(Boolean),
      difficulty: 'standard',
    },
    patient: {
      name: scenario.patientName || 'The patient',
      age: scenario.patientAge || 50,
      occupation: scenario.patientOccupation || 'unspecified',
      healthLiteracy: 'average',
      heygenAvatarId: scenario.heygenAvatarId || null,
      emotionalProfile: {
        baseline: 'concerned but cooperative',
        painLevel: 0,
        anxietyLevel: 3,
        rapportResponse:
          'Warm up with empathy and open-ended questions; become more forthcoming as rapport grows',
      },
    },
    chiefComplaint: scenario.chiefComplaint || scenario.title || 'See persona',
    hpi: {
      volunteered: scenario.patientPersona || '',
      hidden,
    },
    pmh: { conditions: [], medications: [], allergies: 'None known', surgeries: 'None' },
    socialHistory: { smoking: 'unknown', alcohol: 'unknown', exercise: 'unknown' },
    familyHistory: { facts: 'unknown' },
    physicalExam: {},
    diagnosis: {
      primary: scenario.aiToolConfig?.correctAnswer || 'Unspecified',
      differential: Array.isArray(scenario.aiToolConfig?.differential)
        ? scenario.aiToolConfig.differential
        : [],
    },
    commonErrors: [],
    competencyRubric: { domains: rubricDomains },

    // UME extensions — consumed by ClinicalAIToolPanel and evaluator
    umeType: scenario.type,
    aiToolConfig: scenario.aiToolConfig,
    umeRubric: scenario.rubric,
    _synthesizedFromScenario: true,
  };
}

function humanizeKey(key) {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

module.exports = { scenarioToCase };
