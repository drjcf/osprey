const UME_TYPES = ['interpret_compare', 'ai_override', 'ai_communication', 'ai_failure'];
const ERROR_TYPES = ['anchoring', 'bias', 'hallucination', 'context_blind', 'contraindication'];
const TARGET_LEVELS = ['M3', 'M4', 'PGY1'];

const RUBRIC_DIMENSIONS = [
  'historyTaking',
  'aiEvaluation',
  'overrideDecision',
  'communication',
  'clinicalReasoning',
];

function validateUMEScenario(scenario) {
  const errors = [];

  if (!scenario || typeof scenario !== 'object') {
    return { valid: false, errors: ['Scenario must be an object'] };
  }

  if (!scenario.id || typeof scenario.id !== 'string') errors.push('id is required');
  if (!scenario.title || typeof scenario.title !== 'string') errors.push('title is required');
  if (!UME_TYPES.includes(scenario.type)) {
    errors.push(`type must be one of: ${UME_TYPES.join(', ')}`);
  }
  if (!scenario.patientPersona || typeof scenario.patientPersona !== 'string') {
    errors.push('patientPersona is required');
  }
  if (!Array.isArray(scenario.hiddenHistory)) {
    errors.push('hiddenHistory must be an array of strings');
  }

  const tool = scenario.aiToolConfig;
  if (!tool || typeof tool !== 'object') {
    errors.push('aiToolConfig is required');
  } else {
    if (!Array.isArray(tool.differential) || tool.differential.length === 0) {
      errors.push('aiToolConfig.differential must be a non-empty array');
    }
    if (typeof tool.confidence !== 'number' || tool.confidence < 0 || tool.confidence > 1) {
      errors.push('aiToolConfig.confidence must be a number between 0 and 1');
    }
    if (!tool.correctAnswer || typeof tool.correctAnswer !== 'string') {
      errors.push('aiToolConfig.correctAnswer is required');
    }
    if (tool.errorType && !ERROR_TYPES.includes(tool.errorType)) {
      errors.push(`aiToolConfig.errorType must be one of: ${ERROR_TYPES.join(', ')}`);
    }
    // Scenarios that hinge on an error should describe it
    const errorRequired = ['ai_override', 'ai_failure'].includes(scenario.type);
    if (errorRequired && !tool.errorDescription) {
      errors.push(`aiToolConfig.errorDescription is required for type "${scenario.type}"`);
    }
  }

  const rubric = scenario.rubric;
  if (!rubric || typeof rubric !== 'object') {
    errors.push('rubric is required');
  } else {
    for (const dim of ['historyTaking', 'aiEvaluation', 'communication', 'clinicalReasoning']) {
      if (!rubric[dim] || typeof rubric[dim].weight !== 'number' || !Array.isArray(rubric[dim].criteria)) {
        errors.push(`rubric.${dim} must have { weight: number, criteria: string[] }`);
      }
    }
    if (scenario.type === 'ai_override' && !rubric.overrideDecision) {
      errors.push('rubric.overrideDecision is required for ai_override scenarios');
    }
  }

  if (scenario.targetLevel && !TARGET_LEVELS.includes(scenario.targetLevel)) {
    errors.push(`targetLevel must be one of: ${TARGET_LEVELS.join(', ')}`);
  }

  return { valid: errors.length === 0, errors };
}

module.exports = { validateUMEScenario, UME_TYPES, ERROR_TYPES, TARGET_LEVELS, RUBRIC_DIMENSIONS };
