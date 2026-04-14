import { create } from 'zustand';

/**
 * Default empty case structure matching the schema.
 */
function getEmptyCase() {
  return {
    caseId: '',
    version: '1.0.0',
    metadata: {
      title: '',
      difficulty: 'intermediate',
      estimatedMinutes: 12,
      targetYear: 'MS2',
      tags: [],
      specialty: '',
      category: '',
    },
    patient: {
      name: '',
      age: 50,
      gender: 'male',
      occupation: '',
      healthLiteracy: 'moderate',
      emotionalProfile: {
        baseline: '',
        painLevel: 5,
        anxietyLevel: 3,
        rapportResponse: '',
      },
      heygenAvatarId: '',
    },
    chiefComplaint: '',
    hpi: {
      volunteered: '',
      hidden: {},
    },
    pmh: {
      conditions: [],
      medications: [],
      allergies: 'NKDA',
      surgeries: '',
    },
    socialHistory: {
      smoking: '',
      alcohol: '',
      exercise: '',
    },
    familyHistory: {
      facts: '',
    },
    physicalExam: {},
    diagnosis: {
      primary: '',
      differential: [],
    },
    competencyRubric: {
      domains: [],
    },
    commonErrors: [],
  };
}

const STEP_NAMES = [
  'patient',
  'presentation',
  'history',
  'physicalExam',
  'diagnosis',
  'rubric',
  'settings',
];

const STEP_LABELS = [
  'Patient',
  'Presentation',
  'History',
  'Physical Exam',
  'Diagnosis',
  'Rubric',
  'Settings',
];

/**
 * Case Editor Store — manages the form state for case authoring.
 */
const useCaseEditorStore = create((set, get) => ({
  // ─── Case Data ────────────────────────────────────────
  caseData: getEmptyCase(),
  isDirty: false,
  isNew: true,

  // ─── Stepper ──────────────────────────────────────────
  currentStep: 0,
  stepValidation: STEP_NAMES.reduce((acc, name) => {
    acc[name] = { valid: false, errors: [] };
    return acc;
  }, {}),

  // ─── Save State ───────────────────────────────────────
  saving: false,
  lastSavedAt: null,
  saveError: null,

  // ─── Constants ────────────────────────────────────────
  STEP_NAMES,
  STEP_LABELS,

  // ─── Navigation ───────────────────────────────────────
  setStep: (step) => set({ currentStep: step }),
  nextStep: () => set((s) => ({ currentStep: Math.min(s.currentStep + 1, 6) })),
  prevStep: () => set((s) => ({ currentStep: Math.max(s.currentStep - 1, 0) })),

  // ─── Load / Reset ────────────────────────────────────
  loadCase: (caseData) =>
    set({
      caseData: { ...getEmptyCase(), ...caseData },
      isDirty: false,
      isNew: false,
      currentStep: 0,
    }),

  resetEditor: () =>
    set({
      caseData: getEmptyCase(),
      isDirty: false,
      isNew: true,
      currentStep: 0,
      stepValidation: STEP_NAMES.reduce((acc, name) => {
        acc[name] = { valid: false, errors: [] };
        return acc;
      }, {}),
      saving: false,
      lastSavedAt: null,
      saveError: null,
    }),

  // ─── Generic Field Setter ─────────────────────────────
  setCaseField: (path, value) =>
    set((state) => {
      const caseData = { ...state.caseData };
      const parts = path.split('.');
      let obj = caseData;
      for (let i = 0; i < parts.length - 1; i++) {
        obj[parts[i]] = { ...obj[parts[i]] };
        obj = obj[parts[i]];
      }
      obj[parts[parts.length - 1]] = value;
      return { caseData, isDirty: true };
    }),

  // ─── Array Operations ─────────────────────────────────
  addListItem: (path, item) =>
    set((state) => {
      const caseData = { ...state.caseData };
      const parts = path.split('.');
      let obj = caseData;
      for (let i = 0; i < parts.length - 1; i++) {
        obj[parts[i]] = { ...obj[parts[i]] };
        obj = obj[parts[i]];
      }
      const key = parts[parts.length - 1];
      obj[key] = [...(obj[key] || []), item];
      return { caseData, isDirty: true };
    }),

  removeListItem: (path, index) =>
    set((state) => {
      const caseData = { ...state.caseData };
      const parts = path.split('.');
      let obj = caseData;
      for (let i = 0; i < parts.length - 1; i++) {
        obj[parts[i]] = { ...obj[parts[i]] };
        obj = obj[parts[i]];
      }
      const key = parts[parts.length - 1];
      obj[key] = obj[key].filter((_, i) => i !== index);
      return { caseData, isDirty: true };
    }),

  updateListItem: (path, index, value) =>
    set((state) => {
      const caseData = { ...state.caseData };
      const parts = path.split('.');
      let obj = caseData;
      for (let i = 0; i < parts.length - 1; i++) {
        obj[parts[i]] = { ...obj[parts[i]] };
        obj = obj[parts[i]];
      }
      const key = parts[parts.length - 1];
      obj[key] = obj[key].map((item, i) => (i === index ? value : item));
      return { caseData, isDirty: true };
    }),

  // ─── Hidden Facts ─────────────────────────────────────
  addHiddenFact: (key, fact) =>
    set((state) => {
      const caseData = {
        ...state.caseData,
        hpi: {
          ...state.caseData.hpi,
          hidden: {
            ...state.caseData.hpi.hidden,
            [key]: fact,
          },
        },
      };
      return { caseData, isDirty: true };
    }),

  removeHiddenFact: (key) =>
    set((state) => {
      const hidden = { ...state.caseData.hpi.hidden };
      delete hidden[key];
      return {
        caseData: {
          ...state.caseData,
          hpi: { ...state.caseData.hpi, hidden },
        },
        isDirty: true,
      };
    }),

  updateHiddenFact: (key, fact) =>
    set((state) => ({
      caseData: {
        ...state.caseData,
        hpi: {
          ...state.caseData.hpi,
          hidden: {
            ...state.caseData.hpi.hidden,
            [key]: fact,
          },
        },
      },
      isDirty: true,
    })),

  // ─── Physical Exam Findings ───────────────────────────
  addExamFinding: (key, exam) =>
    set((state) => ({
      caseData: {
        ...state.caseData,
        physicalExam: {
          ...state.caseData.physicalExam,
          [key]: exam,
        },
      },
      isDirty: true,
    })),

  removeExamFinding: (key) =>
    set((state) => {
      const physicalExam = { ...state.caseData.physicalExam };
      delete physicalExam[key];
      return {
        caseData: { ...state.caseData, physicalExam },
        isDirty: true,
      };
    }),

  updateExamFinding: (key, exam) =>
    set((state) => ({
      caseData: {
        ...state.caseData,
        physicalExam: {
          ...state.caseData.physicalExam,
          [key]: exam,
        },
      },
      isDirty: true,
    })),

  // ─── Rubric Domains ───────────────────────────────────
  addRubricDomain: (domain) =>
    set((state) => ({
      caseData: {
        ...state.caseData,
        competencyRubric: {
          ...state.caseData.competencyRubric,
          domains: [...state.caseData.competencyRubric.domains, domain],
        },
      },
      isDirty: true,
    })),

  removeRubricDomain: (index) =>
    set((state) => ({
      caseData: {
        ...state.caseData,
        competencyRubric: {
          ...state.caseData.competencyRubric,
          domains: state.caseData.competencyRubric.domains.filter((_, i) => i !== index),
        },
      },
      isDirty: true,
    })),

  updateRubricDomain: (index, domain) =>
    set((state) => ({
      caseData: {
        ...state.caseData,
        competencyRubric: {
          ...state.caseData.competencyRubric,
          domains: state.caseData.competencyRubric.domains.map((d, i) =>
            i === index ? domain : d
          ),
        },
      },
      isDirty: true,
    })),

  normalizeWeights: () =>
    set((state) => {
      const domains = state.caseData.competencyRubric.domains;
      if (domains.length === 0) return state;
      const equalWeight = Math.round((1.0 / domains.length) * 100) / 100;
      const normalized = domains.map((d, i) => ({
        ...d,
        weight: i === domains.length - 1
          ? Math.round((1.0 - equalWeight * (domains.length - 1)) * 100) / 100
          : equalWeight,
      }));
      return {
        caseData: {
          ...state.caseData,
          competencyRubric: {
            ...state.caseData.competencyRubric,
            domains: normalized,
          },
        },
        isDirty: true,
      };
    }),

  // ─── Validation ───────────────────────────────────────
  validateStep: (stepIndex) => {
    const state = get();
    const c = state.caseData;
    const errors = [];
    const name = STEP_NAMES[stepIndex];

    switch (name) {
      case 'patient':
        if (!c.patient.name) errors.push('Patient name is required');
        if (!c.patient.occupation) errors.push('Occupation is required');
        if (!c.patient.emotionalProfile.baseline) errors.push('Emotional baseline is required');
        if (!c.patient.emotionalProfile.rapportResponse) errors.push('Rapport response is required');
        if (!c.patient.heygenAvatarId) errors.push('HeyGen Avatar ID is required');
        break;
      case 'presentation':
        if (!c.chiefComplaint) errors.push('Chief complaint is required');
        if (!c.hpi.volunteered) errors.push('Volunteered history is required');
        break;
      case 'history':
        if (!c.socialHistory.smoking) errors.push('Smoking history is required');
        if (!c.socialHistory.alcohol) errors.push('Alcohol history is required');
        if (!c.socialHistory.exercise) errors.push('Exercise history is required');
        if (!c.familyHistory.facts) errors.push('Family history is required');
        break;
      case 'physicalExam':
        if (Object.keys(c.physicalExam).length === 0)
          errors.push('At least one physical exam finding is required');
        for (const [key, exam] of Object.entries(c.physicalExam)) {
          if (!exam.action) errors.push(`${key}: action key is required`);
          if (!exam.videoAsset) errors.push(`${key}: video asset is required`);
          if (!exam.audioAsset) errors.push(`${key}: audio asset is required`);
          if (!exam.findingLabel) errors.push(`${key}: finding label is required`);
          if (!exam.teachingNote) errors.push(`${key}: teaching note is required`);
        }
        break;
      case 'diagnosis':
        if (!c.diagnosis.primary) errors.push('Primary diagnosis is required');
        if (c.diagnosis.differential.length === 0) errors.push('At least one differential is required');
        break;
      case 'rubric': {
        if (c.competencyRubric.domains.length === 0)
          errors.push('At least one rubric domain is required');
        const sum = c.competencyRubric.domains.reduce((s, d) => s + d.weight, 0);
        if (c.competencyRubric.domains.length > 0 && Math.abs(sum - 1.0) > 0.001)
          errors.push(`Weights sum to ${sum.toFixed(3)}, must equal 1.0`);
        break;
      }
      case 'settings':
        if (!c.metadata.title) errors.push('Case title is required');
        if (!c.caseId && !c.metadata.title) errors.push('Case ID or title is required');
        break;
    }

    const validation = { valid: errors.length === 0, errors };
    set((s) => ({
      stepValidation: { ...s.stepValidation, [name]: validation },
    }));
    return validation;
  },

  validateAll: () => {
    const state = get();
    for (let i = 0; i < STEP_NAMES.length; i++) {
      state.validateStep(i);
    }
    const updated = get().stepValidation;
    return Object.values(updated).every((v) => v.valid);
  },

  // ─── Save State ───────────────────────────────────────
  setSaving: (saving) => set({ saving }),
  setSaved: () => set({ saving: false, isDirty: false, lastSavedAt: new Date(), saveError: null }),
  setSaveError: (err) => set({ saving: false, saveError: err }),
}));

export default useCaseEditorStore;
