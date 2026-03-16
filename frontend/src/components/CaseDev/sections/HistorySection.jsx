import React from 'react';
import useCaseEditorStore from '../../../store/caseEditorStore';
import ListEditor from '../../shared/ListEditor';

/**
 * Step 3 — Medical History: PMH, social history, family history.
 */
export default function HistorySection() {
  const caseData = useCaseEditorStore((s) => s.caseData);
  const setCaseField = useCaseEditorStore((s) => s.setCaseField);
  const addListItem = useCaseEditorStore((s) => s.addListItem);
  const removeListItem = useCaseEditorStore((s) => s.removeListItem);
  const updateListItem = useCaseEditorStore((s) => s.updateListItem);

  return (
    <div className="space-y-8">
      {/* PMH */}
      <div>
        <h3 className="text-lg font-semibold text-white mb-4">Past Medical History</h3>
        <div className="space-y-4">
          <ListEditor
            label="Conditions"
            items={caseData.pmh.conditions}
            onAdd={(item) => addListItem('pmh.conditions', item)}
            onRemove={(i) => removeListItem('pmh.conditions', i)}
            onUpdate={(i, val) => updateListItem('pmh.conditions', i, val)}
            placeholder="e.g., hypertension (diagnosed 3 years ago)"
          />

          <ListEditor
            label="Medications"
            items={caseData.pmh.medications}
            onAdd={(item) => addListItem('pmh.medications', item)}
            onRemove={(i) => removeListItem('pmh.medications', i)}
            onUpdate={(i, val) => updateListItem('pmh.medications', i, val)}
            placeholder="e.g., lisinopril 10mg daily"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Allergies *</label>
              <input
                type="text"
                value={caseData.pmh.allergies}
                onChange={(e) => setCaseField('pmh.allergies', e.target.value)}
                placeholder="e.g., NKDA"
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Surgeries *</label>
              <input
                type="text"
                value={caseData.pmh.surgeries}
                onChange={(e) => setCaseField('pmh.surgeries', e.target.value)}
                placeholder="e.g., appendectomy age 22"
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Social History */}
      <div>
        <h3 className="text-lg font-semibold text-white mb-4">Social History</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Smoking *</label>
            <input
              type="text"
              value={caseData.socialHistory.smoking}
              onChange={(e) => setCaseField('socialHistory.smoking', e.target.value)}
              placeholder="e.g., former, quit 10 years ago, 20 pack-year history"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Alcohol *</label>
            <input
              type="text"
              value={caseData.socialHistory.alcohol}
              onChange={(e) => setCaseField('socialHistory.alcohol', e.target.value)}
              placeholder="e.g., 2-3 beers on weekends"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Exercise *</label>
            <input
              type="text"
              value={caseData.socialHistory.exercise}
              onChange={(e) => setCaseField('socialHistory.exercise', e.target.value)}
              placeholder="e.g., coaches football, not personally active"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
          </div>
        </div>
      </div>

      {/* Family History */}
      <div>
        <h3 className="text-lg font-semibold text-white mb-4">Family History</h3>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Family History Facts *</label>
          <textarea
            value={caseData.familyHistory.facts}
            onChange={(e) => setCaseField('familyHistory.facts', e.target.value)}
            placeholder="e.g., Father had MI at 58. Patient does not volunteer this. Released if asked."
            rows={3}
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500 resize-none"
          />
          <p className="text-xs text-gray-500 mt-1">
            Include release conditions inline (e.g., "Released if asked")
          </p>
        </div>
      </div>
    </div>
  );
}
