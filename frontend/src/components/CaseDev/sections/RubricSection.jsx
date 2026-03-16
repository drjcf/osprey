import React from 'react';
import useCaseEditorStore from '../../../store/caseEditorStore';

/**
 * Step 6 — Competency Rubric: domains with weights, auto-normalize.
 */
export default function RubricSection() {
  const caseData = useCaseEditorStore((s) => s.caseData);
  const addRubricDomain = useCaseEditorStore((s) => s.addRubricDomain);
  const removeRubricDomain = useCaseEditorStore((s) => s.removeRubricDomain);
  const updateRubricDomain = useCaseEditorStore((s) => s.updateRubricDomain);
  const normalizeWeights = useCaseEditorStore((s) => s.normalizeWeights);

  const domains = caseData.competencyRubric.domains;
  const weightSum = domains.reduce((s, d) => s + d.weight, 0);
  const weightValid = domains.length === 0 || Math.abs(weightSum - 1.0) <= 0.001;

  const handleAddDomain = () => {
    addRubricDomain({
      id: `domain_${domains.length + 1}`,
      label: '',
      weight: 0,
      criteria: '',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Competency Rubric</h3>
            <p className="text-gray-400 text-sm mt-1">
              Define the domains students will be evaluated on. Weights must sum to 1.0.
            </p>
          </div>
          <div className="text-right">
            <span className={`text-sm font-medium ${weightValid ? 'text-green-400' : 'text-red-400'}`}>
              Total: {weightSum.toFixed(3)}
              {weightValid ? ' \u2713' : ' (must be 1.0)'}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {domains.map((domain, i) => (
          <div key={i} className="p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-gray-500 uppercase">Domain {i + 1}</span>
              <button
                type="button"
                onClick={() => removeRubricDomain(i)}
                className="text-gray-500 hover:text-red-400 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Domain ID *</label>
                <input
                  type="text"
                  value={domain.id}
                  onChange={(e) => updateRubricDomain(i, { ...domain, id: e.target.value })}
                  placeholder="e.g., rapport"
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm font-mono placeholder-gray-500 focus:outline-none focus:border-osprey-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Label *</label>
                <input
                  type="text"
                  value={domain.label}
                  onChange={(e) => updateRubricDomain(i, { ...domain, label: e.target.value })}
                  placeholder="e.g., Establishing Rapport"
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">
                  Weight * ({(domain.weight * 100).toFixed(0)}%)
                </label>
                <input
                  type="number"
                  value={domain.weight}
                  onChange={(e) => updateRubricDomain(i, { ...domain, weight: Number(e.target.value) })}
                  min={0}
                  max={1}
                  step={0.01}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Criteria *</label>
              <textarea
                value={domain.criteria}
                onChange={(e) => updateRubricDomain(i, { ...domain, criteria: e.target.value })}
                placeholder="e.g., Student introduces themselves, confirms patient identity, expresses empathy"
                rows={2}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500 resize-none"
              />
            </div>

            {/* Weight bar */}
            <div className="mt-2 h-1.5 bg-gray-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-osprey-500 rounded-full transition-all"
                style={{ width: `${Math.min(domain.weight * 100, 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleAddDomain}
          className="px-4 py-2 text-sm text-osprey-400 hover:text-osprey-300 border border-gray-600 border-dashed rounded-lg transition-colors"
        >
          + Add Domain
        </button>
        {domains.length > 0 && (
          <button
            type="button"
            onClick={normalizeWeights}
            className="px-4 py-2 text-sm text-gray-400 hover:text-white border border-gray-600 rounded-lg transition-colors"
          >
            Auto-Normalize Weights
          </button>
        )}
      </div>
    </div>
  );
}
