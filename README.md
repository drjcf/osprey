# Project OSPREY - Clinical Simulation Platform

AI-powered clinical patient simulation platform where medical students conduct voice-interactive patient encounters with a photorealistic avatar, with automated competency assessment.

## Quick Start

### Prerequisites
- Node.js 20 LTS
- GCP project with Secret Manager, Cloud Run, Firestore
- Firebase project with Auth enabled
- API keys: Anthropic, Deepgram, HeyGen

### Local Development

```bash
# Backend
cd backend
npm install
# Set environment variables for local dev (see below)
npm run dev

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```

### Environment Variables (Local Dev)

The backend falls back to environment variables when GCP Secret Manager is unavailable:

```bash
export ANTHROPIC_API_KEY="your-anthropic-api-key"
export DEEPGRAM_API_KEY="your-deepgram-api-key"
export HEYGEN_API_KEY="your-heygen-api-key"
export FIREBASE_PROJECT_ID="cosknow"
```

### Seed Demo Case

```bash
export FIREBASE_PROJECT_ID="your-project-id"
export GOOGLE_APPLICATION_CREDENTIALS="/path/to/service-account.json"
node scripts/seed-cases.js
```

### Deploy

```bash
# Backend (Cloud Run)
./scripts/deploy-backend.sh YOUR_PROJECT_ID

# Frontend (Firebase Hosting)
./scripts/deploy-frontend.sh YOUR_PROJECT_ID
```

## Architecture

See `OSPREY_Build_Specification_v1.md` and `OSPREY_Architecture_Design.md` for full details.

## Phase 1 Demo Case

- **Mr. Johnson** - 52M presenting with chest pain (NSTEMI)
- Includes hidden history, physical exam overlays, 7-domain competency rubric
