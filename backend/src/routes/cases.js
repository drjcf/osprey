const express = require('express');
const {
  listCases,
  listCasesForEducator,
  getCase,
  createCase,
  updateCase,
  updateCaseStatus,
  deleteCase,
} = require('../services/caseLoader');
const { caseSchema, validateCaseData } = require('../schemas/case.schema');
const { requireRole } = require('../middleware/requireRole');
const { generateCase, refineCase } = require('../services/caseGenerator');
const { buildPatientSystemPrompt } = require('../prompts/patientSystem');
const { buildEvaluatorSystemPrompt } = require('../prompts/evaluatorSystem');

const router = express.Router();

// ─── Read Endpoints (all authenticated users) ─────────────

/**
 * GET /api/cases
 * Lists available cases.
 * - Students see published cases only.
 * - Educators/admins see all cases with status info.
 */
router.get('/', async (req, res) => {
  try {
    const role = req.user?.role || 'student';
    const cases = ['educator', 'admin', 'superadmin'].includes(role)
      ? await listCasesForEducator()
      : await listCases();
    res.json({ cases });
  } catch (err) {
    console.error('[Cases] List error:', err.message);
    res.status(500).json({ error: 'Failed to load cases' });
  }
});

/**
 * GET /api/cases/:caseId
 * Retrieves full case document.
 * Students can only access published cases.
 */
router.get('/:caseId', async (req, res) => {
  try {
    const caseDoc = await getCase(req.params.caseId);
    const role = req.user?.role || 'student';

    // Students can only see published cases (or legacy cases without status)
    if (!['educator', 'admin', 'superadmin'].includes(role)) {
      const status = caseDoc.status;
      if (status && status !== 'published') {
        return res.status(404).json({ error: 'Case not found' });
      }
    }

    res.json({ case: caseDoc });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    console.error('[Cases] Get error:', err.message);
    res.status(500).json({ error: 'Failed to load case' });
  }
});

/**
 * GET /api/cases/:caseId/prompts
 * Returns the rendered Patient AI and Evaluator system prompts for a case.
 * Lets educators see exactly what the AI will receive.
 */
router.get('/:caseId/prompts', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const caseDoc = await getCase(req.params.caseId);
    const patientPrompt = buildPatientSystemPrompt(caseDoc, 0);
    const evaluatorPrompt = buildEvaluatorSystemPrompt(caseDoc);
    res.json({ patientPrompt, evaluatorPrompt });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    console.error('[Cases] Prompts error:', err.message);
    res.status(500).json({ error: 'Failed to render prompts' });
  }
});

/**
 * POST /api/cases/:caseId/duplicate
 * Clones a case with a new ID and draft status.
 */
router.post('/:caseId/duplicate', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const original = await getCase(req.params.caseId);

    // Strip lifecycle fields from the clone
    const { caseId: _id, status, createdBy, createdAt, updatedAt, publishedAt, archivedAt, changelog, ...caseContent } = original;

    // Generate new ID
    const newId = `${req.params.caseId}-copy-${Date.now().toString(36)}`;
    const newTitle = `${original.metadata?.title || req.params.caseId} (Copy)`;

    const cloneData = {
      ...caseContent,
      caseId: newId,
      version: '1.0.0',
      metadata: { ...caseContent.metadata, title: newTitle },
    };

    const created = await createCase(newId, cloneData, req.user.uid);
    res.status(201).json({ case: created });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    console.error('[Cases] Duplicate error:', err.message);
    res.status(500).json({ error: 'Failed to duplicate case' });
  }
});

// ─── Write Endpoints (educator/admin only) ────────────────

/**
 * POST /api/cases/validate
 * Validates case JSON without saving. Returns errors and warnings.
 */
router.post('/validate', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const { caseData } = req.body;
    if (!caseData) {
      return res.status(400).json({ error: 'Missing caseData in request body' });
    }
    const result = validateCaseData(caseData);
    res.json(result);
  } catch (err) {
    console.error('[Cases] Validate error:', err.message);
    res.status(500).json({ error: 'Validation failed' });
  }
});

/**
 * POST /api/cases
 * Creates a new case in draft status.
 */
router.post('/', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const { caseData } = req.body;
    if (!caseData) {
      return res.status(400).json({ error: 'Missing caseData in request body' });
    }

    // Generate caseId from title if not provided
    const caseId = caseData.caseId || slugify(caseData.metadata?.title || `case-${Date.now()}`);
    caseData.caseId = caseId;

    // Set default version if missing
    if (!caseData.version) {
      caseData.version = '1.0.0';
    }

    // Validate
    const validation = validateCaseData(caseData);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Case validation failed',
        details: validation.errors,
        warnings: validation.warnings,
      });
    }

    const created = await createCase(caseId, caseData, req.user.uid);
    res.status(201).json({
      case: created,
      warnings: validation.warnings,
    });
  } catch (err) {
    if (err.message.includes('already exists')) {
      return res.status(409).json({ error: err.message });
    }
    console.error('[Cases] Create error:', err.message);
    res.status(500).json({ error: 'Failed to create case' });
  }
});

/**
 * PUT /api/cases/:caseId
 * Updates an existing case (full replace of case content).
 */
router.put('/:caseId', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const { caseData } = req.body;
    if (!caseData) {
      return res.status(400).json({ error: 'Missing caseData in request body' });
    }

    // Ensure caseId matches route param
    caseData.caseId = req.params.caseId;

    // Validate
    const validation = validateCaseData(caseData);
    if (!validation.valid) {
      return res.status(400).json({
        error: 'Case validation failed',
        details: validation.errors,
        warnings: validation.warnings,
      });
    }

    const updated = await updateCase(req.params.caseId, caseData, req.user.uid);
    res.json({
      case: updated,
      warnings: validation.warnings,
    });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    console.error('[Cases] Update error:', err.message);
    res.status(500).json({ error: 'Failed to update case' });
  }
});

/**
 * PATCH /api/cases/:caseId/status
 * Changes the lifecycle status of a case.
 */
router.patch('/:caseId/status', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const { status, notes } = req.body;
    if (!status) {
      return res.status(400).json({ error: 'Missing status in request body' });
    }

    // If publishing, run full validation first
    if (status === 'published') {
      const caseDoc = await getCase(req.params.caseId);
      const validation = validateCaseData(caseDoc);
      if (!validation.canPublish) {
        return res.status(400).json({
          error: 'Case cannot be published — resolve all errors and placeholder assets first',
          details: validation.errors,
          warnings: validation.warnings,
        });
      }
    }

    // Only admins can skip review (draft → published directly)
    const role = req.user?.role || 'student';
    if (status === 'published' && role !== 'admin') {
      const caseDoc = await getCase(req.params.caseId);
      const currentStatus = caseDoc.status || 'draft';
      if (currentStatus === 'draft') {
        return res.status(403).json({
          error: 'Educators must submit for review before publishing. Only admins can publish directly from draft.',
        });
      }
    }

    const updated = await updateCaseStatus(req.params.caseId, status, req.user.uid, notes);
    res.json({ case: updated });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    if (err.message.includes('Invalid status transition')) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[Cases] Status update error:', err.message);
    res.status(500).json({ error: 'Failed to update case status' });
  }
});

/**
 * DELETE /api/cases/:caseId
 * Deletes a case. Educators can only delete their own drafts. Admins can delete any case.
 */
router.delete('/:caseId', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const role = req.user?.role || 'student';
    await deleteCase(req.params.caseId, req.user.uid, role);
    res.json({ deleted: true, caseId: req.params.caseId });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    if (err.message.includes('Cannot delete') || err.message.includes('Only the case creator')) {
      return res.status(403).json({ error: err.message });
    }
    console.error('[Cases] Delete error:', err.message);
    res.status(500).json({ error: 'Failed to delete case' });
  }
});

// ─── AI Generation Endpoints ──────────────────────────────

/**
 * POST /api/cases/ai/generate
 * Generates a complete case from a scenario description using Claude.
 */
router.post('/ai/generate', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const { scenario, difficulty, targetYear, focusDomains, numHiddenFacts, numPhysicalExams } = req.body;

    if (!scenario || scenario.length < 20) {
      return res.status(400).json({
        error: 'Provide a clinical scenario description (at least 20 characters)',
      });
    }

    console.log(`[Cases/AI] Generating case for: "${scenario.substring(0, 80)}..."`);

    const result = await generateCase({
      scenario,
      difficulty,
      targetYear,
      focusDomains,
      numHiddenFacts,
      numPhysicalExams,
    });

    res.json({
      case: result.case,
      validation: result.validation,
      notes: result.notes,
    });
  } catch (err) {
    console.error('[Cases/AI] Generate error:', err.message);
    res.status(500).json({ error: `Case generation failed: ${err.message}` });
  }
});

/**
 * POST /api/cases/ai/refine
 * Refines a specific section of a case using Claude.
 */
router.post('/ai/refine', requireRole('educator', 'admin'), async (req, res) => {
  try {
    const { caseData, section, instruction } = req.body;

    if (!caseData || !instruction) {
      return res.status(400).json({ error: 'Missing caseData or instruction' });
    }

    console.log(`[Cases/AI] Refining section "${section}": "${instruction.substring(0, 80)}..."`);

    const result = await refineCase({ caseData, section: section || 'general', instruction });

    res.json({
      case: result.case,
      validation: result.validation,
      changes: result.changes,
    });
  } catch (err) {
    console.error('[Cases/AI] Refine error:', err.message);
    res.status(500).json({ error: `Case refinement failed: ${err.message}` });
  }
});

// ─── Helpers ──────────────────────────────────────────────

/**
 * Converts a title to a URL-friendly slug for caseId generation.
 */
function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .substring(0, 80);
}

module.exports = router;
