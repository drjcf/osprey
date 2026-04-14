import React, { useRef, useEffect } from 'react';

/**
 * ExamOverlay — Renders above AvatarPanel when a physical exam action is triggered.
 * Two zones: Video Zone (70%) and Findings Panel (30%).
 *
 * @param {{ currentExam: Object, onVideoEnded: Function, onDismiss: Function }} props
 */
export default function ExamOverlay({ currentExam, onVideoEnded, onDismiss }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && currentExam) {
      videoRef.current.play().catch(() => {});
    }
  }, [currentExam]);

  if (!currentExam) return null;

  return (
    <div className="absolute inset-0 z-20 flex bg-black/90 rounded-lg overflow-hidden">
      {/* Media Zone — 70% */}
      <div className="w-[70%] flex items-center justify-center bg-black p-4">
        {currentExam.imageAsset ? (
          <img
            src={`/${currentExam.imageAsset}`}
            alt={currentExam.findingLabel}
            className="max-w-full max-h-full rounded object-contain"
            onLoad={onVideoEnded}
          />
        ) : (
          <video
            ref={videoRef}
            src={`/${currentExam.videoAsset}`}
            className="max-w-full max-h-full rounded"
            autoPlay
            playsInline
            onEnded={onVideoEnded}
          />
        )}
      </div>

      {/* Findings Panel — 30% */}
      <div className="w-[30%] bg-gray-800 p-6 flex flex-col justify-center">
        <div className="mb-2">
          <span className="text-xs uppercase tracking-wider text-osprey-400 font-semibold">
            Finding
          </span>
        </div>
        <h3 className="text-xl font-bold text-white mb-4">{currentExam.findingLabel}</h3>

        <div className="mb-6">
          <span className="text-xs uppercase tracking-wider text-gray-400 font-semibold">
            Teaching Note
          </span>
          <p className="text-gray-300 text-sm mt-1 leading-relaxed">
            {currentExam.teachingNote}
          </p>
        </div>

        {/* Audio indicator */}
        <div className="flex items-center gap-2 text-osprey-400 text-sm">
          <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="w-1 bg-osprey-400 rounded-full animate-pulse"
                style={{
                  height: `${8 + Math.random() * 16}px`,
                  animationDelay: `${i * 0.1}s`,
                }}
              />
            ))}
          </div>
          <span>Playing exam audio</span>
        </div>

        <button
          onClick={onDismiss}
          className="mt-6 px-4 py-2 text-sm text-gray-400 hover:text-white border border-gray-600 hover:border-gray-400 rounded transition-colors"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
