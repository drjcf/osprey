# OSPREY Content Studio — Module Specification

> A recreatable specification of the Content Studio module: the educator-facing content authoring, management, and publishing system for OSPREY clinical simulation cases. This document contains enough detail to rebuild the entire module from scratch and integrate it into the existing OSPREY platform.

**Version**: 1.1.0 | **Parent Project**: OSPREY (EdAI Systems, Inc.)

---

## Table of Contents

1. [Module Overview](#1-module-overview)
2. [Database Architecture — suitedemo Integration](#2-database-architecture--suitedemo-integration)
3. [Architecture & Integration Points](#3-architecture--integration-points)
4. [Content Data Model](#4-content-data-model)
5. [EdAI Source Connector](#5-edai-source-connector)
6. [AI Generation Engine](#6-ai-generation-engine)
7. [Validation Engine](#7-validation-engine)
8. [Asset Management System](#8-asset-management-system)
9. [Publishing Pipeline](#9-publishing-pipeline)
10. [Content Library & Discovery](#10-content-library--discovery)
11. [Import / Export & Portability](#11-import--export--portability)
12. [API Surface](#12-api-surface)
13. [Frontend Components](#13-frontend-components)
14. [Role-Based Access Control](#14-role-based-access-control)
15. [Analytics & Reporting](#15-analytics--reporting)
16. [Testing Strategy](#16-testing-strategy)
17. [Build Sequence](#17-build-sequence)

---

## 1. Module Overview

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         CONTENT STUDIO MODULE                            │
│                                                                          │
│  Inputs:                          Outputs:                               │
│  ┌──────────────┐                 ┌───────────────────────────────────┐  │
│  │ Educator      │                 │ Published cases (Firestore)       │  │
│  │ descriptions  │─────┐           │ Validated exam assets (GCS)       │  │
│  │ JSON uploads  │     │           │ AI prompts (patient + evaluator)  │  │
│  │ Existing cases│     │           │ Rubric scorecards                 │  │
│  └──────────────┘     │           │ Export bundles (.json / .zip)     │  │
│                        ▼           └───────────────────────────────────┘  │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │                    THREE AUTHORING PATHWAYS                          │  │
│  │                                                                     │  │
│  │  ┌─────────────┐   ┌──────────────────┐   ┌─────────────────────┐  │  │
│  │  │ 1. Template  │   │ 2. AI-Guided     │   │ 3. Form Editor      │  │  │
│  │  │    Upload    │   │    Builder        │   │                     │  │  │
│  │  │             │   │                  │   │  7-section stepper  │  │  │
│  │  │  Drop JSON  │   │  Scenario → AI   │   │  with per-section   │  │  │
│  │  │  Validate   │   │  Draft → Review  │   │  validation + AI    │  │  │
│  │  │  Import     │   │  Refine → Edit   │   │  assist on each     │  │  │
│  │  └──────┬──────┘   └────────┬─────────┘   └──────────┬──────────┘  │  │
│  │         │                   │                         │              │  │
│  │         └───────────────────┼─────────────────────────┘              │  │
│  │                             ▼                                        │  │
│  │              ┌─────────────────────────────┐                        │  │
│  │              │  Unified Validation Engine   │                        │  │
│  │              │  Schema + Clinical + Assets  │                        │  │
│  │              └──────────────┬───────────────┘                        │  │
│  │                             ▼                                        │  │
│  │              ┌─────────────────────────────┐                        │  │
│  │              │  Preview & Test Simulation   │                        │  │
│  │              │  Patient AI dry-run          │                        │  │
│  │              │  Prompt render preview       │                        │  │
│  │              └──────────────┬───────────────┘                        │  │
│  │                             ▼                                        │  │
│  │              ┌─────────────────────────────┐                        │  │
│  │              │  Publishing Pipeline         │                        │  │
│  │              │  draft → review → published  │                        │  │
│  │              └─────────────────────────────┘                        │  │
│  └─────────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
```

### Design Principles

- **Three pathways, one schema** — Template upload, AI builder, and form editor all converge on the same validated `Case` document
- **AI-augmented, human-owned** — AI generates and suggests; educators approve, refine, and publish
- **Validate early, validate often** — Every edit triggers incremental validation; publish requires zero errors
- **Asset-aware** — Physical exam assets (video/audio) are first-class citizens with their own lifecycle
- **Portable** — Cases can be exported as self-contained bundles and imported into other OSPREY instances
- **Non-destructive** — All edits are versioned; published cases can be archived but not deleted

---

## 2. Database Architecture — suitedemo Integration

### 2.1 Shared Firebase Project

Both OSPREY and EdAI Suite share the same Firebase project: **`cosknow`**. EdAI Suite stores all its data in a **named Firestore database** called **`suitedemo`**. OSPREY currently uses the `(default)` database.

**This module migrates OSPREY to the `suitedemo` database**, unifying all EdAI platform data in a single database instance. This enables direct access to edai-suite's content sources (articles, content library, study materials) for source-backed case generation.

```
Firebase Project: cosknow
│
├── (default) database          ← OSPREY currently lives here (MIGRATE AWAY)
│   ├── cases/
│   ├── sessions/
│   ├── users/
│   └── assets/
│
└── suitedemo database          ← EdAI Suite lives here (OSPREY MOVES HERE)
    │
    │  ── EdAI Suite collections (read-only for OSPREY) ──────────
    ├── edai-articles/           Articles indexed by topic/subtopic
    ├── content_library/         Uploaded docs (PDFs, text, media)
    ├── content_chunks/          Chunked + embedded text for RAG
    ├── processing_jobs/         Async content processing status
    ├── study_materials/         Flashcards, notes, case summaries
    ├── mcq_sets/                Question banks
    │   └── mcq_questions/       Individual questions (subcollection)
    ├── lms_courses/             Curriculum structure
    │   └── lms_lessons/         Lesson content (subcollection)
    ├── lms_curricula/           Curriculum bundles
    ├── prep_packages/           Exam prep packages by board/domain
    │
    │  ── OSPREY collections (read-write) ────────────────────────
    ├── osprey_cases/            Clinical simulation cases
    ├── osprey_sessions/         Student simulation sessions
    ├── osprey_assets/           Physical exam media assets
    │
    │  ── Shared collections ─────────────────────────────────────
    └── users/                   Shared user accounts + roles
```

### 2.2 Collection Namespacing

To avoid collisions with existing edai-suite collections, OSPREY collections are prefixed with `osprey_`:

| Current Collection | New Collection | Migration |
|---|---|---|
| `cases` | `osprey_cases` | Rename + copy documents |
| `sessions` | `osprey_sessions` | Rename + copy documents |
| `assets` | `osprey_assets` | Rename + copy documents |
| `users` | `users` | **Shared** — no change, already common |

### 2.3 Backend Firestore Initialization

**Current** (OSPREY uses default database):
```javascript
// backend/src/index.js — current
admin.initializeApp({ projectId });
// All services call: admin.firestore() → default database
```

**New** (OSPREY targets suitedemo):
```javascript
// backend/src/index.js — updated
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const app = initializeApp({ projectId });
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'suitedemo';

// Primary database — all OSPREY read/write operations
const db = getFirestore(app, DATABASE_ID);

// Export for use by all services
module.exports.db = db;
```

**Service migration pattern** — every service file changes from:
```javascript
// OLD
const admin = require('firebase-admin');
function getDb() { return admin.firestore(); }
```
to:
```javascript
// NEW
const { db } = require('../db');
// Use `db` directly — already pointed at suitedemo
```

New shared module `backend/src/db.js`:
```javascript
const { getFirestore } = require('firebase-admin/firestore');
const admin = require('firebase-admin');

const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'suitedemo';

/**
 * Returns the Firestore instance for the suitedemo database.
 * All OSPREY and EdAI Suite data lives here.
 */
function getDb() {
  return getFirestore(admin.app(), DATABASE_ID);
}

module.exports = { getDb, DATABASE_ID };
```

### 2.4 Frontend Firestore Initialization

**Current** (OSPREY frontend has no Firestore — only Auth):
```javascript
// frontend/src/services/firebase.js — current
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
// No Firestore import
```

**New** (add Firestore client pointed at suitedemo):
```javascript
// frontend/src/services/firebase.js — updated
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics } from 'firebase/analytics';

const firebaseConfig = { /* existing config */ };
const DATABASE_ID = import.meta.env.VITE_FIREBASE_DATABASE_ID || 'suitedemo';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app, DATABASE_ID);
const analytics = getAnalytics(app);

export { app, auth, db, analytics, DATABASE_ID };
```

The frontend Firestore client is used for real-time listeners on case editor state and for browsing the EdAI content library. All write operations still go through the backend API.

### 2.5 Environment Variables

Add to both backend and frontend:

| Variable | Location | Default | Purpose |
|---|---|---|---|
| `FIRESTORE_DATABASE_ID` | Backend `.env` | `suitedemo` | Named Firestore database |
| `VITE_FIREBASE_DATABASE_ID` | Frontend `.env` | `suitedemo` | Named Firestore database (client) |

### 2.6 Migration Script

A one-time migration script moves existing OSPREY data from `(default)` to `suitedemo`:

```javascript
// scripts/migrate-to-suitedemo.js
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const app = initializeApp({ projectId: 'cosknow' });
const defaultDb = getFirestore(app);                    // (default)
const suiteDb = getFirestore(app, 'suitedemo');         // target

const COLLECTIONS = [
  { from: 'cases',    to: 'osprey_cases' },
  { from: 'sessions', to: 'osprey_sessions' },
  { from: 'assets',   to: 'osprey_assets' },
  // users/ is already shared — no migration needed
];

async function migrate() {
  for (const { from, to } of COLLECTIONS) {
    const snapshot = await defaultDb.collection(from).get();
    const batch = suiteDb.batch();
    let count = 0;

    for (const doc of snapshot.docs) {
      batch.set(suiteDb.collection(to).doc(doc.id), doc.data());
      count++;
      if (count % 400 === 0) {
        await batch.commit();
        batch = suiteDb.batch();
      }
    }
    await batch.commit();
    console.log(`Migrated ${count} docs: ${from} → ${to}`);
  }
}

migrate().catch(console.error);
```

### 2.7 EdAI Suite Collections Available to OSPREY (Read-Only)

| Collection | Schema | Case Creation Value |
|---|---|---|
| **`edai-articles`** | `{ citation, year, text, og, mainTopic, subTopic, classic, free, pdf, contentItemId, userId }` | Clinical reference material — topic-filtered articles for grounding AI case generation in real literature |
| **`content_library`** | `{ filename, originalName, mimeType, storagePath, status, downloadUrl, tags, title, description, moduleAssociations, chunkCount }` | Uploaded institutional documents (textbooks, guidelines, lecture notes) |
| **`content_chunks`** | `{ contentId, chunkIndex, text, embedding[], metadata: { page, section } }` | Pre-embedded text chunks for semantic search / RAG retrieval |
| **`study_materials`** | `{ packageId, type, domainId, createdAt }` | Existing study content organized by exam domain |
| **`mcq_sets` → `mcq_questions`** | MCQ bank with answers, explanations, domain tags | Competency criteria extraction, common error identification |
| **`lms_courses` → `lms_lessons`** | Structured curriculum with learning objectives | Learning objective alignment, prerequisite mapping |
| **`prep_packages`** | `{ name, boardId, examType, domains, contentSourceIds, access, status }` | Specialty and difficulty calibration |

---

## 3. Architecture & Integration Points

### Where This Module Lives

```
osprey/
├── backend/src/
│   ├── db.js                        ← NEW: shared Firestore instance (suitedemo)
│   ├── routes/cases.js              ← Module API routes (exists, extend)
│   ├── routes/assets.js             ← Asset upload/management (exists, extend)
│   ├── routes/sources.js            ← NEW: EdAI source browsing + search API
│   ├── services/caseLoader.js       ← Firestore CRUD (exists, migrate to osprey_cases)
│   ├── services/caseGenerator.js    ← AI generation (exists, extend with RAG)
│   ├── services/assetStorage.js     ← GCS asset operations (exists, migrate to osprey_assets)
│   ├── services/sourceConnector.js  ← NEW: reads edai-articles, content_chunks, etc.
│   ├── services/contentAnalyzer.js  ← NEW: clinical consistency checking
│   ├── services/caseBundler.js      ← NEW: import/export bundling
│   ├── services/caseAnalytics.js    ← NEW: usage analytics aggregation
│   ├── prompts/caseGeneratorSystem.js  ← AI prompts (exists, extend with RAG context)
│   ├── prompts/clinicalReviewSystem.js ← NEW: AI clinical review prompts
│   └── schemas/case.schema.js       ← Joi validation (exists, extend)
│
├── frontend/src/
│   ├── components/CaseDev/          ← Case developer UI (exists, extend)
│   │   ├── CaseDevDashboard.jsx     ← Library view (exists, extend)
│   │   ├── CaseFormEditor.jsx       ← Form editor (exists, extend)
│   │   ├── AIGuidedBuilder.jsx      ← AI builder (exists, extend)
│   │   ├── CasePreview.jsx          ← NEW: prompt preview + dry-run
│   │   ├── CaseBundleManager.jsx    ← NEW: import/export UI
│   │   ├── CaseAnalytics.jsx        ← NEW: per-case performance data
│   │   ├── AssetLibrary.jsx         ← NEW: centralized asset browser
│   │   └── sections/               ← Form sections (exist, extend)
│   ├── store/caseEditorStore.js     ← Zustand store (exists, extend)
│   └── services/caseDevApi.js       ← API client (exists, extend)
│
├── cases/                           ← Seed case JSON files (exists)
├── frontend/public/templates/       ← Blank + example templates (exists)
└── docs/
    └── CONTENT_STUDIO_SPECIFICATION.md  ← This document
```

### Integration with Existing Systems

| System | Integration Point | Direction |
|--------|-------------------|-----------|
| **Patient AI** | Content Studio produces case documents that `patientSystem.js` consumes to build system prompts | Studio → Patient AI |
| **Evaluator AI** | Content Studio produces rubrics that `evaluatorSystem.js` consumes for scoring | Studio → Evaluator AI |
| **Session Manager** | Published cases appear in `CaseSelector`; sessions reference `caseId` | Studio → Sessions |
| **Firebase Auth** | Educator/admin role gates access to Content Studio routes | Auth → Studio |
| **GCS Storage** | Exam assets uploaded via Studio are stored in GCS and referenced by case documents | Studio ↔ GCS |
| **Firestore (suitedemo)** | `osprey_cases` collection is the persistence layer; shared database with edai-suite | Studio ↔ Firestore |
| **EdAI Articles** | `edai-articles` collection provides clinical reference material for RAG-powered case generation | EdAI → Studio (read-only) |
| **EdAI Content Library** | `content_library` + `content_chunks` provide institutional documents with pre-computed embeddings for semantic search | EdAI → Studio (read-only) |
| **EdAI Study Materials** | `study_materials` provide existing clinical content organized by exam domain | EdAI → Studio (read-only) |
| **EdAI MCQ Bank** | `mcq_sets` → `mcq_questions` provide competency criteria and common error patterns | EdAI → Studio (read-only) |
| **EdAI LMS** | `lms_courses` → `lms_lessons` provide learning objectives for curriculum alignment | EdAI → Studio (read-only) |

---

## 4. Content Data Model

### 4.1 Case Document Schema (Complete)

The canonical case document stored in Firestore `cases/{caseId}`:

```javascript
{
  // ─── Identity ──────────────────────────────────────────
  caseId: string,        // URL-friendly slug, e.g. "chest-pain-johnson"
  version: string,       // Semver, e.g. "1.2.0"

  // ─── Lifecycle (managed by Content Studio) ─────────────
  status: "draft" | "review" | "published" | "archived",
  createdBy: string,     // Firebase UID of creating educator
  createdAt: Timestamp,
  updatedAt: Timestamp,
  publishedAt: Timestamp | null,
  archivedAt: Timestamp | null,
  changelog: [
    {
      version: string,
      date: string,       // ISO 8601
      author: string,     // Firebase UID
      notes: string
    }
  ],

  // ─── Metadata ──────────────────────────────────────────
  metadata: {
    title: string,                          // "Mr. Johnson — Chest Pain"
    difficulty: "beginner" | "intermediate" | "advanced",
    estimatedMinutes: number,               // Typical encounter length
    targetYear: string,                     // "MS1", "MS2", "MS3", "MS4", "PGY1"
    tags: string[],                         // ["chest-pain", "cardiac", "history-taking"]
    specialty: string,                      // "cardiology", "emergency-medicine", etc.
    category: string,                       // "history-taking", "physical-exam", "differential-dx"
    institution: string,                    // Optional, for multi-institution deployments
    learningObjectives: string[],           // NEW: explicit educational goals
    prerequisites: string[],               // NEW: suggested prior cases or knowledge
  },

  // ─── Patient Identity ──────────────────────────────────
  patient: {
    name: string,                           // Full realistic name
    age: number,                            // Integer
    gender: string,                         // "male", "female", "non-binary", etc.
    occupation: string,                     // Specific, personality-building
    healthLiteracy: "low" | "moderate" | "high",
    emotionalProfile: {
      baseline: string,                     // "stoic, minimizing"
      painLevel: number,                    // 0-10
      anxietyLevel: number,                 // 0-10
      rapportResponse: string               // How they change as rapport builds
    },
    heygenAvatarId: string,                 // HeyGen avatar UUID
    voiceId: string,                        // NEW: HeyGen voice UUID (optional override)
    pronouns: string,                       // NEW: "he/him", "she/her", "they/them"
    appearance: string,                     // NEW: brief description for avatar matching
  },

  // ─── Clinical Content ──────────────────────────────────
  chiefComplaint: string,                   // PATIENT language, not medical

  hpi: {
    volunteered: string,                    // What patient says unprompted
    hidden: {
      [factKey: string]: {                  // camelCase key, e.g. "exertionalSymptoms"
        fact: string,                       // The hidden information
        releaseCondition: string,           // SPECIFIC trigger for release
        releaseQuality: string,             // Optional rapport gate, e.g. "rapport >= 2"
        clinicalSignificance: string,       // NEW: why this matters diagnostically
        difficulty: "easy" | "moderate" | "hard"  // NEW: how hard to elicit
      }
    }
  },

  pmh: {
    conditions: string[],
    medications: string[],                  // Include dosage and adherence notes
    allergies: string,
    surgeries: string,
    hospitalizations: string,              // NEW
  },

  socialHistory: {
    smoking: string,
    alcohol: string,
    exercise: string,
    drugs: string,                         // NEW
    sexual: string,                        // NEW: relevant for many cases
    living: string,                        // NEW: living situation
    support: string,                       // NEW: social support system
  },

  familyHistory: {
    facts: string
  },

  reviewOfSystems: {                       // NEW: structured ROS
    relevant: {
      [system: string]: string             // e.g. { "cardiovascular": "denies palpitations..." }
    },
    pertinentNegatives: string[]           // Key negatives the student should elicit
  },

  // ─── Physical Exam ─────────────────────────────────────
  physicalExam: {
    [examKey: string]: {                   // e.g. "cardiac", "pulmonary"
      action: string,                      // e.g. "auscultation_cardiac"
      videoAsset: string,                  // Path to video file
      audioAsset: string,                  // Path to audio file
      assetRef: {                          // GCS asset IDs (for cloud-stored assets)
        video: string,
        audio: string,
        image: string
      },
      findingLabel: string,               // "S3 Gallop"
      patientResponse: string,            // What patient says during exam
      teachingNote: string,               // Clinical significance
      normalVariant: boolean,             // NEW: is this a normal or abnormal finding?
      bodySystem: string                  // NEW: "cardiac", "pulmonary", "abdominal", etc.
    }
  },

  // ─── Diagnosis ─────────────────────────────────────────
  diagnosis: {
    primary: string,                       // Definitive diagnosis
    differential: string[],               // 3-5 realistic alternatives
    keyDistinguishers: {                   // NEW: what differentiates primary from each DDx
      [diagnosis: string]: string
    },
    workup: string[],                     // NEW: expected next steps (labs, imaging, consults)
  },

  // ─── Assessment Rubric ─────────────────────────────────
  competencyRubric: {
    domains: [
      {
        id: string,                        // snake_case, e.g. "rapport"
        label: string,                     // "Establishing Rapport"
        weight: number,                    // 0-1, ALL MUST SUM TO 1.0
        criteria: string,                  // Specific, observable criteria
        exemplars: {                       // NEW: scoring anchor examples
          excellent: string,               // What 90-100 looks like
          adequate: string,                // What 70-89 looks like
          insufficient: string             // What below 50 looks like
        }
      }
    ]
  },

  commonErrors: string[],                 // 3-5 specific student mistakes

  // ─── Optional Follow-Up Visit ──────────────────────────
  followUp: {                             // Entire block optional
    timeElapsed: string,                  // "48 hours"
    scenarioUpdate: string,
    newChiefComplaint: string,
    newEmotionalBaseline: string,
    newPainLevel: number,                 // 0-10
    newAnxietyLevel: number,              // 0-10

    labResults: {
      [labName: string]: {
        value: string,
        flag: "NORMAL" | "HIGH" | "LOW" | "CRITICAL",
        releaseCondition: string
      }
    },

    imagingResults: {
      [imagingName: string]: {
        finding: string,
        releaseCondition: string
      }
    },

    additionalHidden: {                   // Same schema as hpi.hidden
      [factKey: string]: {
        fact: string,
        releaseCondition: string,
        releaseQuality: string
      }
    },

    followUpRubric: {                     // Separate rubric for follow-up
      domains: [
        { id, label, weight, criteria, exemplars }
      ]
    }
  }
}
```

### 4.2 New Fields Rationale

| New Field | Location | Purpose |
|-----------|----------|---------|
| `learningObjectives` | metadata | Enables filtering by educational goal; displayed to educators in library |
| `prerequisites` | metadata | Helps educators sequence cases; enables "pathway" feature |
| `voiceId` | patient | Decouples voice from avatar, allowing voice customization |
| `pronouns` | patient | Inclusive design; injected into Patient AI prompts |
| `appearance` | patient | Helps match HeyGen avatar; documentation for future avatar selection |
| `clinicalSignificance` | hpi.hidden.* | Powers the Evaluator AI with richer feedback context |
| `difficulty` | hpi.hidden.* | Enables graduated scoring — missing an "easy" fact penalizes more |
| `hospitalizations` | pmh | Common history-taking element missing from v1 |
| `drugs`, `sexual`, `living`, `support` | socialHistory | Standard social history domains for comprehensive cases |
| `reviewOfSystems` | top-level | Structured ROS enables more precise evaluator scoring |
| `pertinentNegatives` | reviewOfSystems | Key "rule-out" questions the student should ask |
| `normalVariant` | physicalExam.* | Distinguishes normal vs abnormal findings for scoring |
| `bodySystem` | physicalExam.* | Enables filtering and grouping in asset picker |
| `keyDistinguishers` | diagnosis | Provides evaluator context for differential reasoning scoring |
| `workup` | diagnosis | Expected next steps for closure scoring |
| `exemplars` | competencyRubric.domains.* | Calibrates evaluator scoring with concrete examples |

### 4.3 Backward Compatibility

All new fields are **optional** (no `required()` in Joi). Existing cases (chest-pain-johnson, uti-martinez) continue to validate without modification. The extended schema is additive only.

### 4.4 Asset Document Schema

Stored in Firestore `assets/{assetId}`:

```javascript
{
  assetId: string,                      // Auto-generated UUID
  type: "video" | "audio" | "image",
  bodySystem: string,                   // "cardiac", "pulmonary", "abdominal", etc.
  examType: string,                     // "auscultation", "palpation", "inspection", etc.
  fileName: string,                     // Original file name
  gcsPath: string,                      // GCS bucket path
  mimeType: string,                     // "video/mp4", "audio/mp3", etc.
  durationMs: number,                   // Media duration in milliseconds
  fileSizeBytes: number,
  description: string,                  // Human-readable description of the finding
  tags: string[],                       // ["s3-gallop", "cardiac", "abnormal"]
  uploadedBy: string,                   // Firebase UID
  uploadedAt: Timestamp,
  usedInCases: string[],               // Array of caseIds referencing this asset
  status: "processing" | "ready" | "error",
}
```

### 4.5 Case Bundle Schema (Export Format)

Self-contained JSON for portability:

```javascript
{
  bundleVersion: "1.0.0",
  exportedAt: string,                   // ISO 8601
  exportedBy: string,                   // Display name or UID
  exportedFrom: string,                 // Institution or instance identifier
  case: { /* Full case document */ },
  assets: [                             // Inline or referenced
    {
      assetId: string,
      type: string,
      bodySystem: string,
      fileName: string,
      data: string,                     // Base64-encoded (for .json bundle) or null (for .zip)
      relativePath: string              // Path within .zip bundle
    }
  ],
  templates: {                          // Pre-rendered prompts for review
    patientSystemPrompt: string,
    evaluatorSystemPrompt: string
  }
}
```

---

## 5. EdAI Source Connector

The Source Connector is a **read-only** bridge between OSPREY's Content Studio and the existing EdAI Suite content stored in the shared `suitedemo` database. It enables educators to ground case generation in institutional source material rather than relying solely on AI knowledge.

### 5.1 Source Connector Service

New file: `backend/src/services/sourceConnector.js`

```javascript
const { getDb } = require('../db');

// EdAI Suite collection names (read-only for OSPREY)
const ARTICLES = 'edai-articles';
const CONTENT_LIBRARY = 'content_library';
const CONTENT_CHUNKS = 'content_chunks';
const STUDY_MATERIALS = 'study_materials';
const MCQ_SETS = 'mcq_sets';
const LMS_COURSES = 'lms_courses';

/**
 * Search edai-articles by topic and/or keyword.
 * Used to find clinical reference material for case generation.
 *
 * @param {Object} opts
 * @param {string} [opts.mainTopic]   - e.g., "cardiology"
 * @param {string} [opts.subTopic]    - e.g., "acute coronary syndrome"
 * @param {boolean} [opts.classicOnly] - Only landmark articles
 * @param {number} [opts.limit]       - Max results (default 20)
 * @returns {Promise<Array<{id, citation, year, text, mainTopic, subTopic, classic}>>}
 */
async function searchArticles({ mainTopic, subTopic, classicOnly, limit = 20 } = {}) {
  const db = getDb();
  let q = db.collection(ARTICLES);
  if (mainTopic) q = q.where('mainTopic', '==', mainTopic);
  if (subTopic) q = q.where('subTopic', '==', subTopic);
  if (classicOnly) q = q.where('classic', '==', true);

  const snapshot = await q.limit(limit).get();
  return snapshot.docs.map(doc => ({
    id: doc.id,
    citation: doc.data().citation,
    year: doc.data().year,
    text: doc.data().text,
    mainTopic: doc.data().mainTopic,
    subTopic: doc.data().subTopic,
    classic: doc.data().classic,
  }));
}

async function getArticle(articleId) {
  const doc = await getDb().collection(ARTICLES).doc(articleId).get();
  if (!doc.exists) return null;
  return { id: doc.id, ...doc.data() };
}

/**
 * Search the content library (uploaded institutional documents).
 * Returns metadata — use getContentChunks() for text.
 */
async function searchContent({ tags, mimeType, status = 'ready', limit = 20 } = {}) {
  const db = getDb();
  let q = db.collection(CONTENT_LIBRARY).where('status', '==', status);
  if (mimeType) q = q.where('mimeType', '==', mimeType);

  const snapshot = await q.limit(limit).get();
  let results = snapshot.docs.map(doc => ({
    id: doc.id,
    title: doc.data().title,
    description: doc.data().description,
    tags: doc.data().tags || [],
    mimeType: doc.data().mimeType,
    chunkCount: doc.data().chunkCount,
    moduleAssociations: doc.data().moduleAssociations || [],
  }));

  if (tags?.length) {
    results = results.filter(r => tags.some(t => r.tags.includes(t)));
  }
  return results;
}

/**
 * Get pre-extracted text chunks for a content library item.
 * Chunks include optional embeddings for semantic search.
 */
async function getContentChunks(contentId, limit = 500) {
  const snapshot = await getDb()
    .collection(CONTENT_CHUNKS)
    .where('contentId', '==', contentId)
    .orderBy('chunkIndex')
    .limit(limit)
    .get();

  return snapshot.docs.map(doc => ({
    chunkIndex: doc.data().chunkIndex,
    text: doc.data().text,
    embedding: doc.data().embedding || null,
    metadata: doc.data().metadata,
  }));
}

/**
 * Semantic search across content_chunks using pre-computed embeddings.
 * Computes cosine similarity between query embedding and stored chunk embeddings.
 */
async function semanticSearch({ queryEmbedding, contentIds, limit = 10, minScore = 0.3 }) {
  const db = getDb();
  let q = db.collection(CONTENT_CHUNKS);
  if (contentIds?.length) {
    q = q.where('contentId', 'in', contentIds.slice(0, 30));
  }

  const snapshot = await q.limit(1000).get();
  const results = [];

  for (const doc of snapshot.docs) {
    const data = doc.data();
    if (!data.embedding?.length) continue;
    const score = cosineSimilarity(queryEmbedding, data.embedding);
    if (score >= minScore) {
      results.push({
        contentId: data.contentId,
        chunkIndex: data.chunkIndex,
        text: data.text,
        score,
        metadata: data.metadata,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Search MCQ questions for rubric and common error seeding.
 */
async function searchMCQs({ domain, limit = 20 } = {}) {
  const db = getDb();
  const setsSnapshot = await db.collection(MCQ_SETS).limit(50).get();
  const questions = [];

  for (const setDoc of setsSnapshot.docs) {
    const qSnapshot = await db.collection(MCQ_SETS)
      .doc(setDoc.id).collection('mcq_questions').limit(limit).get();
    for (const qDoc of qSnapshot.docs) {
      questions.push({ id: qDoc.id, setId: setDoc.id, ...qDoc.data() });
    }
    if (questions.length >= limit) break;
  }
  return questions.slice(0, limit);
}

/**
 * List published LMS courses for curriculum alignment.
 */
async function listCourses({ category, limit = 20 } = {}) {
  const db = getDb();
  let q = db.collection(LMS_COURSES).where('status', '==', 'published');
  if (category) q = q.where('category', '==', category);

  const snapshot = await q.limit(limit).get();
  return snapshot.docs.map(doc => ({
    id: doc.id,
    title: doc.data().title,
    description: doc.data().description,
    category: doc.data().category,
    tags: doc.data().tags || [],
    difficulty: doc.data().difficulty,
  }));
}

async function getCourseLessons(courseId) {
  const snapshot = await getDb()
    .collection(LMS_COURSES).doc(courseId)
    .collection('lms_lessons').orderBy('order').get();

  return snapshot.docs.map(doc => ({
    id: doc.id,
    title: doc.data().title,
    content: doc.data().content,
    objectives: doc.data().objectives || [],
  }));
}

/**
 * Aggregate context from multiple source types for case generation.
 * Main entry point used by the AI Generation Engine's RAG pipeline.
 */
async function gatherSourceContext({ specialty, topic, contentIds, queryEmbedding }) {
  const [articles, content, mcqs, courses] = await Promise.all([
    searchArticles({ mainTopic: specialty, subTopic: topic, limit: 5 }),
    contentIds?.length
      ? Promise.all(contentIds.map(id => getContentChunks(id, 10))).then(r => r.flat())
      : queryEmbedding
        ? semanticSearch({ queryEmbedding, limit: 10 })
        : Promise.resolve([]),
    searchMCQs({ domain: specialty, limit: 10 }),
    listCourses({ category: specialty, limit: 5 }),
  ]);

  return { articles, chunks: content, mcqs, courseObjectives: courses };
}

function cosineSimilarity(a, b) {
  if (a.length !== b.length) return 0;
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

module.exports = {
  searchArticles, getArticle, searchContent, getContentChunks,
  semanticSearch, searchMCQs, listCourses, getCourseLessons,
  gatherSourceContext,
};
```

### 5.2 Source Browsing API

New file: `backend/src/routes/sources.js`

All routes require `educator` or `admin` role. All are **read-only**.

```
GET  /api/sources/articles           → Search edai-articles (query: mainTopic, subTopic, classic, limit)
GET  /api/sources/articles/:id       → Get single article
GET  /api/sources/content            → Search content_library (query: tags, mimeType, limit)
GET  /api/sources/content/:id/chunks → Get text chunks for a content item
POST /api/sources/search             → Semantic search across content_chunks (body: { query, contentIds, limit })
GET  /api/sources/mcqs               → Search MCQ questions (query: domain, limit)
GET  /api/sources/courses            → List LMS courses (query: category, limit)
GET  /api/sources/courses/:id/lessons → Get course lessons + objectives
POST /api/sources/context            → Aggregate source context for generation (body: { specialty, topic, contentIds })
```

### 5.3 Source-Linked Case Fields

New optional fields in the case document for tracking provenance:

```javascript
{
  // ... existing case fields ...

  // NEW: Tracks which EdAI content informed this case
  sourceReferences: {
    articles: [
      {
        articleId: string,              // edai-articles doc ID
        citation: string,              // Denormalized for display
        mainTopic: string,
        relationship: "primary" | "supporting" | "differential"
      }
    ],
    contentItems: [
      {
        contentId: string,              // content_library doc ID
        title: string,                  // Denormalized
        relevantChunks: number[]        // Chunk indices that were referenced
      }
    ],
    courseAlignments: [
      {
        courseId: string,               // lms_courses doc ID
        title: string,
        lessonIds: string[]
      }
    ],
    mcqReferences: [
      {
        questionId: string,
        setId: string,
        usage: "rubric" | "common_error" | "differential"
      }
    ]
  }
}
```

### 5.4 Frontend Source Browser

New component within the Case Editor:

```
┌──────────────────────────────────────────────────────────────────┐
│ Source Material                                    [Attach to Case]│
│                                                                    │
│ [Articles] [Documents] [MCQs] [Courses]    Search: [___________]  │
│                                                                    │
│ ┌────────────────────────────────────────────────────────────────┐ │
│ │ ☐ Smith et al. (2023) "ACS Management Guidelines Update"      │ │
│ │   Cardiology > Acute Coronary Syndrome | Classic               │ │
│ │   "Initial troponin should be obtained within 60 min..."       │ │
│ │                                                                │ │
│ │ ☐ Harrison's Ch. 42 — Chest Pain Assessment                   │ │
│ │   PDF | 23 chunks | Tags: chest-pain, cardiac, emergency      │ │
│ │   "The evaluation of chest pain requires systematic..."        │ │
│ │                                                                │ │
│ │ ☐ MCQ: Which finding most strongly suggests NSTEMI?           │ │
│ │   Domain: Cardiology | 4 options | Explanation available       │ │
│ └────────────────────────────────────────────────────────────────┘ │
│                                                                    │
│ 3 selected                          [Use in AI Generation] [Link] │
└──────────────────────────────────────────────────────────────────┘
```

The "Use in AI Generation" button passes selected source material as RAG context to the AI Generation Engine, grounding case creation in institutional content.

---

## 6. AI Generation Engine

### 6.1 Generation Pipeline

```
Educator Input                   Source Retrieval (RAG)              AI Processing                    Output
─────────────────               ─────────────────────              ──────────────────               ──────────
Scenario description    →    gatherSourceContext()          →    buildCaseGeneratorPrompt()    →    Draft case JSON
+ difficulty                 ├─ edai-articles (by topic)         + source context injected          + validation result
+ target year                ├─ content_chunks (semantic)        Claude API (claude-sonnet-4)       + generation notes
+ focus domains              ├─ mcq_questions (by domain)                                          + source references
+ selected sources           └─ lms_courses (objectives)
+ constraints
```

### 6.2 Generation Modes

#### Full Case Generation (Existing — Enhanced)

**Trigger**: `POST /api/cases/ai/generate`

**Enhancements to existing `caseGenerator.js`**:

```javascript
// Extended generation parameters — now with source-backed RAG
async function generateCase({
  scenario,              // Required: clinical scenario description
  difficulty,            // "beginner" | "intermediate" | "advanced"
  targetYear,            // "MS1" through "PGY1"
  focusDomains,          // ["rapport", "history-taking", "physical-exam"]
  numHiddenFacts,        // Target hidden fact count (default 2-4)
  numPhysicalExams,      // Target exam finding count (default 2-3)
  // NEW parameters:
  learningObjectives,    // string[] — what student should learn
  specialty,             // Target specialty
  includeFollowUp,       // boolean — generate follow-up visit
  templateCaseId,        // string — use existing case as structural template
  clinicalConstraints,   // string — specific clinical requirements
  // NEW: EdAI source integration
  sourceArticleIds,      // string[] — specific edai-article IDs to ground generation in
  sourceContentIds,      // string[] — specific content_library items to use as RAG context
  useSourceContext,      // boolean — auto-retrieve sources by specialty/topic (default: true)
})
```

**Template capability**: When `templateCaseId` is provided, load that case and pass its structure (with content stripped) as a structural template to the AI. This allows educators to say "generate a new case with the same structure as our chest pain case but for a UTI scenario."

**Source-backed RAG**: When `useSourceContext` is true (the default) or when `sourceArticleIds`/`sourceContentIds` are provided, the generation pipeline calls `gatherSourceContext()` before invoking Claude. The retrieved source material is injected into the system prompt as a `## REFERENCE MATERIAL` section:

```javascript
// In caseGenerator.js — enhanced generateCase()
const { gatherSourceContext } = require('./sourceConnector');

async function generateCase(params) {
  // 1. Gather source context from suitedemo collections
  let sourceContext = null;
  if (params.useSourceContext !== false || params.sourceArticleIds?.length || params.sourceContentIds?.length) {
    sourceContext = await gatherSourceContext({
      specialty: params.specialty,
      topic: params.scenario.slice(0, 100),  // Use scenario prefix as topic hint
      contentIds: params.sourceContentIds,
    });

    // If specific articles were requested, fetch those too
    if (params.sourceArticleIds?.length) {
      const specificArticles = await Promise.all(
        params.sourceArticleIds.map(id => getArticle(id))
      );
      sourceContext.articles = [
        ...specificArticles.filter(Boolean),
        ...sourceContext.articles,
      ];
    }
  }

  // 2. Build prompt with source context injected
  const systemPrompt = buildCaseGeneratorPrompt({
    numHiddenFacts: params.numHiddenFacts,
    numPhysicalExams: params.numPhysicalExams,
    sourceContext,  // NEW: passed to prompt builder
  });

  // 3. Call Claude...
  // 4. Track source references in the generated case
  if (sourceContext) {
    caseData.sourceReferences = buildSourceReferences(sourceContext);
  }
}
```

The prompt builder appends the source context:

```javascript
// In caseGeneratorSystem.js — enhanced buildCaseGeneratorPrompt()
function buildCaseGeneratorPrompt(options = {}) {
  let prompt = `You are a medical education case author...`; // existing prompt

  // Inject source material if available
  if (options.sourceContext) {
    const { articles, chunks, mcqs, courseObjectives } = options.sourceContext;

    prompt += `\n\n## REFERENCE MATERIAL\n`;
    prompt += `Ground your case in the following institutional source material. `;
    prompt += `Use these references for clinical accuracy — cite specific details rather than inventing them.\n`;

    if (articles.length > 0) {
      prompt += `\n### Clinical Articles\n`;
      for (const a of articles) {
        prompt += `- ${a.citation} (${a.year}): ${a.text.slice(0, 500)}...\n`;
      }
    }

    if (chunks.length > 0) {
      prompt += `\n### Institutional Content Excerpts\n`;
      for (const c of chunks) {
        prompt += `- [Chunk ${c.chunkIndex}]: ${c.text.slice(0, 300)}...\n`;
      }
    }

    if (mcqs.length > 0) {
      prompt += `\n### Related Assessment Questions\n`;
      prompt += `Use these to inform your competency rubric and common errors:\n`;
      for (const q of mcqs.slice(0, 5)) {
        prompt += `- Q: ${JSON.stringify(q).slice(0, 200)}...\n`;
      }
    }

    if (courseObjectives.length > 0) {
      prompt += `\n### Curriculum Alignment\n`;
      prompt += `Align learning objectives with these courses:\n`;
      for (const c of courseObjectives) {
        prompt += `- ${c.title}: ${c.description?.slice(0, 200) || ''}\n`;
      }
    }
  }

  return prompt;
}
```

This RAG pipeline ensures generated cases are grounded in the institution's existing educational content rather than relying solely on Claude's training data.

#### Section-Level AI Assist (New)

**Trigger**: `POST /api/cases/ai/assist-section`

Generate or improve a single section of a case without regenerating the entire document:

```javascript
async function assistSection({
  caseData,              // Current full case (for context)
  section,               // "hpi.hidden" | "physicalExam" | "competencyRubric" | etc.
  instruction,           // What the educator wants: "add a hidden fact about medication non-adherence"
  mode,                  // "generate" | "improve" | "review"
})
// Returns: { updatedSection, explanation, warnings }
```

#### Clinical Consistency Review (New)

**Trigger**: `POST /api/cases/ai/clinical-review`

AI-powered clinical review of the complete case for medical accuracy:

```javascript
async function clinicalReview({ caseData }) {
  // Uses clinicalReviewSystem.js prompt
  // Returns:
  // {
  //   clinicallySound: boolean,
  //   issues: [
  //     {
  //       severity: "error" | "warning" | "suggestion",
  //       location: "hpi.hidden.exertionalSymptoms",
  //       issue: "Release condition is too vague for the clinical context",
  //       recommendation: "Specify: Student asks about symptoms with exertion, exercise, or physical activity"
  //     }
  //   ],
  //   strengthAreas: string[],
  //   overallAssessment: string
  // }
}
```

### 6.3 AI Prompt: Clinical Review System

New file: `backend/src/prompts/clinicalReviewSystem.js`

```javascript
function buildClinicalReviewPrompt(caseData) {
  return `You are a senior medical educator reviewing a clinical simulation case for the OSPREY platform.

## CASE UNDER REVIEW
${JSON.stringify(caseData, null, 2)}

## YOUR TASK
Evaluate this case for:

1. **Clinical Accuracy** — Are the symptoms, findings, and diagnosis consistent? Would a real patient present this way?
2. **Hidden Fact Quality** — Are release conditions specific enough? Are they clinically realistic triggers? Do they reward good clinical reasoning?
3. **Physical Exam Consistency** — Do the exam findings match the diagnosis? Are there findings that should be included but are missing?
4. **Rubric Alignment** — Do the competency domains cover the key learning objectives? Are the criteria specific and observable?
5. **Differential Diagnosis** — Are the alternatives realistic? Would a student reasonably consider them?
6. **Patient Identity** — Is the emotional profile, health literacy, and presentation internally consistent?
7. **Pedagogical Value** — Will students learn the intended skills from this case? Are there missed teaching opportunities?

## OUTPUT FORMAT
Return ONLY valid JSON:
{
  "clinicallySound": boolean,
  "issues": [
    {
      "severity": "error | warning | suggestion",
      "location": "dot-path to field, e.g. hpi.hidden.factKey",
      "issue": "description of the problem",
      "recommendation": "how to fix it"
    }
  ],
  "strengthAreas": ["what this case does well"],
  "overallAssessment": "2-3 sentence summary"
}`;
}
```

### 6.4 AI Prompt: Section Assist System

```javascript
function buildSectionAssistPrompt(caseData, section, instruction, mode) {
  const modeInstructions = {
    generate: 'Generate new content for this section based on the instruction and the existing case context.',
    improve: 'Improve the existing content in this section. Make it more specific, clinically accurate, or pedagogically valuable.',
    review: 'Review this section and provide specific feedback. Do NOT modify the content — only explain what could be better.',
  };

  return `You are editing a single section of an OSPREY clinical simulation case.

## FULL CASE CONTEXT (read-only — for consistency)
${JSON.stringify(caseData, null, 2)}

## TARGET SECTION: "${section}"
## EDUCATOR INSTRUCTION: "${instruction}"
## MODE: ${mode} — ${modeInstructions[mode]}

## RULES
1. Only modify the target section. Return ONLY the section content, not the full case.
2. Maintain clinical consistency with the rest of the case.
3. If the section is a rubric, ensure weights still sum to 1.0.
4. Respond with ONLY valid JSON for the section content.`;
}
```

---

## 7. Validation Engine

### 7.1 Validation Tiers

The validation engine runs three tiers, each more intensive:

| Tier | When | What | Blocking? |
|------|------|------|-----------|
| **Schema** | Every edit (debounced) | Joi schema validation — required fields, types, constraints | Yes for save |
| **Content** | On save, on demand | Completeness checks, asset placeholders, rubric weight sums | Yes for publish |
| **Clinical** | On demand, before publish | AI-powered clinical consistency review | Advisory (educator override) |

### 7.2 Schema Validation (Tier 1)

Extended Joi schema in `case.schema.js`. All new fields are optional to maintain backward compatibility:

```javascript
// Additions to the existing schema:

// In metadata:
learningObjectives: Joi.array().items(Joi.string()).optional(),
prerequisites: Joi.array().items(Joi.string()).optional(),

// In patient:
voiceId: Joi.string().optional(),
pronouns: Joi.string().optional(),
appearance: Joi.string().optional(),

// In hidden facts:
clinicalSignificance: Joi.string().optional(),
difficulty: Joi.string().valid('easy', 'moderate', 'hard').optional(),

// New pmh fields:
hospitalizations: Joi.string().optional(),

// New socialHistory fields:
drugs: Joi.string().optional(),
sexual: Joi.string().optional(),
living: Joi.string().optional(),
support: Joi.string().optional(),

// reviewOfSystems (new top-level, optional):
reviewOfSystems: Joi.object({
  relevant: Joi.object().pattern(Joi.string(), Joi.string()).optional(),
  pertinentNegatives: Joi.array().items(Joi.string()).optional(),
}).optional(),

// In physicalExam items:
normalVariant: Joi.boolean().optional(),
bodySystem: Joi.string().optional(),

// In diagnosis:
keyDistinguishers: Joi.object().pattern(Joi.string(), Joi.string()).optional(),
workup: Joi.array().items(Joi.string()).optional(),

// In competency domain:
exemplars: Joi.object({
  excellent: Joi.string().optional(),
  adequate: Joi.string().optional(),
  insufficient: Joi.string().optional(),
}).optional(),
```

### 7.3 Content Validation (Tier 2)

Extended `validateCaseData()` function with additional checks:

```javascript
function validateCaseData(caseData) {
  const result = { valid: true, errors: [], warnings: [], canPublish: true };

  // ... existing Joi schema validation ...
  // ... existing asset placeholder checks ...
  // ... existing hidden fact quality checks ...

  // NEW: Learning objective coverage check
  if (caseData.metadata?.learningObjectives?.length > 0) {
    const rubricIds = (caseData.competencyRubric?.domains || []).map(d => d.id);
    // Warn if learning objectives mention concepts not covered by any rubric domain
    // (heuristic: keyword matching between objectives and domain labels/criteria)
  }

  // NEW: Differential diagnosis completeness
  const diffCount = caseData.diagnosis?.differential?.length || 0;
  if (diffCount < 2) {
    result.warnings.push({
      path: 'diagnosis.differential',
      message: 'Fewer than 2 differential diagnoses — consider adding realistic alternatives',
    });
  }

  // NEW: Hidden fact difficulty distribution
  const hiddenFacts = Object.values(caseData.hpi?.hidden || {});
  const difficulties = hiddenFacts.map(f => f.difficulty).filter(Boolean);
  if (difficulties.length > 0 && difficulties.every(d => d === 'hard')) {
    result.warnings.push({
      path: 'hpi.hidden',
      message: 'All hidden facts are marked "hard" — consider including at least one easier fact for beginner students',
    });
  }

  // NEW: Follow-up rubric weight validation (if present)
  if (caseData.followUp?.followUpRubric?.domains) {
    const followUpSum = caseData.followUp.followUpRubric.domains.reduce((s, d) => s + d.weight, 0);
    if (Math.abs(followUpSum - 1.0) > 0.001) {
      result.errors.push({
        path: 'followUp.followUpRubric',
        message: `Follow-up rubric weights sum to ${followUpSum.toFixed(3)}, must equal 1.0`,
      });
      result.valid = false;
    }
  }

  // NEW: Asset reference integrity
  for (const [key, exam] of Object.entries(caseData.physicalExam || {})) {
    if (exam.assetRef?.video && !exam.videoAsset) {
      result.warnings.push({
        path: `physicalExam.${key}`,
        message: 'Has GCS asset reference but no video path — ensure asset is properly linked',
      });
    }
  }

  // NEW: Exam action uniqueness
  const actions = Object.values(caseData.physicalExam || {}).map(e => e.action);
  const duplicateActions = actions.filter((a, i) => actions.indexOf(a) !== i);
  if (duplicateActions.length > 0) {
    result.errors.push({
      path: 'physicalExam',
      message: `Duplicate exam actions: ${duplicateActions.join(', ')}. Each exam must have a unique action key.`,
    });
    result.valid = false;
  }

  if (result.errors.length > 0) result.canPublish = false;
  return result;
}
```

### 7.4 Clinical Validation (Tier 3)

Invoked via `POST /api/cases/ai/clinical-review`. Returns advisory results that educators can override. The UI displays clinical review results alongside schema/content validation but marks them as "AI Review" to distinguish from hard validation errors.

---

## 8. Asset Management System

### 8.1 Supported Asset Types

| Type | Formats | Max Size | Use |
|------|---------|----------|-----|
| **Video** | .mp4, .webm | 50 MB | Physical exam demonstrations |
| **Audio** | .mp3, .wav, .ogg | 10 MB | Auscultation sounds, heart/lung sounds |
| **Image** | .png, .jpg, .webp | 5 MB | Skin lesion photos, X-ray images |

### 8.2 Asset Upload Flow

```
Educator selects file
        │
        ▼
Frontend validates type + size
        │
        ▼
POST /api/assets/upload (multipart)
        │
        ├─ Store in GCS: gs://osprey-assets/{bodySystem}/{examType}/{uuid}.{ext}
        ├─ Create Firestore document in assets/ collection
        ├─ Extract duration (for video/audio via ffprobe or metadata)
        └─ Return { assetId, gcsPath, status: "ready" }
        │
        ▼
Educator assigns asset to case exam finding
        │
        ▼
Case document updated: physicalExam.{key}.assetRef.video = assetId
                        physicalExam.{key}.videoAsset = signed-url or path
```

### 8.3 Asset Library

Centralized view of all uploaded assets, filterable by:
- Body system (cardiac, pulmonary, abdominal, etc.)
- Exam type (auscultation, palpation, inspection, etc.)
- Used/unused status
- Upload date

Assets can be shared across cases. The `usedInCases` array tracks which cases reference each asset.

### 8.4 Asset Picker Component

In the Form Editor, each physical exam finding has an "Assign Asset" button that opens the Asset Picker:

```
┌──────────────────────────────────────────────────────┐
│ Assign Asset — Cardiac Auscultation                   │
│                                                        │
│ [Search: ____________] [Body System: All ▼] [Type ▼]  │
│                                                        │
│ ┌────────────────────────────────────────────────────┐ │
│ │ ▶ s3-gallop-recording.mp3    cardiac | audio       │ │
│ │   Used in: chest-pain-johnson                      │ │
│ │                                                    │ │
│ │ ▶ cardiac-auscultation-demo.mp4  cardiac | video   │ │
│ │   Used in: chest-pain-johnson                      │ │
│ │                                                    │ │
│ │ ▶ normal-heart-sounds.mp3    cardiac | audio       │ │
│ │   Not used in any case                             │ │
│ └────────────────────────────────────────────────────┘ │
│                                                        │
│ [Upload New Asset]           [Cancel] [Assign Selected]│
└──────────────────────────────────────────────────────────┘
```

---

## 9. Publishing Pipeline

### 9.1 Status Lifecycle

```
                     ┌──────────┐
         create ───► │  draft   │ ◄─── reject
                     └────┬─────┘
                          │ submit for review
                          ▼
                     ┌──────────┐
                     │  review  │
                     └────┬─────┘
                          │ approve (requires: 0 errors, 0 placeholder assets)
                          ▼
                     ┌──────────┐
           republish │published │
              ┌─────►│          │
              │      └────┬─────┘
              │           │ archive
              │           ▼
              │      ┌──────────┐
              └──────│ archived │
                     └──────────┘
```

### 9.2 Transition Rules

| From | To | Requirements |
|------|----|-------------|
| draft | review | Schema validation passes (Tier 1) |
| review | draft | None (rejection) |
| review | published | Schema + Content validation passes (Tier 2), no placeholder assets, rubric weights sum to 1.0 |
| published | archived | None (educator/admin can archive anytime) |
| archived | published | Re-validation required (assets may have been removed) |

### 9.3 Publish Checklist (enforced by API)

Before a case can transition to `published`:

- [ ] `caseId` is unique across all published cases
- [ ] All required schema fields present and valid
- [ ] `competencyRubric.domains[].weight` sums to exactly 1.0
- [ ] No `PLACEHOLDER` strings in any `videoAsset` or `audioAsset` path
- [ ] At least 1 hidden fact defined
- [ ] At least 1 physical exam finding defined
- [ ] At least 3 competency rubric domains
- [ ] `chiefComplaint` is non-empty
- [ ] `diagnosis.primary` is non-empty
- [ ] If `followUp` is present, `followUpRubric.domains[].weight` also sums to 1.0
- [ ] All referenced `assetRef` IDs exist in the assets collection

### 9.4 Version Bumping

On every save (while in draft/review):
- `updatedAt` is refreshed
- Changelog entry appended automatically

On publish:
- Educator is prompted for version bump type:
  - **Patch** (1.0.0 → 1.0.1): Typo fixes, minor wording changes
  - **Minor** (1.0.0 → 1.1.0): New hidden facts, rubric adjustments, new exam findings
  - **Major** (1.0.0 → 2.0.0): Diagnosis change, new follow-up scenario, major restructuring
- Active sessions are NOT interrupted — they continue with the case version they started with (Firestore document is the live version; sessions store a snapshot at creation time)

---

## 10. Content Library & Discovery

### 10.1 Library View (Educator Dashboard)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Content Library                                    [+ New Case] [Import] │
│                                                                          │
│ [All ▼] [Published ▼] [Cardiology ▼] [Search: ________________]         │
│                                                                          │
│ ┌──────────────────────────────────────────────────────────────────────┐ │
│ │ STATUS    TITLE                        DIFF   SPEC       UPDATED    │ │
│ │ ────────────────────────────────────────────────────────────────── │ │
│ │ 🟢 pub   Mr. Johnson — Chest Pain     ●●○    Cardiology  2d ago   │ │
│ │ 🟢 pub   Ms. Martinez — UTI           ●○○    Urology     5d ago   │ │
│ │ 🟡 rev   Mr. Davis — Shortness of...  ●●●    Pulmonary   1h ago   │ │
│ │ ⚪ dft   Mrs. Kim — Headache          ●●○    Neurology   3h ago   │ │
│ │ 🔴 arc   Mr. Smith — Abdominal...     ●●○    GI          30d ago  │ │
│ └──────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│ Showing 5 of 5 cases                                       [Export All] │
└──────────────────────────────────────────────────────────────────────────┘
```

### 10.2 Filters & Search

| Filter | Field | Options |
|--------|-------|---------|
| Status | `status` | draft, review, published, archived, all |
| Difficulty | `metadata.difficulty` | beginner, intermediate, advanced |
| Specialty | `metadata.specialty` | cardiology, pulmonology, emergency, neurology, etc. |
| Target Year | `metadata.targetYear` | MS1-MS4, PGY1+ |
| Tags | `metadata.tags` | Free-text tag matching |
| Created By | `createdBy` | Filter by educator (admin view) |
| Full Text | All text fields | Searches title, chief complaint, diagnosis, tags |

### 10.3 Case Card (Detail View)

Clicking a case opens a detail view with tabs:

| Tab | Content |
|-----|---------|
| **Overview** | Metadata, patient summary, chief complaint, diagnosis, learning objectives |
| **Edit** | Form Editor (7-section stepper) |
| **Sources** | Linked EdAI articles, documents, MCQs, courses with provenance tracking |
| **Assets** | Linked exam assets with preview/playback |
| **Preview** | Rendered Patient AI and Evaluator AI prompts |
| **Analytics** | Usage statistics (sessions, scores, completion rates) — see section 15 |
| **History** | Changelog, version diffs |

---

## 11. Import / Export & Portability

### 11.1 Export Formats

| Format | Contents | Use Case |
|--------|----------|----------|
| **JSON** (.json) | Case document + base64-encoded assets + rendered prompts | Small cases, sharing via email/Slack |
| **ZIP** (.zip) | Case JSON + asset files as separate media files | Large cases with many video/audio assets |
| **Batch JSON** (.json) | Array of case documents (no assets) | Bulk metadata export, backup |

### 11.2 Export API

```
GET /api/cases/:caseId/export?format=json|zip
GET /api/cases/export?format=batch&status=published
```

### 11.3 Import Flow

```
POST /api/cases/import
Content-Type: multipart/form-data
Body: { bundle: File (.json or .zip) }

Response: {
  imported: {
    caseId: string,
    status: "draft",     // Always imported as draft
    warnings: string[],  // Asset path mismatches, missing fields, etc.
    assetsMapped: number,
    assetsSkipped: number
  }
}
```

**Import Rules**:
- Imported cases always start as `draft` regardless of source status
- If `caseId` conflicts with an existing case, append a numeric suffix (e.g., `chest-pain-johnson-2`)
- Assets are uploaded to GCS and new `assetRef` IDs are generated
- `createdBy` is set to the importing educator's UID
- Clinical review is recommended but not required after import

### 11.4 Bulk Operations

| Operation | Endpoint | Auth |
|-----------|----------|------|
| Export all published cases | `GET /api/cases/export?format=batch&status=published` | educator |
| Export selected cases | `POST /api/cases/export-batch` with `{ caseIds: [...] }` | educator |
| Import batch | `POST /api/cases/import-batch` with multi-file upload | educator |

---

## 12. API Surface

### 12.1 Complete Endpoint Reference

All endpoints require Firebase Auth. Educator/admin role required unless noted.

#### EdAI Source Browsing (New — Read-Only)

```
GET  /api/sources/articles              → Search edai-articles (query: mainTopic, subTopic, classic, limit)
GET  /api/sources/articles/:id          → Get single article by ID
GET  /api/sources/content               → Search content_library (query: tags, mimeType, limit)
GET  /api/sources/content/:id/chunks    → Get text chunks for a content item
POST /api/sources/search                → Semantic search across content_chunks (body: query, contentIds, limit)
GET  /api/sources/mcqs                  → Search MCQ questions (query: domain, limit)
GET  /api/sources/courses               → List published LMS courses (query: category, limit)
GET  /api/sources/courses/:id/lessons   → Get course lessons + learning objectives
POST /api/sources/context               → Aggregate source context for generation (body: specialty, topic, contentIds)
```

#### Case CRUD (Existing — Extended, now on osprey_cases)

```
GET    /api/cases                          → List published cases (student-facing)
GET    /api/cases/all                      → List all cases, all statuses (educator)
GET    /api/cases/:caseId                  → Full case document
POST   /api/cases                          → Create new case (educator)
PUT    /api/cases/:caseId                  → Update case (educator, draft/review only)
DELETE /api/cases/:caseId                  → Delete case (draft only, or admin)
PATCH  /api/cases/:caseId/status           → Change lifecycle status (educator)
POST   /api/cases/:caseId/duplicate        → Clone case as new draft (educator)
POST   /api/cases/validate                 → Validate case JSON without saving (educator)
GET    /api/cases/:caseId/prompts          → Rendered patient + evaluator prompts (educator)
```

#### AI Generation (Existing — Extended)

```
POST   /api/cases/ai/generate             → Generate full case from scenario (educator)
POST   /api/cases/ai/refine               → Refine specific section (educator)
POST   /api/cases/ai/assist-section        → NEW: Generate/improve/review single section (educator)
POST   /api/cases/ai/clinical-review       → NEW: AI clinical consistency review (educator)
```

#### Assets (Existing — Extended)

```
GET    /api/assets                         → List all assets (educator)
GET    /api/assets/:assetId                → Asset metadata (educator)
POST   /api/assets/upload                  → Upload new asset (educator)
DELETE /api/assets/:assetId                → Delete asset (educator, unused only)
GET    /api/assets/:assetId/download       → Download asset file (educator)
GET    /api/assets/:assetId/preview        → Signed URL for temporary preview (educator)
```

#### Import/Export (New)

```
GET    /api/cases/:caseId/export           → Export single case bundle (educator)
POST   /api/cases/import                   → Import case bundle (educator)
GET    /api/cases/export                   → Export batch (educator)
POST   /api/cases/export-batch             → Export selected cases (educator)
POST   /api/cases/import-batch             → Import multiple cases (educator)
```

#### Analytics (New)

```
GET    /api/cases/:caseId/analytics        → Case usage analytics (educator)
GET    /api/analytics/overview             → Platform-wide content analytics (admin)
```

### 12.2 Request/Response Examples

#### Generate Case with New Parameters

```
POST /api/cases/ai/generate
Authorization: Bearer {firebaseIdToken}

{
  "scenario": "A 35-year-old teacher presents with a 3-day history of worsening headache, photophobia, and neck stiffness. She recently recovered from a sinus infection.",
  "difficulty": "advanced",
  "targetYear": "MS3",
  "focusDomains": ["history-taking", "physical-exam", "differential-diagnosis"],
  "numHiddenFacts": 4,
  "numPhysicalExams": 3,
  "learningObjectives": [
    "Recognize red-flag headache symptoms",
    "Perform focused neurological exam",
    "Differentiate meningitis from migraine"
  ],
  "specialty": "neurology",
  "includeFollowUp": true,
  "clinicalConstraints": "Include Kernig's and Brudzinski's signs in the physical exam"
}

→ 200 OK
{
  "case": { /* Full generated case JSON */ },
  "validation": {
    "valid": true,
    "errors": [],
    "warnings": [
      { "path": "physicalExam.neurological.videoAsset", "message": "Placeholder video asset..." }
    ],
    "canPublish": false
  },
  "notes": "Generated advanced difficulty case. 4 hidden fact(s), 3 exam finding(s), 7 rubric domain(s). 1 warning(s) — check placeholder assets."
}
```

#### Section-Level AI Assist

```
POST /api/cases/ai/assist-section
Authorization: Bearer {firebaseIdToken}

{
  "caseData": { /* Current full case */ },
  "section": "hpi.hidden",
  "instruction": "Add a hidden fact about the patient taking leftover antibiotics from a friend, only revealed when the student asks about self-treatment or OTC medications",
  "mode": "generate"
}

→ 200 OK
{
  "updatedSection": {
    "existingFact1": { /* unchanged */ },
    "selfMedication": {
      "fact": "Has been taking leftover amoxicillin from a friend for the past 2 days",
      "releaseCondition": "Student asks specifically about self-treatment, home remedies, or over-the-counter medications",
      "releaseQuality": "Admits fully only if rapport score >= 2; at lower rapport, says 'I tried some stuff at home'",
      "clinicalSignificance": "Incomplete antibiotic course may mask symptoms and complicate culture results",
      "difficulty": "moderate"
    }
  },
  "explanation": "Added 'selfMedication' hidden fact with rapport-gated disclosure...",
  "warnings": []
}
```

#### Clinical Review

```
POST /api/cases/ai/clinical-review
Authorization: Bearer {firebaseIdToken}

{
  "caseData": { /* Full case document */ }
}

→ 200 OK
{
  "clinicallySound": true,
  "issues": [
    {
      "severity": "warning",
      "location": "physicalExam",
      "issue": "Case mentions neck stiffness but no Kernig's or Brudzinski's sign in physical exam",
      "recommendation": "Add meningeal sign examination with positive Kernig's finding"
    },
    {
      "severity": "suggestion",
      "location": "diagnosis.differential",
      "issue": "Consider adding subarachnoid hemorrhage to differential for completeness",
      "recommendation": "Add 'Subarachnoid hemorrhage' with distinguisher: sudden onset thunderclap headache vs gradual worsening"
    }
  ],
  "strengthAreas": [
    "Excellent hidden fact design with clear, specific release conditions",
    "Emotional profile creates meaningful rapport dynamics"
  ],
  "overallAssessment": "Clinically sound case with strong pedagogical design. The meningeal signs gap in the physical exam should be addressed before publishing. The hidden facts effectively reward thorough history-taking."
}
```

---

## 13. Frontend Components

### 13.1 Component Tree

```
CaseDevDashboard (route: /cases/dev)
├── LibraryHeader
│   ├── SearchBar
│   ├── FilterDropdowns (status, difficulty, specialty, year)
│   └── ActionButtons (New Case, Import)
├── CaseLibraryGrid
│   └── CaseCard (per case)
│       ├── StatusBadge
│       ├── DifficultyIndicator
│       └── QuickActions (edit, duplicate, export, archive)
│
CaseEditor (route: /cases/dev/:caseId)
├── EditorHeader
│   ├── CaseTitle (editable)
│   ├── StatusBadge
│   ├── VersionTag
│   └── ActionBar (Save, Validate, Submit for Review, Publish)
├── EditorTabs
│   ├── Tab: Edit
│   │   └── CaseFormEditor (7-section stepper)
│   │       ├── PatientSection
│   │       ├── HistorySection (CC + HPI + hidden facts)
│   │       ├── MedicalHistorySection (PMH + social + family + ROS)
│   │       ├── PhysicalExamSection (exam findings + asset picker)
│   │       ├── DiagnosisSection (primary + differential + workup)
│   │       ├── RubricSection (domains + weights + exemplars)
│   │       └── FollowUpSection (optional follow-up visit builder)
│   ├── Tab: AI Builder
│   │   └── AIGuidedBuilder
│   │       ├── ScenarioInput
│   │       ├── ParameterControls
│   │       ├── SourceSelector (browse + attach EdAI sources for RAG)
│   │       ├── GenerateButton
│   │       └── DraftReview (side-by-side JSON + rendered preview)
│   ├── Tab: Sources
│   │   └── SourceBrowser
│   │       ├── SourceTabs (Articles | Documents | MCQs | Courses)
│   │       ├── SourceSearchBar
│   │       ├── SourceResultList (with preview + attach actions)
│   │       └── AttachedSourcesList (linked sourceReferences)
│   ├── Tab: Preview
│   │   └── CasePreview
│   │       ├── PatientPromptPreview (rendered system prompt)
│   │       ├── EvaluatorPromptPreview (rendered scoring prompt)
│   │       └── DryRunSimulator (test conversation with Patient AI)
│   ├── Tab: Assets
│   │   └── AssetLibrary
│   │       ├── AssetGrid (filterable)
│   │       ├── AssetUploader (drag-and-drop)
│   │       └── AssetPreviewPlayer
│   ├── Tab: Analytics
│   │   └── CaseAnalytics
│   │       ├── UsageSummary (sessions, completions, avg score)
│   │       ├── DomainScoreDistribution (per rubric domain)
│   │       └── CommonGapsChart (most missed findings)
│   └── Tab: History
│       └── CaseHistory
│           ├── ChangelogTimeline
│           └── VersionDiffViewer
├── ValidationPanel (persistent sidebar or bottom drawer)
│   ├── SchemaErrors (red)
│   ├── ContentWarnings (yellow)
│   └── ClinicalReview (blue, AI-generated)
│
AssetPicker (modal, used within PhysicalExamSection)
├── AssetSearchBar
├── AssetFilterBar
├── AssetResultGrid
│   └── AssetThumbnail (with playback)
└── UploadNewAsset
│
CaseBundleManager (modal, used from Dashboard)
├── ImportDropZone
├── ImportPreview (parsed bundle summary)
├── ConflictResolver (if caseId exists)
└── ImportConfirmation
```

### 13.2 Key UI Patterns

#### Per-Section AI Assist Button

Every section in the Form Editor has an AI assist button:

```
┌────────────────────────────────────────────────────┐
│ Hidden Facts                            [🤖 AI Assist]│
│                                                      │
│ ┌──────────────────────────────────────────────────┐ │
│ │ exertionalSymptoms                    [Edit] [×]  │ │
│ │ Fact: Has had similar episodes...                 │ │
│ │ Release: Student asks about prior episodes        │ │
│ │ Rapport Gate: >= 2                                │ │
│ │ Significance: Suggests chronic exertional angina  │ │
│ └──────────────────────────────────────────────────┘ │
│                                                      │
│ [+ Add Hidden Fact]                                  │
└──────────────────────────────────────────────────────┘
```

Clicking "AI Assist" opens a popover:
- **Generate**: "Add a hidden fact about..." → calls `/api/cases/ai/assist-section` with mode `generate`
- **Improve**: "Make release conditions more specific" → mode `improve`
- **Review**: "Check these facts for clinical accuracy" → mode `review`

#### Validation Panel

Persistent sidebar showing real-time validation state:

```
┌──────────────────────────────┐
│ Validation         [Refresh] │
│                              │
│ Schema ✅ 0 errors           │
│ Content ⚠️ 2 warnings       │
│ Clinical 🔵 Not run         │
│                              │
│ ⚠ physicalExam.cardiac       │
│   Placeholder video asset    │
│                              │
│ ⚠ hpi.hidden                 │
│   All facts are "hard"       │
│                              │
│ [Run Clinical Review]        │
└──────────────────────────────┘
```

#### Dry-Run Simulator

In the Preview tab, educators can test their case by having a conversation with the Patient AI without needing a student account or HeyGen avatar:

```
┌──────────────────────────────────────────────────────────────────┐
│ Test Simulation — Mr. Johnson                    [Reset] [Close] │
│                                                                    │
│ ┌──────────────────────────────────────────────────────────────┐ │
│ │ System: Patient AI loaded with current case data              │ │
│ │ Rapport: 0/5                                                  │ │
│ │                                                                │ │
│ │ You: "Hi Mr. Johnson, I'm a student doctor. What brings      │ │
│ │       you in today?"                                          │ │
│ │                                                                │ │
│ │ Patient: "Hey doc. Been having this tightness in my chest.   │ │
│ │          Started about two hours ago when I was watching TV." │ │
│ │ [Rapport: 1 — introduced self + showed respect]              │ │
│ │                                                                │ │
│ │ You: "Can you tell me more about the tightness?"             │ │
│ │                                                                │ │
│ │ Patient: "It's like a pressure right here [gestures to       │ │
│ │          center of chest]. Hasn't gone away."                 │ │
│ └──────────────────────────────────────────────────────────────┘ │
│                                                                    │
│ [Type your message...                              ] [Send]       │
│                                                                    │
│ 📊 Hidden Facts: 0/2 released | Exams: 0/2 triggered             │
└──────────────────────────────────────────────────────────────────┘
```

The dry-run uses the existing `POST /api/patient/respond` endpoint with a special `dryRun: true` flag that skips session creation and HeyGen integration.

### 13.3 Zustand Store Extensions

Additions to `caseEditorStore.js`:

```javascript
// Existing store state + these additions:
{
  // Validation state
  validationResult: null,         // { valid, errors, warnings, canPublish }
  clinicalReview: null,           // AI clinical review result
  isValidating: false,
  isClinicalReviewing: false,

  // AI assist state
  aiAssistLoading: null,          // Section key currently being AI-assisted
  aiAssistResult: null,           // Last AI assist result

  // Dry-run state
  dryRunActive: false,
  dryRunTranscript: [],
  dryRunRapport: 0,
  dryRunHiddenReleased: [],
  dryRunExamsTriggered: [],

  // EdAI source integration
  sourceArticles: [],             // Browsed edai-articles
  sourceContent: [],              // Browsed content_library items
  sourceMCQs: [],                 // Browsed MCQ questions
  sourceCourses: [],              // Browsed LMS courses
  attachedSources: {              // Sources linked to current case
    articles: [],
    contentItems: [],
    courseAlignments: [],
    mcqReferences: [],
  },
  sourceSearchQuery: '',
  isSearchingSources: false,

  // Asset management
  assetLibrary: [],
  assetFilters: { bodySystem: null, examType: null, query: '' },
  isUploadingAsset: false,

  // Import/export
  importPreview: null,
  isImporting: false,
  isExporting: false,

  // Analytics
  caseAnalytics: null,

  // Actions
  validateCase: async () => {},
  runClinicalReview: async () => {},
  aiAssistSection: async (section, instruction, mode) => {},
  startDryRun: async () => {},
  sendDryRunMessage: async (message) => {},
  resetDryRun: () => {},
  uploadAsset: async (file, metadata) => {},
  assignAsset: (examKey, assetId, assetType) => {},
  exportCase: async (format) => {},
  importBundle: async (file) => {},
  fetchAnalytics: async () => {},
  // Source actions
  searchSources: async (type, query) => {},   // Search articles/content/mcqs/courses
  attachSource: (type, sourceData) => {},      // Link source to current case
  detachSource: (type, sourceId) => {},        // Unlink source
  gatherSourceContext: async () => {},         // Aggregate for AI generation
}
```

---

## 14. Role-Based Access Control

### 14.1 Permission Matrix

| Action | Student | Educator | Admin |
|--------|---------|----------|-------|
| View published cases | ✅ | ✅ | ✅ |
| Run simulation session | ✅ | ✅ | ✅ |
| Access Content Studio | ❌ | ✅ | ✅ |
| Create cases | ❌ | ✅ | ✅ |
| Edit own cases (draft/review) | ❌ | ✅ | ✅ |
| Edit others' cases | ❌ | ❌ | ✅ |
| Submit for review | ❌ | ✅ | ✅ |
| Publish cases | ❌ | ✅ | ✅ |
| Archive cases | ❌ | ✅ (own) | ✅ (any) |
| Delete draft cases | ❌ | ✅ (own) | ✅ (any) |
| Delete non-draft cases | ❌ | ❌ | ✅ |
| Upload assets | ❌ | ✅ | ✅ |
| Delete assets | ❌ | ✅ (own, unused) | ✅ (any) |
| Import/export cases | ❌ | ✅ | ✅ |
| View platform analytics | ❌ | ❌ | ✅ |
| View own-case analytics | ❌ | ✅ | ✅ |
| Manage user roles | ❌ | ❌ | ✅ |

### 14.2 Route Protection

Backend middleware chain for Content Studio routes:

```javascript
// All Content Studio routes:
router.use('/api/cases', authMiddleware);

// Student-facing (published only):
router.get('/api/cases', listCases);              // Filters to published
router.get('/api/cases/:caseId', getCase);         // Published or own draft

// Educator-only:
router.get('/api/cases/all', requireRole('educator', 'admin'), listAllCases);
router.post('/api/cases', requireRole('educator', 'admin'), createCase);
router.put('/api/cases/:caseId', requireRole('educator', 'admin'), requireOwnerOrAdmin, updateCase);
router.post('/api/cases/ai/*', requireRole('educator', 'admin'), aiRoutes);
router.all('/api/assets/*', requireRole('educator', 'admin'), assetRoutes);
router.all('/api/cases/*/export', requireRole('educator', 'admin'), exportRoutes);
router.post('/api/cases/import*', requireRole('educator', 'admin'), importRoutes);
```

---

## 15. Analytics & Reporting

### 15.1 Per-Case Analytics

Aggregated from `sessions` collection in Firestore:

```javascript
{
  caseId: string,
  period: "all" | "30d" | "7d",
  totalSessions: number,
  completedSessions: number,
  abandonedSessions: number,
  averageScore: number,                 // Weighted overall score
  medianScore: number,
  scoreDistribution: {                  // Histogram buckets
    "0-19": number,
    "20-39": number,
    "40-59": number,
    "60-79": number,
    "80-100": number,
  },
  averageDurationMinutes: number,
  domainScores: {                       // Per rubric domain
    [domainId]: {
      averageScore: number,
      metCount: number,                 // Status = "met"
      partialCount: number,
      missedCount: number,
    }
  },
  hiddenFactElicitation: {              // Per hidden fact
    [factKey]: {
      elicitedCount: number,
      missedCount: number,
      elicitedRate: number,             // 0-1
    }
  },
  examPerformance: {                    // Per exam finding
    [examKey]: {
      performedCount: number,
      missedCount: number,
      performedRate: number,
    }
  },
  commonGaps: string[],                // Top 5 most-missed items
  retryRate: number,                    // % of students who retry
  followUpRate: number,                 // % who continue to follow-up (if available)
}
```

### 15.2 Analytics API

```
GET /api/cases/:caseId/analytics?period=30d
→ Returns per-case analytics object above

GET /api/analytics/overview?period=30d          (admin only)
→ Returns {
    totalCases: number,
    publishedCases: number,
    totalSessions: number,
    platformAverageScore: number,
    topPerformingCases: [...],       // Highest completion + score
    underperformingCases: [...],     // Low completion or very low scores
    activeEducators: number,
    activeStudents: number,
  }
```

### 15.3 Analytics Computation

Analytics are computed on-demand (not pre-aggregated) by querying the `osprey_sessions` collection in the suitedemo database:

```javascript
// caseAnalytics.js
async function getCaseAnalytics(caseId, period = 'all') {
  const { getDb } = require('../db');
  const db = getDb();  // suitedemo database
  let query = db.collection('osprey_sessions').where('caseId', '==', caseId);

  if (period !== 'all') {
    const since = new Date();
    if (period === '30d') since.setDate(since.getDate() - 30);
    if (period === '7d') since.setDate(since.getDate() - 7);
    query = query.where('startedAt', '>=', since);
  }

  const snapshot = await query.get();
  // ... aggregate scores, durations, domain performance, etc.
}
```

For high-traffic deployments, consider a Cloud Function that pre-aggregates analytics on a daily schedule and stores results in a `case_analytics/{caseId}` collection.

---

## 16. Testing Strategy

### 16.1 Backend Tests

| Test Category | What | How |
|---------------|------|-----|
| **Schema Validation** | All Joi schema rules | Unit tests with valid/invalid case fixtures |
| **Content Validation** | Placeholder detection, weight sums, completeness | Unit tests with edge cases |
| **Case CRUD** | Create, read, update, delete, lifecycle transitions | Integration tests with Firestore emulator |
| **AI Generation** | Prompt construction, response parsing, JSON extraction | Unit tests with mocked Anthropic responses |
| **Asset Upload** | File type validation, GCS upload, metadata extraction | Integration tests with GCS emulator |
| **Import/Export** | Bundle creation, import parsing, conflict resolution | Unit tests with fixture bundles |
| **Auth/RBAC** | Role-based route protection, ownership checks | Integration tests with Firebase Auth emulator |

### 16.2 Frontend Tests

| Test Category | What | How |
|---------------|------|-----|
| **Form Editor** | Section rendering, field validation, save flow | React Testing Library |
| **AI Builder** | Scenario input, parameter controls, draft review | Component tests with mocked API |
| **Validation Panel** | Error/warning display, clinical review rendering | Component tests with fixture data |
| **Asset Picker** | Filter, select, upload flow | Component tests |
| **Import/Export** | File drop, preview, confirmation | Component tests |

### 16.3 Test Fixtures

Maintain a set of case fixtures in `backend/test/fixtures/`:

```
fixtures/
├── valid-case-minimal.json          # Minimum valid case (all required fields)
├── valid-case-full.json             # Full case with all optional fields
├── valid-case-with-followup.json    # Case with follow-up visit
├── invalid-case-missing-fields.json # Missing required fields
├── invalid-case-bad-weights.json    # Rubric weights don't sum to 1.0
├── invalid-case-placeholders.json   # Has PLACEHOLDER assets (valid but not publishable)
├── export-bundle.json               # Valid export bundle for import testing
└── export-bundle.zip                # Valid export bundle with assets
```

---

## 17. Build Sequence

### Phase 0: Database Migration (suitedemo)

| Step | Task | Files | Dependencies |
|------|------|-------|--------------|
| 0a | Create shared `db.js` module targeting suitedemo | `backend/src/db.js` | None |
| 0b | Migrate all backend services from `admin.firestore()` to `db.getDb()` | `caseLoader.js`, `assetStorage.js`, `session.js`, `evaluator.js`, `patient.js`, `admin.js` | Step 0a |
| 0c | Update collection references: `cases` → `osprey_cases`, `sessions` → `osprey_sessions`, `assets` → `osprey_assets` | All backend services + routes | Step 0b |
| 0d | Add Firestore client to frontend pointing at suitedemo | `frontend/src/services/firebase.js` | None |
| 0e | Write + run migration script for existing data | `scripts/migrate-to-suitedemo.js` | Steps 0a-0c |
| 0f | Update seed scripts to target suitedemo + `osprey_` collections | `scripts/seed-cases.js`, `scripts/seed-educator.js` | Step 0c |

### Phase 1: Source Connector + Foundation

| Step | Task | Files | Dependencies |
|------|------|-------|--------------|
| 1 | Build sourceConnector service (read-only EdAI access) | `backend/src/services/sourceConnector.js` | Phase 0 |
| 2 | Add source browsing API routes | `backend/src/routes/sources.js` | Step 1 |
| 3 | Extend case schema with new optional fields + `sourceReferences` | `case.schema.js` | Phase 0 |
| 4 | Integrate RAG into case generator (source-backed prompts) | `caseGenerator.js`, `caseGeneratorSystem.js` | Steps 1, 3 |
| 5 | Add section-level AI assist endpoint | `cases.js`, `caseGenerator.js` | Step 3 |
| 6 | Add clinical review service + prompt | `contentAnalyzer.js`, `clinicalReviewSystem.js` | Step 3 |
| 7 | Extend validation engine with Tier 2 checks | `case.schema.js` | Step 3 |
| 8 | Add dry-run flag to patient respond endpoint | `patient.js`, `patientAI.js` | Phase 0 |
| 9 | Add asset CRUD endpoints + GCS integration | `assets.js`, `assetStorage.js` | Phase 0 |

### Phase 2: Import/Export

| Step | Task | Files | Dependencies |
|------|------|-------|--------------|
| 10 | Build case bundler service | `caseBundler.js` | Step 9 |
| 11 | Add export endpoint (JSON + ZIP) | `cases.js`, `caseBundler.js` | Step 10 |
| 12 | Add import endpoint with conflict resolution | `cases.js`, `caseBundler.js` | Step 10 |

### Phase 3: Frontend — Source Browser + Editor Enhancements

| Step | Task | Files | Dependencies |
|------|------|-------|--------------|
| 13 | Build source browser component (articles, docs, MCQs, courses) | `SourceBrowser.jsx`, `caseDevApi.js` | Step 2 |
| 14 | Add new form fields for extended schema + sourceReferences | `sections/*.jsx` | Step 3 |
| 15 | Integrate per-section AI assist buttons | `CaseFormEditor.jsx`, `sections/*.jsx` | Step 5 |
| 16 | Build validation panel component | `ValidationPanel.jsx` | Steps 6-7 |
| 17 | Build dry-run simulator | `CasePreview.jsx`, `DryRunSimulator.jsx` | Step 8 |
| 18 | Build asset library + picker | `AssetLibrary.jsx`, `AssetPicker.jsx` | Step 9 |

### Phase 4: Frontend — Library & Operations

| Step | Task | Files | Dependencies |
|------|------|-------|--------------|
| 19 | Enhance library view with filters + search | `CaseDevDashboard.jsx` | Step 3 |
| 20 | Build import/export UI | `CaseBundleManager.jsx` | Steps 11-12 |
| 21 | Extend Zustand store with new state (sources, editor, dry-run) | `caseEditorStore.js` | Steps 13-20 |
| 22 | Wire up API client for all new endpoints | `caseDevApi.js` | All API steps |

### Phase 5: Analytics & Polish

| Step | Task | Files | Dependencies |
|------|------|-------|--------------|
| 23 | Build analytics aggregation service (reads `osprey_sessions`) | `caseAnalytics.js` | Phase 0 |
| 24 | Add analytics API endpoints | `cases.js` or new `analytics.js` route | Step 23 |
| 25 | Build analytics UI component | `CaseAnalytics.jsx` | Step 24 |
| 26 | Add case history/changelog viewer | `CaseHistory.jsx` | None |
| 27 | End-to-end testing + fixture creation | `test/` | All steps |

### Estimated File Count

- **New backend files**: 7 (db.js, sourceConnector.js, sources.js, contentAnalyzer.js, clinicalReviewSystem.js, caseBundler.js, caseAnalytics.js)
- **Modified backend files**: 9 (index.js, case.schema.js, caseGenerator.js, caseGeneratorSystem.js, cases.js, patient.js, assets.js, caseLoader.js, assetStorage.js + all route files for suitedemo migration)
- **New frontend files**: 8 (SourceBrowser.jsx, CasePreview.jsx, DryRunSimulator.jsx, AssetLibrary.jsx, CaseBundleManager.jsx, CaseAnalytics.jsx, CaseHistory.jsx, ValidationPanel.jsx)
- **Modified frontend files**: 9 (firebase.js, CaseDevDashboard.jsx, CaseFormEditor.jsx, sections/*.jsx, caseEditorStore.js, caseDevApi.js)
- **New scripts**: 1 (migrate-to-suitedemo.js)
- **Test fixtures**: 7 JSON/ZIP files
- **Total**: ~41 files touched

---

## Appendix A: Glossary

| Term | Definition |
|------|-----------|
| **Case** | A complete patient simulation scenario document |
| **Hidden Fact** | Information the patient only reveals when asked correctly |
| **Release Condition** | The specific student action that triggers hidden fact disclosure |
| **Rapport Gate** | A rapport score threshold that additionally controls disclosure depth |
| **Exam Action** | A physical exam maneuver that triggers the ExamOverlay |
| **Rubric Domain** | A scored competency area (e.g., rapport, history-taking) |
| **Bundle** | A portable case + assets package for import/export |
| **Dry Run** | A text-only test conversation with the Patient AI |
| **Clinical Review** | AI-powered analysis of case medical accuracy |

## Appendix B: Prompt Template Registry

| Prompt | File | Used By | Source Integration |
|--------|------|---------|-------------------|
| Case generation (full) | `caseGeneratorSystem.js:buildCaseGeneratorPrompt` | `POST /ai/generate` | **Yes** — injects RAG context from `gatherSourceContext()` as `## REFERENCE MATERIAL` section |
| Case refinement | `caseGeneratorSystem.js:buildCaseRefinerPrompt` | `POST /ai/refine` | Optional — can include linked source references |
| Section assist | `caseGeneratorSystem.js:buildSectionAssistPrompt` | `POST /ai/assist-section` | Optional — can reference attached sources |
| Clinical review | `clinicalReviewSystem.js:buildClinicalReviewPrompt` | `POST /ai/clinical-review` | **Yes** — cross-references case claims against linked articles |
| Patient system | `patientSystem.js:buildPatientSystemPrompt` | `POST /patient/respond` | No — uses case document only |
| Evaluator system | `evaluatorSystem.js:buildEvaluatorSystemPrompt` | `POST /evaluator/score` | No — uses case document + rubric only |

---

*This specification is designed to be implemented incrementally. Each phase delivers standalone value. Phase 1 (backend core) enables all three authoring pathways with enhanced validation. Phases 2-5 add portability, polish, and analytics.*
