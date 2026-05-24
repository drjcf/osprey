const admin = require('firebase-admin');
const { getAssetTypeFromMime, generateAssetId } = require('../schemas/asset.schema');

/**
 * Gets the Firestore database instance.
 */
function getDb() {
  return admin.firestore();
}

/**
 * Gets the Firebase Storage bucket.
 * Uses the default bucket from the Firebase project.
 */
function getBucket() {
  return admin.storage().bucket();
}

/**
 * Uploads an asset file to Firebase Storage and registers it in Firestore.
 *
 * @param {Object} params
 * @param {Buffer} params.fileBuffer - File data
 * @param {string} params.originalName - Original filename
 * @param {string} params.mimeType - MIME type
 * @param {string} params.bodySystem
 * @param {string} params.examType
 * @param {string} params.finding
 * @param {string} params.variant
 * @param {string[]} params.tags
 * @param {string} params.description
 * @param {string} params.uploadedBy - UID
 * @returns {Promise<Object>} Asset document
 */
async function uploadAsset({
  fileBuffer,
  originalName,
  mimeType,
  bodySystem,
  examType,
  finding,
  variant,
  tags,
  description,
  uploadedBy,
}) {
  const assetType = getAssetTypeFromMime(mimeType);
  if (!assetType) {
    throw new Error(`Unsupported MIME type: ${mimeType}`);
  }

  const assetId = generateAssetId(bodySystem, examType, finding, assetType);
  const ext = getExtFromMime(mimeType);
  const typeDir = assetType === 'image' ? 'images' : assetType;
  const storagePath = `assets/${bodySystem}/${typeDir}/${slugify(examType)}-${slugify(finding)}${ext}`;

  // Upload to Firebase Storage
  const bucket = getBucket();
  const file = bucket.file(storagePath);

  await file.save(fileBuffer, {
    metadata: {
      contentType: mimeType,
      metadata: {
        assetId,
        bodySystem,
        examType,
        finding,
        uploadedBy,
      },
    },
  });

  // Make publicly accessible
  await file.makePublic();
  const downloadUrl = `https://storage.googleapis.com/${bucket.name}/${storagePath}`;

  // Compute the serving path for case JSON references
  const filename = `${slugify(examType)}-${slugify(finding)}${ext}`;
  const servePath = `exam/${typeDir}/${filename}`;

  // Register in Firestore
  const assetDoc = {
    assetId,
    type: assetType,
    bodySystem,
    examType,
    finding,
    variant: variant || 'pathological',
    storagePath,
    downloadUrl,
    servePath,
    mimeType,
    fileSize: fileBuffer.length,
    originalName,
    tags: tags || [],
    description: description || `${finding} — ${examType} ${assetType} for ${bodySystem} examination`,
    uploadedBy,
    uploadedAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  await getDb().collection('osprey_assets').doc(assetId).set(assetDoc);

  return assetDoc;
}

/**
 * Lists assets from Firestore with optional filters.
 */
async function listAssets({ bodySystem, type, examType, tag } = {}) {
  let query = getDb().collection('osprey_assets');

  if (bodySystem) query = query.where('bodySystem', '==', bodySystem);
  if (type) query = query.where('type', '==', type);
  if (examType) query = query.where('examType', '==', examType);

  const snapshot = await query.get();
  let assets = snapshot.docs.map((doc) => ({ assetId: doc.id, ...doc.data() }));

  // Client-side tag filter (Firestore can't do array-contains with other where clauses easily)
  if (tag) {
    assets = assets.filter((a) => a.tags?.includes(tag));
  }

  return assets;
}

/**
 * Gets a single asset by ID.
 */
async function getAsset(assetId) {
  const doc = await getDb().collection('osprey_assets').doc(assetId).get();
  if (!doc.exists) {
    throw new Error(`Asset not found: ${assetId}`);
  }
  return { assetId: doc.id, ...doc.data() };
}

/**
 * Deletes an asset from Storage and Firestore.
 */
async function deleteAsset(assetId) {
  const doc = await getDb().collection('osprey_assets').doc(assetId).get();
  if (!doc.exists) {
    throw new Error(`Asset not found: ${assetId}`);
  }

  const data = doc.data();

  // Delete from Storage
  try {
    await getBucket().file(data.storagePath).delete();
  } catch (err) {
    console.warn(`[AssetStorage] Storage delete failed for ${data.storagePath}:`, err.message);
  }

  // Delete from Firestore
  await getDb().collection('osprey_assets').doc(assetId).delete();
}

// ─── Helpers ──────────────────────────────────────────────

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function getExtFromMime(mime) {
  const map = {
    'video/mp4': '.mp4',
    'video/webm': '.webm',
    'video/quicktime': '.mov',
    'audio/mpeg': '.mp3',
    'audio/wav': '.wav',
    'audio/ogg': '.ogg',
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
  };
  return map[mime] || '';
}

module.exports = { uploadAsset, listAssets, getAsset, deleteAsset };
