import { useRef, useCallback, useEffect } from 'react';
import { LiveAvatarSession, SessionEvent, AgentEventsEnum } from '@heygen/liveavatar-web-sdk';
import useSessionStore from '../store/sessionStore';
import { auth } from '../services/firebase';

const API_BASE = '/api';

/**
 * Converts text to a binary string of raw PCM 24kHz 16-bit mono audio
 * via the backend TTS proxy, suitable for LiveAvatar repeatAudio().
 */
async function textToPcmString(text, voice) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  const idToken = await user.getIdToken();

  const res = await fetch(`${API_BASE}/tts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ text, voice }),
  });

  if (!res.ok) {
    throw new Error(`TTS failed: ${res.status}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  // Convert to binary string (each char = one byte) as expected by repeatAudio
  let binaryStr = '';
  for (let i = 0; i < bytes.length; i++) {
    binaryStr += String.fromCharCode(bytes[i]);
  }
  return binaryStr;
}

/**
 * Custom hook for HeyGen LiveAvatar SDK.
 * Manages avatar lifecycle: create, speak, stop.
 *
 * @param {string} apiKey - HeyGen API key (presence triggers avatar init)
 * @param {Object} caseData - Case document (for avatarId)
 * @returns {{ startAvatar: Function, speak: Function, stopAvatar: Function, videoRef: React.RefObject }}
 */
export default function useHeyGen(apiKey, caseData) {
  const sessionRef = useRef(null);
  const videoRef = useRef(null);
  const voiceRef = useRef('male');
  const setAvatarReady = useSessionStore((s) => s.setAvatarReady);
  const setAvatarSpeaking = useSessionStore((s) => s.setAvatarSpeaking);

  // Track patient gender for TTS voice selection
  useEffect(() => {
    voiceRef.current = caseData?.patient?.gender === 'female' ? 'female' : 'male';
  }, [caseData]);

  const startAvatar = useCallback(async () => {
    if (!apiKey || !caseData) return;

    try {
      const user = auth.currentUser;
      if (!user) return;
      const idToken = await user.getIdToken();

      const avatarId = caseData.patient?.heygenAvatarId || undefined;

      const tokenRes = await fetch(`${API_BASE}/heygen/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ avatarId }),
      });

      if (!tokenRes.ok) {
        const err = await tokenRes.json().catch(() => ({}));
        throw new Error(err.error || `Token exchange failed: ${tokenRes.status}`);
      }

      const { sessionToken } = await tokenRes.json();

      const session = new LiveAvatarSession(sessionToken, {
        voiceChat: false,
      });

      sessionRef.current = session;

      session.on(SessionEvent.SESSION_STREAM_READY, () => {
        if (videoRef.current) {
          session.attach(videoRef.current);
        }
        setAvatarReady(true);
      });

      session.on(AgentEventsEnum.AVATAR_SPEAK_STARTED, () => {
        setAvatarSpeaking(true);
      });

      session.on(AgentEventsEnum.AVATAR_SPEAK_ENDED, () => {
        setAvatarSpeaking(false);
      });

      session.on(SessionEvent.SESSION_DISCONNECTED, () => {
        setAvatarReady(false);
        setAvatarSpeaking(false);
      });

      await session.start();

      console.log('[HeyGen] LiveAvatar session started');
    } catch (err) {
      console.error('[HeyGen] Failed to start avatar:', err.message);
      setAvatarReady(false);
    }
  }, [apiKey, caseData, setAvatarReady, setAvatarSpeaking]);

  /**
   * Sends text to the avatar for lip-synced speech.
   * @param {string} text - Patient response text
   */
  const speak = useCallback(async (text) => {
    if (!sessionRef.current || !text) return;

    try {
      console.log('[HeyGen] speak() called with:', text.substring(0, 50));
      const pcmString = await textToPcmString(text, voiceRef.current);
      console.log('[HeyGen] TTS returned PCM audio, length:', pcmString.length);

      // Try base64 encoding — the server may expect base64, not raw binary
      const base64Audio = btoa(pcmString);
      console.log('[HeyGen] Base64 audio length:', base64Audio.length);

      // Send directly via WebSocket since repeatAudio sends raw binary
      // which may not serialize correctly in JSON
      const ws = sessionRef.current._sessionEventSocket;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'agent.speak',
          event_id: crypto.randomUUID(),
          audio: base64Audio,
        }));
        ws.send(JSON.stringify({
          type: 'agent.speak_end',
          event_id: crypto.randomUUID(),
        }));
        console.log('[HeyGen] Audio sent via WebSocket');
      } else {
        console.warn('[HeyGen] WebSocket not open');
        sessionRef.current.repeatAudio(pcmString);
      }
      console.log('[HeyGen] speak complete');
    } catch (err) {
      console.error('[HeyGen] Speak error:', err.message);
    }
  }, []);

  const stopAvatar = useCallback(async () => {
    if (sessionRef.current) {
      try {
        await sessionRef.current.stop();
      } catch (err) {
        console.warn('[HeyGen] Stop error:', err.message);
      }
      sessionRef.current = null;
    }
    setAvatarReady(false);
    setAvatarSpeaking(false);
  }, [setAvatarReady, setAvatarSpeaking]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAvatar();
    };
  }, [stopAvatar]);

  return { startAvatar, speak, stopAvatar, videoRef };
}
