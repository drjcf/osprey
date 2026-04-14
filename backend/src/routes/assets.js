const express = require('express');
const multer = require('multer');
const { requireRole } = require('../middleware/requireRole');
const { uploadAsset, listAssets, getAsset, deleteAsset } = require('../services/assetStorage');
const { assetMetadataSchema, ALL_ALLOWED_MIMES, MAX_FILE_SIZE } = require('../schemas/asset.schema');

const router = express.Router();

// Configure multer for memory storage (buffer)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (ALL_ALLOWED_MIMES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

/**
 * POST /api/assets/upload
 * Uploads an asset file to Firebase Storage.
 * Multipart form: file + metadata fields.
 */
router.post('/upload', requireRole('educator', 'admin'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    // Validate metadata
    const { error, value: metadata } = assetMetadataSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Invalid metadata',
        details: error.details.map((d) => d.message),
      });
    }

    const tags = metadata.tags
      ? metadata.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : [];

    const asset = await uploadAsset({
      fileBuffer: req.file.buffer,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      bodySystem: metadata.bodySystem,
      examType: metadata.examType,
      finding: metadata.finding,
      variant: metadata.variant,
      tags,
      description: metadata.description,
      uploadedBy: req.user.uid,
    });

    res.status(201).json({ asset });
  } catch (err) {
    if (err.message.includes('Unsupported file type')) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[Assets] Upload error:', err.message);
    res.status(500).json({ error: 'Failed to upload asset' });
  }
});

/**
 * GET /api/assets
 * Lists assets with optional filters.
 * Query: ?bodySystem=cardiac&type=audio&examType=auscultation&tag=s3
 */
router.get('/', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const { bodySystem, type, examType, tag } = req.query;
    const assets = await listAssets({ bodySystem, type, examType, tag });
    res.json({ assets });
  } catch (err) {
    console.error('[Assets] List error:', err.message);
    res.status(500).json({ error: 'Failed to list assets' });
  }
});

/**
 * GET /api/assets/:assetId
 * Gets details for a single asset.
 */
router.get('/:assetId', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const asset = await getAsset(req.params.assetId);
    res.json({ asset });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    console.error('[Assets] Get error:', err.message);
    res.status(500).json({ error: 'Failed to get asset' });
  }
});

/**
 * DELETE /api/assets/:assetId
 * Deletes an asset from Storage and Firestore.
 */
router.delete('/:assetId', requireRole('educator', 'admin'), async (req, res) => {
  try {
    await deleteAsset(req.params.assetId);
    res.json({ deleted: true, assetId: req.params.assetId });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    console.error('[Assets] Delete error:', err.message);
    res.status(500).json({ error: 'Failed to delete asset' });
  }
});

// Multer error handler
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: `File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB.` });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err.message?.includes('Unsupported file type')) {
    return res.status(400).json({ error: err.message });
  }
  next(err);
});

module.exports = router;
