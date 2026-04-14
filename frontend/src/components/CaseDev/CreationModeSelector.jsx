import React from 'react';
import { useNavigate } from 'react-router-dom';

const MODES = [
  {
    id: 'template',
    title: 'Template Upload',
    description: 'Upload a completed JSON case file. Best for cases authored externally or exported from another system.',
    route: '/dev/new/template',
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  },
  {
    id: 'ai',
    title: 'AI-Guided Builder',
    description: 'Describe your clinical scenario and let AI create the full case. Best for rapid prototyping and new case ideas.',
    route: '/dev/new/ai',
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
      </svg>
    ),
  },
  {
    id: 'form',
    title: 'Form Editor',
    description: 'Build step by step with a guided form. Full control over every field with real-time validation.',
    route: '/dev/new/form',
    icon: (
      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
      </svg>
    ),
  },
];

/**
 * CreationModeSelector — Choose how to create a new case.
 */
export default function CreationModeSelector() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-900">
      <div className="px-6 py-4 border-b border-gray-700">
        <button
          onClick={() => navigate('/dev')}
          className="text-gray-400 hover:text-white text-sm transition-colors"
        >
          &larr; Back to Cases
        </button>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-12">
        <h2 className="text-2xl font-bold text-white mb-2">Create a New Case</h2>
        <p className="text-gray-400 mb-8">Choose how you'd like to build your case.</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              onClick={() => navigate(mode.route)}
              className="text-left p-6 bg-gray-800 border border-gray-700 hover:border-osprey-500 rounded-xl transition-colors group"
            >
              <div className="text-gray-400 group-hover:text-osprey-400 transition-colors mb-4">
                {mode.icon}
              </div>
              <h3 className="text-white font-semibold mb-2 group-hover:text-osprey-400 transition-colors">
                {mode.title}
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed">{mode.description}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
