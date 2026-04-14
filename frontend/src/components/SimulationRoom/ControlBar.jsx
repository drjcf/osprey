import React, { useState, useEffect } from 'react';
import useSessionStore from '../../store/sessionStore';

/**
 * ControlBar — Bottom bar with mic toggle, timer, connection status, and end button.
 *
 * @param {{ onToggleMic: Function, onEndEncounter: Function }} props
 */
export default function ControlBar({ onToggleMic, onEndEncounter, onExit }) {
  const isListening = useSessionStore((s) => s.isListening);
  const avatarReady = useSessionStore((s) => s.avatarReady);
  const activeExamAction = useSessionStore((s) => s.activeExamAction);
  const status = useSessionStore((s) => s.status);
  const isProcessing = useSessionStore((s) => s.isProcessing);

  const [elapsed, setElapsed] = useState(0);
  const [speakerMuted, setSpeakerMuted] = useState(false);

  // Session timer
  useEffect(() => {
    if (status !== 'active') return;
    const interval = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(interval);
  }, [status]);

  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const seconds = String(elapsed % 60).padStart(2, '0');

  const connectionStatus = avatarReady ? 'Connected' : 'Connecting...';
  const micMuted = activeExamAction || !isListening;

  return (
    <div className="flex items-center justify-between px-6 py-3 bg-gray-800 border-t border-gray-700 rounded-b-lg">
      {/* Mic & Speaker controls */}
      <div className="flex items-center gap-2">
        {/* Mic toggle */}
        <button
          onClick={onToggleMic}
          disabled={!!activeExamAction || status !== 'active'}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
            micMuted
              ? 'bg-red-600/20 text-red-400 hover:bg-red-600/30'
              : 'bg-green-600/20 text-green-400 hover:bg-green-600/30'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            {micMuted ? (
              <path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.18l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.54-.9L19.73 21 21 19.73 4.27 3z" />
            ) : (
              <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
            )}
          </svg>
          {micMuted ? 'Mic Off' : 'Mic On'}
        </button>

        {/* Speaker mute toggle */}
        <button
          onClick={() => {
            setSpeakerMuted((m) => !m);
            // Mute/unmute all video and audio elements on the page
            document.querySelectorAll('video, audio').forEach((el) => {
              el.muted = !speakerMuted;
            });
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
            speakerMuted
              ? 'bg-red-600/20 text-red-400 hover:bg-red-600/30'
              : 'bg-gray-600/20 text-gray-300 hover:bg-gray-600/30'
          }`}
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            {speakerMuted ? (
              <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
            ) : (
              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
            )}
          </svg>
          {speakerMuted ? 'Muted' : 'Sound'}
        </button>
      </div>

      {/* Timer */}
      <div className="flex items-center gap-4 text-gray-400 text-sm">
        <span className="font-mono">{minutes}:{seconds}</span>
        <span className="text-gray-600">|</span>
        <span className={avatarReady ? 'text-green-400' : 'text-yellow-400'}>
          {connectionStatus}
        </span>
        {activeExamAction && (
          <>
            <span className="text-gray-600">|</span>
            <span className="text-osprey-400">Exam in progress</span>
          </>
        )}
      </div>

      {/* End encounter options */}
      <div className="flex items-center gap-2">
        <button
          onClick={onExit}
          disabled={status !== 'active'}
          className="px-4 py-2 text-gray-400 hover:text-white text-sm border border-gray-600 hover:border-gray-400 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Exit
        </button>
        <button
          onClick={onEndEncounter}
          disabled={status !== 'active' || isProcessing}
          className="px-4 py-2 bg-osprey-600 hover:bg-osprey-700 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          End &amp; Score
        </button>
      </div>
    </div>
  );
}
