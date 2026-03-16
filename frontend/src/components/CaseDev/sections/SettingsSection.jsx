import React from 'react';
import useCaseEditorStore from '../../../store/caseEditorStore';
import ListEditor from '../../shared/ListEditor';
import ValidationBadge from '../../shared/ValidationBadge';

const SPECIALTIES = [
  '', 'cardiology', 'pulmonology', 'gastroenterology', 'neurology', 'emergency',
  'infectious-disease', 'endocrinology', 'nephrology', 'rheumatology', 'hematology',
  'psychiatry', 'dermatology', 'musculoskeletal', 'general',
];

const CATEGORIES = [
  '', 'history-taking', 'physical-exam', 'differential-dx', 'patient-communication',
  'emergency-management', 'chronic-disease', 'preventive-care',
];

/**
 * Slugify a string for caseId generation.
 */
function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').substring(0, 80);
}

/**
 * Step 7 — Case Settings: title, caseId, difficulty, tags, metadata, validation summary.
 */
export default function SettingsSection() {
  const caseData = useCaseEditorStore((s) => s.caseData);
  const setCaseField = useCaseEditorStore((s) => s.setCaseField);
  const addListItem = useCaseEditorStore((s) => s.addListItem);
  const removeListItem = useCaseEditorStore((s) => s.removeListItem);
  const updateListItem = useCaseEditorStore((s) => s.updateListItem);
  const stepValidation = useCaseEditorStore((s) => s.stepValidation);
  const validateAll = useCaseEditorStore((s) => s.validateAll);
  const STEP_LABELS = useCaseEditorStore((s) => s.STEP_LABELS);
  const STEP_NAMES = useCaseEditorStore((s) => s.STEP_NAMES);

  const handleTitleChange = (title) => {
    setCaseField('metadata.title', title);
    // Auto-generate caseId if empty or was auto-generated
    if (!caseData.caseId || caseData.caseId === slugify(caseData.metadata.title)) {
      setCaseField('caseId', slugify(title));
    }
  };

  const handleValidateAll = () => {
    validateAll();
  };

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-lg font-semibold text-white mb-4">Case Settings</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Case Title *</label>
            <input
              type="text"
              value={caseData.metadata.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g., Mr. Johnson — Chest Pain"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Case ID (auto-generated)</label>
            <input
              type="text"
              value={caseData.caseId}
              onChange={(e) => setCaseField('caseId', e.target.value)}
              placeholder="auto-generated from title"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm font-mono placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Difficulty *</label>
              <select
                value={caseData.metadata.difficulty}
                onChange={(e) => setCaseField('metadata.difficulty', e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Target Year *</label>
              <select
                value={caseData.metadata.targetYear}
                onChange={(e) => setCaseField('metadata.targetYear', e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
              >
                <option value="MS1">MS1</option>
                <option value="MS2">MS2</option>
                <option value="MS3">MS3</option>
                <option value="MS4">MS4</option>
                <option value="Resident">Resident</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Est. Minutes *</label>
              <input
                type="number"
                value={caseData.metadata.estimatedMinutes}
                onChange={(e) => setCaseField('metadata.estimatedMinutes', Number(e.target.value))}
                min={1}
                max={120}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Specialty</label>
              <select
                value={caseData.metadata.specialty || ''}
                onChange={(e) => setCaseField('metadata.specialty', e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
              >
                {SPECIALTIES.map((s) => (
                  <option key={s} value={s}>{s || '— None —'}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Category</label>
              <select
                value={caseData.metadata.category || ''}
                onChange={(e) => setCaseField('metadata.category', e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c || '— None —'}</option>
                ))}
              </select>
            </div>
          </div>

          <ListEditor
            label="Tags"
            items={caseData.metadata.tags}
            onAdd={(item) => addListItem('metadata.tags', item)}
            onRemove={(i) => removeListItem('metadata.tags', i)}
            onUpdate={(i, val) => updateListItem('metadata.tags', i, val)}
            placeholder="e.g., cardiology"
          />
        </div>
      </div>

      {/* Validation Summary */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">Validation Summary</h3>
          <button
            type="button"
            onClick={handleValidateAll}
            className="px-3 py-1.5 text-sm text-gray-400 hover:text-white border border-gray-600 rounded transition-colors"
          >
            Re-validate All
          </button>
        </div>

        <div className="space-y-2">
          {STEP_NAMES.map((name, i) => {
            const v = stepValidation[name];
            const status = v.errors.length > 0 ? 'error' : v.valid ? 'valid' : 'pending';
            return (
              <div key={name} className="flex items-start gap-3 p-3 bg-gray-800/50 rounded-lg">
                <ValidationBadge status={status} />
                <div className="flex-1 min-w-0">
                  <span className="text-sm text-gray-300">{STEP_LABELS[i]}</span>
                  {v.errors.length > 0 && (
                    <ul className="mt-1">
                      {v.errors.map((err, j) => (
                        <li key={j} className="text-xs text-red-400">{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
