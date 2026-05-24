import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listCases } from '../../services/api';
import { getCurrentUserRole } from '../../services/caseDevApi';
import useSessionStore from '../../store/sessionStore';

/**
 * CaseSelector — Landing page showing available cases.
 * Phase 1: Shows only the demo case (chest-pain-johnson).
 */
export default function CaseSelector() {
  const navigate = useNavigate();
  const reset = useSessionStore((s) => s.reset);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isEducator, setIsEducator] = useState(false);

  useEffect(() => {
    reset();
    listCases()
      .then(setCases)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
    getCurrentUserRole()
      .then((role) => setIsEducator(['educator', 'admin', 'superadmin'].includes(role)))
      .catch(() => {});
  }, [reset]);

  const difficultyColors = {
    beginner: 'text-green-400 bg-green-400/10',
    intermediate: 'text-yellow-400 bg-yellow-400/10',
    advanced: 'text-red-400 bg-red-400/10',
  };

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-700 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">OSPREY</h1>
          <p className="text-gray-400 text-sm mt-1">Clinical Simulation Platform</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/scenarios')}
            className="px-4 py-2 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded-lg transition-colors"
          >
            UME Scenarios
          </button>
          {isEducator && (
            <button
              onClick={() => navigate('/dev')}
              className="px-4 py-2 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded-lg transition-colors"
            >
              Case Developer
            </button>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8">
        <h2 className="text-xl font-semibold text-white mb-6">Available Cases</h2>

        {loading && (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-4 border-osprey-400 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-900/50 border border-red-700 rounded-lg">
            <p className="text-red-300 text-sm">{error}</p>
          </div>
        )}

        {!loading && cases.length === 0 && !error && (
          <p className="text-gray-500">No cases available.</p>
        )}

        <div className="grid gap-4">
          {cases.map((c) => (
            <button
              key={c.caseId}
              onClick={() => navigate(`/session/${c.caseId}`)}
              className="w-full text-left p-6 bg-gray-800 hover:bg-gray-750 border border-gray-700 hover:border-osprey-500 rounded-lg transition-colors group"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-white font-semibold group-hover:text-osprey-400 transition-colors">
                    {c.title}
                  </h3>
                  <div className="flex items-center gap-3 mt-2">
                    <span
                      className={`px-2 py-0.5 text-xs rounded-full ${
                        difficultyColors[c.difficulty] || 'text-gray-400 bg-gray-400/10'
                      }`}
                    >
                      {c.difficulty}
                    </span>
                    {c.estimatedMinutes && (
                      <span className="text-gray-500 text-xs">{c.estimatedMinutes} min</span>
                    )}
                    {c.targetYear && (
                      <span className="text-gray-500 text-xs">{c.targetYear}</span>
                    )}
                  </div>
                  {c.tags?.length > 0 && (
                    <div className="flex gap-2 mt-3">
                      {c.tags.map((tag) => (
                        <span key={tag} className="text-xs text-gray-500 bg-gray-700 px-2 py-0.5 rounded">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <svg className="w-5 h-5 text-gray-500 group-hover:text-osprey-400 transition-colors mt-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
