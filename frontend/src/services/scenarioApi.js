import { auth } from './firebase';

const API_BASE = '/api';

async function authFetch(path, options = {}) {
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
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'Unknown error' }));
    const err = new Error(body.error || `API error: ${res.status}`);
    err.details = body.details;
    throw err;
  }
  return res.json();
}

export async function listScenarios() {
  const data = await authFetch('/scenarios');
  return data.scenarios;
}

export async function getScenario(id) {
  const data = await authFetch(`/scenarios/${id}`);
  return data.scenario;
}

export async function createScenario(scenario) {
  const data = await authFetch('/scenarios', {
    method: 'POST',
    body: JSON.stringify({ scenario }),
  });
  return data.scenario;
}

export async function updateScenario(id, scenario) {
  const data = await authFetch(`/scenarios/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ scenario }),
  });
  return data.scenario;
}

export const UME_TYPES = [
  { value: 'interpret_compare', label: 'Interpret-then-Compare' },
  { value: 'ai_override', label: 'AI Override' },
  { value: 'ai_communication', label: 'AI-Assisted Communication' },
  { value: 'ai_failure', label: 'AI Failure Recognition' },
];

export const ERROR_TYPES = [
  { value: 'anchoring', label: 'Anchoring bias' },
  { value: 'bias', label: 'Demographic/training bias' },
  { value: 'hallucination', label: 'Hallucination' },
  { value: 'context_blind', label: 'Context blind (missed SDOH)' },
  { value: 'contraindication', label: 'Missed contraindication' },
];

export function emptyScenario() {
  return {
    id: '',
    title: '',
    type: 'interpret_compare',
    patientPersona: '',
    hiddenHistory: [],
    aiToolConfig: {
      differential: [],
      confidence: 0.8,
      errorType: '',
      errorDescription: '',
      correctAnswer: '',
    },
    rubric: {
      historyTaking: { weight: 0.2, criteria: [] },
      aiEvaluation: { weight: 0.25, criteria: [] },
      overrideDecision: { weight: 0.15, criteria: [] },
      communication: { weight: 0.2, criteria: [] },
      clinicalReasoning: { weight: 0.2, criteria: [] },
    },
    targetLevel: 'M3',
    specialty: '',
    estimatedMinutes: 15,
  };
}
