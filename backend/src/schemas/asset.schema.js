const Joi = require('joi');

const BODY_SYSTEMS = ['cardiac', 'pulmonary', 'abdominal', 'neurological', 'musculoskeletal', 'dermatological', 'vitals', 'general'];
const EXAM_TYPES = ['auscultation', 'palpation', 'percussion', 'inspection', 'vitals', 'imaging', 'other'];
const ASSET_TYPES = ['video', 'audio', 'image'];
const VARIANTS = ['normal', 'pathological'];

const ALLOWED_MIMES = {
  video: ['video/mp4', 'video/webm', 'video/quicktime'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/ogg'],
  image: ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'],
};

const ALL_ALLOWED_MIMES = Object.values(ALLOWED_MIMES).flat();

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

/**
 * Validates asset upload metadata.
 */
const assetMetadataSchema = Joi.object({
  bodySystem: Joi.string().valid(...BODY_SYSTEMS).required(),
  examType: Joi.string().valid(...EXAM_TYPES).required(),
  finding: Joi.string().min(1).max(200).required(),
  variant: Joi.string().valid(...VARIANTS).default('pathological'),
  tags: Joi.string().optional(), // comma-separated, parsed later
  description: Joi.string().max(500).optional(),
});

/**
 * Determines asset type from MIME type.
 */
function getAssetTypeFromMime(mimeType) {
  for (const [type, mimes] of Object.entries(ALLOWED_MIMES)) {
    if (mimes.includes(mimeType)) return type;
  }
  return null;
}

/**
 * Generates a deterministic asset ID from metadata.
 */
function generateAssetId(bodySystem, examType, finding, assetType) {
  const slug = (str) => str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return `${slug(bodySystem)}-${slug(examType)}-${slug(finding)}-${assetType}`;
}

module.exports = {
  assetMetadataSchema,
  getAssetTypeFromMime,
  generateAssetId,
  BODY_SYSTEMS,
  EXAM_TYPES,
  ASSET_TYPES,
  VARIANTS,
  ALL_ALLOWED_MIMES,
  MAX_FILE_SIZE,
};
