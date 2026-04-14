import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import FileDropZone from '../shared/FileDropZone';
import ValidationBadge from '../shared/ValidationBadge';
import useCaseEditorStore from '../../store/caseEditorStore';
import { createCase, validateCase } from '../../services/caseDevApi';

/**
 * TemplateUpload — Upload a JSON case file, validate, and save or open in editor.
 */
export default function TemplateUpload() {
  const navigate = useNavigate();
  const loadCase = useCaseEditorStore((s) => s.loadCase);

  const [caseData, setCaseData] = useState(null);
  const [fileName, setFileName] = useState(null);
  const [parseError, setParseError] = useState(null);
  const [validation, setValidation] = useState(null);
  const [validating, setValidating] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleFile = async (file) => {
    setParseError(null);
    setValidation(null);
    setCaseData(null);
    setFileName(file.name);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      // Basic structure check
      if (!parsed || typeof parsed !== 'object') {
        setParseError('File does not contain a JSON object.');
        return;
      }

      setCaseData(parsed);

      // Validate via API
      setValidating(true);
      try {
        const result = await validateCase(parsed);
        setValidation(result);
      } catch (err) {
        // If API is down, do basic client-side check
        setValidation({
          valid: !!parsed.caseId && !!parsed.metadata?.title,
          errors: err.details || [{ path: 'api', message: err.message }],
          warnings: err.warnings || [],
          canPublish: false,
        });
      } finally {
        setValidating(false);
      }
    } catch (err) {
      setParseError(`Invalid JSON: ${err.message}`);
    }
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
      if (err.details) {
        toast.error(`Validation failed:\n${err.details.map((d) => d.message).join('\n')}`);
      } else {
        toast.error(`Save failed: ${err.message}`);
      }
    } finally {
      setSaving(false);
    }
  };

  const checksFromData = caseData
    ? [
        {
          label: 'Schema structure',
          status: validation?.valid ? 'valid' : validation?.errors?.length ? 'error' : 'pending',
        },
        {
          label: 'Competency weights sum to 1.0',
          status: caseData.competencyRubric?.domains?.length
            ? Math.abs(caseData.competencyRubric.domains.reduce((s, d) => s + d.weight, 0) - 1.0) <= 0.001
              ? 'valid'
              : 'error'
            : 'warning',
        },
        {
          label: `${Object.keys(caseData.hpi?.hidden || {}).length} hidden fact(s) defined`,
          status: Object.keys(caseData.hpi?.hidden || {}).length > 0 ? 'valid' : 'warning',
        },
        {
          label: `${Object.keys(caseData.physicalExam || {}).length} physical exam finding(s) defined`,
          status: Object.keys(caseData.physicalExam || {}).length > 0 ? 'valid' : 'warning',
        },
        {
          label: 'Asset paths',
          status: Object.values(caseData.physicalExam || {}).some(
            (e) => e.videoAsset?.includes('PLACEHOLDER') || e.audioAsset?.includes('PLACEHOLDER')
          )
            ? 'warning'
            : 'valid',
          detail: Object.values(caseData.physicalExam || {}).some(
            (e) => e.videoAsset?.includes('PLACEHOLDER') || e.audioAsset?.includes('PLACEHOLDER')
          )
            ? 'Contains placeholder assets — assign real assets in the Form Editor'
            : null,
        },
      ]
    : [];

  return (
    <div className="min-h-screen bg-gray-900">
      <div className="px-6 py-4 border-b border-gray-700">
        <button
          onClick={() => navigate('/dev/new')}
          className="text-gray-400 hover:text-white text-sm transition-colors"
        >
          &larr; Back
        </button>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-8">
        <h2 className="text-2xl font-bold text-white mb-2">Upload Case Template</h2>
        <p className="text-gray-400 mb-6">
          Upload a completed JSON case file. The file will be validated against the case schema.
        </p>

        {/* Drop Zone */}
        <FileDropZone
          onFile={handleFile}
          accept=".json"
          maxSizeMB={1}
          label={fileName ? `Loaded: ${fileName}` : 'Drop JSON file here or click to browse'}
          sublabel="Accepts .json files up to 1MB"
          disabled={saving}
        />

        {/* Template Downloads */}
        <div className="flex items-center gap-4 mt-4">
          <a
            href="/templates/blank-case-template.json"
            download="blank-case-template.json"
            className="text-sm text-osprey-400 hover:text-osprey-300 transition-colors"
          >
            Download blank template
          </a>
          <a
            href="/templates/example-chest-pain-johnson.json"
            download="example-chest-pain-johnson.json"
            className="text-sm text-osprey-400 hover:text-osprey-300 transition-colors"
          >
            Download example (Mr. Johnson)
          </a>
        </div>

        {/* Parse Error */}
        {parseError && (
          <div className="mt-6 p-4 bg-red-900/50 border border-red-700 rounded-lg">
            <p className="text-red-300 text-sm">{parseError}</p>
          </div>
        )}

        {/* Validating */}
        {validating && (
          <div className="mt-6 flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-osprey-400 border-t-transparent rounded-full animate-spin" />
            <span className="text-gray-400 text-sm">Validating...</span>
          </div>
        )}

        {/* Validation Results */}
        {caseData && !validating && (
          <div className="mt-6">
            <h3 className="text-lg font-semibold text-white mb-3">Validation Results</h3>

            <div className="space-y-2 mb-4">
              {checksFromData.map((check, i) => (
                <div key={i} className="flex items-start gap-3 p-3 bg-gray-800/50 rounded-lg">
                  <ValidationBadge status={check.status} />
                  <div>
                    <span className="text-sm text-gray-300">{check.label}</span>
                    {check.detail && (
                      <p className="text-xs text-yellow-400 mt-0.5">{check.detail}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Errors */}
            {validation?.errors?.length > 0 && (
              <div className="mb-4 p-4 bg-red-900/30 border border-red-800 rounded-lg">
                <h4 className="text-sm font-medium text-red-400 mb-2">
                  Errors ({validation.errors.length})
                </h4>
                <ul className="space-y-1">
                  {validation.errors.map((err, i) => (
                    <li key={i} className="text-xs text-red-300">
                      <span className="text-red-500 font-mono">{err.path}</span> — {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Warnings */}
            {validation?.warnings?.length > 0 && (
              <div className="mb-4 p-4 bg-yellow-900/20 border border-yellow-800/50 rounded-lg">
                <h4 className="text-sm font-medium text-yellow-400 mb-2">
                  Warnings ({validation.warnings.length})
                </h4>
                <ul className="space-y-1">
                  {validation.warnings.map((w, i) => (
                    <li key={i} className="text-xs text-yellow-300">
                      <span className="text-yellow-500 font-mono">{w.path}</span> — {w.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Case Summary */}
            <div className="p-4 bg-gray-800/50 border border-gray-700 rounded-lg mb-6">
              <h4 className="text-sm font-medium text-gray-300 mb-2">Case Summary</h4>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-gray-500">Title:</span>{' '}
                  <span className="text-white">{caseData.metadata?.title || 'Untitled'}</span>
                </div>
                <div>
                  <span className="text-gray-500">ID:</span>{' '}
                  <span className="text-white font-mono">{caseData.caseId || 'none'}</span>
                </div>
                <div>
                  <span className="text-gray-500">Patient:</span>{' '}
                  <span className="text-white">
                    {caseData.patient?.name}, {caseData.patient?.age}{caseData.patient?.gender ? ` ${caseData.patient.gender[0].toUpperCase()}` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Difficulty:</span>{' '}
                  <span className="text-white">{caseData.metadata?.difficulty}</span>
                </div>
                <div>
                  <span className="text-gray-500">Diagnosis:</span>{' '}
                  <span className="text-white">{caseData.diagnosis?.primary || 'none'}</span>
                </div>
                <div>
                  <span className="text-gray-500">Rubric Domains:</span>{' '}
                  <span className="text-white">{caseData.competencyRubric?.domains?.length || 0}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleOpenInEditor}
                className="px-4 py-2 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded-lg transition-colors"
              >
                Open in Form Editor
              </button>
              <button
                onClick={handleSaveAsDraft}
                disabled={saving || !validation?.valid}
                className="px-4 py-2 text-sm bg-osprey-600 hover:bg-osprey-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Saving...' : 'Save as Draft'}
              </button>
              {!validation?.valid && (
                <span className="text-xs text-gray-500">Fix errors before saving, or open in Form Editor to fix</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
