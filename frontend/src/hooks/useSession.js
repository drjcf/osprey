import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useSessionStore from '../store/sessionStore';
import { getConfig, getCase, createSession, updateSession, sendUtterance, scoreSession } from '../services/api';
import useDeepgram from './useDeepgram';
import useHeyGen from './useHeyGen';
import useExamOverlay from './useExamOverlay';

/**
 * Orchestrates the full session lifecycle.
 * Composes Deepgram, HeyGen, and ExamOverlay hooks into a unified session flow.
 *
 * @param {string} caseId - Case ID from route params
 * @returns {Object} Session state and control functions
 */
export default function useSession(caseId, { mode: sessionMode = 'initial', previousSessionId = null } = {}) {
  const navigate = useNavigate();
  const [config, setConfig] = useState(null);
  const sentenceBufferRef = useRef('');

  const store = useSessionStore();
  const {
    sessionId, caseData, status, transcript, conversationHistory,
    rapportScore, examActionsPerformed, aiToolConsults, isProcessing,
    startSession, addTranscriptEntry, setRapportScore,
    setExamAction, setProcessing, endSession, setScorecard, setError,
  } = store;

  const { startAvatar, speak, stopAvatar, videoRef } = useHeyGen(
    config?.heygenApiKey,
    caseData
  );

  const { triggerExam, dismissExam, onVideoEnded, currentExam, isActive: examActive } = useExamOverlay(caseData);

  /**
   * Processes a finalized utterance from Deepgram STT.
   * Sends to Patient AI and handles the streamed response.
   */
  const handleUtterance = useCallback(
    async (text) => {
      if (!sessionId || !caseId || isProcessing) return;

      // Add student turn to transcript
      const studentEntry = {
        turn: transcript.length + 1,
        role: 'student',
        text,
        timestamp: new Date().toISOString(),
        examAction: null,
      };
      addTranscriptEntry(studentEntry);
      setProcessing(true);

      try {
        const res = await sendUtterance({
          sessionId,
          caseId,
          utterance: text,
          conversationHistory,
          rapportScore,
          mode: sessionMode,
          previousSessionId,
        });

        // Parse SSE stream
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        sentenceBufferRef.current = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('event: ')) {
              const eventType = line.slice(7).trim();
              continue;
            }
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6);
              try {
                const data = JSON.parse(dataStr);

                // Check what event type this data belongs to by looking at fields
                if (data.fullText !== undefined) {
                  // 'complete' event
                  const patientEntry = {
                    turn: transcript.length + 2,
                    role: 'patient',
                    text: data.fullText,
                    timestamp: new Date().toISOString(),
                    examAction: data.examAction || null,
                  };
                  addTranscriptEntry(patientEntry);

                  // Send text to avatar, stripping stage directions like *shivers* or (pauses)
                  const spokenText = data.fullText
                    .replace(/\*[^*]+\*/g, '')
                    .replace(/\([^)]+\)/g, '')
                    .replace(/\[[^\]]+\]/g, '')
                    .replace(/\s{2,}/g, ' ')
                    .trim();
                  if (spokenText) await speak(spokenText);

                  // Update rapport
                  if (typeof data.updatedRapportScore === 'number') {
                    setRapportScore(data.updatedRapportScore);
                  }

                  // Handle exam action
                  if (data.examAction) {
                    triggerExam(data.examAction);
                  }

                  // Persist to Firestore (non-blocking)
                  updateSession(sessionId, {
                    transcript: [...transcript, studentEntry, patientEntry],
                    rapportScore: data.updatedRapportScore ?? rapportScore,
                    examActionsPerformed: data.examAction
                      ? [...examActionsPerformed, data.examAction]
                      : examActionsPerformed,
                  }).catch((err) => console.warn('[Session] Firestore update failed:', err.message));
                } else if (data.message) {
                  // 'error' event
                  setError(data.message);
                }
                // 'token' events are handled by the avatar via the complete event
              } catch {
                // Ignore malformed JSON
              }
            }
          }
        }
      } catch (err) {
        console.error('[Session] Utterance error:', err.message);
        setError('Failed to get patient response. Please try again.');
      } finally {
        setProcessing(false);
      }
    },
    [
      sessionId, caseId, isProcessing, transcript, conversationHistory,
      rapportScore, examActionsPerformed, addTranscriptEntry, setProcessing,
      setRapportScore, setError, speak, triggerExam,
    ]
  );

  const { startListening, stopListening } = useDeepgram(
    config?.deepgramApiKey,
    handleUtterance
  );

  /**
   * Initializes the session: loads config, case, creates session, starts services.
   */
  const initSession = useCallback(async () => {
    if (status !== 'idle') return;
    store.reset();

    try {
      // Load API config and case data
      const [configData, caseDoc] = await Promise.all([getConfig(), getCase(caseId)]);
      setConfig(configData);

      // Create session in Firestore
      const { session, previousScorecard } = await createSession(caseId, { mode: sessionMode, previousSessionId });
      startSession(session.sessionId, caseId, caseDoc, {
        mode: sessionMode,
        previousSessionId,
        previousScorecard,
        attemptNumber: session.attemptNumber,
        rapportScore: session.rapportScore,
      });
    } catch (err) {
      console.error('[Session] Init error:', err.message);
      setError('Failed to start session: ' + err.message);
    }
  }, [caseId, status, startSession, setError]);

  /**
   * Ends the encounter and triggers scoring.
   */
  const endEncounter = useCallback(async () => {
    endSession();
    stopListening();
    await stopAvatar();

    try {
      setProcessing(true);
      const scorecard = await scoreSession({
        sessionId,
        caseId,
        transcript,
        examActionsPerformed,
        mode: sessionMode,
        previousSessionId,
        aiToolConsults,
      });
      setScorecard(scorecard);
      navigate(`/scorecard/${sessionId}`);
    } catch (err) {
      console.error('[Session] Scoring error:', err.message);
      setError('Failed to generate scorecard: ' + err.message);
    } finally {
      setProcessing(false);
    }
  }, [
    sessionId, caseId, transcript, examActionsPerformed, aiToolConsults,
    endSession, stopListening, stopAvatar, setProcessing, setScorecard, setError, navigate,
  ]);

  return {
    initSession,
    endEncounter,
    startListening,
    stopListening,
    startAvatar,
    videoRef,
    examOverlay: { currentExam, isActive: examActive, dismissExam, onVideoEnded },
  };
}
