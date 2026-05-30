import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { useWorkflow } from '@/contexts/WorkflowContext';

/** Core fabric → design path only (try-on, marketplace, orders are separate). */
const STEPS: { label: string; path: string; hash?: string }[] = [
  { label: 'Fabric Upload', path: '/dashboard/fabric-upload' },
  { label: 'Design Preference', path: '/dashboard/studio', hash: 'workflow-design-preference' },
  { label: 'Feasibility Analysis', path: '/dashboard/studio', hash: 'workflow-feasibility' },
  { label: 'Design Generated', path: '/dashboard/studio', hash: 'workflow-design-result' },
];

interface Props {
  currentStep: 1 | 2 | 3 | 4;
}

function navigateToStep(
  navigate: ReturnType<typeof useNavigate>,
  step: (typeof STEPS)[number]
) {
  if (step.hash) {
    navigate({ pathname: step.path, hash: `#${step.hash}` });
  } else {
    navigate(step.path);
  }
}

const WorkflowProgressBar: React.FC<Props> = ({ currentStep }) => {
  const navigate = useNavigate();
  const { completedSteps } = useWorkflow();

  const idx = currentStep - 1;
  const isStepDone = (n: number) => completedSteps.has(n);

  const canGoNext =
    currentStep === 1 ? isStepDone(1) : currentStep < STEPS.length;
  const atLast = idx === STEPS.length - 1;

  const goBack = () => {
    if (idx <= 0) return;
    navigateToStep(navigate, STEPS[idx - 1]);
  };
  const goNext = () => {
    if (idx >= STEPS.length - 1) return;
    navigateToStep(navigate, STEPS[idx + 1]);
  };

  return (
    <div style={{ borderBottom: 'none' }} className="w-full px-6 pt-5 pb-1">
      <div className="rounded-3xl bg-white border border-[#D4A017]/25 shadow-xl px-6 py-4">
        <div className="w-full flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            disabled={idx === 0}
            style={{
              color: idx === 0 ? 'rgba(0,0,0,0.25)' : '#7B0D2A',
              borderColor: idx === 0 ? 'rgba(0,0,0,0.15)' : '#7B0D2A',
              cursor: idx === 0 ? 'not-allowed' : 'pointer',
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold border-2 transition-all shrink-0 hover:opacity-70 active:scale-95"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex-1 flex items-start min-w-0 overflow-x-auto pb-1">
            {STEPS.map((step, i) => {
              const stepNum = i + 1;
              const done = isStepDone(stepNum);
              const active = stepNum === currentStep;
              const passed = stepNum < currentStep;

              return (
                <React.Fragment key={`${step.path}-${step.hash ?? 'root'}`}>
                  <button
                    type="button"
                    onClick={() => navigateToStep(navigate, step)}
                    className="flex flex-col items-center shrink-0 cursor-pointer hover:opacity-80 active:scale-95 transition-all"
                    style={{ minWidth: '96px' }}
                  >
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 900,
                        fontSize: 14,
                        border: active
                          ? '3px solid #FFD700'
                          : done
                            ? '3px solid #FFD700'
                            : '2px solid rgba(255,255,255,0.5)',
                        background: done
                          ? '#FFD700'
                          : active
                            ? '#FFFFFF'
                            : passed
                              ? 'rgba(255,215,0,0.35)'
                              : 'rgba(255,255,255,0.1)',
                        color: done ? '#7B0D2A' : active ? '#A31D45' : '#FFFFFF',
                        boxShadow: active
                          ? '0 0 12px rgba(255,255,255,0.5)'
                          : done
                            ? '0 0 10px rgba(255,215,0,0.6)'
                            : 'none',
                        transform: active ? 'scale(1.15)' : 'scale(1)',
                        transition: 'all 0.2s',
                      }}
                    >
                      {done ? <Check size={16} strokeWidth={3} /> : stepNum}
                    </div>
                    <span
                      style={{
                        marginTop: 6,
                        fontSize: 11,
                        fontWeight: 700,
                        color: active ? '#7B0D2A' : done ? '#7B0D2A' : passed ? '#5A0A1F' : '#999999',
                        textAlign: 'center',
                        maxWidth: '104px',
                        lineHeight: 1.2,
                      }}
                    >
                      {step.label}
                    </span>
                  </button>

                  {i < STEPS.length - 1 && (
                    <div
                      style={{
                        flex: 1,
                        minWidth: '12px',
                        height: 3,
                        marginTop: 16,
                        borderRadius: 9999,
                        overflow: 'hidden',
                        background: 'rgba(0,0,0,0.12)',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          borderRadius: 9999,
                          background: '#FFD700',
                          width: passed ? '100%' : active ? '50%' : '0%',
                          transition: 'width 0.5s ease',
                        }}
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <button
            type="button"
            onClick={goNext}
            disabled={!canGoNext || atLast}
            style={{
              color: !canGoNext || atLast ? 'rgba(0,0,0,0.25)' : '#7B0D2A',
              borderColor: !canGoNext || atLast ? 'rgba(0,0,0,0.15)' : '#7B0D2A',
              cursor: !canGoNext || atLast ? 'not-allowed' : 'pointer',
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold border-2 transition-all shrink-0 hover:opacity-70 active:scale-95"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default WorkflowProgressBar;
