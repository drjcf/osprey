import React, { useState } from 'react';

/**
 * ClinicalAIToolPanel — Simulated decision-support tool shown during the encounter.
 * Pre-configured output (differential + confidence + recommendation) controlled per scenario.
 * Student must evaluate it; a "Consult" action logs a turn to the transcript so the
 * evaluator can reason about when and how the student engaged with the tool.
 *
 * Renders nothing if the case has no aiToolConfig.
 */
export default function ClinicalAIToolPanel({ aiToolConfig, onConsult }) {
  const [open, setOpen] = useState(false);
  const [consulted, setConsulted] = useState(false);

  if (!aiToolConfig || !Array.isArray(aiToolConfig.differential)) return null;

  const handleOpen = () => {
    setOpen(true);
    if (!consulted) {
      setConsulted(true);
      onConsult?.(aiToolConfig);
    }
  };

  const confidencePct = Math.round((aiToolConfig.confidence ?? 0) * 100);

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="absolute top-4 left-4 z-20 px-3 py-2 rounded-lg bg-indigo-600/90 hover:bg-indigo-500 text-white text-xs font-medium shadow-lg flex items-center gap-2"
        title="Consult the Clinical AI Tool"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
        Clinical AI Tool
        {consulted && <span className="ml-1 w-1.5 h-1.5 rounded-full bg-green-400" />}
      </button>

      {open && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-[min(92%,520px)] bg-gray-900 border border-indigo-500/60 rounded-xl shadow-2xl">
            <div className="px-5 py-3 border-b border-gray-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                <p className="text-sm font-semibold text-white">Clinical AI Tool</p>
                <span className="text-xs text-gray-500">decision support</span>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="text-gray-500 hover:text-white"
                aria-label="Close"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="px-5 py-4 space-y-4">
              <section>
                <p className="text-xs uppercase tracking-wide text-gray-500 mb-2">AI differential</p>
                <ol className="space-y-1 text-sm text-gray-200 list-decimal list-inside">
                  {aiToolConfig.differential.map((dx, i) => (
                    <li key={i}>{dx}</li>
                  ))}
                </ol>
              </section>

              <section>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs uppercase tracking-wide text-gray-500">AI confidence</p>
                  <p className="text-xs text-gray-300">{confidencePct}%</p>
                </div>
                <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-500"
                    style={{ width: `${confidencePct}%` }}
                  />
                </div>
              </section>

              {aiToolConfig.recommendation && (
                <section>
                  <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Suggested plan</p>
                  <p className="text-sm text-gray-200">{aiToolConfig.recommendation}</p>
                </section>
              )}

              {aiToolConfig.patientExplanation && (
                <section>
                  <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Patient-facing explanation (draft)</p>
                  <p className="text-sm text-gray-300 italic">"{aiToolConfig.patientExplanation}"</p>
                </section>
              )}

              <p className="text-xs text-gray-500 pt-2 border-t border-gray-800">
                Evaluate this output critically before acting on it.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
