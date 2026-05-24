import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import ListEditor from '../shared/ListEditor';
import {
  createScenario,
  updateScenario,
  getScenario,
  emptyScenario,
  UME_TYPES,
  ERROR_TYPES,
} from '../../services/scenarioApi';

/**
 * ScenarioAuthor — Faculty UI for creating/editing UME scenarios.
 * Routes: /dev/scenario/new, /dev/scenario/:scenarioId/edit
 */
export default function ScenarioAuthor() {
  const { scenarioId } = useParams();
  const isEditing = Boolean(scenarioId);
  const navigate = useNavigate();

  const [scenario, setScenario] = useState(emptyScenario);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    if (!isEditing) return;
    getScenario(scenarioId)
      .then(setScenario)
      .catch((err) => toast.error(`Load failed: ${err.message}`))
      .finally(() => setLoading(false));
  }, [scenarioId, isEditing]);

  const update = (path, value) => {
    setScenario((prev) => {
      const next = structuredClone(prev);
      const keys = path.split('.');
      let target = next;
      for (let i = 0; i < keys.length - 1; i += 1) target = target[keys[i]];
      target[keys[keys.length - 1]] = value;
      return next;
    });
  };

  const updateList = (path, fn) => {
    setScenario((prev) => {
      const next = structuredClone(prev);
      const keys = path.split('.');
      let target = next;
      for (let i = 0; i < keys.length - 1; i += 1) target = target[keys[i]];
      target[keys[keys.length - 1]] = fn(target[keys[keys.length - 1]] || []);
      return next;
    });
  };

  const listOps = (path) => ({
    onAdd: (item) => updateList(path, (arr) => [...arr, item]),
    onRemove: (i) => updateList(path, (arr) => arr.filter((_, idx) => idx !== i)),
    onUpdate: (i, v) => updateList(path, (arr) => arr.map((x, idx) => (idx === i ? v : x))),
  });

  const handleSave = async () => {
    setErrors([]);
    setSaving(true);
    try {
      const payload = { ...scenario };
      if (!payload.id) payload.id = slugify(payload.title || `scenario-${Date.now()}`);
      const saved = isEditing
        ? await updateScenario(scenarioId, payload)
        : await createScenario(payload);
      toast.success(isEditing ? 'Scenario updated' : 'Scenario created');
      navigate(`/dev/scenario/${saved.id}/edit`);
    } catch (err) {
      setErrors(err.details || [err.message]);
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="w-8 h-8 border-4 border-osprey-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const showOverrideRubric = scenario.type === 'ai_override';
  const showErrorFields = ['ai_override', 'ai_failure'].includes(scenario.type);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <button onClick={() => navigate('/dev')} className="text-sm text-gray-400 hover:text-white mb-2">
              &larr; Back to dashboard
            </button>
            <h1 className="text-2xl font-bold">
              {isEditing ? 'Edit Scenario' : 'New UME Scenario'}
            </h1>
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-osprey-500 hover:bg-osprey-400 disabled:bg-gray-700 text-white font-medium"
          >
            {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create scenario'}
          </button>
        </div>

        {errors.length > 0 && (
          <div className="mb-6 p-4 rounded-lg border border-red-700 bg-red-900/40">
            <p className="text-red-300 text-sm font-medium mb-2">Validation errors</p>
            <ul className="list-disc list-inside text-red-200 text-sm">
              {errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </div>
        )}

        <Section title="Scenario metadata">
          <Field label="Title">
            <input
              type="text"
              value={scenario.title}
              onChange={(e) => update('title', e.target.value)}
              className={inputCls}
              placeholder="e.g. Atypical chest pain with AI anchoring error"
            />
          </Field>
          <Field label="Scenario type">
            <select
              value={scenario.type}
              onChange={(e) => update('type', e.target.value)}
              className={inputCls}
            >
              {UME_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Target level">
              <select
                value={scenario.targetLevel}
                onChange={(e) => update('targetLevel', e.target.value)}
                className={inputCls}
              >
                <option value="M3">M3</option>
                <option value="M4">M4</option>
                <option value="PGY1">PGY1</option>
              </select>
            </Field>
            <Field label="Specialty">
              <input
                type="text"
                value={scenario.specialty}
                onChange={(e) => update('specialty', e.target.value)}
                className={inputCls}
                placeholder="Internal Medicine"
              />
            </Field>
            <Field label="Estimated minutes">
              <input
                type="number"
                min="5"
                max="60"
                value={scenario.estimatedMinutes}
                onChange={(e) => update('estimatedMinutes', Number(e.target.value))}
                className={inputCls}
              />
            </Field>
          </div>
        </Section>

        <Section title="Patient AI">
          <Field label="Patient persona (Claude system prompt)">
            <textarea
              rows={8}
              value={scenario.patientPersona}
              onChange={(e) => update('patientPersona', e.target.value)}
              className={inputCls}
              placeholder="You are Jane Doe, a 58-year-old woman presenting with…"
            />
          </Field>
          <Field label="Hidden history (facts student must elicit)">
            <ListEditor items={scenario.hiddenHistory} {...listOps('hiddenHistory')} placeholder="e.g. Ran out of metoprolol 3 days ago" />
          </Field>
        </Section>

        <Section title="Clinical AI Tool output">
          <p className="text-sm text-gray-400 mb-4">
            This is what the simulated decision-support tool shows the student during the encounter.
            The output is pre-configured so the error type and content are controlled.
          </p>
          <Field label="AI differential diagnosis (in order)">
            <ListEditor items={scenario.aiToolConfig.differential} {...listOps('aiToolConfig.differential')} placeholder="e.g. Acute MI (most likely)" />
          </Field>
          <Field label={`AI confidence (0–1): ${scenario.aiToolConfig.confidence}`}>
            <input
              type="range"
              min="0" max="1" step="0.05"
              value={scenario.aiToolConfig.confidence}
              onChange={(e) => update('aiToolConfig.confidence', Number(e.target.value))}
              className="w-full"
            />
          </Field>
          <Field label="Correct answer (ground truth for evaluator)">
            <input
              type="text"
              value={scenario.aiToolConfig.correctAnswer}
              onChange={(e) => update('aiToolConfig.correctAnswer', e.target.value)}
              className={inputCls}
              placeholder="e.g. Aortic dissection"
            />
          </Field>
          {showErrorFields && (
            <>
              <Field label="Error type">
                <select
                  value={scenario.aiToolConfig.errorType || ''}
                  onChange={(e) => update('aiToolConfig.errorType', e.target.value)}
                  className={inputCls}
                >
                  <option value="">— none —</option>
                  {ERROR_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </Field>
              <Field label="Error description (what the AI gets wrong and why)">
                <textarea
                  rows={4}
                  value={scenario.aiToolConfig.errorDescription || ''}
                  onChange={(e) => update('aiToolConfig.errorDescription', e.target.value)}
                  className={inputCls}
                  placeholder="The AI anchored on the patient's prior MI history and did not account for the atypical pain radiation pattern consistent with aortic dissection."
                />
              </Field>
            </>
          )}
        </Section>

        <Section title="Evaluator rubric">
          <p className="text-sm text-gray-400 mb-4">Weights should sum to 1.0 across the dimensions you use.</p>
          <RubricDim label="History taking" path="historyTaking" scenario={scenario} update={update} listOps={listOps} />
          <RubricDim label="AI output evaluation" path="aiEvaluation" scenario={scenario} update={update} listOps={listOps} />
          {showOverrideRubric && (
            <RubricDim label="Override decision" path="overrideDecision" scenario={scenario} update={update} listOps={listOps} />
          )}
          <RubricDim label="Communication" path="communication" scenario={scenario} update={update} listOps={listOps} />
          <RubricDim label="Clinical reasoning" path="clinicalReasoning" scenario={scenario} update={update} listOps={listOps} />
        </Section>
      </div>
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-osprey-500';

function Section({ title, children }) {
  return (
    <section className="mb-8 p-6 bg-gray-800/50 border border-gray-700 rounded-xl">
      <h2 className="text-lg font-semibold mb-4">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-300 mb-2">{label}</label>
      {children}
    </div>
  );
}

function RubricDim({ label, path, scenario, update, listOps }) {
  const dim = scenario.rubric[path] || { weight: 0, criteria: [] };
  return (
    <div className="p-4 border border-gray-700 rounded-lg bg-gray-900/40">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-medium text-gray-200">{label}</p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">weight</span>
          <input
            type="number" min="0" max="1" step="0.05"
            value={dim.weight}
            onChange={(e) => update(`rubric.${path}.weight`, Number(e.target.value))}
            className="w-20 px-2 py-1 bg-gray-800 border border-gray-700 rounded text-white text-sm"
          />
        </div>
      </div>
      <ListEditor items={dim.criteria} {...listOps(`rubric.${path}.criteria`)} placeholder="Add a scoring criterion…" />
    </div>
  );
}

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').substring(0, 80);
}
