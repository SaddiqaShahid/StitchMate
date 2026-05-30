import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Layers,
  Loader2,
  MessageCircle,
  RefreshCw,
  Scissors,
  Shirt,
  Sparkles,
  XCircle,
  Crop,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DesignFeasibilityResult } from '@/lib/designResultsApi';
import type { SmartFabricPiece } from '@/contexts/DesignContext';
import { getDesignTemplatesByIds } from '@/lib/designTemplateLoader';

interface AnalysisPanelProps {
  saving: boolean;
  savingPhase: 'checking' | 'generating' | null;
  feasibilityError: { reason: string } | null;
  savedResult: DesignFeasibilityResult | null;
  showingResult: boolean;
  smartFabricPieces: SmartFabricPiece[];
  onDismissError: () => void;
  onTryAnother: () => void;
  onRegenerate: () => void;
  onEdit: () => void;
  onPostDesign: () => void;
  onTryOn: () => void;
  onAccessoryOverlay: () => void;
  onAskAI: () => void;
}

const DEFAULT_SUITABLE = ['Lawn', 'Cotton', 'Chiffon'];
const DEFAULT_ALTERNATIVES = ['Silk', 'Linen Blend', 'Cambric'];
const SIMPLER_DESIGNS = ['Simple Kurta', 'Shirt', 'Kameez', 'Plazo'];

function formatMeters(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)} meters`;
}

function requiredFabricMeters(selectedDesignIds: string[]): number {
  const templates = getDesignTemplatesByIds(selectedDesignIds);
  if (!templates.length) return 4;
  return templates.reduce((sum, t) => sum + t.minLength, 0);
}

function availableFabricLengthMeters(pieces: SmartFabricPiece[]): number | null {
  const lengths = pieces
    .map((p) => {
      const len = p.measurements?.length;
      if (len == null || Number.isNaN(Number(len))) return null;
      const unit = (p.measurements?.unit ?? 'meters').toLowerCase();
      const n = Number(len);
      if (unit.startsWith('in')) return n * 0.0254;
      if (unit.startsWith('ft')) return n * 0.3048;
      if (unit.startsWith('cm')) return n / 100;
      return n;
    })
    .filter((v): v is number => v != null);
  if (!lengths.length) return null;
  return lengths.reduce((a, b) => a + b, 0);
}

function suitableFabricLabels(pieces: SmartFabricPiece[]): string[] {
  const labels = pieces
    .map((p) => p.label?.trim() || p.geminiSuggestedLabel?.trim())
    .filter((x): x is string => Boolean(x));
  return labels.length ? [...new Set(labels)] : DEFAULT_SUITABLE;
}

function fabricIssueText(reason: string): string {
  const r = reason.trim();
  if (/insufficient|not enough|short|lack|less than|too small|insufficien/i.test(r)) {
    return 'The selected fabric dimensions are insufficient for this design.';
  }
  if (/embroid|heavy|delicate|weight|material|fabric type|texture/i.test(r)) {
    return r.length <= 120 ? r : 'This fabric type may not be optimal for the selected design.';
  }
  return r.length <= 140 ? r : `${r.slice(0, 137)}…`;
}

function buildBriefAnalysis(
  feasible: boolean,
  fabricInsights: {
    required: number;
    requiredLabel: string;
    available: number | null;
    suitable: string[];
  },
  designNames: string | null
): string[] {
  const fabricDesc =
    fabricInsights.suitable.length > 0
      ? fabricInsights.suitable.join(', ')
      : 'your uploaded fabric';
  const designDesc = designNames?.trim() || 'this design';
  const availText =
    fabricInsights.available != null
      ? formatMeters(fabricInsights.available)
      : 'the length you provided';

  if (feasible) {
    return [
      `You provided ${fabricDesc} with approximately ${availText} available.`,
      `This meets the ${fabricInsights.requiredLabel} required for ${designDesc}.`,
      'You can proceed with this design or explore Try-On and accessories below.',
    ];
  }

  const simpler = SIMPLER_DESIGNS.slice(0, 2).join(' or ');
  return [
    `You provided ${fabricDesc} with approximately ${availText}, but ${designDesc} needs at least ${fabricInsights.requiredLabel}.`,
    `Try a simpler style such as ${simpler}, or upload additional fabric.`,
    'Use Re-generate after adjusting your selection, or Ask IFA for fabric-friendly alternatives.',
  ];
}

function FabricCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/20 bg-white/12 px-4 py-3.5">
      <p className="text-xs font-bold uppercase tracking-wider text-[#D4A017] mb-2">{label}</p>
      {children}
    </div>
  );
}

function BadgeRow({ items, variant = 'neutral' }: { items: string[]; variant?: 'neutral' | 'success' | 'warning' }) {
  const styles =
    variant === 'success'
      ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-50 font-semibold'
      : variant === 'warning'
        ? 'border-amber-400/50 bg-amber-500/20 text-amber-50 font-semibold'
        : 'border-white/25 bg-white/15 text-white font-medium';

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span key={item} className={`rounded-full border px-3 py-1 text-sm ${styles}`}>
          {item}
        </span>
      ))}
    </div>
  );
}

function ActionButtons({
  onPostDesign,
  onEdit,
  onRegenerate,
  onTryOn,
  onAccessoryOverlay,
  onAskAI,
  feasible,
}: {
  onPostDesign: () => void;
  onEdit: () => void;
  onRegenerate: () => void;
  onTryOn: () => void;
  onAccessoryOverlay: () => void;
  onAskAI: () => void;
  feasible: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 pt-2">
      <Button
        type="button"
        onClick={onPostDesign}
        disabled={!feasible}
        className="h-11 text-sm bg-gradient-to-r from-[#D4A017] to-amber-500 text-[#5A0A1F] font-bold disabled:opacity-45"
      >
        Post Design
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={onEdit}
        disabled={!feasible}
        className="h-11 text-sm border-white/30 text-white bg-white/10 font-semibold disabled:opacity-45"
      >
        <Crop className="h-4 w-4 mr-1.5" /> Edit Area
      </Button>
      <Button
        type="button"
        onClick={onRegenerate}
        className="h-11 text-sm bg-white/20 text-white border border-white/25 font-semibold hover:bg-white/25"
      >
        <RefreshCw className="h-4 w-4 mr-1.5" /> Re-generate
      </Button>
      <Button
        type="button"
        onClick={onTryOn}
        disabled={!feasible}
        className="h-11 text-sm bg-white/20 text-white border border-white/25 font-semibold disabled:opacity-45"
      >
        <Shirt className="h-4 w-4 mr-1.5" /> Try-On
      </Button>
      <Button
        type="button"
        onClick={onAccessoryOverlay}
        disabled={!feasible}
        className="h-11 text-sm bg-white/20 text-white border border-white/25 font-semibold disabled:opacity-45"
      >
        <Scissors className="h-4 w-4 mr-1.5" /> Accessories
      </Button>
      <Button
        type="button"
        onClick={onAskAI}
        className="h-11 text-sm bg-white/20 text-white border border-white/25 font-semibold hover:bg-white/25"
      >
        <MessageCircle className="h-4 w-4 mr-1.5" /> Ask IFA
      </Button>
    </div>
  );
}

export const AnalysisPanel: React.FC<AnalysisPanelProps> = ({
  saving,
  savingPhase,
  feasibilityError,
  savedResult,
  showingResult,
  smartFabricPieces,
  onDismissError,
  onTryAnother,
  onRegenerate,
  onEdit,
  onPostDesign,
  onTryOn,
  onAccessoryOverlay,
  onAskAI,
}) => {
  const fabricInsights = useMemo(() => {
    const ids = savedResult?.selected_design_ids ?? [];
    const required = requiredFabricMeters(ids);
    const available = availableFabricLengthMeters(smartFabricPieces);
    const suitable = suitableFabricLabels(smartFabricPieces);
    return { required, requiredLabel: formatMeters(required), available, suitable };
  }, [savedResult?.selected_design_ids, smartFabricPieces]);

  const loadingMessage =
    savingPhase === 'generating'
      ? 'Rendering your design preview…'
      : 'Checking fabric compatibility…';

  const renderBriefAnalysis = (feasible: boolean, designNames: string | null) => {
    const lines = buildBriefAnalysis(feasible, fabricInsights, designNames);
    return (
      <div
        className={`rounded-xl border px-4 py-3.5 space-y-1.5 ${
          feasible
            ? 'border-emerald-400/40 bg-emerald-950/30'
            : 'border-amber-400/40 bg-amber-950/25'
        }`}
      >
        <p className="text-xs font-bold uppercase tracking-wider text-[#D4A017] mb-1">Quick analysis</p>
        {lines.map((line) => (
          <p key={line} className="text-sm font-medium text-white/95 leading-relaxed">
            {line}
          </p>
        ))}
      </div>
    );
  };

  const renderFabricResult = (feasible: boolean, reason: string, designNames: string | null) => (
    <div className="space-y-3.5">
      <div
        className={`flex items-start gap-3 rounded-xl border-2 px-4 py-4 shadow-lg ${
          feasible
            ? 'border-emerald-400 bg-emerald-600/25 shadow-emerald-900/30'
            : 'border-red-400 bg-red-600/30 shadow-red-900/40'
        }`}
      >
        {feasible ? (
          <CheckCircle2 className="h-7 w-7 text-emerald-300 shrink-0" strokeWidth={2.5} />
        ) : (
          <XCircle className="h-7 w-7 text-red-300 shrink-0" strokeWidth={2.5} />
        )}
        <p className={`text-base font-bold leading-snug ${feasible ? 'text-emerald-50' : 'text-red-50'}`}>
          {feasible
            ? '✔ This design is feasible with the selected fabric dimensions and material.'
            : `✖ ${fabricIssueText(reason)}`}
        </p>
      </div>

      {feasible ? (
        <>
          <FabricCard label="Required fabric">
            <p className="text-2xl font-extrabold text-white">{fabricInsights.requiredLabel}</p>
          </FabricCard>
          <FabricCard label="Suitable materials">
            <BadgeRow items={fabricInsights.suitable} variant="success" />
          </FabricCard>
        </>
      ) : (
        <>
          <FabricCard label="Minimum recommended fabric">
            <p className="text-2xl font-extrabold text-white">{fabricInsights.requiredLabel}</p>
            {fabricInsights.available != null && (
              <p className="text-base font-semibold text-red-200 mt-1.5">
                Available: {formatMeters(fabricInsights.available)}
              </p>
            )}
          </FabricCard>
          <FabricCard label="Recommended alternatives">
            <BadgeRow items={DEFAULT_ALTERNATIVES} variant="warning" />
          </FabricCard>
        </>
      )}

      {renderBriefAnalysis(feasible, designNames)}
    </div>
  );

  return (
    <div className="rounded-3xl border border-white/20 bg-white/10 backdrop-blur-xl shadow-2xl overflow-hidden mt-5">
      <div className="border-b border-white/20 px-5 py-4 bg-white/5">
        <h3 className="text-lg font-extrabold text-white flex items-center gap-2.5">
          <Layers className="h-5 w-5 text-[#D4A017]" strokeWidth={2.5} />
          Fabric Compatibility Status
        </h3>
        <p className="text-sm font-medium text-white/75 mt-1">Fabric dimensions &amp; material check</p>
      </div>

      <div className="p-5 space-y-4">
        <AnimatePresence mode="wait">
          {saving && (
            <motion.div
              key="loading"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-2xl border border-[#D4A017]/40 bg-[#D4A017]/15 p-6 flex flex-col items-center gap-3"
            >
              <Loader2 className="h-10 w-10 animate-spin text-[#D4A017]" />
              <p className="text-base text-white font-semibold text-center">{loadingMessage}</p>
            </motion.div>
          )}

          {!saving && feasibilityError && !showingResult && (
            <motion.div
              key="error-inline"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {renderFabricResult(false, feasibilityError.reason, null)}
              <ActionButtons
                feasible={false}
                onPostDesign={onPostDesign}
                onEdit={onEdit}
                onRegenerate={onRegenerate}
                onTryOn={onTryOn}
                onAccessoryOverlay={onAccessoryOverlay}
                onAskAI={onAskAI}
              />
              <button
                type="button"
                onClick={onDismissError}
                className="text-sm font-semibold text-red-300 underline underline-offset-2"
              >
                Adjust fabric or design &amp; try again
              </button>
            </motion.div>
          )}

          {!saving && showingResult && savedResult && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-4 py-1.5 text-sm font-extrabold uppercase tracking-wide ${
                    savedResult.feasible
                      ? 'bg-emerald-500 text-emerald-950 border-2 border-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.45)]'
                      : 'bg-red-500 text-white border-2 border-red-300 shadow-[0_0_16px_rgba(248,113,113,0.45)]'
                  }`}
                >
                  {savedResult.feasible ? '✔ Compatible' : '✖ Not Compatible'}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onTryAnother}
                  className="text-white font-semibold hover:text-[#D4A017] h-9"
                >
                  <RefreshCw className="h-4 w-4 mr-1.5" />
                  Reset
                </Button>
              </div>

              {renderFabricResult(
                savedResult.feasible,
                savedResult.reason,
                savedResult.selected_design_names
              )}

              <ActionButtons
                feasible={savedResult.feasible}
                onPostDesign={onPostDesign}
                onEdit={onEdit}
                onRegenerate={onRegenerate}
                onTryOn={onTryOn}
                onAccessoryOverlay={onAccessoryOverlay}
                onAskAI={onAskAI}
              />
            </motion.div>
          )}

          {!saving && !showingResult && !feasibilityError && (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-2xl border border-dashed border-white/25 bg-white/5 p-8 text-center"
            >
              <Sparkles className="h-8 w-8 text-[#D4A017]/60 mx-auto mb-3" />
              <p className="text-base font-medium text-white/70 leading-relaxed">
                Run feasibility to see fabric compatibility — required amount and suitable materials.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
