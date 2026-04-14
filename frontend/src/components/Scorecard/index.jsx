import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useSessionStore from '../../store/sessionStore';
import CompetencyRow from './CompetencyRow';

/**
 * Scorecard — Post-encounter scoring display with three views:
 * Overview, Domain Detail, Transcript Review.
 */
export default function Scorecard() {
  const navigate = useNavigate();
  const scorecard = useSessionStore((s) => s.scorecard);
  const transcript = useSessionStore((s) => s.transcript);
  const caseData = useSessionStore((s) => s.caseData);
  const sessionId = useSessionStore((s) => s.sessionId);
  const caseId = useSessionStore((s) => s.caseId);
  const reset = useSessionStore((s) => s.reset);
  const hasFollowUp = !!caseData?.followUp;
  const [activeTab, setActiveTab] = useState('overview');

  if (!scorecard) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <p className="text-gray-400 mb-4">No scorecard available.</p>
          <button
            onClick={() => { reset(); navigate('/'); }}
            className="px-4 py-2 bg-osprey-600 hover:bg-osprey-700 text-white rounded-lg"
          >
            Back to Cases
          </button>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'domains', label: 'Domain Detail' },
    { id: 'transcript', label: 'Transcript Review' },
  ];

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-bold text-white">OSPREY</h1>
          <span className="text-gray-500">|</span>
          <span className="text-gray-300 text-sm">
            Scorecard: {caseData?.metadata?.title || 'Encounter'}
          </span>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 px-6 pt-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
              activeTab === tab.id
                ? 'bg-gray-800 text-white'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="px-6 pb-8">
        <div className="bg-gray-800 rounded-b-lg rounded-tr-lg p-6">
          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Overall score gauge */}
              <div className="flex flex-col items-center">
                <div className="relative w-40 h-40 mb-4">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="50" fill="none" stroke="#374151" strokeWidth="10" />
                    <circle
                      cx="60" cy="60" r="50" fill="none"
                      stroke={scorecard.overallScore >= 70 ? '#22c55e' : scorecard.overallScore >= 50 ? '#eab308' : '#ef4444'}
                      strokeWidth="10"
                      strokeDasharray={`${(scorecard.overallScore / 100) * 314} 314`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <span className="text-3xl font-bold text-white">{scorecard.overallScore}</span>
                      <span className="text-gray-400 text-sm block">/100</span>
                    </div>
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-white">Overall Score</h3>
              </div>

              {/* Strengths and gaps */}
              <div className="space-y-6">
                {scorecard.strengths?.length > 0 && (
                  <div>
                    <h4 className="text-green-400 font-semibold text-sm uppercase tracking-wider mb-2">
                      Strengths
                    </h4>
                    <ul className="space-y-1">
                      {scorecard.strengths.map((s, i) => (
                        <li key={i} className="text-gray-300 text-sm flex items-start gap-2">
                          <span className="text-green-400 mt-0.5">+</span>
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {scorecard.gaps?.length > 0 && (
                  <div>
                    <h4 className="text-red-400 font-semibold text-sm uppercase tracking-wider mb-2">
                      Gaps
                    </h4>
                    <ul className="space-y-1">
                      {scorecard.gaps.map((g, i) => (
                        <li key={i} className="text-gray-300 text-sm flex items-start gap-2">
                          <span className="text-red-400 mt-0.5">-</span>
                          {g}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {scorecard.missedFindings?.length > 0 && (
                  <div>
                    <h4 className="text-yellow-400 font-semibold text-sm uppercase tracking-wider mb-2">
                      Missed Findings
                    </h4>
                    <ul className="space-y-1">
                      {scorecard.missedFindings.map((f, i) => (
                        <li key={i} className="text-gray-300 text-sm flex items-start gap-2">
                          <span className="text-yellow-400 mt-0.5">!</span>
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Narrative feedback */}
              {scorecard.narrativeFeedback && (
                <div className="md:col-span-2 mt-4 p-4 bg-gray-700/50 rounded-lg">
                  <h4 className="text-gray-400 font-semibold text-sm uppercase tracking-wider mb-2">
                    Overall Assessment
                  </h4>
                  <p className="text-gray-200 text-sm leading-relaxed">
                    {scorecard.narrativeFeedback}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Domain Detail Tab */}
          {activeTab === 'domains' && (
            <div>
              {scorecard.domains?.map((domain) => (
                <CompetencyRow key={domain.id} domain={domain} />
              ))}
            </div>
          )}

          {/* Transcript Review Tab */}
          {activeTab === 'transcript' && (
            <div className="space-y-3 max-h-[600px] overflow-y-auto">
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
                      {entry.role === 'student' ? 'Student' : 'Patient'}
                    </span>
                    <p className="text-gray-200 text-sm mt-0.5">{entry.text}</p>
                    {entry.examAction && (
                      <span className="inline-block mt-1 px-2 py-0.5 text-xs bg-osprey-700 text-osprey-200 rounded">
                        {entry.examAction}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer actions */}
      <div className="px-6 pb-6 flex flex-wrap gap-3">
        <button
          onClick={() => {
            reset();
            navigate(`/session/${caseId}?mode=retry&prev=${sessionId}`);
          }}
          className="px-4 py-2 bg-osprey-600 hover:bg-osprey-700 text-white text-sm font-medium rounded-lg"
        >
          Retry This Case
        </button>
        {hasFollowUp && (
          <button
            onClick={() => {
              reset();
              navigate(`/session/${caseId}?mode=followup&prev=${sessionId}`);
            }}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg"
          >
            Follow-Up Visit
          </button>
        )}
        <button
          onClick={() => setActiveTab('transcript')}
          className="px-4 py-2 border border-gray-600 hover:border-gray-400 text-gray-300 text-sm font-medium rounded-lg"
        >
          Review Transcript
        </button>
        <button
          onClick={() => { reset(); navigate('/'); }}
          className="px-4 py-2 border border-gray-600 hover:border-gray-400 text-gray-300 text-sm font-medium rounded-lg"
        >
          Back to Cases
        </button>
      </div>
    </div>
  );
}
