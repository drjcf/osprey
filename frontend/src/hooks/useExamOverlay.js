import { useRef, useCallback } from 'react';
import useSessionStore from '../store/sessionStore';

/**
 * Custom hook for managing the physical exam overlay.
 * Handles video playback, audio playback via Web Audio API, and auto-dismiss.
 *
 * @param {Object} caseData - Case document with physicalExam map
 * @returns {{ triggerExam: Function, dismissExam: Function, currentExam: Object|null }}
 */
export default function useExamOverlay(caseData) {
  const audioContextRef = useRef(null);
  const audioSourceRef = useRef(null);
  const dismissTimerRef = useRef(null);

  const activeExamAction = useSessionStore((s) => s.activeExamAction);
  const setExamAction = useSessionStore((s) => s.setExamAction);
  const clearExamAction = useSessionStore((s) => s.clearExamAction);

  /**
   * Resolves the exam data from the case schema for a given action key.
   * @param {string} actionKey - e.g., "auscultation_cardiac"
   * @returns {Object|null} Exam data from case physicalExam map
   */
  const getExamData = useCallback(
    (actionKey) => {
      if (!caseData?.physicalExam) return null;
      for (const [, exam] of Object.entries(caseData.physicalExam)) {
        if (exam.action === actionKey) return exam;
      }
      return null;
    },
    [caseData]
  );

  /**
   * Triggers the exam overlay for a given action.
   * @param {string} actionKey - The exam action key from Patient AI response
   */
  const triggerExam = useCallback(
    (actionKey) => {
      const examData = getExamData(actionKey);
      if (!examData) {
        console.warn('[ExamOverlay] Unknown exam action:', actionKey);
        return;
      }

      setExamAction(actionKey);

      // Play exam audio via Web Audio API
      try {
        if (!audioContextRef.current) {
          audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
        }

        fetch(`/${examData.audioAsset}`)
          .then((res) => res.arrayBuffer())
          .then((buffer) => audioContextRef.current.decodeAudioData(buffer))
          .then((audioBuffer) => {
            const source = audioContextRef.current.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioContextRef.current.destination);
            source.start(0);
            audioSourceRef.current = source;
          })
          .catch((err) => {
            console.warn('[ExamOverlay] Audio playback failed:', err.message);
          });
      } catch (err) {
        console.warn('[ExamOverlay] Web Audio API error:', err.message);
      }
    },
    [getExamData, setExamAction]
  );

  /**
   * Dismisses the exam overlay and cleans up audio.
   */
  const dismissExam = useCallback(() => {
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
      } catch {
        // Already stopped
      }
      audioSourceRef.current = null;
    }
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    clearExamAction();
  }, [clearExamAction]);

  /**
   * Called when the exam video ends. Starts the 4-second auto-dismiss timer.
   */
  const onVideoEnded = useCallback(() => {
    dismissTimerRef.current = setTimeout(() => {
      dismissExam();
    }, 4000);
  }, [dismissExam]);

  const currentExam = activeExamAction ? getExamData(activeExamAction) : null;

  return { triggerExam, dismissExam, onVideoEnded, currentExam, isActive: !!activeExamAction };
}
