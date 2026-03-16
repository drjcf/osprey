import React from 'react';
import useCaseEditorStore from '../../store/caseEditorStore';

/**
 * StepperNav — Horizontal step navigation bar for the case form editor.
 * Shows validation status per step.
 */
export default function StepperNav() {
  const currentStep = useCaseEditorStore((s) => s.currentStep);
  const setStep = useCaseEditorStore((s) => s.setStep);
  const stepValidation = useCaseEditorStore((s) => s.stepValidation);
  const STEP_LABELS = useCaseEditorStore((s) => s.STEP_LABELS);
  const STEP_NAMES = useCaseEditorStore((s) => s.STEP_NAMES);

  return (
    <nav className="flex items-center gap-1 overflow-x-auto pb-2">
      {STEP_LABELS.map((label, i) => {
        const name = STEP_NAMES[i];
        const v = stepValidation[name];
        const isCurrent = i === currentStep;
        const isValid = v?.valid;
        const hasErrors = v?.errors?.length > 0;

        let statusIcon = (
          <span className="w-5 h-5 rounded-full bg-gray-600 text-gray-400 text-xs flex items-center justify-center font-medium">
            {i + 1}
          </span>
        );

        if (isCurrent) {
          statusIcon = (
            <span className="w-5 h-5 rounded-full bg-osprey-500 text-white text-xs flex items-center justify-center font-medium">
              {i + 1}
            </span>
          );
        } else if (isValid) {
          statusIcon = (
            <span className="w-5 h-5 rounded-full bg-green-600 text-white text-xs flex items-center justify-center">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </span>
          );
        } else if (hasErrors) {
          statusIcon = (
            <span className="w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center">
              !
            </span>
          );
        }

        return (
          <button
            key={name}
            onClick={() => setStep(i)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm whitespace-nowrap transition-colors ${
              isCurrent
                ? 'bg-gray-700 text-white'
                : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
            }`}
          >
            {statusIcon}
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
