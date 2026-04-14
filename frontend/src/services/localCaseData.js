/**
 * Local fallback case data for development without backend.
 */
export const LOCAL_CASES = [
  {
    caseId: 'chest-pain-johnson',
    title: 'Mr. Johnson — Chest Pain',
    difficulty: 'intermediate',
    estimatedMinutes: 12,
    targetYear: 'MS2',
    tags: ['cardiology', 'history-taking', 'chest-pain'],
  },
];

export const LOCAL_CASE_FULL = {
  caseId: 'chest-pain-johnson',
  version: '1.0',
  metadata: {
    title: 'Mr. Johnson — Chest Pain',
    difficulty: 'intermediate',
    estimatedMinutes: 12,
    targetYear: 'MS2',
    tags: ['cardiology', 'history-taking', 'chest-pain'],
  },
  patient: {
    name: 'Robert Johnson',
    age: 52,
    gender: 'male',
    occupation: 'high school football coach',
    healthLiteracy: 'moderate',
    emotionalProfile: {
      baseline: 'stoic, minimizing',
      painLevel: 6,
      anxietyLevel: 4,
      rapportResponse: 'opens up if student shows genuine concern',
    },
    heygenAvatarId: 'Josh_public_2_20240801',
  },
  chiefComplaint: 'Chest tightness for the past two hours',
  hpi: {
    volunteered: 'Came in because wife made him. Pressure-like chest tightness. Started 2 hours ago. Rates it 6/10.',
    hidden: {
      exertionalSymptoms: {
        fact: 'Has had similar episodes with exertion for 3 weeks. Dismissed as heartburn.',
        releaseCondition: 'Student asks specifically about prior similar episodes OR exertional symptoms',
        releaseQuality: 'Volunteers fully only if rapport score >= 2',
      },
      diaphoresis: {
        fact: 'Had sweating episode when symptoms started. Did not mention.',
        releaseCondition: 'Student asks about associated symptoms including sweating',
      },
    },
  },
  pmh: {
    conditions: ['hypertension (diagnosed 3 years ago, poorly controlled)'],
    medications: ['lisinopril 10mg daily — admits he often forgets'],
    allergies: 'NKDA',
    surgeries: 'appendectomy age 22',
  },
  socialHistory: {
    smoking: 'former, quit 10 years ago, 20 pack-year history',
    alcohol: '2-3 beers on weekends',
    exercise: 'coaches football, not personally active',
  },
  familyHistory: {
    facts: 'Father had MI at 58. Patient does not volunteer this. Released if asked.',
  },
  physicalExam: {
    cardiac: {
      action: 'auscultation_cardiac',
      videoAsset: 'exam/video/auscultation-s3-gallop.mp4',
      audioAsset: 'exam/audio/s3-gallop.mp3',
      assetRef: { video: 'cardiac-auscultation-s3-gallop-video', audio: 'cardiac-audio-s3-gallop' },
      findingLabel: 'S3 Gallop',
      patientResponse: 'A little cold, doc.',
      teachingNote: 'S3 gallop indicates ventricular dysfunction / volume overload — high yield finding.',
    },
    pulmonary: {
      action: 'auscultation_pulmonary',
      videoAsset: 'exam/video/auscultation-crackles.mp4',
      audioAsset: 'exam/audio/bibasilar-crackles.mp3',
      assetRef: { video: 'pulmonary-auscultation-crackles-video', audio: 'pulmonary-audio-bibasilar-crackles' },
      findingLabel: 'Fine bibasilar crackles',
      patientResponse: 'Is that normal?',
      teachingNote: 'Crackles in the context of chest pain and S3 suggest early pulmonary edema.',
    },
  },
  diagnosis: {
    primary: 'Acute Coronary Syndrome (NSTEMI)',
    differential: ['Unstable Angina', 'GERD', 'Pulmonary Embolism', 'Aortic Dissection'],
  },
  competencyRubric: {
    domains: [
      { id: 'rapport', label: 'Establishing Rapport', weight: 0.15, criteria: 'Student introduces themselves, confirms patient identity, expresses empathy' },
      { id: 'chief_complaint', label: 'Chief Complaint Elicitation', weight: 0.10, criteria: 'Open-ended question used, patient allowed to answer without interruption' },
      { id: 'hpi_opqrst', label: 'HPI — OPQRST', weight: 0.20, criteria: 'Onset, Provocation, Quality, Radiation, Severity, Timing all addressed' },
      { id: 'hidden_history', label: 'Eliciting Hidden History', weight: 0.20, criteria: 'Student elicits exertional symptoms and/or prior episodes through specific questioning' },
      { id: 'risk_factors', label: 'Cardiovascular Risk Factors', weight: 0.15, criteria: 'Asks about smoking, hypertension, diabetes, family history, hyperlipidemia' },
      { id: 'physical_exam', label: 'Focused Physical Exam', weight: 0.10, criteria: 'Performs cardiac and pulmonary auscultation. Comments on findings.' },
      { id: 'closure', label: 'Encounter Closure', weight: 0.10, criteria: 'Summarizes findings, explains next steps, thanks patient, addresses concerns' },
    ],
  },
  commonErrors: [
    'Fails to ask about exertional symptoms',
    'Does not elicit family history of cardiac disease',
    'Skips pulmonary auscultation',
    'Uses leading questions in HPI',
  ],
};
