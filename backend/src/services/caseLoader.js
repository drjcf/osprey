const admin = require('firebase-admin');
const { scenarioToCase } = require('./scenarioToCase');

/**
 * Gets the Firestore database instance.
 * @returns {FirebaseFirestore.Firestore}
 */
function getDb() {
  return admin.firestore();
}

/**
 * Allowed status transitions for case lifecycle.
 */
const ALLOWED_TRANSITIONS = {
  draft: ['review', 'published'],
  review: ['draft', 'published'],
  published: ['archived'],
  archived: ['published'],
};

// ─── Read Operations ──────────────────────────────────────

/**
 * Lists published cases (for students). Returns metadata only.
 * @returns {Promise<Array>}
 */
async function listCases() {
  const snapshot = await getDb()
    .collection('osprey_cases')
    .where('status', '==', 'published')
    .get();

  // Also include legacy cases without a status field (backward compat)
  const legacySnapshot = await getDb()
    .collection('osprey_cases')
    .get();

  const seen = new Set();
  const results = [];

  // Published cases first
  for (const doc of snapshot.docs) {
    seen.add(doc.id);
    results.push(formatCaseListItem(doc));
  }

  // Legacy cases (no status field) — treat as published
  for (const doc of legacySnapshot.docs) {
    if (seen.has(doc.id)) continue;
    const data = doc.data();
    if (!data.status) {
      results.push(formatCaseListItem(doc));
    }
  }

  return results;
}

/**
 * Lists all cases for educators (all statuses).
 * @returns {Promise<Array>}
 */
async function listCasesForEducator() {
  const snapshot = await getDb().collection('osprey_cases').get();
  return snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      ...formatCaseListItem(doc),
      status: data.status || 'published',
      createdBy: data.createdBy || null,
      createdAt: data.createdAt || null,
      updatedAt: data.updatedAt || null,
    };
  });
}

/**
 * Formats a Firestore doc into a case list item (metadata only).
 */
function formatCaseListItem(doc) {
  const data = doc.data();
  return {
    caseId: doc.id,
    title: data.metadata?.title || doc.id,
    difficulty: data.metadata?.difficulty || 'unknown',
    estimatedMinutes: data.metadata?.estimatedMinutes || null,
    targetYear: data.metadata?.targetYear || null,
    tags: data.metadata?.tags || [],
    specialty: data.metadata?.specialty || null,
    category: data.metadata?.category || null,
  };
}

/**
 * Retrieves a full case document by ID.
 * @param {string} caseId
 * @returns {Promise<Object>}
 * @throws {Error} If case not found
 */
async function getCase(caseId) {
  const doc = await getDb().collection('osprey_cases').doc(caseId).get();
  if (doc.exists) {
    return { caseId: doc.id, ...doc.data() };
  }

  // Fallback: synthesize from a UME scenario document
  const scenarioDoc = await getDb().collection('osprey_scenarios').doc(caseId).get();
  if (scenarioDoc.exists) {
    return scenarioToCase({ id: scenarioDoc.id, ...scenarioDoc.data() });
  }

  throw new Error(`Case not found: ${caseId}`);
}

// ─── Write Operations ─────────────────────────────────────

/**
 * Creates a new case document.
 * @param {string} caseId
 * @param {Object} caseData - Full case data (validated before calling)
 * @param {string} createdBy - UID of the creating educator
 * @returns {Promise<Object>} Created case document
 */
async function createCase(caseId, caseData, createdBy) {
  const existing = await getDb().collection('osprey_cases').doc(caseId).get();
  if (existing.exists) {
    throw new Error(`Case already exists: ${caseId}`);
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  const doc = {
    ...caseData,
    caseId,
    status: caseData.status || 'draft',
    createdBy,
    createdAt: now,
    updatedAt: now,
    publishedAt: null,
    archivedAt: null,
    changelog: [{
      version: caseData.version || '1.0.0',
      date: new Date().toISOString(),
      author: createdBy,
      notes: 'Initial creation',
    }],
  };

  await getDb().collection('osprey_cases').doc(caseId).set(doc);
  return { caseId, ...doc, createdAt: new Date(), updatedAt: new Date() };
}

/**
 * Updates an existing case document (full replace of case content).
 * @param {string} caseId
 * @param {Object} caseData - Updated case data (validated before calling)
 * @param {string} updatedBy - UID of the updating educator
 * @returns {Promise<Object>}
 */
async function updateCase(caseId, caseData, updatedBy) {
  const docRef = getDb().collection('osprey_cases').doc(caseId);
  const existing = await docRef.get();
  if (!existing.exists) {
    throw new Error(`Case not found: ${caseId}`);
  }

  const existingData = existing.data();
  const now = admin.firestore.FieldValue.serverTimestamp();

  // Preserve lifecycle fields, update content
  const updated = {
    ...caseData,
    caseId,
    status: existingData.status || 'draft',
    createdBy: existingData.createdBy,
    createdAt: existingData.createdAt,
    updatedAt: now,
    publishedAt: existingData.publishedAt,
    archivedAt: existingData.archivedAt,
    changelog: existingData.changelog || [],
  };

  await docRef.set(updated);
  return { caseId, ...updated };
}

/**
 * Updates the lifecycle status of a case.
 * @param {string} caseId
 * @param {string} newStatus
 * @param {string} updatedBy - UID of the user making the change
 * @param {string} [notes] - Optional notes for the changelog
 * @returns {Promise<Object>}
 * @throws {Error} If transition is not allowed
 */
async function updateCaseStatus(caseId, newStatus, updatedBy, notes) {
  const docRef = getDb().collection('osprey_cases').doc(caseId);
  const existing = await docRef.get();
  if (!existing.exists) {
    throw new Error(`Case not found: ${caseId}`);
  }

  const data = existing.data();
  const currentStatus = data.status || 'draft';

  // Validate transition
  const allowed = ALLOWED_TRANSITIONS[currentStatus];
  if (!allowed || !allowed.includes(newStatus)) {
    throw new Error(
      `Invalid status transition: ${currentStatus} → ${newStatus}. Allowed: ${(allowed || []).join(', ')}`
    );
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  const update = {
    status: newStatus,
    updatedAt: now,
  };

  if (newStatus === 'published') {
    update.publishedAt = now;
  }
  if (newStatus === 'archived') {
    update.archivedAt = now;
  }

  // Add changelog entry
  const changelog = data.changelog || [];
  changelog.push({
    version: data.version || '1.0.0',
    date: new Date().toISOString(),
    author: updatedBy,
    notes: notes || `Status changed to ${newStatus}`,
  });
  update.changelog = changelog;

  await docRef.update(update);
  return { caseId, ...data, ...update };
}

/**
 * Deletes a case document.
 * Only allowed for draft cases (or by admin for any status).
 * @param {string} caseId
 * @param {string} deletedBy - UID of the user
 * @param {string} userRole - Role of the user
 * @returns {Promise<void>}
 */
async function deleteCase(caseId, deletedBy, userRole) {
  const docRef = getDb().collection('osprey_cases').doc(caseId);
  const existing = await docRef.get();
  if (!existing.exists) {
    throw new Error(`Case not found: ${caseId}`);
  }

  const data = existing.data();
  const status = data.status || 'published';

  // Only admins can delete non-draft cases
  if (status !== 'draft' && userRole !== 'admin') {
    throw new Error(`Cannot delete case with status "${status}". Only draft cases can be deleted by educators.`);
  }

  // Only the creator or an admin can delete
  if (data.createdBy && data.createdBy !== deletedBy && userRole !== 'admin') {
    throw new Error('Only the case creator or an admin can delete this case.');
  }

  await docRef.delete();
}

/**
 * Creates or updates a case document (used by seed script).
 * @param {string} caseId
 * @param {Object} caseData
 * @returns {Promise<void>}
 */
async function upsertCase(caseId, caseData) {
  await getDb().collection('osprey_cases').doc(caseId).set(caseData);
}

module.exports = {
  listCases,
  listCasesForEducator,
  getCase,
  createCase,
  updateCase,
  updateCaseStatus,
  deleteCase,
  upsertCase,
};
