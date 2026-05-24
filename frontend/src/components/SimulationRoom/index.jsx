import React, { useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import useSessionStore from '../../store/sessionStore';
import useSession from '../../hooks/useSession';
import AvatarPanel from './AvatarPanel';
import ExamOverlay from './ExamOverlay';
import TranscriptPanel from './TranscriptPanel';
import ControlBar from './ControlBar';
import ClinicalAIToolPanel from './ClinicalAIToolPanel';

/**
 * SimulationRoom — Main encounter UI composing all panels.
 * Entry point: /session/:caseId
 */
export default function SimulationRoom() {
  const { caseId } = useParams();
  const [searchParams] = useSearchParams();
  const sessionMode = searchParams.get('mode') || 'initial';
  const previousSessionId = searchParams.get('prev') || null;

  const navigate = useNavigate();
  const status = useSessionStore((s) => s.status);
  const error = useSessionStore((s) => s.error);
  const isListening = useSessionStore((s) => s.isListening);
  const caseData = useSessionStore((s) => s.caseData);
  const clearError = useSessionStore((s) => s.clearError);
  const mode = useSessionStore((s) => s.mode);
  const attemptNumber = useSessionStore((s) => s.attemptNumber);
  const recordAIToolConsult = useSessionStore((s) => s.recordAIToolConsult);

  const {
    initSession,
    endEncounter,
    startListening,
    stopListening,
    startAvatar,
    videoRef,
    examOverlay,
  } = useSession(caseId, { mode: sessionMode, previousSessionId });

  // Initialize session on mount
  useEffect(() => {
    initSession();
  }, [initSession]);

  // Start avatar when case data is loaded and session is active
  useEffect(() => {
    if (status === 'active' && caseData) {
      startAvatar();
    }
  }, [status, caseData, startAvatar]);

  const handleToggleMic = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Scoring/ending state
  if (status === 'ending') {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-osprey-400 border-t-transparent rounded-full animate-spin mx-auto mb-6" />
          <h2 className="text-xl font-semibold text-white mb-2">Scoring Your Encounter</h2>
          <p className="text-gray-400">The evaluator is reviewing your transcript...</p>
        </div>
      </div>
    );
  }

  // Loading state
  if (status === 'idle' || status === 'loading') {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-osprey-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Loading encounter...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="text-gray-400 hover:text-white text-sm transition-colors"
          >
            &larr;
          </button>
          <h1 className="text-lg font-bold text-white">OSPREY</h1>
          <span className="text-gray-500">|</span>
          <span className="text-gray-300 text-sm">
            {caseData?.metadata?.title || 'Clinical Encounter'}
          </span>
          {mode === 'retry' && (
            <span className="px-2 py-0.5 text-xs rounded-full bg-yellow-400/10 text-yellow-400">
              Retry (Attempt {attemptNumber})
            </span>
          )}
          {mode === 'followup' && (
            <span className="px-2 py-0.5 text-xs rounded-full bg-osprey-400/10 text-osprey-400">
              Follow-Up Visit{caseData?.followUp?.timeElapsed ? ` — ${caseData.followUp.timeElapsed} later` : ''}
            </span>
          )}
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="mx-6 mt-2 px-4 py-2 bg-red-900/50 border border-red-700 rounded-lg flex items-center justify-between">
          <p className="text-red-300 text-sm">{error}</p>
          <button onClick={clearError} className="text-red-400 hover:text-red-200 text-sm ml-4">
            Dismiss
          </button>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex gap-4 p-4 min-h-0">
        {/* Avatar + Exam Overlay — 65% */}
        <div className="w-[65%] relative">
          <AvatarPanel videoRef={videoRef} />
          <ClinicalAIToolPanel
            aiToolConfig={caseData?.aiToolConfig}
            onConsult={recordAIToolConsult}
          />
          <ExamOverlay
            currentExam={examOverlay.currentExam}
            onVideoEnded={examOverlay.onVideoEnded}
            onDismiss={examOverlay.dismissExam}
          />
        </div>

        {/* Transcript — 35% */}
        <div className="w-[35%]">
          <TranscriptPanel />
        </div>
      </div>

      {/* Control Bar */}
      <ControlBar onToggleMic={handleToggleMic} onEndEncounter={endEncounter} onExit={() => navigate('/')} />
    </div>
  );
}
