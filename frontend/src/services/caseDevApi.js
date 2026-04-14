import { auth } from './firebase';

const API_BASE = '/api';

/**
 * Makes an authenticated API request.
 */
async function apiFetch(path, options = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  const token = await user.getIdToken();

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || `API error: ${res.status}`);
    err.details = data.details;
    err.warnings = data.warnings;
    err.status = res.status;
    throw err;
  }
  return data;
}

// ─── Case CRUD ────────────────────────────────────────────

/**
 * Lists all cases (educator view — all statuses).
 */
export async function listAllCases() {
  const data = await apiFetch('/cases');
  return data.cases;
}

/**
 * Gets a full case document.
 */
export async function getCase(caseId) {
  const data = await apiFetch(`/cases/${caseId}`);
  return data.case;
}

/**
 * Creates a new case (draft).
 */
export async function createCase(caseData) {
  const data = await apiFetch('/cases', {
    method: 'POST',
    body: JSON.stringify({ caseData }),
  });
  return { case: data.case, warnings: data.warnings };
}

/**
 * Updates an existing case (full replace).
 */
export async function updateCase(caseId, caseData) {
  const data = await apiFetch(`/cases/${caseId}`, {
    method: 'PUT',
    body: JSON.stringify({ caseData }),
  });
  return { case: data.case, warnings: data.warnings };
}

/**
 * Changes case lifecycle status.
 */
export async function updateCaseStatus(caseId, status, notes) {
  const data = await apiFetch(`/cases/${caseId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, notes }),
  });
  return data.case;
}

/**
 * Deletes a case.
 */
export async function deleteCase(caseId) {
  await apiFetch(`/cases/${caseId}`, { method: 'DELETE' });
}

/**
 * Validates case data without saving.
 */
export async function validateCase(caseData) {
  return apiFetch('/cases/validate', {
    method: 'POST',
    body: JSON.stringify({ caseData }),
  });
}

/**
 * Gets rendered AI prompts for a case.
 */
export async function getCasePrompts(caseId) {
  return apiFetch(`/cases/${caseId}/prompts`);
}

/**
 * Duplicates a case (creates a draft copy).
 */
export async function duplicateCase(caseId) {
  const data = await apiFetch(`/cases/${caseId}/duplicate`, { method: 'POST' });
  return data.case;
}

// ─── AI Generation ────────────────────────────────────────

/**
 * Generates a case from a scenario description via AI.
 */
export async function aiGenerateCase({ scenario, difficulty, targetYear, focusDomains, numHiddenFacts, numPhysicalExams }) {
  return apiFetch('/cases/ai/generate', {
    method: 'POST',
    body: JSON.stringify({ scenario, difficulty, targetYear, focusDomains, numHiddenFacts, numPhysicalExams }),
  });
}

/**
 * Refines a section of an existing case via AI.
 */
export async function aiRefineCase({ caseData, section, instruction }) {
  return apiFetch('/cases/ai/refine', {
    method: 'POST',
    body: JSON.stringify({ caseData, section, instruction }),
  });
}

// ─── Assets ───────────────────────────────────────────────

/**
 * Lists assets with optional filters.
 */
export async function listAssets({ bodySystem, type, examType, tag } = {}) {
  const params = new URLSearchParams();
  if (bodySystem) params.set('bodySystem', bodySystem);
  if (type) params.set('type', type);
  if (examType) params.set('examType', examType);
  if (tag) params.set('tag', tag);
  const qs = params.toString();
  const data = await apiFetch(`/assets${qs ? `?${qs}` : ''}`);
  return data.assets;
}

/**
 * Uploads an asset file with metadata.
 * Uses FormData (not JSON) for multipart upload.
 */
export async function uploadAsset(file, metadata) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  const token = await user.getIdToken();

  const formData = new FormData();
  formData.append('file', file);
  Object.entries(metadata).forEach(([key, value]) => {
    if (value != null) formData.append(key, String(value));
  });

  const res = await fetch(`${API_BASE}/assets/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Upload failed: ${res.status}`);
  }
  return data.asset;
}

/**
 * Deletes an asset.
 */
export async function deleteAsset(assetId) {
  await apiFetch(`/assets/${assetId}`, { method: 'DELETE' });
}

// ─── User Role ────────────────────────────────────────────

/**
 * Gets the current user's role from Firebase custom claims.
 * Forces a token refresh to get latest claims.
 */
export async function getCurrentUserRole() {
  const user = auth.currentUser;
  if (!user) return 'student';
  // Don't force refresh — use cached token to avoid race conditions with other API calls
  const tokenResult = await user.getIdTokenResult(false);
  return tokenResult.claims.role || 'student';
}
