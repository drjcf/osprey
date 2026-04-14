import React from 'react';
import useSessionStore from '../../store/sessionStore';

/**
 * AvatarPanel — Displays the HeyGen avatar video stream.
 * Dominant UI element: 65% of screen width on desktop.
 * Dims to 30% opacity when exam overlay is active.
 *
 * @param {{ videoRef: React.RefObject }} props
 */
export default function AvatarPanel({ videoRef }) {
  const avatarReady = useSessionStore((s) => s.avatarReady);
  const avatarSpeaking = useSessionStore((s) => s.avatarSpeaking);
  const activeExamAction = useSessionStore((s) => s.activeExamAction);
  const caseData = useSessionStore((s) => s.caseData);

  const patientName = caseData?.patient?.name || 'Patient';
  const chiefComplaint = caseData?.chiefComplaint || '';

  return (
    <div
      className={`relative w-full h-full bg-gray-900 rounded-lg overflow-hidden transition-opacity duration-300 ${
        activeExamAction ? 'opacity-30' : 'opacity-100'
      }`}
    >
      {/* Avatar video stream */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="w-full h-full object-cover"
      />

      {/* Speaking indicator — pulsing border */}
      {avatarSpeaking && (
        <div className="absolute inset-0 border-2 border-osprey-400 rounded-lg animate-pulse pointer-events-none" />
      )}

      {/* Loading state */}
      {!avatarReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-osprey-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-400">Loading patient avatar...</p>
          </div>
        </div>
      )}

      {/* Patient info overlay */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4">
        <p className="text-white font-medium">{patientName}</p>
        <p className="text-gray-300 text-sm">{chiefComplaint}</p>
      </div>
    </div>
  );
}
