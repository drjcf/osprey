const admin = require('firebase-admin');
const { col } = require('../lib/firestore');

async function listScenarios() {
  const snap = await col('scenarios').get();
  return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

async function getScenario(scenarioId) {
  const doc = await col('scenarios').doc(scenarioId).get();
  if (!doc.exists) throw new Error(`Scenario not found: ${scenarioId}`);
  return { id: doc.id, ...doc.data() };
}

async function createScenario(scenario, createdBy) {
  const { id } = scenario;
  const existing = await col('scenarios').doc(id).get();
  if (existing.exists) throw new Error(`Scenario already exists: ${id}`);

  const now = admin.firestore.FieldValue.serverTimestamp();
  const doc = {
    ...scenario,
    createdBy,
    createdAt: now,
    updatedAt: now,
  };
  await col('scenarios').doc(id).set(doc);
  return { id, ...doc };
}

async function updateScenario(scenarioId, scenario, updatedBy) {
  const ref = col('scenarios').doc(scenarioId);
  const existing = await ref.get();
  if (!existing.exists) throw new Error(`Scenario not found: ${scenarioId}`);

  const now = admin.firestore.FieldValue.serverTimestamp();
  const existingData = existing.data();
  const updated = {
    ...scenario,
    id: scenarioId,
    createdBy: existingData.createdBy,
    createdAt: existingData.createdAt,
    updatedBy,
    updatedAt: now,
  };
  await ref.set(updated);
  return { id: scenarioId, ...updated };
}

module.exports = { listScenarios, getScenario, createScenario, updateScenario };
