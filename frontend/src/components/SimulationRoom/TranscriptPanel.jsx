import React, { useEffect, useRef, useState } from 'react';
import useSessionStore from '../../store/sessionStore';

/**
 * TranscriptPanel — Scrolling transcript with optional prior-attempt tab.
 * Shows student and patient turns with color coding.
 * In retry/followup mode, adds a "Previous" tab with prior session info.
 */
export default function TranscriptPanel() {
  const transcript = useSessionStore((s) => s.transcript);
  const interimTranscript = useSessionStore((s) => s.interimTranscript);
  const isProcessing = useSessionStore((s) => s.isProcessing);
  const mode = useSessionStore((s) => s.mode);
  const previousScorecard = useSessionStore((s) => s.previousScorecard);
  const caseData = useSessionStore((s) => s.caseData);
  const scrollRef = useRef(null);

  const hasPrevious = (mode === 'retry' || mode === 'followup') && previousScorecard;
  const [activeTab, setActiveTab] = useState('conversation');

  // Auto-scroll to bottom on new entries
  useEffect(() => {
    if (scrollRef.current && activeTab === 'conversation') {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript, interimTranscript, activeTab]);

  return (
    <div className="flex flex-col h-full bg-gray-800 rounded-lg">
      {/* Tab Header */}
      <div className="px-4 py-2 border-b border-gray-700 flex items-center gap-1">
        <button
          onClick={() => setActiveTab('conversation')}
          className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded transition-colors ${
            activeTab === 'conversation'
              ? 'text-white bg-gray-700'
              : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          Transcript
        </button>
        {hasPrevious && (
          <button
            onClick={() => setActiveTab('previous')}
            className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded transition-colors ${
              activeTab === 'previous'
                ? 'text-white bg-gray-700'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {mode === 'retry' ? 'Prior Attempt' : 'Prior Visit'}
          </button>
        )}
      </div>

      {/* Conversation Tab */}
      {activeTab === 'conversation' && (
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {transcript.length === 0 && !interimTranscript && (
            <p className="text-gray-500 text-sm italic">
              Begin speaking to start the encounter...
            </p>
          )}

          {transcript.map((entry, idx) => (
            <div key={idx} className="flex gap-3">
              <div
                className={`w-1.5 rounded-full flex-shrink-0 ${
                  entry.role === 'student' ? 'bg-blue-400' : 'bg-green-400'
                }`}
              />
              <div>
                <span
                  className={`text-xs font-semibold uppercase ${
                    entry.role === 'student' ? 'text-blue-400' : 'text-green-400'
                  }`}
                >
                  {entry.role === 'student' ? 'You' : 'Patient'}
                </span>
                <p className="text-gray-200 text-sm mt-0.5">{entry.text}</p>
                {entry.examAction && (
                  <span className="inline-block mt-1 px-2 py-0.5 text-xs bg-osprey-700 text-osprey-200 rounded">
                    Exam: {entry.examAction}
                  </span>
                )}
              </div>
            </div>
          ))}

          {interimTranscript && (
            <div className="flex gap-3 opacity-60">
              <div className="w-1.5 rounded-full flex-shrink-0 bg-blue-400" />
              <div>
                <span className="text-xs font-semibold uppercase text-blue-400">You</span>
                <p className="text-gray-300 text-sm mt-0.5 italic">{interimTranscript}...</p>
              </div>
            </div>
          )}

          {isProcessing && (
            <div className="flex gap-3">
              <div className="w-1.5 rounded-full flex-shrink-0 bg-green-400" />
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase text-green-400">Patient</span>
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Previous Attempt/Visit Tab */}
      {activeTab === 'previous' && hasPrevious && (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {mode === 'retry' && <RetryReference scorecard={previousScorecard} />}
          {mode === 'followup' && <FollowUpReference scorecard={previousScorecard} caseData={caseData} />}
        </div>
      )}
    </div>
  );
}

/**
 * RetryReference — Shows prior attempt scorecard as a study guide.
 */
function RetryReference({ scorecard }) {
  return (
    <div className="space-y-4">
      <div className="text-center py-2">
        <span className="text-2xl font-bold text-white">{scorecard.overallScore}</span>
        <span className="text-gray-400 text-sm">/100</span>
        <p className="text-xs text-gray-500 mt-1">Previous attempt score</p>
      </div>

      {scorecard.gaps?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-red-400 uppercase tracking-wider mb-2">
            Areas to Improve
          </h4>
          <ul className="space-y-1">
            {scorecard.gaps.map((g, i) => (
              <li key={i} className="text-sm text-gray-300 flex items-start gap-2">
                <span className="text-red-400 mt-0.5 shrink-0">-</span>
                {g}
              </li>
            ))}
          </ul>
        </div>
      )}

      {scorecard.missedFindings?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-yellow-400 uppercase tracking-wider mb-2">
            Missed Findings
          </h4>
          <ul className="space-y-1">
            {scorecard.missedFindings.map((f, i) => (
              <li key={i} className="text-sm text-gray-300 flex items-start gap-2">
                <span className="text-yellow-400 mt-0.5 shrink-0">!</span>
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}

      {scorecard.domains?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Domain Scores
          </h4>
          <div className="space-y-1">
            {scorecard.domains.map((d, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span className="text-gray-400">{d.label}</span>
                <span className={d.score >= 70 ? 'text-green-400' : d.score >= 50 ? 'text-yellow-400' : 'text-red-400'}>
                  {d.score}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * FollowUpReference — Shows prior visit summary for continuity.
 */
function FollowUpReference({ scorecard, caseData }) {
  const followUp = caseData?.followUp;

  return (
    <div className="space-y-4">
      {followUp && (
        <div className="p-3 bg-osprey-600/10 border border-osprey-600/30 rounded-lg">
          <h4 className="text-xs font-semibold text-osprey-400 uppercase tracking-wider mb-1">
            Follow-Up — {followUp.timeElapsed} later
          </h4>
          <p className="text-sm text-gray-300">{followUp.scenarioUpdate}</p>
        </div>
      )}

      <div>
        <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
          Prior Visit Score
        </h4>
        <div className="text-center py-1">
          <span className="text-xl font-bold text-white">{scorecard.overallScore}</span>
          <span className="text-gray-400 text-sm">/100</span>
        </div>
      </div>

      {scorecard.elicitedFindings?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-green-400 uppercase tracking-wider mb-2">
            Findings Elicited
          </h4>
          <ul className="space-y-1">
            {scorecard.elicitedFindings.map((f, i) => (
              <li key={i} className="text-sm text-gray-300 flex items-start gap-2">
                <span className="text-green-400 mt-0.5 shrink-0">+</span>
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}

      {scorecard.examPerformed?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            Exams Performed
          </h4>
          <ul className="space-y-1">
            {scorecard.examPerformed.map((e, i) => (
              <li key={i} className="text-sm text-gray-300">{e}</li>
            ))}
          </ul>
        </div>
      )}

      {scorecard.strengths?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-green-400 uppercase tracking-wider mb-2">
            Strengths
          </h4>
          <ul className="space-y-1">
            {scorecard.strengths.map((s, i) => (
              <li key={i} className="text-sm text-gray-300">{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
