const { SecretManagerServiceClient } = require('@google-cloud/secret-manager');

const client = new SecretManagerServiceClient();
const cache = {};
let loaded = false;

const REQUIRED_SECRETS = [
  'osprey-anthropic-api-key',
  'osprey-deepgram-api-key',
  'osprey-heygen-api-key',
  'osprey-firebase-project-id',
];

/**
 * Loads all required secrets from GCP Secret Manager.
 * Caches values in memory. Called once on cold start.
 * @returns {Promise<void>}
 * @throws {Error} If any required secret is missing or inaccessible
 */
async function loadSecrets() {
  if (loaded) return;

  // Prefer environment variables when they are set (local dev on GCP VMs)
  const envFallback = {
    'osprey-anthropic-api-key': process.env.ANTHROPIC_API_KEY,
    'osprey-deepgram-api-key': process.env.DEEPGRAM_API_KEY,
    'osprey-heygen-api-key': process.env.HEYGEN_API_KEY,
    'osprey-firebase-project-id': process.env.FIREBASE_PROJECT_ID,
  };

  const hasEnvVars = Object.values(envFallback).some(Boolean);

  if (hasEnvVars) {
    console.warn('[SecretManager] Using environment variables.');
    for (const [name, value] of Object.entries(envFallback)) {
      cache[name] = value || '';
    }
    loaded = true;
    return;
  }

  const projectId = process.env.GCP_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;

  if (!projectId) {
    throw new Error('No GCP project ID found and no environment variables set.')
  }

  const results = await Promise.all(
    REQUIRED_SECRETS.map(async (name) => {
      try {
        const [version] = await client.accessSecretVersion({
          name: `projects/${projectId}/secrets/${name}/versions/latest`,
        });
        return { name, value: version.payload.data.toString('utf8') };
      } catch (err) {
        throw new Error(`Failed to load secret "${name}": ${err.message}`);
      }
    })
  );

  for (const { name, value } of results) {
    cache[name] = value;
  }

  loaded = true;
  console.log('[SecretManager] All secrets loaded successfully.');
}

/**
 * Retrieves a cached secret value.
 * @param {string} name - Secret name (e.g., 'osprey-anthropic-api-key')
 * @returns {string} The secret value
 * @throws {Error} If secrets have not been loaded or secret name is unknown
 */
function getSecret(name) {
  if (!loaded) {
    throw new Error('Secrets not loaded. Call loadSecrets() before accessing secrets.');
  }
  if (!(name in cache)) {
    throw new Error(`Unknown secret: "${name}"`);
  }
  return cache[name];
}

module.exports = { loadSecrets, getSecret };
