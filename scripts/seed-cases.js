#!/usr/bin/env node

/**
 * Seed script — loads case JSON files from cases/ directory into Firestore.
 * Validates each case against the Joi schema before inserting.
 *
 * Usage:
 *   node scripts/seed-cases.js
 *
 * Requires:
 *   - GOOGLE_CLOUD_PROJECT or FIREBASE_PROJECT_ID environment variable
 *   - Firebase Admin SDK credentials (via GOOGLE_APPLICATION_CREDENTIALS or default)
 */

const fs = require('fs');
const path = require('path');

// Resolve modules from backend's node_modules
const BACKEND_DIR = path.join(__dirname, '..', 'backend');
const admin = require(path.join(BACKEND_DIR, 'node_modules', 'firebase-admin'));
const { validateCaseData } = require(path.join(BACKEND_DIR, 'src', 'schemas', 'case.schema'));

const CASES_DIR = path.join(__dirname, '..', 'cases');

async function main() {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
  if (!projectId) {
    console.error('Error: Set FIREBASE_PROJECT_ID or GOOGLE_CLOUD_PROJECT environment variable.');
    process.exit(1);
  }

  admin.initializeApp({ projectId });
  const db = admin.firestore();

  const files = fs.readdirSync(CASES_DIR).filter((f) => f.endsWith('.json'));

  if (files.length === 0) {
    console.log('No case files found in cases/ directory.');
    return;
  }

  let seeded = 0;
  let failed = 0;

  for (const file of files) {
    const filePath = path.join(CASES_DIR, file);
    const caseData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const caseId = caseData.caseId || path.basename(file, '.json');

    // Validate before writing
    const validation = validateCaseData(caseData);
    if (!validation.valid) {
      console.error(`\n  FAILED: ${file}`);
      for (const err of validation.errors) {
        console.error(`    ERROR: ${err.path} — ${err.message}`);
      }
      failed++;
      continue;
    }

    if (validation.warnings.length > 0) {
      console.warn(`  WARNINGS for ${file}:`);
      for (const warn of validation.warnings) {
        console.warn(`    ${warn.path} — ${warn.message}`);
      }
    }

    await db.collection('cases').doc(caseId).set(caseData);
    console.log(`  Seeded: ${caseId} (${caseData.metadata?.title || file})`);
    seeded++;
  }

  console.log(`\nDone. ${seeded} seeded, ${failed} failed out of ${files.length} file(s).`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
