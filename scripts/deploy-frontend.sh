#!/bin/bash
set -euo pipefail

# Deploy OSPREY frontend to Firebase Hosting
# Usage: ./scripts/deploy-frontend.sh [PROJECT_ID]

PROJECT_ID="${1:-$(gcloud config get-value project)}"

echo "==> Building frontend..."
cd "$(dirname "$0")/../frontend"
npm ci
npm run build

echo "==> Deploying to Firebase Hosting..."
npx firebase deploy --only hosting --project "${PROJECT_ID}"

echo "==> Deploy complete."
