import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listAllCases } from '../../services/caseDevApi';

const STATUS_COLORS = {
  draft: 'text-gray-400 bg-gray-400/10',
  review: 'text-yellow-400 bg-yellow-400/10',
  published: 'text-green-400 bg-green-400/10',
  archived: 'text-gray-500 bg-gray-500/10',
};

const DIFFICULTY_COLORS = {
  beginner: 'text-green-400 bg-green-400/10',
  intermediate: 'text-yellow-400 bg-yellow-400/10',
  advanced: 'text-red-400 bg-red-400/10',
};

/**
 * CaseDevDashboard — Main landing page for the Case Developer Platform.
 * Lists all cases with filters, status badges, and action buttons.
 */
export default function CaseDevDashboard() {
  const navigate = useNavigate();
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDifficulty, setFilterDifficulty] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    listAllCases()
      .then(setCases)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = cases.filter((c) => {
    if (filterStatus !== 'all' && (c.status || 'published') !== filterStatus) return false;
    if (filterDifficulty !== 'all' && c.difficulty !== filterDifficulty) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        c.title?.toLowerCase().includes(q) ||
        c.caseId?.toLowerCase().includes(q) ||
        c.tags?.some((t) => t.toLowerCase().includes(q)) ||
        c.specialty?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-700 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="text-gray-400 hover:text-white text-sm transition-colors"
          >
            &larr; Cases
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">OSPREY Case Developer</h1>
            <p className="text-gray-400 text-sm mt-1">Create and manage clinical simulation cases</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/dev/assets')}
            className="px-4 py-2 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded-lg transition-colors"
          >
            Asset Library
          </button>
          <button
            onClick={() => navigate('/dev/scenarios')}
            className="px-4 py-2 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded-lg transition-colors"
          >
            UME Scenarios
          </button>
          <button
            onClick={() => navigate('/dev/new')}
            className="px-4 py-2 text-sm bg-osprey-600 hover:bg-osprey-700 text-white font-medium rounded-lg transition-colors"
          >
            + New Case
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-6">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <input
            type="text"
            placeholder="Search cases..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500 w-64"
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-gray-300 text-sm focus:outline-none focus:border-osprey-500"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="review">In Review</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
          <select
            value={filterDifficulty}
            onChange={(e) => setFilterDifficulty(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-gray-300 text-sm focus:outline-none focus:border-osprey-500"
          >
            <option value="all">All Difficulties</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-4 border-osprey-400 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="p-4 bg-red-900/50 border border-red-700 rounded-lg mb-4">
            <p className="text-red-300 text-sm">{error}</p>
          </div>
        )}

        {/* Empty State */}
        {!loading && filtered.length === 0 && !error && (
          <div className="text-center py-12">
            <p className="text-gray-500 mb-4">
              {cases.length === 0
                ? 'No cases yet. Create your first case to get started.'
                : 'No cases match your filters.'}
            </p>
            {cases.length === 0 && (
              <button
                onClick={() => navigate('/dev/new')}
                className="px-4 py-2 text-sm bg-osprey-600 hover:bg-osprey-700 text-white rounded-lg transition-colors"
              >
                + Create First Case
              </button>
            )}
          </div>
        )}

        {/* Case List */}
        <div className="grid gap-3">
          {filtered.map((c) => {
            const status = c.status || 'published';
            return (
              <div
                key={c.caseId}
                className="p-5 bg-gray-800 border border-gray-700 rounded-lg hover:border-gray-600 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="text-white font-semibold truncate">{c.title}</h3>
                      <span className={`px-2 py-0.5 text-xs rounded-full ${STATUS_COLORS[status]}`}>
                        {status}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                      {c.difficulty && (
                        <span className={`px-2 py-0.5 text-xs rounded-full ${DIFFICULTY_COLORS[c.difficulty]}`}>
                          {c.difficulty}
                        </span>
                      )}
                      {c.targetYear && <span className="text-gray-500">{c.targetYear}</span>}
                      {c.specialty && <span className="text-gray-500">{c.specialty}</span>}
                      {c.estimatedMinutes && (
                        <span className="text-gray-500">{c.estimatedMinutes} min</span>
                      )}
                    </div>
                    {c.tags?.length > 0 && (
                      <div className="flex gap-2 mt-2">
                        {c.tags.map((tag) => (
                          <span
                            key={tag}
                            className="text-xs text-gray-500 bg-gray-700 px-2 py-0.5 rounded"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 ml-4 shrink-0">
                    <button
                      onClick={() => navigate(`/dev/edit/${c.caseId}`)}
                      className="px-3 py-1.5 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => navigate(`/dev/preview/${c.caseId}`)}
                      className="px-3 py-1.5 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded transition-colors"
                    >
                      Preview
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        {!loading && filtered.length > 0 && (
          <p className="text-gray-600 text-sm mt-4">
            Showing {filtered.length} of {cases.length} case{cases.length !== 1 ? 's' : ''}
          </p>
        )}
      </div>
    </div>
  );
}
