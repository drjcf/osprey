#!/usr/bin/env node

/**
 * Seed script — sets an educator or admin role on a Firebase user.
 *
 * Usage:
 *   node scripts/seed-educator.js <uid> [role]
 *
 * Arguments:
 *   uid   — Firebase Auth user UID (find in Firebase Console → Authentication)
 *   role  — "educator" (default) or "admin"
 *
 * Examples:
 *   node scripts/seed-educator.js abc123def456           # Set as educator
 *   node scripts/seed-educator.js abc123def456 admin     # Set as admin
 *
 * Requires:
 *   - FIREBASE_PROJECT_ID or GOOGLE_CLOUD_PROJECT environment variable
 *   - Firebase Admin SDK credentials (via GOOGLE_APPLICATION_CREDENTIALS or default)
 *
 * Note: The user must sign out and sign back in for custom claims to take effect,
 * or force a token refresh on the client side.
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', 'backend', '.env') });
const admin = require('firebase-admin');

async function main() {
  const uid = process.argv[2];
  const role = process.argv[3] || 'educator';

  if (!uid) {
    console.error('Usage: node scripts/seed-educator.js <uid> [role]');
    console.error('  uid  — Firebase Auth user UID');
    console.error('  role — "educator" (default) or "admin"');
    process.exit(1);
  }

  const validRoles = ['student', 'educator', 'admin'];
  if (!validRoles.includes(role)) {
    console.error(`Invalid role: "${role}". Valid: ${validRoles.join(', ')}`);
    process.exit(1);
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
  if (!projectId) {
    console.error('Error: Set FIREBASE_PROJECT_ID or GOOGLE_CLOUD_PROJECT environment variable.');
    process.exit(1);
  }

  admin.initializeApp({ projectId });

  try {
    // Verify user exists
    const user = await admin.auth().getUser(uid);
    console.log(`Found user: ${user.email || user.uid}`);
    console.log(`  Current claims: ${JSON.stringify(user.customClaims || {})}`);

    // Set custom claims
    await admin.auth().setCustomUserClaims(uid, { role });

    // Also write to Firestore users collection
    await admin.firestore().collection('users').doc(uid).set(
      {
        email: user.email || null,
        displayName: user.displayName || null,
        role,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    console.log(`\n  Role set to "${role}" for ${user.email || uid}`);
    console.log('  User must sign out and sign back in for changes to take effect.\n');
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      console.error(`User not found: ${uid}`);
      console.error('Check the UID in Firebase Console → Authentication.');
    } else {
      console.error('Error:', err.message);
    }
    process.exit(1);
  }
}

main();
