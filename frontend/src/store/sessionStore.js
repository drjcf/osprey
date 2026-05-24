import { create } from 'zustand';

/**
 * Central session state store (Zustand).
 * Single source of truth for all session, conversation, avatar, STT, and exam state.
 */
const useSessionStore = create((set, get) => ({
  // Session metadata
  sessionId: null,
  caseId: null,
  caseData: null,
  status: 'idle', // idle | loading | active | ending | completed
  mode: 'initial', // initial | retry | followup
  previousSessionId: null,
  previousScorecard: null,
  attemptNumber: 1,

  // Conversation state
  transcript: [],
  conversationHistory: [], // Claude-format messages [{role, content}]
  rapportScore: 0,

  // Avatar state
  avatarReady: false,
  avatarSpeaking: false,

  // STT state
  isListening: false,
  interimTranscript: '',

  // Exam overlay state
  activeExamAction: null,
  examActionsPerformed: [],

  // Clinical AI Tool consults (UME scenarios)
  aiToolConsults: [],

  // Scorecard
  scorecard: null,

  // Processing state
  isProcessing: false,

  // Error state
  error: null,

  // --- Actions ---

  /**
   * Initializes a new session with case data.
   */
  startSession: (sessionId, caseId, caseData, { mode, previousSessionId, previousScorecard, attemptNumber, rapportScore: initialRapport } = {}) =>
    set({
      sessionId,
      caseId,
      caseData,
      status: 'active',
      mode: mode || 'initial',
      previousSessionId: previousSessionId || null,
      previousScorecard: previousScorecard || null,
      attemptNumber: attemptNumber || 1,
      transcript: [],
      conversationHistory: [],
      rapportScore: initialRapport || 0,
      examActionsPerformed: [],
      scorecard: null,
      error: null,
    }),

  /**
   * Adds a transcript entry and updates conversation history.
   */
  addTranscriptEntry: (entry) =>
    set((state) => {
      const transcript = [...state.transcript, entry];
      const claudeRole = entry.role === 'student' ? 'user' : 'assistant';
      const conversationHistory = [
        ...state.conversationHistory,
        { role: claudeRole, content: entry.text },
      ];
      return { transcript, conversationHistory };
    }),

  /**
   * Sets the active exam overlay action.
   */
  setExamAction: (action) =>
    set((state) => ({
      activeExamAction: action,
      examActionsPerformed: action
        ? [...state.examActionsPerformed, action]
        : state.examActionsPerformed,
    })),

  /**
   * Clears the active exam overlay.
   */
  clearExamAction: () => set({ activeExamAction: null }),

  /**
   * Records a Clinical AI Tool consult and appends a transcript turn so the
   * evaluator can see when the student engaged with the tool.
   */
  recordAIToolConsult: (aiToolConfig) =>
    set((state) => {
      const consult = {
        timestamp: new Date().toISOString(),
        differential: aiToolConfig.differential || [],
        confidence: aiToolConfig.confidence ?? null,
      };
      const transcriptEntry = {
        turn: state.transcript.length + 1,
        role: 'system',
        text: `[Clinical AI Tool consulted] Differential: ${(aiToolConfig.differential || []).join('; ')}. Confidence: ${Math.round((aiToolConfig.confidence ?? 0) * 100)}%.`,
        timestamp: consult.timestamp,
        examAction: null,
      };
      return {
        aiToolConsults: [...state.aiToolConsults, consult],
        transcript: [...state.transcript, transcriptEntry],
      };
    }),

  /**
   * Updates rapport score from Patient AI response.
   */
  setRapportScore: (score) => set({ rapportScore: score }),

  /**
   * Sets avatar readiness state.
   */
  setAvatarReady: (ready) => set({ avatarReady: ready }),

  /**
   * Sets avatar speaking state.
   */
  setAvatarSpeaking: (speaking) => set({ avatarSpeaking: speaking }),

  /**
   * Sets STT listening state.
   */
  setListening: (listening) => set({ isListening: listening }),

  /**
   * Updates the interim (partial) transcript from STT.
   */
  setInterimTranscript: (text) => set({ interimTranscript: text }),

  /**
   * Sets processing state (waiting for Patient AI response).
   */
  setProcessing: (processing) => set({ isProcessing: processing }),

  /**
   * Transitions session to ending state.
   */
  endSession: () => set({ status: 'ending' }),

  /**
   * Sets the scorecard and marks session as completed.
   */
  setScorecard: (scorecard) => set({ scorecard, status: 'completed' }),

  /**
   * Sets an error message.
   */
  setError: (error) => set({ error }),

  /**
   * Clears error state.
   */
  clearError: () => set({ error: null }),

  /**
   * Resets all state to initial values.
   */
  reset: () =>
    set({
      sessionId: null,
      caseId: null,
      caseData: null,
      status: 'idle',
      mode: 'initial',
      previousSessionId: null,
      previousScorecard: null,
      attemptNumber: 1,
      transcript: [],
      conversationHistory: [],
      rapportScore: 0,
      avatarReady: false,
      avatarSpeaking: false,
      isListening: false,
      interimTranscript: '',
      activeExamAction: null,
      examActionsPerformed: [],
      aiToolConsults: [],
      scorecard: null,
      isProcessing: false,
      error: null,
    }),
}));

export default useSessionStore;
