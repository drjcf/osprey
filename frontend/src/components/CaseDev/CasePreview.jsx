import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getCase, getCasePrompts, duplicateCase, updateCaseStatus } from '../../services/caseDevApi';

const TABS = ['Overview', 'Patient AI Prompt', 'Evaluator Prompt', 'Raw JSON'];

const STATUS_COLORS = {
  draft: 'text-gray-400 bg-gray-400/10',
  review: 'text-yellow-400 bg-yellow-400/10',
  published: 'text-green-400 bg-green-400/10',
  archived: 'text-gray-500 bg-gray-500/10',
};

/**
 * CasePreview — Read-only view of a case with prompt preview tabs.
 */
export default function CasePreview() {
  const { caseId } = useParams();
  const navigate = useNavigate();

  const [caseData, setCaseData] = useState(null);
  const [prompts, setPrompts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(0);

  useEffect(() => {
    Promise.all([
      getCase(caseId),
      getCasePrompts(caseId).catch(() => null),
    ])
      .then(([c, p]) => {
        setCaseData(c);
        setPrompts(p);
      })
      .catch((err) => {
        toast.error(err.message);
        navigate('/dev');
      })
      .finally(() => setLoading(false));
  }, [caseId]);

  const handleDuplicate = async () => {
    try {
      const copy = await duplicateCase(caseId);
      toast.success(`Duplicated as "${copy.caseId}"`);
      navigate(`/dev/edit/${copy.caseId}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleExport = () => {
    if (!caseData) return;
    const { status, createdBy, createdAt, updatedAt, publishedAt, archivedAt, changelog, ...exportData } = caseData;
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${caseId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleStatusChange = async (newStatus) => {
    try {
      await updateCaseStatus(caseId, newStatus);
      setCaseData((prev) => ({ ...prev, status: newStatus }));
      toast.success(`Status changed to ${newStatus}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="w-8 h-8 border-4 border-osprey-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!caseData) return null;

  const status = caseData.status || 'published';

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-700">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dev')}
              className="text-gray-400 hover:text-white text-sm transition-colors"
            >
              &larr; Back to Cases
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(`/dev/edit/${caseId}`)}
              className="px-3 py-1.5 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded-lg transition-colors"
            >
              Edit
            </button>
            <button
              onClick={handleDuplicate}
              className="px-3 py-1.5 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded-lg transition-colors"
            >
              Duplicate
            </button>
            <button
              onClick={handleExport}
              className="px-3 py-1.5 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded-lg transition-colors"
            >
              Export JSON
            </button>
            {status === 'draft' && (
              <button
                onClick={() => handleStatusChange('review')}
                className="px-3 py-1.5 text-sm bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg transition-colors"
              >
                Submit for Review
              </button>
            )}
            {status === 'review' && (
              <button
                onClick={() => handleStatusChange('published')}
                className="px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
              >
                Publish
              </button>
            )}
            {status === 'published' && (
              <button
                onClick={() => handleStatusChange('archived')}
                className="px-3 py-1.5 text-sm text-gray-300 hover:text-white border border-gray-600 rounded-lg transition-colors"
              >
                Archive
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-white">{caseData.metadata?.title}</h1>
          <span className={`px-2 py-0.5 text-xs rounded-full ${STATUS_COLORS[status]}`}>
            {status}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 border-b border-gray-700">
        <div className="flex gap-1">
          {TABS.map((tab, i) => (
            <button
              key={tab}
              onClick={() => setActiveTab(i)}
              className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
                i === activeTab
                  ? 'text-osprey-400 border-osprey-400'
                  : 'text-gray-400 border-transparent hover:text-gray-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="max-w-5xl mx-auto px-6 py-6">
        {activeTab === 0 && <OverviewTab caseData={caseData} />}
        {activeTab === 1 && <PromptTab prompt={prompts?.patientPrompt} label="Patient AI System Prompt" />}
        {activeTab === 2 && <PromptTab prompt={prompts?.evaluatorPrompt} label="Evaluator System Prompt" />}
        {activeTab === 3 && <RawJsonTab caseData={caseData} />}
      </div>
    </div>
  );
}

// ─── Tab Components ───────────────────────────────────────

function OverviewTab({ caseData }) {
  const c = caseData;
  const hiddenFacts = Object.entries(c.hpi?.hidden || {});
  const exams = Object.entries(c.physicalExam || {});
  const domains = c.competencyRubric?.domains || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Patient */}
      <Card title="Patient Identity">
        <Row label="Name" value={c.patient?.name} />
        <Row label="Age / Gender" value={`${c.patient?.age} / ${c.patient?.gender}`} />
        <Row label="Occupation" value={c.patient?.occupation} />
        <Row label="Health Literacy" value={c.patient?.healthLiteracy} />
        <Row label="Baseline" value={c.patient?.emotionalProfile?.baseline} />
        <Row label="Pain Level" value={`${c.patient?.emotionalProfile?.painLevel}/10`} />
        <Row label="Anxiety Level" value={`${c.patient?.emotionalProfile?.anxietyLevel}/10`} />
        <Row label="Rapport Response" value={c.patient?.emotionalProfile?.rapportResponse} />
        <Row label="Avatar ID" value={c.patient?.heygenAvatarId} mono />
      </Card>

      {/* Metadata */}
      <Card title="Case Settings">
        <Row label="Case ID" value={c.caseId} mono />
        <Row label="Difficulty" value={c.metadata?.difficulty} />
        <Row label="Target Year" value={c.metadata?.targetYear} />
        <Row label="Duration" value={`${c.metadata?.estimatedMinutes} minutes`} />
        <Row label="Specialty" value={c.metadata?.specialty || '—'} />
        <Row label="Category" value={c.metadata?.category || '—'} />
        <Row label="Tags" value={c.metadata?.tags?.join(', ') || '—'} />
        <Row label="Version" value={c.version} />
      </Card>

      {/* Presentation */}
      <Card title="Clinical Presentation">
        <Row label="Chief Complaint" value={c.chiefComplaint} />
        <div className="mt-2">
          <span className="text-xs text-gray-500 block mb-1">Volunteered History</span>
          <p className="text-sm text-gray-300">{c.hpi?.volunteered}</p>
        </div>
      </Card>

      {/* Hidden Facts */}
      <Card title={`Hidden Facts (${hiddenFacts.length})`}>
        {hiddenFacts.map(([key, fact]) => (
          <div key={key} className="mb-3 last:mb-0 pb-3 last:pb-0 border-b last:border-0 border-gray-700/50">
            <span className="text-xs text-osprey-400 font-mono">{key}</span>
            <p className="text-sm text-gray-300 mt-0.5">{fact.fact}</p>
            <p className="text-xs text-gray-500 mt-0.5">Release: {fact.releaseCondition}</p>
            {fact.releaseQuality && (
              <p className="text-xs text-gray-500">Quality: {fact.releaseQuality}</p>
            )}
          </div>
        ))}
      </Card>

      {/* Medical History */}
      <Card title="Medical History">
        <Row label="Conditions" value={c.pmh?.conditions?.join('; ') || '—'} />
        <Row label="Medications" value={c.pmh?.medications?.join('; ') || '—'} />
        <Row label="Allergies" value={c.pmh?.allergies} />
        <Row label="Surgeries" value={c.pmh?.surgeries} />
        <Row label="Smoking" value={c.socialHistory?.smoking} />
        <Row label="Alcohol" value={c.socialHistory?.alcohol} />
        <Row label="Exercise" value={c.socialHistory?.exercise} />
        <Row label="Family Hx" value={c.familyHistory?.facts} />
      </Card>

      {/* Physical Exam */}
      <Card title={`Physical Exam (${exams.length})`}>
        {exams.map(([key, exam]) => (
          <div key={key} className="mb-3 last:mb-0 pb-3 last:pb-0 border-b last:border-0 border-gray-700/50">
            <div className="flex items-center gap-2">
              <span className="text-xs text-osprey-400 uppercase">{key}</span>
              <span className="text-sm text-white font-medium">{exam.findingLabel}</span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">Action: <span className="font-mono">{exam.action}</span></p>
            <p className="text-xs text-gray-500">Response: "{exam.patientResponse}"</p>
            <p className="text-xs text-gray-400 mt-0.5">{exam.teachingNote}</p>
            <div className="flex gap-4 mt-1 text-xs text-gray-600 font-mono">
              <span>{exam.videoAsset}</span>
              <span>{exam.audioAsset}</span>
            </div>
          </div>
        ))}
      </Card>

      {/* Diagnosis */}
      <Card title="Diagnosis">
        <Row label="Primary" value={c.diagnosis?.primary} />
        <Row label="Differential" value={c.diagnosis?.differential?.join(', ')} />
        <div className="mt-2">
          <span className="text-xs text-gray-500 block mb-1">Common Errors</span>
          <ul className="list-disc list-inside">
            {c.commonErrors?.map((err, i) => (
              <li key={i} className="text-sm text-gray-300">{err}</li>
            ))}
          </ul>
        </div>
      </Card>

      {/* Rubric */}
      <Card title={`Competency Rubric (${domains.length} domains)`}>
        <div className="space-y-2">
          {domains.map((d, i) => (
            <div key={i} className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-white">{d.label}</span>
                  <span className="text-xs text-gray-500 font-mono">{d.id}</span>
                </div>
                <p className="text-xs text-gray-400 mt-0.5">{d.criteria}</p>
              </div>
              <span className="text-sm text-osprey-400 font-medium ml-3 shrink-0">
                {(d.weight * 100).toFixed(0)}%
              </span>
            </div>
          ))}
          <div className="flex justify-end pt-2 border-t border-gray-700">
            <span className={`text-sm font-medium ${
              Math.abs(domains.reduce((s, d) => s + d.weight, 0) - 1.0) <= 0.001
                ? 'text-green-400' : 'text-red-400'
            }`}>
              Total: {(domains.reduce((s, d) => s + d.weight, 0) * 100).toFixed(0)}%
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}

function PromptTab({ prompt, label }) {
  if (!prompt) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p>Could not load prompt preview.</p>
        <p className="text-sm mt-1">The backend may be unavailable, or the case data may be incomplete.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white">{label}</h3>
        <button
          onClick={() => navigator.clipboard.writeText(prompt).then(() => toast && null)}
          className="px-3 py-1.5 text-xs text-gray-400 hover:text-white border border-gray-600 rounded transition-colors"
        >
          Copy to Clipboard
        </button>
      </div>
      <pre className="p-5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-300 whitespace-pre-wrap overflow-x-auto leading-relaxed font-mono">
        {prompt}
      </pre>
    </div>
  );
}

function RawJsonTab({ caseData }) {
  const { status, createdBy, createdAt, updatedAt, publishedAt, archivedAt, changelog, ...exportData } = caseData;
  const json = JSON.stringify(exportData, null, 2);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white">Raw Case JSON</h3>
        <button
          onClick={() => navigator.clipboard.writeText(json)}
          className="px-3 py-1.5 text-xs text-gray-400 hover:text-white border border-gray-600 rounded transition-colors"
        >
          Copy to Clipboard
        </button>
      </div>
      <pre className="p-5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-green-400 whitespace-pre-wrap overflow-x-auto leading-relaxed font-mono max-h-[70vh] overflow-y-auto">
        {json}
      </pre>
    </div>
  );
}

// ─── Shared Components ────────────────────────────────────

function Card({ title, children }) {
  return (
    <div className="p-5 bg-gray-800/50 border border-gray-700 rounded-lg">
      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">{title}</h4>
      {children}
    </div>
  );
}

function Row({ label, value, mono }) {
  return (
    <div className="flex items-baseline gap-2 py-1">
      <span className="text-xs text-gray-500 shrink-0 w-28">{label}</span>
      <span className={`text-sm text-gray-300 ${mono ? 'font-mono text-xs' : ''}`}>{value || '—'}</span>
    </div>
  );
}
