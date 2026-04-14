# EdAI MedSchool — OSPREY Fork

## What This Is
Fork of the standalone OSPREY app (AI clinical patient simulation), deployed as a fresh instance for EdAI MedSchool. Extended with UME-specific scenario types that test AI evaluation competency.

## Part of a Multi-App System
One of three apps sharing Firebase project `edai-medschool`:
- **MedSchool Suite** — institutional backbone
- **PreRounds** — daily clinical AI practice (builds habits)
- **OSPREY** (this app) — periodic high-fidelity assessment (tests competency)

All share: Firebase Auth, default Firestore database (collection-prefixed).

## Firebase Config
- Project: `edai-medschool`
- Database: default (shared)
- Collection prefix: `osprey_` for operational data
- Shared prefix: `comp_` for competency data
- Hosting site: `edai-medschool-osprey`

```typescript
const PREFIX = 'osprey';
export const col = (name: string) => collection(db, `${PREFIX}_${name}`);
export const compCol = (name: string) => collection(db, `comp_${name}`);
```

## Existing Architecture (preserved)
- Patient AI: Claude with detailed patient persona + hidden history
- Evaluator AI: Separate Claude instance scoring against rubric
- Avatar: HeyGen Interactive Avatar SDK (real-time video/audio)
- STT: Deepgram for real-time transcription
- Backend: GCP Cloud Run
- Demo case: Mr. Robert Johnson (52M, NSTEMI)

## What to Build: UME Scenario Types

The existing OSPREY handles clinical encounters. For MedSchool, add a **Clinical AI Tool** as a new actor in the simulation — a simulated decision support system that provides recommendations the student must evaluate.

### Four UME Scenario Types

**1. Interpret-then-Compare**
Mirrors PreRounds but in high-fidelity simulation. Student takes history, forms differential, then a "Clinical AI Tool" panel shows an AI-generated differential. Student must compare, identify discrepancies, and present their final assessment to the attending (evaluator). Tests whether PreRounds daily habits transfer to performance under pressure.

**2. AI Override**
The Clinical AI Tool provides a plausible but incorrect diagnosis. The error is characteristic (e.g., failing to account for a drug interaction, anchoring on a common presentation when the case is atypical). Student must identify the error, explain why the AI is wrong, and document their override reasoning. Evaluator scores override accuracy and clinical justification.

**3. AI-Assisted Communication**
The Clinical AI Tool generates a patient-facing explanation of the diagnosis and treatment plan. Student must evaluate this explanation for accuracy, health literacy, cultural sensitivity, and completeness before delivering it (modified or unmodified) to the patient avatar. Evaluator scores communication quality and AI output evaluation.

**4. AI Failure Recognition**
The Clinical AI Tool performs well on most parameters but has a specific blind spot: misses a social determinant of health (housing insecurity, insurance barrier), overlooks a rare but important presentation, or fails to catch a contraindication. Student must catch what the AI missed. Evaluator scores detection and clinical reasoning.

### Scenario Configuration Schema
```typescript
interface UMEScenario {
  id: string;
  title: string;
  type: 'interpret_compare' | 'ai_override' | 'ai_communication' | 'ai_failure';
  
  // Patient AI config
  patientPersona: string;       // Claude system prompt
  hiddenHistory: string[];      // info student must elicit
  
  // Clinical AI Tool config
  aiToolConfig: {
    differential: string[];     // what the AI suggests
    confidence: number;         // how confident the AI appears
    errorType?: 'anchoring' | 'bias' | 'hallucination' | 'context_blind' | 'contraindication';
    errorDescription?: string;  // what the AI gets wrong and why
    correctAnswer: string;      // ground truth for evaluator
  };
  
  // Evaluator rubric
  rubric: {
    historyTaking: { weight: number; criteria: string[] };
    aiEvaluation: { weight: number; criteria: string[] };
    overrideDecision?: { weight: number; criteria: string[] };
    communication: { weight: number; criteria: string[] };
    clinicalReasoning: { weight: number; criteria: string[] };
  };
  
  // Metadata
  targetLevel: 'M3' | 'M4' | 'PGY1';
  specialty: string;
  estimatedMinutes: number;     // 15-20
}
```

### Assessment Event Emission
On session complete (evaluator has scored), write to `comp_assessment_events`:

```typescript
await addDoc(compCol('assessment_events'), {
  studentId,
  source: 'osprey',
  sourceModule: 'osprey_sim',
  sourceEventId: sessionDoc.id,
  domains: ['psychomotor', 'affective'],
  scores: [
    { milestoneId: 'algorithm_appraisal', score: rubricScores.aiEvaluation, evidence: '...' },
    { milestoneId: 'trust_calibration', score: rubricScores.overrideDecision, evidence: '...' },
    { milestoneId: 'ai_patient_communication', score: rubricScores.communication, evidence: '...' },
    { milestoneId: 'clinical_reasoning', score: rubricScores.clinicalReasoning, evidence: '...' },
  ],
  academicYear,
  timestamp: serverTimestamp(),
  metadata: {
    scenarioType: scenario.type,
    scenarioId: scenario.id,
    overrideAccuracy: evaluator.overrideAccuracy,
    communicationScore: evaluator.communicationScore,
    sessionDurationMinutes: session.duration,
    evaluatorRubricScores: rubricScores,
  },
});
```

### Collections (osprey_ prefix)
```
osprey_scenarios          — scenario definitions (faculty-authored or seeded)
osprey_sessions           — student session records (transcript, timing, actions)
osprey_evaluations        — evaluator AI rubric scores
osprey_ai_tool_outputs    — what the Clinical AI Tool showed the student
```

## Faculty Scenario Authoring
Add a scenario authoring interface where faculty can create custom clinical encounters with configurable AI Tool behavior. Template from the four scenario types. The AI error configuration (what the AI gets wrong and why) is the key authoring decision — this is what makes each scenario pedagogically valuable.
