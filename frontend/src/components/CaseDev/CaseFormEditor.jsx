import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import useCaseEditorStore from '../../store/caseEditorStore';
import { getCase, createCase, updateCase } from '../../services/caseDevApi';
import StepperNav from '../shared/StepperNav';
import PatientSection from './sections/PatientSection';
import PresentationSection from './sections/PresentationSection';
import HistorySection from './sections/HistorySection';
import PhysicalExamSection from './sections/PhysicalExamSection';
import DiagnosisSection from './sections/DiagnosisSection';
import RubricSection from './sections/RubricSection';
import SettingsSection from './sections/SettingsSection';

const SECTIONS = [
  PatientSection,
  PresentationSection,
  HistorySection,
  PhysicalExamSection,
  DiagnosisSection,
  RubricSection,
  SettingsSection,
];

/**
 * CaseFormEditor — Main form wrapper with stepper navigation, save, and publish.
 * Used for both /dev/new/form (new case) and /dev/edit/:caseId (existing case).
 */
export default function CaseFormEditor() {
  const { caseId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(!!caseId);

  const currentStep = useCaseEditorStore((s) => s.currentStep);
  const nextStep = useCaseEditorStore((s) => s.nextStep);
  const prevStep = useCaseEditorStore((s) => s.prevStep);
  const isDirty = useCaseEditorStore((s) => s.isDirty);
  const isNew = useCaseEditorStore((s) => s.isNew);
  const saving = useCaseEditorStore((s) => s.saving);
  const caseData = useCaseEditorStore((s) => s.caseData);
  const loadCase = useCaseEditorStore((s) => s.loadCase);
  const resetEditor = useCaseEditorStore((s) => s.resetEditor);
  const validateStep = useCaseEditorStore((s) => s.validateStep);
  const validateAll = useCaseEditorStore((s) => s.validateAll);
  const setSaving = useCaseEditorStore((s) => s.setSaving);
  const setSaved = useCaseEditorStore((s) => s.setSaved);
  const setSaveError = useCaseEditorStore((s) => s.setSaveError);
  const lastSavedAt = useCaseEditorStore((s) => s.lastSavedAt);
  const STEP_LABELS = useCaseEditorStore((s) => s.STEP_LABELS);

  // Load existing case on mount
  useEffect(() => {
    if (caseId) {
      getCase(caseId)
        .then((data) => {
          loadCase(data);
          setLoading(false);
        })
        .catch((err) => {
          toast.error(`Failed to load case: ${err.message}`);
          navigate('/dev');
        });
    } else {
      resetEditor();
    }
    return () => resetEditor();
  }, [caseId]);

  // Validate current step on step change
  useEffect(() => {
    validateStep(currentStep);
  }, [currentStep, caseData]);

  const handleSave = async () => {
    setSaving(true);
    try {
      if (isNew) {
        const result = await createCase(caseData);
        loadCase(result.case);
        setSaved();
        toast.success('Case created as draft');
        // Update URL to edit mode
        navigate(`/dev/edit/${result.case.caseId}`, { replace: true });
      } else {
        const result = await updateCase(caseData.caseId, caseData);
        setSaved();
        if (result.warnings?.length > 0) {
          toast(result.warnings.map((w) => w.message).join('\n'), { icon: '\u26a0\ufe0f' });
        } else {
          toast.success('Case saved');
        }
      }
    } catch (err) {
      setSaveError(err.message);
      if (err.details) {
        toast.error(`Validation failed:\n${err.details.map((d) => d.message).join('\n')}`);
      } else {
        toast.error(`Save failed: ${err.message}`);
      }
    }
  };

  const handleValidateAndSave = async () => {
    const allValid = validateAll();
    if (!allValid) {
      toast.error('Fix validation errors before saving');
      // Jump to first invalid step
      const state = useCaseEditorStore.getState();
      const firstInvalid = state.STEP_NAMES.findIndex((n) => !state.stepValidation[n].valid);
      if (firstInvalid >= 0) useCaseEditorStore.getState().setStep(firstInvalid);
      return;
    }
    await handleSave();
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="w-8 h-8 border-4 border-osprey-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const ActiveSection = SECTIONS[currentStep];

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* Header */}
      <div className="px-6 py-3 border-b border-gray-700 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/dev')}
            className="text-gray-400 hover:text-white text-sm transition-colors"
          >
            &larr; Cases
          </button>
          <div>
            <h1 className="text-lg font-semibold text-white">
              {isNew ? 'New Case' : caseData.metadata.title || 'Untitled Case'}
            </h1>
            <div className="flex items-center gap-3 text-xs text-gray-500">
              {isDirty && <span className="text-yellow-400">Unsaved changes</span>}
              {lastSavedAt && !isDirty && (
                <span>Last saved {lastSavedAt.toLocaleTimeString()}</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSave}
            disabled={saving || !isDirty}
            className="px-4 py-2 text-sm text-gray-300 hover:text-white border border-gray-600 hover:border-gray-400 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            onClick={handleValidateAndSave}
            disabled={saving}
            className="px-4 py-2 text-sm bg-osprey-600 hover:bg-osprey-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            Validate & Save
          </button>
        </div>
      </div>

      {/* Stepper */}
      <div className="px-6 py-3 border-b border-gray-700 shrink-0">
        <StepperNav />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-white">
              Step {currentStep + 1} of 7: {STEP_LABELS[currentStep]}
            </h2>
          </div>

          <ActiveSection />

          {/* Navigation */}
          <div className="flex items-center justify-between mt-10 pt-6 border-t border-gray-700">
            <button
              onClick={prevStep}
              disabled={currentStep === 0}
              className="px-4 py-2 text-sm text-gray-400 hover:text-white border border-gray-600 rounded-lg transition-colors disabled:opacity-30"
            >
              &larr; Back
            </button>
            <button
              onClick={nextStep}
              disabled={currentStep === 6}
              className="px-4 py-2 text-sm bg-osprey-600 hover:bg-osprey-700 text-white rounded-lg transition-colors disabled:opacity-30"
            >
              Next: {STEP_LABELS[Math.min(currentStep + 1, 6)]} &rarr;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
