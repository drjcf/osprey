import { useRef, useCallback, useEffect } from 'react';
import useSessionStore from '../store/sessionStore';

/**
 * Custom hook for Deepgram real-time speech-to-text via WebSocket.
 * Manages WebSocket connection lifecycle, interim results, and utterance finalization.
 *
 * @param {string} apiKey - Deepgram API key
 * @param {Function} onUtteranceFinalized - Callback with final transcript text
 * @returns {{ startListening: Function, stopListening: Function }}
 */
export default function useDeepgram(apiKey, onUtteranceFinalized) {
  const wsRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const setListening = useSessionStore((s) => s.setListening);
  const setInterimTranscript = useSessionStore((s) => s.setInterimTranscript);

  const startListening = useCallback(async () => {
    if (wsRef.current) return;
    if (!apiKey) {
      console.error('[Deepgram] No API key provided');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const ws = new WebSocket(
        `wss://api.deepgram.com/v1/listen?model=nova-2&punctuate=true&interim_results=true&utterance_end_ms=1000&endpointing=300`,
        ['token', apiKey]
      );

      ws.onopen = () => {
        console.log('[Deepgram] WebSocket connected');
        setListening(true);

        const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
            ws.send(e.data);
          }
        };

        recorder.start(250); // Send audio chunks every 250ms
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const transcript = data.channel?.alternatives?.[0]?.transcript;

          if (!transcript) return;

          if (data.is_final) {
            setInterimTranscript('');
            if (transcript.trim()) {
              onUtteranceFinalized(transcript.trim());
            }
          } else {
            setInterimTranscript(transcript);
          }
        } catch (err) {
          console.warn('[Deepgram] Failed to parse message:', err);
        }
      };

      ws.onclose = () => {
        console.log('[Deepgram] WebSocket closed');
        setListening(false);
      };

      ws.onerror = (err) => {
        console.error('[Deepgram] WebSocket error:', err);
        setListening(false);
      };

      wsRef.current = ws;
    } catch (err) {
      console.error('[Deepgram] Failed to start:', err.message);
      setListening(false);
    }
  }, [apiKey, onUtteranceFinalized, setListening, setInterimTranscript]);

  const stopListening = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setListening(false);
    setInterimTranscript('');
  }, [setListening, setInterimTranscript]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return { startListening, stopListening };
}
