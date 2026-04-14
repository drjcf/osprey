const express = require('express');
const admin = require('firebase-admin');
const { requireRole } = require('../middleware/requireRole');

const router = express.Router();

/**
 * POST /api/admin/set-role
 * Sets a user's role via Firebase custom claims.
 * Admin only.
 *
 * Body: { uid: string, role: "student" | "educator" | "admin" }
 */
router.post('/set-role', requireRole('admin'), async (req, res) => {
  try {
    const { uid, role } = req.body;

    if (!uid || !role) {
      return res.status(400).json({ error: 'Missing uid or role' });
    }

    const validRoles = ['student', 'educator', 'admin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        error: `Invalid role: "${role}". Valid roles: ${validRoles.join(', ')}`,
      });
    }

    // Prevent removing your own admin role
    if (uid === req.user.uid && role !== 'admin') {
      return res.status(400).json({ error: 'Cannot remove your own admin role' });
    }

    await admin.auth().setCustomUserClaims(uid, { role });

    // Also store in Firestore users collection for queryability
    await admin.firestore().collection('users').doc(uid).set(
      { role, updatedAt: admin.firestore.FieldValue.serverTimestamp() },
      { merge: true }
    );

    console.log(`[Admin] Set role "${role}" for user ${uid}`);
    res.json({ uid, role, message: `Role set to "${role}". User must re-authenticate for changes to take effect.` });
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      return res.status(404).json({ error: 'User not found' });
    }
    console.error('[Admin] Set role error:', err.message);
    res.status(500).json({ error: 'Failed to set role' });
  }
});

/**
 * GET /api/admin/users
 * Lists users with their roles. Admin only.
 * Returns users from the Firestore users collection.
 *
 * Query params:
 *   ?role=educator  — Filter by role
 *   ?limit=50       — Max results (default 50)
 */
router.get('/users', requireRole('admin'), async (req, res) => {
  try {
    const { role, limit = 50 } = req.query;
    let query = admin.firestore().collection('users').limit(Number(limit));

    if (role) {
      query = query.where('role', '==', role);
    }

    const snapshot = await query.get();
    const users = snapshot.docs.map((doc) => ({
      uid: doc.id,
      ...doc.data(),
    }));

    res.json({ users });
  } catch (err) {
    console.error('[Admin] List users error:', err.message);
    res.status(500).json({ error: 'Failed to list users' });
  }
});

/**
 * GET /api/admin/users/:uid
 * Gets a specific user's role and info. Admin only.
 */
router.get('/users/:uid', requireRole('admin'), async (req, res) => {
  try {
    const { uid } = req.params;

    // Get from Firebase Auth (authoritative for custom claims)
    const userRecord = await admin.auth().getUser(uid);
    const role = userRecord.customClaims?.role || 'student';

    res.json({
      uid,
      email: userRecord.email,
      displayName: userRecord.displayName,
      role,
      createdAt: userRecord.metadata.creationTime,
      lastSignIn: userRecord.metadata.lastSignInTime,
    });
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      return res.status(404).json({ error: 'User not found' });
    }
    console.error('[Admin] Get user error:', err.message);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

module.exports = router;
