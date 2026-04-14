import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { aiGenerateCase, aiRefineCase, createCase } from '../../services/caseDevApi';
import useCaseEditorStore from '../../store/caseEditorStore';

/**
 * AIGuidedBuilder — Chat interface for AI-assisted case creation.
 * Left panel: conversation. Right panel: live case preview.
 */
export default function AIGuidedBuilder() {
  const navigate = useNavigate();
  const loadCase = useCaseEditorStore((s) => s.loadCase);

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Describe the clinical scenario you\'d like to build. Include the diagnosis, patient demographics, and any specific teaching points you want to emphasize.\n\nFor example: "52-year-old male football coach presenting with chest tightness. NSTEMI. Should be stoic and reluctant. Father had MI. Target MS2 students, focus on history-taking."',
    },
  ]);
  const [input, setInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const [caseData, setCaseData] = useState(null);
  const [validation, setValidation] = useState(null);
  const [saving, setSaving] = useState(false);

  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleGenerate = async () => {
    const scenario = input.trim();
    if (!scenario) return;

    setMessages((prev) => [...prev, { role: 'user', content: scenario }]);
    setInput('');
    setGenerating(true);

    try {
      if (!caseData) {
        // Initial generation
        const result = await aiGenerateCase({ scenario });
        setCaseData(result.case);
        setValidation(result.validation);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: `I've generated your case. ${result.notes}\n\nYou can ask me to refine any section — for example:\n- "Add a hidden fact about medication non-compliance"\n- "Make the patient more anxious"\n- "Add a neurological exam finding"\n- "Change the difficulty to advanced"`,
          },
        ]);
      } else {
        // Refinement
        const result = await aiRefineCase({
          caseData,
          section: 'general',
          instruction: scenario,
        });
        setCaseData(result.case);
        setValidation(result.validation);
        const changedSections = result.changes?.length
          ? `Changed sections: ${result.changes.join(', ')}.`
          : 'Changes applied.';
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: `Done. ${changedSections}\n\nAnything else you'd like to adjust?` },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Something went wrong: ${err.message}\n\nPlease try again or rephrase your request.` },
      ]);
    } finally {
      setGenerating(false);
      inputRef.current?.focus();
    }
  };

  const handleQuickAction = (instruction) => {
    setInput(instruction);
    // Auto-submit
    setTimeout(() => {
      const scenario = instruction.trim();
      if (!scenario || !caseData) return;
      setMessages((prev) => [...prev, { role: 'user', content: scenario }]);
      setInput('');
      setGenerating(true);

      aiRefineCase({ caseData, section: 'general', instruction: scenario })
        .then((result) => {
          setCaseData(result.case);
          setValidation(result.validation);
          const changedSections = result.changes?.length
            ? `Changed sections: ${result.changes.join(', ')}.`
            : 'Changes applied.';
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: `Done. ${changedSections}` },
          ]);
        })
        .catch((err) => {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: `Error: ${err.message}` },
          ]);
        })
        .finally(() => setGenerating(false));
    }, 50);
  };

  const handleOpenInEditor = () => {
    if (caseData) {
      loadCase(caseData);
      navigate('/dev/new/form');
    }
  };

  const handleSaveAsDraft = async () => {
    if (!caseData) return;
    setSaving(true);
    try {
      const result = await createCase(caseData);
      toast.success(`Case "${result.case.caseId}" saved as draft`);
      navigate(`/dev/edit/${result.case.caseId}`);
    } catch (err) {
      toast.error(`Save failed: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleGenerate();
    }
  };

  return (
    <div className="h-screen bg-gray-900 flex flex-col">
      {/* Header */}
      <div className="px-6 py-3 border-b border-gray-700 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/dev/new')}
            className="text-gray-400 hover:text-white text-sm transition-colors"
          >
            &larr; Back
          </button>
          <h1 className="text-lg font-semibold text-white">AI-Guided Case Builder</h1>
        </div>
        {caseData && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenInEditor}
              className="px-3 py-1.5 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded-lg transition-colors"
            >
              Open in Form Editor
            </button>
            <button
              onClick={handleSaveAsDraft}
              disabled={saving || !validation?.valid}
              className="px-3 py-1.5 text-sm bg-osprey-600 hover:bg-osprey-700 text-white rounded-lg transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save as Draft'}
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Chat */}
        <div className="w-1/2 flex flex-col border-r border-gray-700">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-4 py-3 rounded-xl text-sm whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-osprey-600 text-white'
                      : 'bg-gray-800 text-gray-300 border border-gray-700'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {generating && (
              <div className="flex justify-start">
                <div className="bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-osprey-400 border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm text-gray-400">
                    {caseData ? 'Refining case...' : 'Generating case...'}
                  </span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Actions */}
          {caseData && !generating && (
            <div className="px-4 py-2 border-t border-gray-700 flex flex-wrap gap-2">
              <button
                onClick={() => handleQuickAction('Add another hidden fact with a rapport gate')}
                className="px-2.5 py-1 text-xs text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-full transition-colors"
              >
                + Hidden Fact
              </button>
              <button
                onClick={() => handleQuickAction('Add another physical exam finding')}
                className="px-2.5 py-1 text-xs text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-full transition-colors"
              >
                + Exam Finding
              </button>
              <button
                onClick={() => handleQuickAction('Adjust the rubric weights to be more balanced')}
                className="px-2.5 py-1 text-xs text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-full transition-colors"
              >
                Adjust Rubric
              </button>
              <button
                onClick={() => handleQuickAction('Make the patient more emotionally complex')}
                className="px-2.5 py-1 text-xs text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-full transition-colors"
              >
                Deepen Personality
              </button>
            </div>
          )}

          {/* Input */}
          <div className="p-4 border-t border-gray-700">
            <div className="flex gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  caseData
                    ? 'Ask me to refine any section...'
                    : 'Describe your clinical scenario...'
                }
                rows={2}
                disabled={generating}
                className="flex-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-osprey-500 resize-none disabled:opacity-50"
              />
              <button
                onClick={handleGenerate}
                disabled={generating || !input.trim()}
                className="px-4 py-2 bg-osprey-600 hover:bg-osprey-700 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50 self-end"
              >
                Send
              </button>
            </div>
          </div>
        </div>

        {/* Right: Live Case Preview */}
        <div className="w-1/2 overflow-y-auto p-6">
          {!caseData ? (
            <div className="h-full flex items-center justify-center">
              <div className="text-center">
                <svg
                  className="w-16 h-16 text-gray-700 mx-auto mb-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <p className="text-gray-500">Case preview will appear here</p>
                <p className="text-gray-600 text-sm mt-1">Describe a scenario to get started</p>
              </div>
            </div>
          ) : (
            <CasePreviewPanel caseData={caseData} validation={validation} />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * CasePreviewPanel — Compact read-only preview of the generated case.
 */
function CasePreviewPanel({ caseData, validation }) {
  const c = caseData;
  const hiddenFacts = Object.entries(c.hpi?.hidden || {});
  const exams = Object.entries(c.physicalExam || {});
  const domains = c.competencyRubric?.domains || [];
  const weightSum = domains.reduce((s, d) => s + d.weight, 0);

  return (
    <div className="space-y-4">
      {/* Validation Banner */}
      {validation && !validation.valid && (
        <div className="p-3 bg-yellow-900/20 border border-yellow-800/50 rounded-lg">
          <p className="text-xs text-yellow-400">
            {validation.errors.length} validation error(s) — fix in Form Editor before publishing
          </p>
        </div>
      )}

      {/* Patient */}
      <PreviewCard title="Patient">
        <div className="grid grid-cols-2 gap-1 text-sm">
          <Field label="Name" value={c.patient?.name} />
          <Field label="Age/Gender" value={`${c.patient?.age} ${c.patient?.gender}`} />
          <Field label="Occupation" value={c.patient?.occupation} />
          <Field label="Health Literacy" value={c.patient?.healthLiteracy} />
          <Field label="Baseline" value={c.patient?.emotionalProfile?.baseline} className="col-span-2" />
          <Field label="Pain" value={`${c.patient?.emotionalProfile?.painLevel}/10`} />
          <Field label="Anxiety" value={`${c.patient?.emotionalProfile?.anxietyLevel}/10`} />
        </div>
      </PreviewCard>

      {/* Presentation */}
      <PreviewCard title="Presentation">
        <Field label="CC" value={c.chiefComplaint} />
        <Field label="Volunteered" value={c.hpi?.volunteered} className="mt-2" />
      </PreviewCard>

      {/* Hidden Facts */}
      <PreviewCard title={`Hidden Facts (${hiddenFacts.length})`}>
        {hiddenFacts.map(([key, fact]) => (
          <div key={key} className="mb-2 last:mb-0">
            <span className="text-xs text-osprey-400 font-mono">{key}</span>
            <p className="text-sm text-gray-300">{fact.fact}</p>
            <p className="text-xs text-gray-500">Release: {fact.releaseCondition}</p>
          </div>
        ))}
      </PreviewCard>

      {/* Physical Exam */}
      <PreviewCard title={`Physical Exam (${exams.length})`}>
        {exams.map(([key, exam]) => (
          <div key={key} className="mb-2 last:mb-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-osprey-400 font-mono">{key}</span>
              <span className="text-sm text-white">{exam.findingLabel}</span>
            </div>
            <p className="text-xs text-gray-500">{exam.teachingNote}</p>
            {(exam.videoAsset?.includes('PLACEHOLDER') || exam.audioAsset?.includes('PLACEHOLDER')) && (
              <span className="text-xs text-yellow-400">Placeholder assets</span>
            )}
          </div>
        ))}
      </PreviewCard>

      {/* Diagnosis */}
      <PreviewCard title="Diagnosis">
        <Field label="Primary" value={c.diagnosis?.primary} />
        <div className="mt-1">
          <span className="text-xs text-gray-500">DDx: </span>
          <span className="text-sm text-gray-300">{c.diagnosis?.differential?.join(', ')}</span>
        </div>
      </PreviewCard>

      {/* Rubric */}
      <PreviewCard
        title={`Rubric (${domains.length} domains)`}
        badge={
          Math.abs(weightSum - 1.0) <= 0.001 ? (
            <span className="text-xs text-green-400">Weights: {weightSum.toFixed(2)}</span>
          ) : (
            <span className="text-xs text-red-400">Weights: {weightSum.toFixed(3)}</span>
          )
        }
      >
        {domains.map((d, i) => (
          <div key={i} className="flex items-center justify-between text-sm mb-1">
            <span className="text-gray-300">{d.label}</span>
            <span className="text-gray-500">{(d.weight * 100).toFixed(0)}%</span>
          </div>
        ))}
      </PreviewCard>

      {/* Metadata */}
      <PreviewCard title="Settings">
        <div className="grid grid-cols-2 gap-1 text-sm">
          <Field label="Title" value={c.metadata?.title} className="col-span-2" />
          <Field label="Difficulty" value={c.metadata?.difficulty} />
          <Field label="Target" value={c.metadata?.targetYear} />
          <Field label="Duration" value={`${c.metadata?.estimatedMinutes} min`} />
          <Field label="Tags" value={c.metadata?.tags?.join(', ')} />
        </div>
      </PreviewCard>
    </div>
  );
}

function PreviewCard({ title, badge, children }) {
  return (
    <div className="p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{title}</h4>
        {badge}
      </div>
      {children}
    </div>
  );
}

function Field({ label, value, className = '' }) {
  return (
    <div className={className}>
      <span className="text-xs text-gray-500">{label}: </span>
      <span className="text-sm text-gray-300">{value || '—'}</span>
    </div>
  );
}
