const express = require('express');
const { listScenarios, getScenario, createScenario, updateScenario } = require('../services/scenarioLoader');
const { validateUMEScenario } = require('../schemas/umeScenario.schema');
const { requireRole } = require('../middleware/requireRole');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const scenarios = await listScenarios();
    res.json({ scenarios });
  } catch (err) {
    console.error('[Scenarios] List error:', err.message);
    res.status(500).json({ error: 'Failed to load scenarios' });
  }
});

router.get('/:scenarioId', async (req, res) => {
  try {
    const scenario = await getScenario(req.params.scenarioId);
    res.json({ scenario });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    console.error('[Scenarios] Get error:', err.message);
    res.status(500).json({ error: 'Failed to load scenario' });
  }
});

router.post('/', requireRole('educator', 'admin'), async (req, res) => {
  const { scenario } = req.body;
  if (!scenario) return res.status(400).json({ error: 'Missing scenario in request body' });

  const validation = validateUMEScenario(scenario);
  if (!validation.valid) {
    return res.status(400).json({ error: 'Scenario validation failed', details: validation.errors });
  }

  try {
    const created = await createScenario(scenario, req.user.uid);
    res.status(201).json({ scenario: created });
  } catch (err) {
    if (err.message.includes('already exists')) return res.status(409).json({ error: err.message });
    console.error('[Scenarios] Create error:', err.message);
    res.status(500).json({ error: 'Failed to create scenario' });
  }
});

router.put('/:scenarioId', requireRole('educator', 'admin'), async (req, res) => {
  const { scenario } = req.body;
  if (!scenario) return res.status(400).json({ error: 'Missing scenario in request body' });
  scenario.id = req.params.scenarioId;

  const validation = validateUMEScenario(scenario);
  if (!validation.valid) {
    return res.status(400).json({ error: 'Scenario validation failed', details: validation.errors });
  }

  try {
    const updated = await updateScenario(req.params.scenarioId, scenario, req.user.uid);
    res.json({ scenario: updated });
  } catch (err) {
    if (err.message.includes('not found')) return res.status(404).json({ error: err.message });
    console.error('[Scenarios] Update error:', err.message);
    res.status(500).json({ error: 'Failed to update scenario' });
  }
});

module.exports = router;
