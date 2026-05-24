import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listScenarios, UME_TYPES } from '../../services/scenarioApi';

const TYPE_LABEL = Object.fromEntries(UME_TYPES.map((t) => [t.value, t.label]));

/**
 * StudentScenarioSelect — Browse and launch UME scenarios.
 * Route: /scenarios
 */
export default function StudentScenarioSelect() {
  const [scenarios, setScenarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    listScenarios()
      .then(setScenarios)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="max-w-5xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <button onClick={() => navigate('/')} className="text-sm text-gray-400 hover:text-white mb-2">
              &larr; Back to cases
            </button>
            <h1 className="text-2xl font-bold">UME Scenarios</h1>
            <p className="text-sm text-gray-400 mt-1">
              High-fidelity clinical simulations that test your ability to evaluate AI decision support.
            </p>
          </div>
        </div>

        {loading ? (
          <p className="text-gray-400">Loading scenarios…</p>
        ) : error ? (
          <p className="text-red-400">Failed to load: {error}</p>
        ) : scenarios.length === 0 ? (
          <p className="text-gray-400">No scenarios available yet.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {scenarios.map((s) => (
              <div
                key={s.id}
                className="p-5 bg-gray-800/50 border border-gray-700 rounded-xl flex flex-col"
              >
                <div className="flex-1">
                  <p className="text-xs uppercase tracking-wide text-indigo-400 font-medium mb-2">
                    {TYPE_LABEL[s.type] || s.type}
                  </p>
                  <h2 className="text-lg font-semibold mb-1">{s.title || s.id}</h2>
                  <p className="text-xs text-gray-400 mb-3">
                    {s.targetLevel || '—'} • {s.specialty || 'General'} • {s.estimatedMinutes || '?'} min
                  </p>
                  {s.patientPersona && (
                    <p className="text-sm text-gray-300 line-clamp-3">
                      {s.patientPersona.slice(0, 180)}
                      {s.patientPersona.length > 180 && '…'}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/session/${s.id}`)}
                  className="mt-4 w-full px-4 py-2 rounded-lg bg-osprey-500 hover:bg-osprey-400 text-white font-medium"
                >
                  Start scenario
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
