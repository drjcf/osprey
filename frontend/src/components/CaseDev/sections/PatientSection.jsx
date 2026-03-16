import React from 'react';
import useCaseEditorStore from '../../../store/caseEditorStore';

/**
 * Step 1 — Patient Identity: name, demographics, emotional profile, avatar.
 */
export default function PatientSection() {
  const caseData = useCaseEditorStore((s) => s.caseData);
  const setCaseField = useCaseEditorStore((s) => s.setCaseField);
  const p = caseData.patient;

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-lg font-semibold text-white mb-4">Patient Identity</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Patient Name *</label>
            <input
              type="text"
              value={p.name}
              onChange={(e) => setCaseField('patient.name', e.target.value)}
              placeholder="e.g., Robert Johnson"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Age *</label>
            <input
              type="number"
              value={p.age}
              onChange={(e) => setCaseField('patient.age', Number(e.target.value))}
              min={0}
              max={120}
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Gender *</label>
            <select
              value={p.gender}
              onChange={(e) => setCaseField('patient.gender', e.target.value)}
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="non-binary">Non-binary</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Occupation *</label>
            <input
              type="text"
              value={p.occupation}
              onChange={(e) => setCaseField('patient.occupation', e.target.value)}
              placeholder="e.g., high school football coach"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Health Literacy *</label>
            <select
              value={p.healthLiteracy}
              onChange={(e) => setCaseField('patient.healthLiteracy', e.target.value)}
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500"
            >
              <option value="low">Low — uses simple language, may not understand medical terms</option>
              <option value="moderate">Moderate — understands basic health concepts</option>
              <option value="high">High — comfortable with medical terminology</option>
            </select>
          </div>
        </div>
      </div>

      {/* Emotional Profile */}
      <div>
        <h3 className="text-lg font-semibold text-white mb-4">Emotional Profile</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Baseline Demeanor *</label>
            <input
              type="text"
              value={p.emotionalProfile.baseline}
              onChange={(e) => setCaseField('patient.emotionalProfile.baseline', e.target.value)}
              placeholder="e.g., stoic, minimizing"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
            <p className="text-xs text-gray-500 mt-1">How the patient presents emotionally by default</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Pain Level: {p.emotionalProfile.painLevel}/10
              </label>
              <input
                type="range"
                min={0}
                max={10}
                value={p.emotionalProfile.painLevel}
                onChange={(e) => setCaseField('patient.emotionalProfile.painLevel', Number(e.target.value))}
                className="w-full accent-osprey-500"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>None</span>
                <span>Worst</span>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Anxiety Level: {p.emotionalProfile.anxietyLevel}/10
              </label>
              <input
                type="range"
                min={0}
                max={10}
                value={p.emotionalProfile.anxietyLevel}
                onChange={(e) => setCaseField('patient.emotionalProfile.anxietyLevel', Number(e.target.value))}
                className="w-full accent-osprey-500"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>Calm</span>
                <span>Severe</span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Rapport Response *</label>
            <input
              type="text"
              value={p.emotionalProfile.rapportResponse}
              onChange={(e) => setCaseField('patient.emotionalProfile.rapportResponse', e.target.value)}
              placeholder="e.g., opens up if student shows genuine concern"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500"
            />
            <p className="text-xs text-gray-500 mt-1">How the patient responds as rapport improves</p>
          </div>
        </div>
      </div>

      {/* Avatar */}
      <div>
        <h3 className="text-lg font-semibold text-white mb-4">Avatar</h3>
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">HeyGen Avatar ID *</label>
          <input
            type="text"
            value={p.heygenAvatarId}
            onChange={(e) => setCaseField('patient.heygenAvatarId', e.target.value)}
            placeholder="e.g., 0930fd59-c8ad-434d-ad53-b391a1768720"
            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500 font-mono"
          />
          <p className="text-xs text-gray-500 mt-1">Find avatar IDs in the HeyGen dashboard</p>
        </div>
      </div>
    </div>
  );
}
