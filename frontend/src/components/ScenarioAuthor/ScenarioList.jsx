import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listScenarios, UME_TYPES } from '../../services/scenarioApi';

const TYPE_LABEL = Object.fromEntries(UME_TYPES.map((t) => [t.value, t.label]));

export default function ScenarioList() {
  const [scenarios, setScenarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    listScenarios()
      .then(setScenarios)
      .catch(() => setScenarios([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="max-w-5xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <button onClick={() => navigate('/dev')} className="text-sm text-gray-400 hover:text-white mb-2">
              &larr; Back to dashboard
            </button>
            <h1 className="text-2xl font-bold">UME Scenarios</h1>
          </div>
          <Link
            to="/dev/scenario/new"
            className="px-4 py-2 rounded-lg bg-osprey-500 hover:bg-osprey-400 text-white font-medium"
          >
            + New scenario
          </Link>
        </div>

        {loading ? (
          <p className="text-gray-400">Loading…</p>
        ) : scenarios.length === 0 ? (
          <p className="text-gray-400">No scenarios yet. Create the first one.</p>
        ) : (
          <div className="space-y-3">
            {scenarios.map((s) => (
              <div
                key={s.id}
                className="p-4 bg-gray-800/50 border border-gray-700 rounded-lg flex items-center justify-between gap-4"
              >
                <Link to={`/dev/scenario/${s.id}/edit`} className="flex-1 min-w-0 hover:text-osprey-300">
                  <p className="font-medium truncate">{s.title || s.id}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {TYPE_LABEL[s.type] || s.type} • {s.targetLevel || '—'} • {s.specialty || '—'} • {s.estimatedMinutes || '?'} min
                  </p>
                </Link>
                <button
                  type="button"
                  onClick={() => navigate(`/session/${s.id}`)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shrink-0"
                  title="Launch this scenario as a simulation"
                >
                  Launch
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
