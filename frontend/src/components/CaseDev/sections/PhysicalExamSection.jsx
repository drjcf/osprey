import React, { useState } from 'react';
import useCaseEditorStore from '../../../store/caseEditorStore';
import AssetPicker from '../../shared/AssetPicker';

const BODY_SYSTEMS = ['cardiac', 'pulmonary', 'abdominal', 'neurological', 'musculoskeletal', 'dermatological', 'vitals', 'general'];
const EXAM_TYPES = ['auscultation', 'palpation', 'percussion', 'inspection', 'vitals', 'imaging', 'other'];

/**
 * Step 4 — Physical Exam Findings: exam actions with video/audio assets.
 */
export default function PhysicalExamSection() {
  const caseData = useCaseEditorStore((s) => s.caseData);
  const addExamFinding = useCaseEditorStore((s) => s.addExamFinding);
  const removeExamFinding = useCaseEditorStore((s) => s.removeExamFinding);
  const updateExamFinding = useCaseEditorStore((s) => s.updateExamFinding);

  const [newExamSystem, setNewExamSystem] = useState('cardiac');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState(null); // { examKey, field: 'videoAsset'|'audioAsset', filterType }
  const examEntries = Object.entries(caseData.physicalExam);

  const openPicker = (examKey, field, filterType) => {
    setPickerTarget({ examKey, field, filterType });
    setPickerOpen(true);
  };

  const handleAssetSelected = (asset) => {
    if (!pickerTarget) return;
    const exam = caseData.physicalExam[pickerTarget.examKey];
    updateExamFinding(pickerTarget.examKey, {
      ...exam,
      [pickerTarget.field]: asset.servePath,
    });
  };

  const handleAddExam = () => {
    const key = newExamSystem;
    if (!caseData.physicalExam[key]) {
      addExamFinding(key, {
        action: `auscultation_${key}`,
        videoAsset: `exam/video/PLACEHOLDER-${key}-auscultation.mp4`,
        audioAsset: `exam/audio/PLACEHOLDER-${key}.mp3`,
        findingLabel: '',
        patientResponse: '',
        teachingNote: '',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-white mb-2">Physical Exam Findings</h3>
        <p className="text-gray-400 text-sm mb-4">
          Define the physical exam actions available in this case. Each finding needs a video, audio asset,
          and teaching note that will display during the simulation.
        </p>
      </div>

      {examEntries.map(([key, exam]) => (
        <div key={key} className="p-5 bg-gray-800/50 border border-gray-700 rounded-lg">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-semibold text-osprey-400 uppercase tracking-wider">{key}</h4>
            <button
              type="button"
              onClick={() => removeExamFinding(key)}
              className="text-gray-500 hover:text-red-400 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Action Key *</label>
              <input
                type="text"
                value={exam.action}
                onChange={(e) => updateExamFinding(key, { ...exam, action: e.target.value })}
                placeholder="e.g., auscultation_cardiac"
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm font-mono placeholder-gray-500 focus:outline-none focus:border-osprey-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Finding Label *</label>
              <input
                type="text"
                value={exam.findingLabel}
                onChange={(e) => updateExamFinding(key, { ...exam, findingLabel: e.target.value })}
                placeholder="e.g., S3 Gallop"
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-medium text-gray-400 mb-1">Patient Response *</label>
            <input
              type="text"
              value={exam.patientResponse}
              onChange={(e) => updateExamFinding(key, { ...exam, patientResponse: e.target.value })}
              placeholder="e.g., A little cold, doc."
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
            <p className="text-xs text-gray-500 mt-1">What the patient says during the exam</p>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-medium text-gray-400 mb-1">Teaching Note *</label>
            <textarea
              value={exam.teachingNote}
              onChange={(e) => updateExamFinding(key, { ...exam, teachingNote: e.target.value })}
              placeholder="e.g., S3 gallop indicates ventricular dysfunction / volume overload"
              rows={2}
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Video Asset Path *</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={exam.videoAsset}
                  onChange={(e) => updateExamFinding(key, { ...exam, videoAsset: e.target.value })}
                  placeholder="exam/video/filename.mp4"
                  className={`flex-1 px-3 py-2 bg-gray-700 border rounded-lg text-white text-sm font-mono placeholder-gray-500 focus:outline-none focus:border-osprey-500 ${
                    exam.videoAsset?.includes('PLACEHOLDER') ? 'border-yellow-600' : 'border-gray-600'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => openPicker(key, 'videoAsset', 'video')}
                  className="px-2.5 py-2 text-xs text-osprey-400 hover:text-osprey-300 border border-gray-600 rounded-lg transition-colors whitespace-nowrap"
                >
                  Pick
                </button>
              </div>
              {exam.videoAsset?.includes('PLACEHOLDER') && (
                <p className="text-xs text-yellow-400 mt-1">Placeholder — assign a real asset from the Asset Library</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Audio Asset Path *</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={exam.audioAsset}
                  onChange={(e) => updateExamFinding(key, { ...exam, audioAsset: e.target.value })}
                  placeholder="exam/audio/filename.mp3"
                  className={`flex-1 px-3 py-2 bg-gray-700 border rounded-lg text-white text-sm font-mono placeholder-gray-500 focus:outline-none focus:border-osprey-500 ${
                    exam.audioAsset?.includes('PLACEHOLDER') ? 'border-yellow-600' : 'border-gray-600'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => openPicker(key, 'audioAsset', 'audio')}
                  className="px-2.5 py-2 text-xs text-osprey-400 hover:text-osprey-300 border border-gray-600 rounded-lg transition-colors whitespace-nowrap"
                >
                  Pick
                </button>
              </div>
              {exam.audioAsset?.includes('PLACEHOLDER') && (
                <p className="text-xs text-yellow-400 mt-1">Placeholder — assign a real asset from the Asset Library</p>
              )}
            </div>
          </div>
        </div>
      ))}

      {/* Add new exam */}
      <div className="flex items-center gap-2">
        <select
          value={newExamSystem}
          onChange={(e) => setNewExamSystem(e.target.value)}
          className="px-3 py-2 bg-gray-700/50 border border-gray-600 border-dashed rounded-lg text-gray-300 text-sm focus:outline-none focus:border-osprey-500"
        >
          {BODY_SYSTEMS.map((sys) => (
            <option key={sys} value={sys} disabled={!!caseData.physicalExam[sys]}>
              {sys} {caseData.physicalExam[sys] ? '(added)' : ''}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleAddExam}
          disabled={!!caseData.physicalExam[newExamSystem]}
          className="px-4 py-2 text-sm text-osprey-400 hover:text-osprey-300 disabled:text-gray-600 border border-gray-600 border-dashed rounded-lg transition-colors"
        >
          + Add Exam Finding
        </button>
      </div>

      {/* Asset Picker Modal */}
      <AssetPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleAssetSelected}
        filterType={pickerTarget?.filterType}
      />
    </div>
  );
}
