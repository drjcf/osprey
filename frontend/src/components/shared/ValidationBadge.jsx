import React from 'react';

/**
 * ValidationBadge — Shows validation status with icon and optional message.
 *
 * @param {{ status: 'valid' | 'error' | 'warning' | 'pending', message?: string }} props
 */
export default function ValidationBadge({ status, message }) {
  const config = {
    valid: {
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ),
      color: 'text-green-400',
      bg: 'bg-green-400/10',
    },
    error: {
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      ),
      color: 'text-red-400',
      bg: 'bg-red-400/10',
    },
    warning: {
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M12 3l9.5 16.5H2.5L12 3z" />
        </svg>
      ),
      color: 'text-yellow-400',
      bg: 'bg-yellow-400/10',
    },
    pending: {
      icon: (
        <span className="w-4 h-4 flex items-center justify-center text-xs">-</span>
      ),
      color: 'text-gray-500',
      bg: 'bg-gray-400/10',
    },
  };

  const c = config[status] || config.pending;

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs ${c.color} ${c.bg}`}>
      {c.icon}
      {message && <span>{message}</span>}
    </span>
  );
}
