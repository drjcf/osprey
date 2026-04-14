import React, { useState } from 'react';
import useCaseEditorStore from '../../../store/caseEditorStore';

/**
 * Step 2 — Clinical Presentation: chief complaint, volunteered HPI, hidden facts.
 */
export default function PresentationSection() {
  const caseData = useCaseEditorStore((s) => s.caseData);
  const setCaseField = useCaseEditorStore((s) => s.setCaseField);
  const addHiddenFact = useCaseEditorStore((s) => s.addHiddenFact);
  const removeHiddenFact = useCaseEditorStore((s) => s.removeHiddenFact);
  const updateHiddenFact = useCaseEditorStore((s) => s.updateHiddenFact);

  const [newFactKey, setNewFactKey] = useState('');

  const hiddenFacts = Object.entries(caseData.hpi.hidden);

  const handleAddFact = () => {
    const key = newFactKey.trim().replace(/\s+/g, '');
    if (key && !caseData.hpi.hidden[key]) {
      addHiddenFact(key, { fact: '', releaseCondition: '', releaseQuality: '' });
      setNewFactKey('');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-lg font-semibold text-white mb-4">Chief Complaint</h3>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">
            Chief Complaint (in patient language) *
          </label>
          <input
            type="text"
            value={caseData.chiefComplaint}
            onChange={(e) => setCaseField('chiefComplaint', e.target.value)}
            placeholder="e.g., Chest tightness for the past two hours"
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
          />
          <p className="text-xs text-gray-500 mt-1">
            Use the patient's own words, not medical terminology
          </p>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-white mb-4">Volunteered History</h3>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">
            What the patient says unprompted when asked why they're here *
          </label>
          <textarea
            value={caseData.hpi.volunteered}
            onChange={(e) => setCaseField('hpi.volunteered', e.target.value)}
            placeholder="e.g., Came in because wife made him. Pressure-like chest tightness. Started 2 hours ago. Rates it 6/10."
            rows={3}
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500 resize-none"
          />
        </div>
      </div>

      {/* Hidden Facts */}
      <div>
        <h3 className="text-lg font-semibold text-white mb-2">Hidden Facts</h3>
        <p className="text-gray-400 text-sm mb-4">
          Information the patient knows but won't volunteer unless the student asks the right questions.
          These are the core teaching mechanism of the case.
        </p>

        <div className="space-y-4">
          {hiddenFacts.map(([key, fact]) => (
            <div key={key} className="p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-osprey-400 font-mono">{key}</span>
                <button
                  type="button"
                  onClick={() => removeHiddenFact(key)}
                  className="text-gray-500 hover:text-red-400 transition-colors"
                  title="Remove fact"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1">Fact *</label>
                  <textarea
                    value={fact.fact}
                    onChange={(e) => updateHiddenFact(key, { ...fact, fact: e.target.value })}
                    placeholder="What is this hidden information?"
                    rows={2}
                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1">
                    Release Condition *
                  </label>
                  <input
                    type="text"
                    value={fact.releaseCondition}
                    onChange={(e) => updateHiddenFact(key, { ...fact, releaseCondition: e.target.value })}
                    placeholder="e.g., Student asks specifically about prior similar episodes OR exertional symptoms"
                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Be specific — what must the student ask to unlock this information?
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-400 mb-1">
                    Release Quality (optional)
                  </label>
                  <input
                    type="text"
                    value={fact.releaseQuality || ''}
                    onChange={(e) => updateHiddenFact(key, { ...fact, releaseQuality: e.target.value })}
                    placeholder="e.g., Volunteers fully only if rapport score >= 2"
                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Add a rapport gate — how much detail does the patient share based on rapport level?
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Add new fact */}
        <div className="flex items-center gap-2 mt-4">
          <input
            type="text"
            value={newFactKey}
            onChange={(e) => setNewFactKey(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddFact())}
            placeholder="Fact key (e.g., diaphoresis, medicationAdherence)"
            className="flex-1 px-3 py-2 bg-gray-700/50 border border-gray-600 border-dashed rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500 font-mono"
          />
          <button
            type="button"
            onClick={handleAddFact}
            disabled={!newFactKey.trim()}
            className="px-4 py-2 text-sm text-osprey-400 hover:text-osprey-300 disabled:text-gray-600 border border-gray-600 border-dashed rounded-lg transition-colors"
          >
            + Add Hidden Fact
          </button>
        </div>
      </div>
    </div>
  );
}
