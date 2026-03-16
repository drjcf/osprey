#!/bin/bash
set -euo pipefail

# Deploy OSPREY backend to GCP Cloud Run
# Usage: ./scripts/deploy-backend.sh [PROJECT_ID] [REGION]

PROJECT_ID="${1:-$(gcloud config get-value project)}"
REGION="${2:-us-central1}"
SERVICE_NAME="osprey-backend"
IMAGE="gcr.io/${PROJECT_ID}/${SERVICE_NAME}"

echo "==> Building container image..."
cd "$(dirname "$0")/../backend"
gcloud builds submit --tag "${IMAGE}" --project "${PROJECT_ID}"

echo "==> Deploying to Cloud Run..."
gcloud run deploy "${SERVICE_NAME}" \
  --image "${IMAGE}" \
  --region "${REGION}" \
  --project "${PROJECT_ID}" \
  --platform managed \
  --allow-unauthenticated \
  --min-instances 1 \
  --max-instances 10 \
  --memory 512Mi \
  --cpu 1 \
  --timeout 300 \
  --set-env-vars "FIREBASE_PROJECT_ID=${PROJECT_ID},ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY},DEEPGRAM_API_KEY=${DEEPGRAM_API_KEY},HEYGEN_API_KEY=${HEYGEN_API_KEY}"

echo "==> Deploy complete."
gcloud run services describe "${SERVICE_NAME}" \
  --region "${REGION}" \
  --project "${PROJECT_ID}" \
  --format "value(status.url)"
