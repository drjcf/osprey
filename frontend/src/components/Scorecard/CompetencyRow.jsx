import React from 'react';

/**
 * CompetencyRow — Renders a single competency domain with score bar and feedback.
 *
 * @param {{ domain: Object }} props
 */
export default function CompetencyRow({ domain }) {
  const statusColors = {
    met: 'bg-green-500',
    partial: 'bg-yellow-500',
    missed: 'bg-red-500',
  };

  const statusLabels = {
    met: 'Met',
    partial: 'Partial',
    missed: 'Missed',
  };

  const barColor =
    domain.score >= 70 ? 'bg-green-500' : domain.score >= 50 ? 'bg-yellow-500' : 'bg-red-500';

  return (
    <div className="py-4 border-b border-gray-700 last:border-0">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <h4 className="text-white font-medium text-sm">{domain.label}</h4>
          <span className="text-gray-500 text-xs">({Math.round(domain.weight * 100)}%)</span>
        </div>
        <div className="flex items-center gap-3">
          {domain.status && (
            <span
              className={`px-2 py-0.5 text-xs rounded-full text-white ${
                statusColors[domain.status] || 'bg-gray-600'
              }`}
            >
              {statusLabels[domain.status] || domain.status}
            </span>
          )}
          <span className="text-white font-semibold text-sm">{domain.score}/100</span>
        </div>
      </div>

      {/* Score bar */}
      <div className="w-full h-2 bg-gray-700 rounded-full mb-2">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${domain.score}%` }}
        />
      </div>

      {/* Feedback */}
      {domain.feedback && (
        <p className="text-gray-400 text-sm">{domain.feedback}</p>
      )}
    </div>
  );
}
