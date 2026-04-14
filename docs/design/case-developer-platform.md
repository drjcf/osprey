# Case Developer Platform — Design Specification

## Overview

A dedicated educator-facing interface for creating, editing, previewing, and managing clinical simulation cases. Three creation pathways serve different educator workflows:

1. **Template Upload** — Upload a completed JSON case file, validate, and publish
2. **AI-Guided Builder** — Conversational interface where Claude generates a complete case from a clinical scenario description
3. **Form Editor** — Step-by-step multi-section form with real-time validation and asset picker

All three pathways converge on the same case schema, validation pipeline, and publish workflow.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                        CASE DEVELOPER PLATFORM                       │
│                                                                      │
│  ┌─────────────┐   ┌──────────────────┐   ┌─────────────────────┐  │
│  │  Template    │   │  AI-Guided       │   │  Form Editor        │  │
│  │  Upload      │   │  Builder         │   │                     │  │
│  │             │   │                  │   │  7-section stepper  │  │
│  │  Drop JSON  │   │  Chat → Draft    │   │  with validation    │  │
│  │  Validate   │   │  Review → Edit   │   │  per section        │  │
│  └──────┬──────┘   └────────┬─────────┘   └──────────┬──────────┘  │
│         │                   │                         │              │
│         └───────────────────┼─────────────────────────┘              │
│                             ▼                                        │
│                  ┌─────────────────────┐                            │
│                  │  Case Preview &     │                            │
│                  │  Validation Panel   │                            │
│                  │                     │                            │
│                  │  • Schema check     │                            │
│                  │  • Weight sum = 1.0 │                            │
│                  │  • Asset validation │                            │
│                  │  • Prompt preview   │                            │
│                  └──────────┬──────────┘                            │
│                             ▼                                        │
│                  ┌─────────────────────┐                            │
│                  │  Publish Pipeline   │                            │
│                  │                     │                            │
│                  │  draft → review →   │                            │
│                  │  published/archived │                            │
│                  └─────────────────────┘                            │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 1. Role-Based Access Control

### Firestore User Document

```
Collection: users/{uid}
{
  email: string
  displayName: string
  role: "student" | "educator" | "admin"
  createdAt: timestamp
  lastLoginAt: timestamp
}
```

- **student** — Default role. Can view published cases, run sessions, view own scorecards.
- **educator** — Can access Case Developer Platform. Can create/edit/publish cases. Can view sessions and scorecards for any student on their cases.
- **admin** — Full access. Can manage users, assign roles, delete anything.

### Firebase Custom Claims

Set via backend admin endpoint or Cloud Function:

```js
// Backend: POST /api/admin/set-role
admin.auth().setCustomUserClaims(uid, { role: 'educator' });
```

### Auth Middleware Extension

```js
// New middleware: requireRole('educator')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}
```

The existing `authMiddleware` already decodes custom claims from the Firebase token. The `role` claim will be available at `req.user.role`.

### Frontend Route Guard

```jsx
// New component: EducatorGate
function EducatorGate({ children }) {
  const { claims } = useAuth();
  if (!['educator', 'admin'].includes(claims?.role)) {
    return <Navigate to="/" />;
  }
  return children;
}
```

---

## 2. Database Schema Changes

### Cases Collection — New Fields

```
Collection: cases/{caseId}
{
  // ... existing schema fields ...

  // NEW: Lifecycle fields
  status: "draft" | "review" | "published" | "archived"
  createdBy: string (uid of educator)
  createdAt: timestamp
  updatedAt: timestamp
  publishedAt: timestamp | null
  archivedAt: timestamp | null

  // NEW: Version tracking
  version: string (semver, e.g., "1.0.0")
  changelog: [
    { version: string, date: timestamp, author: string, notes: string }
  ]

  // NEW: Organizational metadata
  metadata: {
    // ... existing fields ...
    specialty: string  // "cardiology", "pulmonology", "emergency", etc.
    category: string   // "history-taking", "physical-exam", "differential-dx"
    institution: string // optional, for multi-institution deployments
  }
}
```

### Asset Registry Collection (Optional — for future cloud-stored assets)

```
Collection: assets/{assetId}
{
  assetId: string
  type: "video" | "audio" | "image"
  bodySystem: string
  examType: string
  finding: string
  variant: "normal" | "pathological"
  storagePath: string     // Firebase Storage path
  downloadUrl: string     // Public or signed URL
  mimeType: string
  fileSize: number
  uploadedBy: string (uid)
  uploadedAt: timestamp
  tags: string[]
  description: string
}
```

---

## 3. API Endpoints — Case Management

All case management endpoints require `educator` or `admin` role.

### Cases CRUD

```
POST   /api/cases                    Create new case (draft)
PUT    /api/cases/:caseId            Update case (full replace)
PATCH  /api/cases/:caseId/status     Change lifecycle status
DELETE /api/cases/:caseId            Delete case (admin only, or draft owner)
GET    /api/cases/:caseId/versions   Get version history
```

### AI-Guided Builder

```
POST   /api/cases/ai/generate        Generate case from scenario description
POST   /api/cases/ai/refine          Refine a specific section of a generated case
```

### Asset Upload

```
POST   /api/assets/upload             Upload asset file → Firebase Storage
GET    /api/assets                    List assets (with filters)
GET    /api/assets/:assetId           Get asset details
DELETE /api/assets/:assetId           Remove asset
```

### Validation

```
POST   /api/cases/validate            Validate case JSON without saving
```

---

## 4. API Endpoint Details

### POST /api/cases

Creates a new case in draft status.

```
Request:
{
  caseData: { ...full case object... }
  // OR
  source: "template" | "ai" | "form"
}

Response:
{
  case: { caseId, status: "draft", ...fullCase }
}
```

**Logic:**
1. Validate against Joi schema (extended with lifecycle fields)
2. Auto-generate `caseId` from slug of title if not provided
3. Set `status: "draft"`, `createdBy: req.user.uid`, `createdAt: now`
4. Validate `competencyRubric.domains` weights sum to 1.0
5. Validate all `assetRef` IDs exist in asset registry (if present)
6. Write to Firestore

### POST /api/cases/ai/generate

Accepts a free-text clinical scenario and returns a complete case JSON.

```
Request:
{
  scenario: "52-year-old male presents with acute onset substernal chest pain radiating to left arm. History of HTN, DM2, smoking. Father had MI at 55.",
  difficulty: "intermediate",      // optional
  targetYear: "MS2",               // optional
  focusDomains: ["history-taking", "cardiovascular"],  // optional
  numHiddenFacts: 3,               // optional, default 2-4
  numPhysicalExams: 2              // optional, default 2-3
}

Response:
{
  case: { ...complete generated case JSON... },
  confidence: 0.92,
  notes: "Generated NSTEMI case. You may want to customize the patient personality and add institution-specific rubric domains."
}
```

**System prompt for AI case generation:**

```
You are a medical education case author for the OSPREY clinical simulation platform.
Given a clinical scenario, generate a complete patient case JSON conforming to this exact schema:

[... full schema definition ...]

Requirements:
- The patient must feel like a real person with a name, occupation, personality, and emotional profile
- Hidden facts must have specific, realistic release conditions
- The competency rubric weights must sum to exactly 1.0
- Common errors should reflect actual student mistakes for this case type
- Health literacy should match the patient's demographic
- Physical exam findings must be clinically consistent with the diagnosis
- The chief complaint should be in patient language, not medical terminology
- Differential diagnoses should be realistic (not just filler)
- Video and audio asset paths should use placeholder format: "exam/video/PLACEHOLDER-[bodySystem]-[examType].mp4"

Output ONLY valid JSON. No explanation.
```

### POST /api/cases/ai/refine

Refines a specific section of a case with AI assistance.

```
Request:
{
  caseData: { ...current full case... },
  section: "hpi.hidden",
  instruction: "Add a hidden fact about medication non-compliance that requires the student to ask about adherence",
}

Response:
{
  case: { ...updated full case... },
  changes: [
    { path: "hpi.hidden.medicationNonCompliance", action: "added" }
  ]
}
```

### POST /api/assets/upload

Handles multipart file upload to Firebase Storage.

```
Request: multipart/form-data
  file: <binary>
  bodySystem: "cardiac"
  examType: "auscultation"
  finding: "S3 Gallop"
  variant: "pathological"
  tags: "s3,gallop,heart-sounds"
  description: "S3 gallop heart sound recording"

Response:
{
  asset: {
    assetId: "cardiac-auscultation-s3-gallop-audio",
    storagePath: "assets/cardiac/audio/auscultation-s3-gallop.mp3",
    downloadUrl: "https://storage.googleapis.com/cosknow.appspot.com/...",
    ...metadata
  }
}
```

### PATCH /api/cases/:caseId/status

Transitions case lifecycle status.

```
Request:
{
  status: "published",
  notes: "Reviewed by Dr. Smith, approved for MS2 cardiology module"
}

Allowed transitions:
  draft    → review
  draft    → published  (admin only — skip review)
  review   → published
  review   → draft      (returned for edits)
  published → archived
  archived  → published (re-activate)

Response:
{
  case: { caseId, status: "published", publishedAt: "..." }
}
```

---

## 5. Frontend Routes — Case Developer Platform

```
/dev                          → Case library dashboard (list all cases, filters, search)
/dev/new                      → Creation mode selector (template / AI / form)
/dev/new/template             → Template upload page
/dev/new/ai                   → AI-guided builder
/dev/new/form                 → Multi-step form editor (new case)
/dev/edit/:caseId             → Multi-step form editor (existing case)
/dev/preview/:caseId          → Case preview (read-only, shows prompts)
/dev/assets                   → Asset library browser & uploader
```

All `/dev/*` routes wrapped in `<EducatorGate>`.

---

## 6. Frontend Components — Detailed Design

### 6.1 CaseDevDashboard (`/dev`)

The main landing page for educators. Shows all cases with status, search, and filters.

```
┌──────────────────────────────────────────────────────────────────┐
│  OSPREY Case Developer                              [+ New Case] │
├──────────────────────────────────────────────────────────────────┤
│  [Search cases...]                                               │
│  Filters: [All ▾] [Specialty ▾] [Difficulty ▾] [Status ▾]      │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ ● Mr. Johnson — Chest Pain           intermediate  MS2    │  │
│  │   cardiology · history-taking         ██ published        │  │
│  │   Updated 2 days ago by Dr. Smith     [Edit] [Preview]    │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ ○ Ms. Rivera — Abdominal Pain        beginner     MS1    │  │
│  │   gastroenterology · history-taking   ██ draft            │  │
│  │   Created today by Dr. Lee            [Edit] [Preview]    │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ ○ Mr. Park — SOB                     advanced     MS3    │  │
│  │   pulmonology · physical-exam         ██ review           │  │
│  │   Submitted 1 day ago by Dr. Chen     [Edit] [Publish]    │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
├──────────────────────────────────────────────────────────────────┤
│  Showing 3 of 3 cases                   [Asset Library →]       │
└──────────────────────────────────────────────────────────────────┘
```

### 6.2 Creation Mode Selector (`/dev/new`)

```
┌──────────────────────────────────────────────────────────────────┐
│  ← Back to Cases                                                 │
│                                                                  │
│  Create a New Case                                               │
│  Choose how you'd like to build your case.                       │
│                                                                  │
│  ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐ │
│  │                  │ │                  │ │                  │ │
│  │  📄 Template     │ │  🤖 AI-Guided   │ │  📋 Form         │ │
│  │     Upload       │ │     Builder      │ │     Editor       │ │
│  │                  │ │                  │ │                  │ │
│  │  Upload a        │ │  Describe your   │ │  Build step by   │ │
│  │  completed JSON  │ │  scenario and    │ │  step with a     │ │
│  │  case file.      │ │  let AI create   │ │  guided form.    │ │
│  │  Best for cases  │ │  the case.       │ │  Full control    │ │
│  │  authored        │ │  Best for rapid  │ │  over every      │ │
│  │  externally.     │ │  prototyping.    │ │  field.          │ │
│  │                  │ │                  │ │                  │ │
│  │  [Select →]      │ │  [Select →]      │ │  [Select →]      │ │
│  └──────────────────┘ └──────────────────┘ └──────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

### 6.3 Template Upload (`/dev/new/template`)

```
┌──────────────────────────────────────────────────────────────────┐
│  ← Back                                                          │
│                                                                  │
│  Upload Case Template                                            │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                                                            │  │
│  │          Drop JSON file here or click to browse            │  │
│  │                                                            │  │
│  │              Accepts .json files up to 1MB                 │  │
│  │                                                            │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  [Download blank template]    [Download example (Mr. Johnson)]   │
│                                                                  │
│  ── Validation Results ────────────────────────────────────────  │
│                                                                  │
│  ✓ Schema structure valid                                        │
│  ✓ Competency weights sum to 1.0                                │
│  ⚠ videoAsset "exam/video/PLACEHOLDER-cardiac.mp4" not found    │
│    → Assign assets in the Form Editor after upload               │
│  ✓ 3 hidden facts defined                                       │
│  ✓ 2 physical exam findings defined                             │
│                                                                  │
│  [Open in Form Editor]              [Save as Draft]              │
└──────────────────────────────────────────────────────────────────┘
```

### 6.4 AI-Guided Builder (`/dev/new/ai`)

A chat-like interface where the educator describes a clinical scenario and Claude generates the full case. The educator can then refine sections conversationally.

```
┌──────────────────────────────────────────────────────────────────┐
│  ← Back                              AI-Guided Case Builder      │
├─────────────────────────────────┬────────────────────────────────┤
│                                 │                                │
│  CONVERSATION                   │  LIVE CASE PREVIEW             │
│                                 │                                │
│  AI: Describe the clinical      │  ┌ Patient ─────────────────┐ │
│  scenario you'd like to build.  │  │ Name: Robert Johnson     │ │
│  Include the diagnosis,         │  │ Age: 52  Gender: Male    │ │
│  patient demographics, and      │  │ Occupation: Football     │ │
│  any specific teaching points.  │  │   coach                  │ │
│                                 │  │ Health Lit: Moderate     │ │
│  You: I want a 52 year old     │  └────────────────────────────┘ │
│  male football coach with       │                                │
│  chest pain, NSTEMI. He         │  ┌ HPI ──────────────────────┐ │
│  should be stoic and            │  │ CC: Chest tightness...   │ │
│  reluctant. Father had MI.      │  │ Hidden: 3 facts          │ │
│  Target MS2 students.           │  └────────────────────────────┘ │
│                                 │                                │
│  AI: I've generated your case.  │  ┌ Rubric ─────────────────┐  │
│  Here's what I created:         │  │ 7 domains, weights ✓    │  │
│  - 3 hidden facts with          │  │ Total: 1.00             │  │
│    release conditions            │  └────────────────────────────┘ │
│  - 2 physical exam findings     │                                │
│  - 7 competency domains         │  ┌ Physical Exam ──────────┐  │
│  Would you like to adjust       │  │ cardiac: S3 Gallop      │  │
│  anything?                      │  │ pulmonary: Crackles     │  │
│                                 │  │ ⚠ Assets: placeholder   │  │
│  You: Add a hidden fact about   │  └────────────────────────────┘ │
│  medication non-compliance.      │                                │
│                                 │  ┌ Diagnosis ──────────────┐  │
│  AI: Done. I added a hidden     │  │ Primary: ACS (NSTEMI)   │  │
│  fact "medicationAdherence"     │  │ DDx: 4 entries          │  │
│  that releases when the         │  └────────────────────────────┘ │
│  student asks about...           │                                │
│                                 │                                │
│  [Type message...]    [Send]    │  [Open in Form Editor]         │
│                                 │  [Save as Draft]               │
├─────────────────────────────────┴────────────────────────────────┤
│  Quick actions: [+ Hidden Fact] [+ Exam Finding] [Adjust Rubric] │
└──────────────────────────────────────────────────────────────────┘
```

### 6.5 Form Editor (`/dev/new/form` and `/dev/edit/:caseId`)

A 7-section stepper form. Each section maps to a top-level area of the case schema. Sections can be completed in any order. The stepper shows validation status per section.

```
STEPPER:
  [1. Patient ✓] → [2. Presentation ✓] → [3. History ●] → [4. Physical Exam] →
  [5. Diagnosis] → [6. Rubric] → [7. Settings]

● = current section, ✓ = valid, ○ = incomplete, ✗ = errors
```

#### Section 1 — Patient Identity

```
┌──────────────────────────────────────────────────────────────────┐
│  Step 1 of 7: Patient Identity                                   │
│                                                                  │
│  Patient Name          Age         Gender                        │
│  [Robert Johnson    ]  [52  ]      [Male ▾]                     │
│                                                                  │
│  Occupation                        Health Literacy               │
│  [High school football coach ]     [Moderate ▾]                 │
│                                                                  │
│  ── Emotional Profile ─────────────────────────────────────────  │
│                                                                  │
│  Baseline Demeanor                                               │
│  [Stoic, minimizing                                         ]    │
│                                                                  │
│  Pain Level (0-10)     Anxiety Level (0-10)                     │
│  [■■■■■■░░░░] 6        [■■■■░░░░░░] 4                          │
│                                                                  │
│  Rapport Response                                                │
│  [Opens up if student shows genuine concern                 ]    │
│                                                                  │
│  ── Avatar ────────────────────────────────────────────────────  │
│                                                                  │
│  HeyGen Avatar ID                                                │
│  [0930fd59-c8ad-434d-ad53-b391a1768720]   [Browse Avatars →]   │
│                                                                  │
│                                        [Back]  [Next: Presentation →] │
└──────────────────────────────────────────────────────────────────┘
```

#### Section 2 — Clinical Presentation (HPI)

```
┌──────────────────────────────────────────────────────────────────┐
│  Step 2 of 7: Clinical Presentation                              │
│                                                                  │
│  Chief Complaint (in patient language)                            │
│  [Chest tightness for the past two hours                    ]    │
│                                                                  │
│  Volunteered History                                             │
│  What the patient says unprompted when asked why they're here:   │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ Came in because wife made him. Pressure-like chest        │  │
│  │ tightness. Started 2 hours ago. Rates it 6/10.            │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ── Hidden Facts ──────────────────────────────────────── [+] ─  │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ Key: exertionalSymptoms                            [✕]    │  │
│  │ Fact: Has had similar episodes with exertion for 3 weeks. │  │
│  │       Dismissed as heartburn.                              │  │
│  │ Release Condition:                                         │  │
│  │ [Student asks about prior episodes OR exertional symptoms] │  │
│  │ Release Quality (optional):                                │  │
│  │ [Volunteers fully only if rapport score >= 2             ] │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ Key: diaphoresis                                   [✕]    │  │
│  │ Fact: Had sweating episode when symptoms started.          │  │
│  │ Release Condition:                                         │  │
│  │ [Student asks about associated symptoms incl. sweating   ] │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  [+ Add Hidden Fact]                                             │
│                                                                  │
│                                   [← Back]  [Next: History →]    │
└──────────────────────────────────────────────────────────────────┘
```

#### Section 3 — Medical History

```
┌──────────────────────────────────────────────────────────────────┐
│  Step 3 of 7: Medical History                                    │
│                                                                  │
│  ── Past Medical History ──────────────────────────────────────  │
│                                                                  │
│  Conditions                                              [+]    │
│  [hypertension (diagnosed 3 yrs ago, poorly controlled)] [✕]   │
│                                                                  │
│  Medications                                             [+]    │
│  [lisinopril 10mg daily — admits he often forgets      ] [✕]   │
│                                                                  │
│  Allergies            Surgeries                                  │
│  [NKDA            ]   [appendectomy age 22          ]           │
│                                                                  │
│  ── Social History ────────────────────────────────────────────  │
│                                                                  │
│  Smoking                                                         │
│  [Former, quit 10 years ago, 20 pack-year history           ]   │
│                                                                  │
│  Alcohol                          Exercise                       │
│  [2-3 beers on weekends      ]   [Coaches football, not     ]  │
│                                   [personally active          ]  │
│                                                                  │
│  ── Family History ────────────────────────────────────────────  │
│                                                                  │
│  [Father had MI at 58. Patient does not volunteer this.     ]   │
│  [Released if asked.                                         ]   │
│                                                                  │
│                               [← Back]  [Next: Physical Exam →] │
└──────────────────────────────────────────────────────────────────┘
```

#### Section 4 — Physical Exam Findings

Integrated with the asset library. Each exam finding links to video + audio assets.

```
┌──────────────────────────────────────────────────────────────────┐
│  Step 4 of 7: Physical Exam Findings                             │
│                                                                  │
│  ── Exam: cardiac ─────────────────────────────────────── [✕] ─ │
│                                                                  │
│  Action Key              Finding Label                           │
│  [auscultation_cardiac]  [S3 Gallop                         ]   │
│                                                                  │
│  Patient Response (what they say during the exam)                │
│  [A little cold, doc.                                       ]   │
│                                                                  │
│  Teaching Note                                                   │
│  [S3 gallop indicates ventricular dysfunction / volume      ]   │
│  [overload — high yield finding.                             ]   │
│                                                                  │
│  Video Asset                         Audio Asset                 │
│  ┌──────────────────────────┐       ┌──────────────────────────┐│
│  │ cardiac-auscultation-    │       │ cardiac-audio-s3-gallop  ││
│  │ s3-gallop-video          │       │                          ││
│  │ [▶ Preview] [Change]     │       │ [▶ Preview] [Change]     ││
│  └──────────────────────────┘       └──────────────────────────┘│
│                                                                  │
│  ── Exam: pulmonary ───────────────────────────────────── [✕] ─ │
│  ...                                                             │
│                                                                  │
│  [+ Add Exam Finding]                                            │
│                                                                  │
│  ── Asset Picker Modal ──────────────────── (opens on [Change]) │
│  │ Filter: [cardiac ▾] [auscultation ▾] [video ▾]             │ │
│  │ ┌──────────────────────────────────────┐                    │ │
│  │ │ cardiac-auscultation-s3-gallop-video │                    │ │
│  │ │ S3 Gallop · 8.3 MB · video/mp4      │                    │ │
│  │ │ [▶ Preview]              [Select]    │                    │ │
│  │ └──────────────────────────────────────┘                    │ │
│  │ [Upload New Asset]                                          │ │
│  └──────────────────────────────────────────────────────────────┘│
│                                                                  │
│                               [← Back]  [Next: Diagnosis →]     │
└──────────────────────────────────────────────────────────────────┘
```

#### Section 5 — Diagnosis

```
┌──────────────────────────────────────────────────────────────────┐
│  Step 5 of 7: Diagnosis                                          │
│                                                                  │
│  Primary Diagnosis                                               │
│  [Acute Coronary Syndrome (NSTEMI)                          ]   │
│                                                                  │
│  Differential Diagnoses                                  [+]    │
│  [Unstable Angina                                       ] [✕]  │
│  [GERD                                                  ] [✕]  │
│  [Pulmonary Embolism                                    ] [✕]  │
│  [Aortic Dissection                                     ] [✕]  │
│                                                                  │
│  [+ Add Differential]                                            │
│                                                                  │
│  Common Student Errors                                   [+]    │
│  [Fails to ask about exertional symptoms                ] [✕]  │
│  [Does not elicit family history of cardiac disease      ] [✕]  │
│  [Skips pulmonary auscultation                          ] [✕]  │
│  [Uses leading questions in HPI                         ] [✕]  │
│                                                                  │
│  [+ Add Common Error]                                            │
│                                                                  │
│                               [← Back]  [Next: Rubric →]        │
└──────────────────────────────────────────────────────────────────┘
```

#### Section 6 — Competency Rubric

Interactive weight editor with live total calculation and auto-normalize button.

```
┌──────────────────────────────────────────────────────────────────┐
│  Step 6 of 7: Competency Rubric                                  │
│                                                                  │
│  Define the domains students will be evaluated on.               │
│  Weights must sum to 1.0.  Current total: 1.00 ✓                │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ Domain ID: [rapport           ]  Weight: [0.15] ■■■░░░   │  │
│  │ Label: [Establishing Rapport                          ]   │  │
│  │ Criteria:                                                 │  │
│  │ [Student introduces themselves, confirms patient          │  │
│  │  identity, expresses empathy                          ]   │  │
│  │                                                    [✕]    │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ Domain ID: [chief_complaint   ]  Weight: [0.10] ■■░░░░   │  │
│  │ ...                                                       │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ... (all domains) ...                                           │
│                                                                  │
│  [+ Add Domain]                          [Auto-Normalize Weights]│
│                                                                  │
│                               [← Back]  [Next: Settings →]      │
└──────────────────────────────────────────────────────────────────┘
```

#### Section 7 — Case Settings & Metadata

```
┌──────────────────────────────────────────────────────────────────┐
│  Step 7 of 7: Case Settings                                      │
│                                                                  │
│  Case Title                                                      │
│  [Mr. Johnson — Chest Pain                                  ]   │
│                                                                  │
│  Case ID (auto-generated, editable)                              │
│  [chest-pain-johnson                                        ]   │
│                                                                  │
│  Difficulty           Target Year      Est. Minutes              │
│  [Intermediate ▾]     [MS2 ▾]          [12        ]             │
│                                                                  │
│  Specialty                    Category                           │
│  [Cardiology ▾]              [History Taking ▾]                 │
│                                                                  │
│  Tags                                                    [+]    │
│  [cardiology] [✕]  [history-taking] [✕]  [chest-pain] [✕]     │
│                                                                  │
│  ── Validation Summary ────────────────────────────────────────  │
│  ✓ Patient identity complete                                    │
│  ✓ Chief complaint & HPI defined                                │
│  ✓ 2 hidden facts with release conditions                       │
│  ✓ Medical/social/family history complete                       │
│  ✓ 2 physical exam findings with assets                         │
│  ✓ Primary diagnosis + 4 differentials                          │
│  ✓ 7 rubric domains, weights sum to 1.00                       │
│  ✓ 4 common errors defined                                      │
│                                                                  │
│  [Preview Case]  [Save as Draft]  [Submit for Review]            │
└──────────────────────────────────────────────────────────────────┘
```

### 6.6 Case Preview (`/dev/preview/:caseId`)

Read-only view showing the complete case with two special tabs:

```
┌──────────────────────────────────────────────────────────────────┐
│  ← Back to Cases                                                 │
│                                                                  │
│  Mr. Johnson — Chest Pain                     Status: draft      │
│                                                                  │
│  [Overview] [Patient AI Prompt] [Evaluator Prompt] [Raw JSON]    │
│                                                                  │
│  ── Overview Tab ──────────────────────────────────────────────  │
│  (renders all case data in a clean read-only card layout)        │
│                                                                  │
│  ── Patient AI Prompt Tab ─────────────────────────────────────  │
│  Shows the exact system prompt that will be sent to Claude,      │
│  rendered from buildPatientSystemPrompt(caseDoc, 0).             │
│  Educator can see exactly what the AI will "know."               │
│                                                                  │
│  ── Evaluator Prompt Tab ──────────────────────────────────────  │
│  Shows the exact evaluator system prompt with rubric,            │
│  expected findings, and scoring instructions.                    │
│                                                                  │
│  ── Raw JSON Tab ──────────────────────────────────────────────  │
│  Syntax-highlighted JSON of the full case document.              │
│                                                                  │
│  [Edit Case]  [Duplicate]  [Export JSON]  [Publish]              │
└──────────────────────────────────────────────────────────────────┘
```

### 6.7 Asset Library Browser (`/dev/assets`)

```
┌──────────────────────────────────────────────────────────────────┐
│  ← Back to Cases                    Asset Library                │
├──────────────────────────────────────────────────────────────────┤
│  [Search assets...]                                              │
│  Filters: [Body System ▾] [Type ▾] [Exam Type ▾]               │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ CARDIAC (2 assets)                                        │  │
│  ├────────────────────────────────────────────────────────────┤  │
│  │ 🎬 cardiac-auscultation-s3-gallop-video                   │  │
│  │    S3 Gallop · video/mp4 · 8.3 MB                        │  │
│  │    [▶ Preview]  [Info]  [Delete]                          │  │
│  │                                                            │  │
│  │ 🔊 cardiac-audio-s3-gallop                                │  │
│  │    S3 Gallop · audio/mpeg · 250 KB                        │  │
│  │    [▶ Preview]  [Info]  [Delete]                          │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ PULMONARY (2 assets)                                      │  │
│  │ ...                                                        │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ── Upload New Asset ──────────────────────────────────────────  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  Drop file here or click to browse                         │  │
│  │                                                            │  │
│  │  Body System [cardiac ▾]  Exam Type [auscultation ▾]     │  │
│  │  Finding [                       ]                         │  │
│  │  Variant [pathological ▾]                                 │  │
│  │  Tags [                          ]                         │  │
│  │  Description [                                        ]   │  │
│  │                                           [Upload]         │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

---

## 7. State Management

### New Zustand Store: `useCaseEditorStore`

```js
{
  // Case data being edited
  caseData: { ...full case object },
  isDirty: false,

  // Stepper state
  currentStep: 0,           // 0-6
  stepValidation: {
    patient: { valid: false, errors: [] },
    presentation: { valid: false, errors: [] },
    history: { valid: false, errors: [] },
    physicalExam: { valid: false, errors: [] },
    diagnosis: { valid: false, errors: [] },
    rubric: { valid: false, errors: [] },
    settings: { valid: false, errors: [] },
  },

  // AI builder state
  aiConversation: [],        // { role, content }
  aiGenerating: false,

  // Lifecycle
  saving: false,
  lastSavedAt: null,

  // Actions
  setCaseField(path, value),   // e.g., setCaseField('patient.name', 'Robert')
  addListItem(path, item),     // e.g., addListItem('pmh.conditions', 'DM2')
  removeListItem(path, index),
  addHiddenFact(key, fact),
  removeHiddenFact(key),
  addExamFinding(key, exam),
  removeExamFinding(key),
  addRubricDomain(domain),
  removeRubricDomain(index),
  normalizeWeights(),          // Auto-normalize to sum 1.0
  validateStep(stepIndex),
  validateAll(),
  loadCase(caseData),
  resetEditor(),
}
```

---

## 8. New Dependencies Required

### Frontend

```json
{
  "react-hook-form": "^7.x",          // Form state & validation
  "react-dropzone": "^14.x",          // File drop zone for upload/template
  "@hookform/resolvers": "^3.x",      // Joi/Zod resolver for RHF
  "react-hot-toast": "^2.x"           // Toast notifications
}
```

### Backend

```json
{
  "multer": "^1.4.x",                 // Multipart file upload parsing
  "@google-cloud/storage": "^7.x"     // Firebase Storage / GCS uploads
}
```

---

## 9. File Structure — New Files

```
frontend/src/
├── components/
│   ├── CaseDev/
│   │   ├── CaseDevDashboard.jsx       # /dev — case library
│   │   ├── CreationModeSelector.jsx    # /dev/new — pick method
│   │   ├── TemplateUpload.jsx          # /dev/new/template
│   │   ├── AIGuidedBuilder.jsx         # /dev/new/ai
│   │   ├── CaseFormEditor.jsx          # /dev/new/form, /dev/edit/:id
│   │   ├── CasePreview.jsx             # /dev/preview/:id
│   │   ├── AssetLibrary.jsx            # /dev/assets
│   │   └── sections/
│   │       ├── PatientSection.jsx      # Step 1
│   │       ├── PresentationSection.jsx # Step 2
│   │       ├── HistorySection.jsx      # Step 3
│   │       ├── PhysicalExamSection.jsx # Step 4
│   │       ├── DiagnosisSection.jsx    # Step 5
│   │       ├── RubricSection.jsx       # Step 6
│   │       └── SettingsSection.jsx     # Step 7
│   ├── shared/
│   │   ├── EducatorGate.jsx            # Role guard
│   │   ├── AssetPicker.jsx             # Modal for picking assets
│   │   ├── StepperNav.jsx              # Step navigation bar
│   │   ├── ListEditor.jsx              # Reusable add/remove list
│   │   ├── FileDropZone.jsx            # Drag & drop file input
│   │   └── ValidationBadge.jsx         # ✓/✗/⚠ status indicator
│   └── ...existing components...
├── store/
│   ├── sessionStore.js                 # existing
│   └── caseEditorStore.js              # NEW
├── services/
│   ├── api.js                          # existing (extend with case CRUD)
│   └── caseDevApi.js                   # NEW — case management API calls
└── ...

backend/src/
├── routes/
│   ├── cases.js                        # EXTEND with POST, PUT, DELETE, status
│   ├── assets.js                       # NEW — asset upload/list/delete
│   ├── admin.js                        # NEW — role management
│   └── ...existing routes...
├── services/
│   ├── caseLoader.js                   # EXTEND with create, update, delete, status
│   ├── assetStorage.js                 # NEW — Firebase Storage operations
│   ├── caseGenerator.js                # NEW — AI case generation with Claude
│   └── ...existing services...
├── middleware/
│   └── requireRole.js                  # NEW — role-based access middleware
├── prompts/
│   ├── caseGeneratorSystem.js          # NEW — prompt for AI case builder
│   └── ...existing prompts...
└── schemas/
    ├── case.schema.js                  # EXTEND with lifecycle fields
    └── asset.schema.js                 # NEW — asset upload validation
```

---

## 10. AI Case Generator — Prompt Design

The AI case generator uses a detailed system prompt that constrains Claude to output valid case JSON:

```js
// backend/src/prompts/caseGeneratorSystem.js

function buildCaseGeneratorPrompt(options = {}) {
  return `You are a medical education case author for the OSPREY clinical simulation platform.

Your task: Generate a complete, clinically accurate patient simulation case from the educator's scenario description.

## OUTPUT FORMAT
You MUST respond with ONLY valid JSON matching this exact schema. No markdown, no explanation, no code fences.

## CASE SCHEMA
${JSON.stringify(CASE_SCHEMA_DEFINITION, null, 2)}

## AUTHORING GUIDELINES

### Patient Identity
- Give the patient a realistic name, age, occupation, and personality
- Health literacy should match the patient's demographic and education level
- Emotional profile should create meaningful rapport dynamics (e.g., stoic patients who open up, anxious patients who need reassurance)

### Hidden Facts (aim for ${options.numHiddenFacts || '2-4'})
- Each hidden fact must have a SPECIFIC release condition (not vague)
- Good: "Student asks specifically about prior similar episodes OR exertional symptoms"
- Bad: "Student asks the right questions"
- At least one fact should have a rapport-gated release quality
- Hidden facts are the core teaching mechanism — they reward good clinical questioning

### Physical Exam Findings (aim for ${options.numPhysicalExams || '2-3'})
- Findings must be clinically consistent with the primary diagnosis
- Use placeholder asset paths: "exam/video/PLACEHOLDER-[bodySystem]-[examType].mp4"
- Include a teaching note explaining the clinical significance
- Patient responses should be natural and in-character

### Competency Rubric
- Include 5-8 domains appropriate for the case
- Weights MUST sum to exactly 1.0
- Criteria should be specific and observable, not vague
- Include domains for: rapport, history-taking, relevant clinical skills

### Diagnosis
- Primary diagnosis must be definitive
- Include 3-5 realistic differentials that a student might consider
- Common errors should reflect actual mistakes for this case type

### Language
- Chief complaint and volunteered info must use PATIENT language, not medical terminology
- A patient says "chest tightness" not "substernal pressure"
- A patient says "high blood pressure" not "hypertension" (unless high health literacy)

### Common Errors (aim for 3-5)
- Specific, actionable mistakes students commonly make with this case type
- These are used by the evaluator to provide targeted feedback`;
}
```

### Refinement Prompt

```js
function buildCaseRefinerPrompt(currentCase, section, instruction) {
  return `You are editing an existing OSPREY clinical simulation case.

Current case:
${JSON.stringify(currentCase, null, 2)}

The educator wants to modify the "${section}" section:
"${instruction}"

Apply the requested change. Return the COMPLETE updated case JSON (all sections, not just the modified one).
Maintain clinical consistency — if you change a finding, ensure the rubric and common errors still make sense.
Output ONLY valid JSON.`;
}
```

---

## 11. Validation Pipeline

All three creation pathways run through the same validation before saving:

```js
function validateCase(caseData) {
  const results = { errors: [], warnings: [] };

  // 1. Joi schema validation
  const { error } = caseSchema.validate(caseData, { abortEarly: false });
  if (error) {
    results.errors.push(...error.details.map(d => ({
      path: d.path.join('.'),
      message: d.message,
    })));
  }

  // 2. Weight sum check
  const weightSum = caseData.competencyRubric?.domains?.reduce(
    (sum, d) => sum + d.weight, 0
  );
  if (Math.abs(weightSum - 1.0) > 0.001) {
    results.errors.push({
      path: 'competencyRubric.domains',
      message: `Weights sum to ${weightSum.toFixed(3)}, must equal 1.0`,
    });
  }

  // 3. Asset reference validation
  for (const [key, exam] of Object.entries(caseData.physicalExam || {})) {
    if (exam.videoAsset?.includes('PLACEHOLDER')) {
      results.warnings.push({
        path: `physicalExam.${key}.videoAsset`,
        message: 'Placeholder video asset — assign a real asset before publishing',
      });
    }
    if (exam.audioAsset?.includes('PLACEHOLDER')) {
      results.warnings.push({
        path: `physicalExam.${key}.audioAsset`,
        message: 'Placeholder audio asset — assign a real asset before publishing',
      });
    }
  }

  // 4. Hidden facts must have release conditions
  for (const [key, fact] of Object.entries(caseData.hpi?.hidden || {})) {
    if (!fact.releaseCondition || fact.releaseCondition.length < 10) {
      results.warnings.push({
        path: `hpi.hidden.${key}.releaseCondition`,
        message: 'Release condition is too vague — be specific about what the student must ask',
      });
    }
  }

  // 5. At least one hidden fact and one exam finding
  const hiddenCount = Object.keys(caseData.hpi?.hidden || {}).length;
  const examCount = Object.keys(caseData.physicalExam || {}).length;
  if (hiddenCount === 0) {
    results.warnings.push({
      path: 'hpi.hidden',
      message: 'No hidden facts — cases without hidden information have limited teaching value',
    });
  }
  if (examCount === 0) {
    results.warnings.push({
      path: 'physicalExam',
      message: 'No physical exam findings defined',
    });
  }

  // 6. Publish blockers
  results.canPublish = results.errors.length === 0 &&
    !results.warnings.some(w => w.path.includes('PLACEHOLDER'));

  return results;
}
```

---

## 12. Data Flow Diagrams

### Template Upload Flow

```
Educator drops .json file
     ↓
Browser reads file → JSON.parse
     ↓
POST /api/cases/validate (server-side Joi + custom checks)
     ↓
Display validation results (errors + warnings)
     ↓
Educator fixes issues or opens in Form Editor
     ↓
POST /api/cases (save as draft)
     ↓
Firestore cases/{caseId} with status: "draft"
```

### AI-Guided Builder Flow

```
Educator types scenario description
     ↓
POST /api/cases/ai/generate
     ↓
Backend builds caseGeneratorSystem prompt
     ↓
Claude generates complete case JSON
     ↓
Backend validates generated JSON (Joi)
     ↓
Return to frontend → display in live preview panel
     ↓
Educator requests refinements via chat
     ↓
POST /api/cases/ai/refine (with current case + section + instruction)
     ↓
Updated case returned → preview updates
     ↓
Educator satisfied → "Save as Draft" or "Open in Form Editor"
     ↓
POST /api/cases (save to Firestore)
```

### Form Editor Save Flow

```
Educator edits field → Zustand store updates → isDirty: true
     ↓
Auto-validate current step (client-side)
     ↓
Educator clicks "Save Draft"
     ↓
validateAll() — client-side
     ↓
PUT /api/cases/:caseId (full replace)
     ↓
Server validates (Joi + custom) → 200 or 400 with errors
     ↓
Update store: isDirty: false, lastSavedAt: now
```

### Publish Flow

```
Educator clicks "Submit for Review" or "Publish"
     ↓
PATCH /api/cases/:caseId/status { status: "review" | "published" }
     ↓
Server validates transition is allowed
     ↓
Server runs full validation — blocks if errors or placeholder assets
     ↓
Update Firestore: status, publishedAt, changelog entry
     ↓
Case appears in student CaseSelector (only published cases)
```

### Asset Upload Flow

```
Educator drops file in Asset Library or Asset Picker modal
     ↓
POST /api/assets/upload (multipart/form-data)
     ↓
multer receives file → validates type/size
     ↓
Upload to Firebase Storage: assets/{bodySystem}/{type}/{filename}
     ↓
Get download URL from Storage
     ↓
Write asset document to Firestore assets collection
     ↓
Also sync to local manifest (optional, for CLI compatibility)
     ↓
Return asset metadata to frontend
     ↓
Asset available in Asset Picker for case authoring
```

---

## 13. Security Considerations

- All `/api/cases` mutation endpoints (POST, PUT, PATCH, DELETE) require `educator` or `admin` role
- All `/api/assets` endpoints require `educator` or `admin` role
- `GET /api/cases` for students filters to `status: "published"` only
- `GET /api/cases` for educators returns all statuses
- Asset uploads validated: max 50MB per file, allowed MIME types only
- Case JSON upload validated: max 1MB, must parse as valid JSON
- AI generation rate-limited to prevent abuse (e.g., 10 generations per educator per hour)
- No raw Firestore access from frontend — all through authenticated API

---

## 14. Implementation Order

### Phase 1 — Foundation (backend CRUD + RBAC)
1. `requireRole.js` middleware
2. Extend `caseLoader.js` with create, update, delete, status transitions
3. Extend `cases.js` routes with POST, PUT, PATCH, DELETE
4. Extend `case.schema.js` with lifecycle fields + weight-sum validation
5. `POST /api/cases/validate` endpoint
6. Add `role` custom claim to Firebase Auth (seed educator for dev)

### Phase 2 — Form Editor
7. `useCaseEditorStore.js`
8. `CaseFormEditor.jsx` with `StepperNav`
9. All 7 section components
10. `CaseDevDashboard.jsx` with case listing
11. `CreationModeSelector.jsx`
12. Frontend routing under `/dev/*`
13. `EducatorGate.jsx`

### Phase 3 — Template Upload
14. `FileDropZone.jsx`
15. `TemplateUpload.jsx` with validation display
16. Downloadable blank template + example

### Phase 4 — AI-Guided Builder
17. `caseGeneratorSystem.js` prompt
18. `caseGenerator.js` service (generate + refine)
19. `/api/cases/ai/generate` and `/api/cases/ai/refine` endpoints
20. `AIGuidedBuilder.jsx` with chat + live preview

### Phase 5 — Asset Management
21. `assetStorage.js` service (Firebase Storage)
22. `assets.js` routes with multer
23. `AssetLibrary.jsx` browser page
24. `AssetPicker.jsx` modal (used in PhysicalExamSection)
25. Upload integration in both Asset Library and inline in form

### Phase 6 — Case Preview & Polish
26. `CasePreview.jsx` with prompt preview tabs
27. Backend endpoint to render prompts from case data
28. Export/duplicate/archive functionality
29. Toast notifications for save/publish/error states
