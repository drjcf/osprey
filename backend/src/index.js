require('dotenv').config();
const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');
const { loadSecrets, getSecret } = require('./services/secretManager');

const patientRoutes = require('./routes/patient');
const evaluatorRoutes = require('./routes/evaluator');
const casesRoutes = require('./routes/cases');
const sessionRoutes = require('./routes/session');
const adminRoutes = require('./routes/admin');
const assetRoutes = require('./routes/assets');
const scenarioRoutes = require('./routes/scenarios');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '1mb' }));

/**
 * Firebase Auth middleware — verifies ID token from Authorization header.
 * Attaches decoded user to req.user.
 */
async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  const idToken = authHeader.split('Bearer ')[1];
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    // Attach role from custom claims (default to 'student')
    decoded.role = decoded.role || 'student';
    req.user = decoded;
    next();
  } catch (err) {
    console.error('[Auth] Token verification failed:', err.message);
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * GET /api/config
 * Returns frontend API keys (Deepgram) and HeyGen access token. Requires authentication.
 */
app.get('/api/config', authMiddleware, async (req, res) => {
  try {
    res.json({
      deepgramApiKey: getSecret('osprey-deepgram-api-key'),
      heygenApiKey: getSecret('osprey-heygen-api-key'),
    });
  } catch (err) {
    console.error('[Config] Error:', err.message);
    res.status(500).json({ error: 'Failed to load config' });
  }
});

/**
 * POST /api/heygen/token
 * Exchanges HeyGen API key for a LiveAvatar session token. Requires authentication.
 */
app.post('/api/heygen/token', authMiddleware, async (req, res) => {
  try {
    const heygenApiKey = getSecret('osprey-heygen-api-key');
    const { avatarId } = req.body;

    const tokenRes = await fetch('https://api.liveavatar.com/v1/sessions/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-KEY': heygenApiKey,
      },
      body: JSON.stringify({
        mode: 'LITE',
        avatar_id: avatarId || 'default',
        is_sandbox: false,
      }),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.json().catch(() => ({}));
      console.error('[HeyGen] Token exchange failed:', tokenRes.status, err.message);
      return res.status(tokenRes.status).json({ error: err.message || 'HeyGen token exchange failed' });
    }

    const data = await tokenRes.json();
    res.json({
      sessionToken: data.data?.session_token,
      sessionId: data.data?.session_id,
    });
  } catch (err) {
    console.error('[HeyGen] Token error:', err.message);
    res.status(500).json({ error: 'Failed to create HeyGen session' });
  }
});

/**
 * POST /api/tts
 * Proxies text-to-speech via Deepgram, returns raw PCM 24kHz 16-bit mono audio.
 */
app.post('/api/tts', authMiddleware, async (req, res) => {
  try {
    const deepgramApiKey = getSecret('osprey-deepgram-api-key');
    const { text, voice } = req.body;

    if (!text) {
      return res.status(400).json({ error: 'Missing text' });
    }

    // Select TTS voice: male=orpheus, female=asteria
    const model = voice === 'female' ? 'aura-asteria-en' : 'aura-orpheus-en';

    const ttsRes = await fetch(
      `https://api.deepgram.com/v1/speak?model=${model}&encoding=linear16&sample_rate=24000&container=none`,
      {
        method: 'POST',
        headers: {
          Authorization: `Token ${deepgramApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text }),
      }
    );

    if (!ttsRes.ok) {
      const err = await ttsRes.text();
      console.error('[TTS] Deepgram error:', ttsRes.status, err);
      return res.status(ttsRes.status).json({ error: 'TTS failed' });
    }

    const arrayBuffer = await ttsRes.arrayBuffer();
    res.set('Content-Type', 'application/octet-stream');
    res.send(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error('[TTS] Error:', err.message);
    res.status(500).json({ error: 'TTS failed' });
  }
});

// Health check (no auth required)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Protected routes
app.use('/api/patient', authMiddleware, patientRoutes);
app.use('/api/evaluator', authMiddleware, evaluatorRoutes);
app.use('/api/cases', authMiddleware, casesRoutes);
app.use('/api/session', authMiddleware, sessionRoutes);
app.use('/api/admin', authMiddleware, adminRoutes);
app.use('/api/assets', authMiddleware, assetRoutes);
app.use('/api/scenarios', authMiddleware, scenarioRoutes);

/**
 * Startup sequence:
 * 1. Load secrets from GCP Secret Manager
 * 2. Initialize Firebase Admin SDK
 * 3. Start Express server
 */
async function start() {
  try {
    await loadSecrets();
    console.log('[Startup] Secrets loaded.');

    // Initialize Firebase Admin
    const projectId = getSecret('osprey-firebase-project-id');
    if (!admin.apps.length) {
      admin.initializeApp({
        projectId,
        storageBucket: `${projectId}.firebasestorage.app`,
      });
    }
    console.log(`[Startup] Firebase Admin initialized (project: ${projectId}).`);

    app.listen(PORT, () => {
      console.log(`[OSPREY] Backend running on port ${PORT}`);
    });
  } catch (err) {
    console.error('[Startup] Fatal error:', err.message);
    process.exit(1);
  }
}

start();
