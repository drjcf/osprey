# Session Continuity — Design Specification

## Overview

Two new capabilities for the OSPREY simulation platform:

1. **Retry Mode** — Re-attempt the same case, with the previous session's scorecard visible as a reference. The patient resets, but the student can see what they missed last time and try to improve.

2. **Follow-Up Visit Mode** — Return to the same patient for a follow-up encounter. The patient AI remembers everything from the previous visit (transcript, rapport, what was disclosed, exam findings). The clinical scenario has evolved (e.g., lab results are back, symptoms changed).

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                         SESSION MODEL                            │
│                                                                  │
│  sessions/{sessionId}                                            │
│  ├── caseId                                                      │
│  ├── userId                                                      │
│  ├── mode: "initial" | "retry" | "followup"     ← NEW           │
│  ├── previousSessionId: string | null            ← NEW           │
│  ├── attemptNumber: number                       ← NEW           │
│  ├── transcript[]                                                │
│  ├── scorecard                                                   │
│  └── ...existing fields                                          │
│                                                                  │
│  cases/{caseId}                                                  │
│  ├── ...existing fields                                          │
│  └── followUp: {                                 ← NEW           │
│        scenarioUpdate: string                                    │
│        newChiefComplaint: string                                 │
│        newFindings: string                                       │
│        timeElapsed: string                                       │
│        additionalHidden: { ... }                                 │
│      } | null                                                    │
└──────────────────────────────────────────────────────────────────┘
```

---

## Feature 1: Retry Mode

### Concept

After completing an encounter and reviewing the scorecard, the student can click "Retry This Case" to start a fresh encounter with the same case. The patient AI resets completely (no memory of the previous attempt), but the student can view their previous scorecard in a collapsible sidebar as a study guide.

### User Flow

```
Scorecard Page
  └─→ [Retry This Case] button
        └─→ SimulationRoom loads with:
              - Fresh session (mode: "retry", previousSessionId, attemptNumber: N+1)
              - Patient AI has NO memory of prior attempt
              - Collapsible "Previous Scorecard" panel in TranscriptPanel
              - Shows: prior score, gaps, missed findings
              - Student uses this as a study guide while retrying
```

### Session Document Changes

```js
// New session created for retry
{
  sessionId: "new-id",
  userId: "...",
  caseId: "chest-pain-johnson",
  mode: "retry",                    // NEW
  previousSessionId: "old-session", // NEW — links to prior attempt
  attemptNumber: 2,                 // NEW — auto-incremented
  status: "active",
  transcript: [],                   // Fresh
  rapportScore: 0,                  // Fresh
  // ...rest is fresh
}
```

### API Changes

```
POST /api/session
  Body: { caseId, mode?, previousSessionId? }

  - If mode === "retry":
    - Validate previousSessionId exists and belongs to user
    - Look up previous session to get attemptNumber
    - Set attemptNumber = previous.attemptNumber + 1
    - Return new session + previousSession scorecard

GET /api/session/:id/history
  - Returns all sessions for the same user + caseId
  - Ordered by attemptNumber
  - Used to show attempt history / progress over time
```

### Frontend Changes

**Scorecard** — Add "Retry This Case" button:
```
Footer actions:
  [New Encounter]  [Retry This Case]  [Review Transcript]  [Back to Cases]
```

**SimulationRoom** — When `mode === "retry"`, show a collapsible panel:
```
┌─ TranscriptPanel ──────────────────────┐
│  [Conversation] [Previous Attempt ▾]   │
│                                        │
│  Previous Attempt tab (collapsed):     │
│  ┌──────────────────────────────────┐  │
│  │ Score: 62/100 (Attempt 1)       │  │
│  │                                  │  │
│  │ Gaps:                            │  │
│  │ - Failed to ask about exertional │  │
│  │ - Skipped pulmonary auscultation │  │
│  │                                  │  │
│  │ Missed Findings:                 │  │
│  │ - Exertional symptoms            │  │
│  │ - Diaphoresis                    │  │
│  └──────────────────────────────────┘  │
└────────────────────────────────────────┘
```

### Patient AI Behavior

No changes to the patient prompt for retry mode. The patient has no memory of the prior encounter. This is intentional — the student gets a clean slate to practice.

---

## Feature 2: Follow-Up Visit Mode

### Concept

The same patient returns for a follow-up visit. The patient AI remembers everything from the initial encounter: what was discussed, rapport level, what was disclosed, what exams were done. The clinical scenario has evolved — lab results may be back, symptoms may have changed, new information is available.

This is a powerful pedagogical tool: it tests longitudinal care skills, follow-up questioning, result interpretation, and care continuity.

### Case Schema Extension

Add an optional `followUp` block to the case JSON:

```json
{
  "caseId": "chest-pain-johnson",
  "...existing fields...": "...",

  "followUp": {
    "timeElapsed": "48 hours",
    "scenarioUpdate": "Patient was admitted to the cardiac unit. Troponin levels came back elevated (0.8 ng/mL). EKG showed ST depression in leads V3-V5. Patient has been started on heparin drip and is awaiting cardiology consult.",
    "newChiefComplaint": "I'm feeling a bit better but I'm scared about what the blood tests showed.",
    "newEmotionalBaseline": "anxious, cooperative, wants answers",
    "newPainLevel": 3,
    "newAnxietyLevel": 7,
    "labResults": {
      "troponin": { "value": "0.8 ng/mL", "flag": "HIGH", "releaseCondition": "Student asks about lab results or blood work" },
      "bnp": { "value": "450 pg/mL", "flag": "HIGH", "releaseCondition": "Student asks about heart failure markers" },
      "cbc": { "value": "WNL", "flag": "NORMAL", "releaseCondition": "Student asks about blood count" }
    },
    "imagingResults": {
      "ekg": { "finding": "ST depression V3-V5", "releaseCondition": "Student asks about EKG or heart tracing" },
      "cxr": { "finding": "Mild pulmonary congestion", "releaseCondition": "Student asks about chest X-ray" }
    },
    "additionalHidden": {
      "medicationConcern": {
        "fact": "Patient is worried about taking blood thinners because his brother had a GI bleed on warfarin.",
        "releaseCondition": "Student asks about concerns with treatment or medications",
        "releaseQuality": "Only shares fully if rapport >= 3"
      }
    },
    "followUpRubric": {
      "domains": [
        { "id": "continuity", "label": "Care Continuity", "weight": 0.20, "criteria": "Student references prior visit findings, demonstrates awareness of what was previously discussed" },
        { "id": "results_review", "label": "Results Interpretation", "weight": 0.25, "criteria": "Student asks about and correctly interprets lab and imaging results" },
        { "id": "updated_assessment", "label": "Updated Assessment", "weight": 0.20, "criteria": "Student integrates new data with prior findings to refine diagnosis" },
        { "id": "patient_education", "label": "Patient Education", "weight": 0.15, "criteria": "Student explains findings and plan in patient-appropriate language" },
        { "id": "addressing_concerns", "label": "Addressing Concerns", "weight": 0.10, "criteria": "Student asks about and addresses patient's fears and questions" },
        { "id": "rapport_maintenance", "label": "Rapport Maintenance", "weight": 0.10, "criteria": "Student maintains or builds on prior rapport" }
      ]
    }
  }
}
```

### User Flow

```
Scorecard Page (after initial encounter)
  └─→ [Follow-Up Visit] button (only if case has followUp data)
        └─→ SimulationRoom loads with:
              - New session (mode: "followup", previousSessionId)
              - Patient AI has FULL MEMORY of prior visit
              - Scenario has evolved (new CC, lab results, emotional state)
              - Follow-up-specific rubric used for scoring
              - Student sees "Follow-Up Visit — 48 hours later" banner
```

### Patient AI Prompt Changes

When `mode === "followup"`, the patient system prompt includes additional sections:

```
## PRIOR VISIT MEMORY
You saw this medical student ${followUp.timeElapsed} ago. Here is what happened:

Previous transcript summary:
${summarizedTranscript}

What was disclosed in the prior visit:
- Exertional symptoms (student asked about prior episodes)
- Diaphoresis (student asked about sweating)

Exams performed in prior visit:
- Cardiac auscultation (S3 gallop found)

Rapport from prior visit: ${previousRapportScore}/5
${previousRapportScore >= 3 ? "You trust this student and feel comfortable with them." : "You are still somewhat guarded with this student."}

## UPDATED SCENARIO
${followUp.scenarioUpdate}

Your new chief concern: "${followUp.newChiefComplaint}"
Your current emotional state: ${followUp.newEmotionalBaseline}
Pain level: ${followUp.newPainLevel}/10
Anxiety level: ${followUp.newAnxietyLevel}/10

## LAB AND IMAGING RESULTS
You have been told some results by the nurses but don't fully understand them.
${labResults formatted with release conditions}

## NEW HIDDEN INFORMATION
${followUp.additionalHidden formatted like initial hidden facts}

## BEHAVIORAL RULES FOR FOLLOW-UP
1. If the student references something from the prior visit correctly, acknowledge it naturally: "Yeah, you asked me about that last time."
2. If the student re-asks something already covered, respond slightly impatiently: "I already told you about that" (unless rapport is high, then be patient about it).
3. You are more forthcoming with information than the first visit because you already have some rapport with this student.
4. You are anxious about results and may ask the student what the tests showed.
5. You remember the student's name if they introduced themselves last time.
```

### API Changes

```
POST /api/session
  Body: { caseId, mode: "followup", previousSessionId }

  - Validate previousSessionId exists, belongs to user, is completed
  - Load previous session: transcript, scorecard, rapportScore, examActionsPerformed
  - Load case followUp data
  - Create session with previousSessionId reference

POST /api/patient/respond
  - When mode === "followup":
    - Load previous session data
    - Build extended patient prompt with prior visit memory
    - Use followUp scenario data for clinical context
    - Use higher initial rapport (carry forward from prior visit)

POST /api/evaluator/score
  - When mode === "followup":
    - Use followUp.followUpRubric instead of base competencyRubric
    - Include prior session data in evaluator context
    - Score care continuity based on references to prior visit
```

### Session Document for Follow-Up

```js
{
  sessionId: "followup-id",
  userId: "...",
  caseId: "chest-pain-johnson",
  mode: "followup",
  previousSessionId: "initial-session-id",
  attemptNumber: 1,            // First follow-up attempt
  status: "active",
  transcript: [],
  rapportScore: 3,             // Carried forward from prior visit
  examActionsPerformed: [],
  // Previous session summary injected into patient prompt
}
```

### Frontend Changes

**Scorecard** — Add "Follow-Up Visit" button (conditional):
```
Footer actions:
  [New Encounter]  [Retry This Case]  [Follow-Up Visit*]  [Back to Cases]

  * Only shown if case has followUp data defined
```

**SimulationRoom** — When `mode === "followup"`:
```
┌──────────────────────────────────────────────────────────────┐
│  ← OSPREY | Mr. Johnson — Chest Pain (Follow-Up · 48h)      │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │ Follow-Up Visit: 48 hours after initial encounter.      │ │
│  │ Patient admitted to cardiac unit. Labs and imaging done. │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
│  [Avatar Panel]                    [Transcript Panel]        │
│                                    Prior visit summary tab   │
└──────────────────────────────────────────────────────────────┘
```

**TranscriptPanel** — Add "Prior Visit" tab when in follow-up mode:
```
[Conversation]  [Prior Visit Summary]

Prior Visit Summary tab:
- Score: 72/100
- Key findings elicited: exertional symptoms, diaphoresis
- Exams performed: cardiac auscultation, pulmonary auscultation
- Rapport: 3/5
- Condensed transcript (student questions + patient key answers)
```

**CaseFormEditor** — New Step or section within Settings for follow-up data:
- Follow-up scenario description
- New chief complaint
- Updated emotional state
- Lab results (key/value with flags and release conditions)
- Imaging results
- Additional hidden facts
- Follow-up rubric (separate from initial rubric)

---

## Data Flow: Retry

```
Scorecard → [Retry This Case]
  ↓
POST /api/session { caseId, mode: "retry", previousSessionId }
  ↓
Backend creates new session with link to previous
  ↓
Frontend loads SimulationRoom
  ↓
GET /api/session/:previousSessionId (load prior scorecard for sidebar)
  ↓
Patient AI prompt: standard (no memory of prior attempt)
  ↓
Encounter proceeds normally
  ↓
POST /api/evaluator/score (standard rubric)
  ↓
Scorecard shows: current score + comparison to prior attempt(s)
```

## Data Flow: Follow-Up Visit

```
Scorecard → [Follow-Up Visit]
  ↓
POST /api/session { caseId, mode: "followup", previousSessionId }
  ↓
Backend creates session, carries forward rapportScore
  ↓
Frontend loads SimulationRoom with follow-up banner + prior visit tab
  ↓
POST /api/patient/respond
  ↓
Backend loads: case + case.followUp + previousSession (transcript, rapport, findings)
  ↓
buildPatientSystemPrompt() extended with:
  - Prior visit memory section
  - Updated scenario
  - Lab/imaging results with release conditions
  - New hidden facts
  - Follow-up behavioral rules
  ↓
Patient AI responds with awareness of prior visit
  ↓
POST /api/evaluator/score
  ↓
Uses followUp.followUpRubric (care continuity, results interpretation, etc.)
  ↓
Scorecard shows follow-up specific assessment
```

---

## Implementation Order

### Phase A — Retry Mode
1. Extend session creation API to accept `mode` and `previousSessionId`
2. Add `GET /api/session/:id/history` endpoint
3. Add "Retry This Case" button to Scorecard
4. Add previous-attempt sidebar to TranscriptPanel
5. Show attempt comparison on scorecard (current vs prior)

### Phase B — Follow-Up Visit Mode
6. Extend case schema with `followUp` block
7. Add follow-up data to case form editor (new section)
8. Extend `buildPatientSystemPrompt` for follow-up context
9. Extend `buildEvaluatorSystemPrompt` for follow-up rubric
10. Extend patient route to load previous session for follow-up
11. Add "Follow-Up Visit" button to Scorecard
12. Add follow-up banner and prior visit tab to SimulationRoom
13. Add follow-up data to Mr. Johnson case (lab results, scenario update)
