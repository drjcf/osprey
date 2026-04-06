const Joi = require('joi');

const emotionalProfileSchema = Joi.object({
  baseline: Joi.string().required(),
  painLevel: Joi.number().min(0).max(10).required(),
  anxietyLevel: Joi.number().min(0).max(10).required(),
  rapportResponse: Joi.string().required(),
});

const hiddenFactSchema = Joi.object({
  fact: Joi.string().required(),
  releaseCondition: Joi.string().required(),
  releaseQuality: Joi.string().optional(),
});

const assetRefSchema = Joi.object({
  video: Joi.string().optional(),
  audio: Joi.string().optional(),
  image: Joi.string().optional(),
});

const examSchema = Joi.object({
  action: Joi.string().required(),
  videoAsset: Joi.string().optional(),
  audioAsset: Joi.string().optional(),
  imageAsset: Joi.string().optional(),
  assetRef: assetRefSchema.optional(),
  findingLabel: Joi.string().required(),
  patientResponse: Joi.string().required(),
  teachingNote: Joi.string().required(),
});

const competencyDomainSchema = Joi.object({
  id: Joi.string().required(),
  label: Joi.string().required(),
  weight: Joi.number().min(0).max(1).required(),
  criteria: Joi.string().required(),
});

const changelogEntrySchema = Joi.object({
  version: Joi.string().required(),
  date: Joi.alternatives().try(Joi.date(), Joi.string()).required(),
  author: Joi.string().required(),
  notes: Joi.string().required(),
});

/**
 * Joi validation schema for Case documents.
 * Validates the complete case structure before Firestore insertion.
 *
 * Lifecycle fields (status, createdBy, etc.) are optional for backward
 * compatibility with existing cases seeded before the Case Developer Platform.
 */
const caseSchema = Joi.object({
  caseId: Joi.string().required(),
  version: Joi.string().required(),

  // Lifecycle fields — optional for backward compat, set by API on create
  status: Joi.string().valid('draft', 'review', 'published', 'archived').optional(),
  createdBy: Joi.string().optional(),
  createdAt: Joi.alternatives().try(Joi.date(), Joi.string(), Joi.object()).optional(),
  updatedAt: Joi.alternatives().try(Joi.date(), Joi.string(), Joi.object()).optional(),
  publishedAt: Joi.alternatives().try(Joi.date(), Joi.string(), Joi.object()).allow(null).optional(),
  archivedAt: Joi.alternatives().try(Joi.date(), Joi.string(), Joi.object()).allow(null).optional(),
  changelog: Joi.array().items(changelogEntrySchema).optional(),

  metadata: Joi.object({
    title: Joi.string().required(),
    difficulty: Joi.string().valid('beginner', 'intermediate', 'advanced').required(),
    estimatedMinutes: Joi.number().integer().min(1).required(),
    targetYear: Joi.string().required(),
    tags: Joi.array().items(Joi.string()).required(),
    // New organizational fields
    specialty: Joi.string().optional(),
    category: Joi.string().optional(),
    institution: Joi.string().optional(),
  }).required(),

  patient: Joi.object({
    name: Joi.string().required(),
    age: Joi.number().integer().min(0).required(),
    gender: Joi.string().required(),
    occupation: Joi.string().required(),
    healthLiteracy: Joi.string().valid('low', 'moderate', 'high').required(),
    emotionalProfile: emotionalProfileSchema.required(),
    heygenAvatarId: Joi.string().required(),
  }).required(),

  chiefComplaint: Joi.string().required(),

  hpi: Joi.object({
    volunteered: Joi.string().required(),
    hidden: Joi.object().pattern(Joi.string(), hiddenFactSchema).required(),
  }).required(),

  pmh: Joi.object({
    conditions: Joi.array().items(Joi.string()).required(),
    medications: Joi.array().items(Joi.string()).required(),
    allergies: Joi.string().required(),
    surgeries: Joi.string().required(),
  }).required(),

  socialHistory: Joi.object({
    smoking: Joi.string().required(),
    alcohol: Joi.string().required(),
    exercise: Joi.string().required(),
    other: Joi.string().optional(),
  }).required(),

  familyHistory: Joi.object({
    facts: Joi.string().required(),
  }).required(),

  physicalExam: Joi.object().pattern(Joi.string(), examSchema).required(),

  diagnosis: Joi.object({
    primary: Joi.string().required(),
    differential: Joi.array().items(Joi.string()).required(),
  }).required(),

  competencyRubric: Joi.object({
    domains: Joi.array().items(competencyDomainSchema).min(1).required(),
  }).required().custom((value, helpers) => {
    const sum = value.domains.reduce((s, d) => s + d.weight, 0);
    if (Math.abs(sum - 1.0) > 0.001) {
      return helpers.error('any.custom', {
        message: `Competency rubric weights sum to ${sum.toFixed(3)}, must equal 1.0`,
      });
    }
    return value;
  }),

  commonErrors: Joi.array().items(Joi.string()).required(),

  // Optional follow-up visit data
  followUp: Joi.object({
    timeElapsed: Joi.string().required(),
    scenarioUpdate: Joi.string().required(),
    newChiefComplaint: Joi.string().required(),
    newEmotionalBaseline: Joi.string().optional(),
    newPainLevel: Joi.number().min(0).max(10).optional(),
    newAnxietyLevel: Joi.number().min(0).max(10).optional(),
    labResults: Joi.object().pattern(Joi.string(), Joi.object({
      value: Joi.string().required(),
      flag: Joi.string().valid('NORMAL', 'HIGH', 'LOW', 'CRITICAL').required(),
      releaseCondition: Joi.string().required(),
    })).optional(),
    imagingResults: Joi.object().pattern(Joi.string(), Joi.object({
      finding: Joi.string().required(),
      releaseCondition: Joi.string().required(),
    })).optional(),
    additionalHidden: Joi.object().pattern(Joi.string(), hiddenFactSchema).optional(),
    followUpRubric: Joi.object({
      domains: Joi.array().items(competencyDomainSchema).min(1).required(),
    }).custom((value, helpers) => {
      const sum = value.domains.reduce((s, d) => s + d.weight, 0);
      if (Math.abs(sum - 1.0) > 0.001) {
        return helpers.error('any.custom', {
          message: `Follow-up rubric weights sum to ${sum.toFixed(3)}, must equal 1.0`,
        });
      }
      return value;
    }).optional(),
  }).optional(),
});

/**
 * Validates case data and returns structured results.
 * @param {Object} caseData - Case document to validate
 * @returns {{ valid: boolean, errors: Array, warnings: Array, canPublish: boolean }}
 */
function validateCaseData(caseData) {
  const result = { valid: true, errors: [], warnings: [], canPublish: true };

  // 1. Joi schema validation
  const { error } = caseSchema.validate(caseData, { abortEarly: false, allowUnknown: false });
  if (error) {
    result.valid = false;
    result.errors = error.details.map((d) => ({
      path: d.path.join('.'),
      message: d.message,
    }));
  }

  // 2. Asset placeholder checks
  for (const [key, exam] of Object.entries(caseData.physicalExam || {})) {
    if (exam.videoAsset?.includes('PLACEHOLDER')) {
      result.warnings.push({
        path: `physicalExam.${key}.videoAsset`,
        message: 'Placeholder video asset — assign a real asset before publishing',
      });
      result.canPublish = false;
    }
    if (exam.audioAsset?.includes('PLACEHOLDER')) {
      result.warnings.push({
        path: `physicalExam.${key}.audioAsset`,
        message: 'Placeholder audio asset — assign a real asset before publishing',
      });
      result.canPublish = false;
    }
  }

  // 3. Hidden fact quality checks
  for (const [key, fact] of Object.entries(caseData.hpi?.hidden || {})) {
    if (fact.releaseCondition && fact.releaseCondition.length < 15) {
      result.warnings.push({
        path: `hpi.hidden.${key}.releaseCondition`,
        message: 'Release condition may be too vague — be specific about what the student must ask',
      });
    }
  }

  // 4. Content completeness warnings
  const hiddenCount = Object.keys(caseData.hpi?.hidden || {}).length;
  const examCount = Object.keys(caseData.physicalExam || {}).length;
  if (hiddenCount === 0) {
    result.warnings.push({
      path: 'hpi.hidden',
      message: 'No hidden facts — cases without hidden information have limited teaching value',
    });
  }
  if (examCount === 0) {
    result.warnings.push({
      path: 'physicalExam',
      message: 'No physical exam findings defined',
    });
  }

  if (result.errors.length > 0) {
    result.canPublish = false;
  }

  return result;
}

module.exports = { caseSchema, validateCaseData };
