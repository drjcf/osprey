import { auth } from './firebase';
import { LOCAL_CASES, LOCAL_CASE_FULL } from './localCaseData';

const API_BASE = '/api';

/**
 * Gets the current user's Firebase ID token for API authentication.
 * @returns {Promise<string>} Firebase ID token
 */
async function getAuthToken() {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  return user.getIdToken();
}

/**
 * Makes an authenticated API request.
 * @param {string} path - API path (e.g., '/cases')
 * @param {Object} options - Fetch options
 * @returns {Promise<Response>}
 */
async function apiFetch(path, options = {}) {
  const token = await getAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (!res.ok && !options.stream) {
    const body = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(body.error || `API error: ${res.status}`);
  }

  return res;
}

/**
 * Fetches frontend API keys (Deepgram, HeyGen).
 * Falls back to empty config in local dev mode.
 * @returns {Promise<{deepgramApiKey: string, heygenApiKey: string}>}
 */
export async function getConfig() {
  try {
    const res = await apiFetch('/config');
    return res.json();
  } catch {
    console.warn('[API] Backend unavailable — using local dev mode');
    return { deepgramApiKey: '', heygenApiKey: '' };
  }
}

/**
 * Lists available cases. Falls back to local data if backend is down.
 * @returns {Promise<Array>}
 */
export async function listCases() {
  try {
    const res = await apiFetch('/cases');
    const data = await res.json();
    return data.cases;
  } catch {
    console.warn('[API] Backend unavailable — using local case data');
    return LOCAL_CASES;
  }
}

/**
 * Gets a full case document. Falls back to local data if backend is down.
 * @param {string} caseId
 * @returns {Promise<Object>}
 */
export async function getCase(caseId) {
  try {
    const res = await apiFetch(`/cases/${caseId}`);
    const data = await res.json();
    return data.case;
  } catch {
    console.warn('[API] Backend unavailable — using local case data');
    return LOCAL_CASE_FULL;
  }
}

/**
 * Creates a new encounter session. Falls back to local session in dev mode.
 * @param {string} caseId
 * @returns {Promise<Object>}
 */
export async function createSession(caseId, { mode, previousSessionId } = {}) {
  try {
    const res = await apiFetch('/session', {
      method: 'POST',
      body: JSON.stringify({ caseId, mode: mode || 'initial', previousSessionId }),
    });
    const data = await res.json();
    return { session: data.session, previousScorecard: data.previousScorecard || null };
  } catch {
    console.warn('[API] Backend unavailable — creating local session');
    return {
      session: {
        sessionId: `local-${Date.now()}`,
        userId: auth.currentUser?.uid || 'local',
        caseId,
        mode: mode || 'initial',
        previousSessionId: previousSessionId || null,
        attemptNumber: 1,
        status: 'active',
        transcript: [],
        examActionsPerformed: [],
        rapportScore: 0,
        scorecard: null,
      },
      previousScorecard: null,
    };
  }
}

/**
 * Updates a session (transcript, status, etc.).
 * @param {string} sessionId
 * @param {Object} updates
 * @returns {Promise<void>}
 */
export async function updateSession(sessionId, updates) {
  try {
    await apiFetch(`/session/${sessionId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  } catch {
    // Silent fail in local dev — session state lives in Zustand
  }
}

/**
 * Sends a student utterance to the Patient AI and returns an SSE event source.
 * @param {Object} params
 * @returns {Promise<ReadableStream>} SSE stream
 */
export async function sendUtterance({ sessionId, caseId, utterance, conversationHistory, rapportScore, mode, previousSessionId }) {
  const token = await getAuthToken();

  const res = await fetch(`${API_BASE}/patient/respond`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ sessionId, caseId, utterance, conversationHistory, rapportScore, mode, previousSessionId }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(body.error || `Patient AI error: ${res.status}`);
  }

  return res;
}

/**
 * Scores a completed session.
 * @param {Object} params
 * @returns {Promise<Object>} Scorecard document
 */
export async function scoreSession({ sessionId, caseId, transcript, examActionsPerformed, mode, previousSessionId, aiToolConsults }) {
  const res = await apiFetch('/evaluator/score', {
    method: 'POST',
    body: JSON.stringify({ sessionId, caseId, transcript, examActionsPerformed, mode, previousSessionId, aiToolConsults }),
  });
  const data = await res.json();
  return data.scorecard;
}
