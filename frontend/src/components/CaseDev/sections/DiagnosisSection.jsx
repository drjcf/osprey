import React from 'react';
import useCaseEditorStore from '../../../store/caseEditorStore';
import ListEditor from '../../shared/ListEditor';

/**
 * Step 5 — Diagnosis: primary diagnosis, differentials, common errors.
 */
export default function DiagnosisSection() {
  const caseData = useCaseEditorStore((s) => s.caseData);
  const setCaseField = useCaseEditorStore((s) => s.setCaseField);
  const addListItem = useCaseEditorStore((s) => s.addListItem);
  const removeListItem = useCaseEditorStore((s) => s.removeListItem);
  const updateListItem = useCaseEditorStore((s) => s.updateListItem);

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-lg font-semibold text-white mb-4">Diagnosis</h3>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Primary Diagnosis *</label>
          <input
            type="text"
            value={caseData.diagnosis.primary}
            onChange={(e) => setCaseField('diagnosis.primary', e.target.value)}
            placeholder="e.g., Acute Coronary Syndrome (NSTEMI)"
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
          />
        </div>
      </div>

      <ListEditor
        label="Differential Diagnoses *"
        items={caseData.diagnosis.differential}
        onAdd={(item) => addListItem('diagnosis.differential', item)}
        onRemove={(i) => removeListItem('diagnosis.differential', i)}
        onUpdate={(i, val) => updateListItem('diagnosis.differential', i, val)}
        placeholder="e.g., Unstable Angina"
      />

      <div>
        <h3 className="text-lg font-semibold text-white mb-2">Common Student Errors</h3>
        <p className="text-gray-400 text-sm mb-4">
          Specific mistakes students commonly make with this case type.
          Used by the evaluator AI to provide targeted feedback.
        </p>
        <ListEditor
          items={caseData.commonErrors}
          onAdd={(item) => addListItem('commonErrors', item)}
          onRemove={(i) => removeListItem('commonErrors', i)}
          onUpdate={(i, val) => updateListItem('commonErrors', i, val)}
          placeholder="e.g., Fails to ask about exertional symptoms"
        />
      </div>
    </div>
  );
}
