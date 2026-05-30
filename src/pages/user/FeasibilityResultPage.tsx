import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Palette,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedBackground } from '@/components/animations/AnimatedBackground';
import { useDesign } from '@/contexts/DesignContext';
import { getDesignTemplateById } from '@/lib/designTemplateLoader';
import { runDetailedDesignSpec } from '@/lib/studioApi';
import { toast } from 'sonner';

const FeasibilityResultPage: React.FC = () => {
  const {
    lastFeasibilityResult,
    lastDesignSelections,
    smartFabricPieces,
    measCardExtractedText,
  } = useDesign();

  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!lastFeasibilityResult?.feasible || !lastDesignSelections) return;
    let cancelled = false;

    (async () => {
      setDetailLoading(true);
      try {
        const fabricPayload = smartFabricPieces.map(p => ({
          label: p.label ?? p.geminiSuggestedLabel ?? null,
          length: p.measurements?.length ?? null,
          width: p.measurements?.width ?? null,
          unit: p.measurements?.unit ?? 'inches',
          notes: p.notes ?? null,
        }));

        const result = await runDetailedDesignSpec({
          fabric_pieces: fabricPayload,
          meas_card_text: lastDesignSelections.measCardText,
          design_description: lastDesignSelections.prompt,
          selected_design_ids: lastDesignSelections.builtinIds,
          neckline: lastDesignSelections.neckline || null,
          feasibility_reason: lastFeasibilityResult.reason,
        });

        if (!cancelled) setDetail(result);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : 'Failed to generate design spec');
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedDesignNames = lastDesignSelections?.builtinIds
    .map((id) => getDesignTemplateById(id)?.labelEn)
    .filter(Boolean)
    .join(', ');

  const tailoringSteps = Array.isArray(detail?.tailoring_plan_steps)
    ? (detail.tailoring_plan_steps as string[])
    : [];
  const fabricMapping = Array.isArray(detail?.fabric_to_garment_mapping)
    ? (detail.fabric_to_garment_mapping as Array<{ fabric_label?: string; used_for?: string; notes?: string }>)
    : [];
  const measurementChecks = Array.isArray(detail?.measurement_checks)
    ? (detail.measurement_checks as Array<{ piece?: string; check?: string }>)
    : [];
  const keyElements = Array.isArray(detail?.key_style_elements)
    ? (detail.key_style_elements as string[])
    : [];

  if (!lastFeasibilityResult) {
    return (
      <div className="relative min-h-screen bg-[#5A0A1F] flex items-center justify-center p-6">
        <AnimatedBackground />
        <div className="relative z-10 rounded-2xl bg-white/90 p-8 max-w-md text-center shadow-xl">
          <p className="text-[#5A0A1F] mb-4">No feasibility result found. Please go back and check your design first.</p>
          <Button asChild>
            <Link to="/dashboard/studio">Back to Design Studio</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-[#5A0A1F] to-[#8B1538] overflow-hidden">
      <AnimatedBackground />
      <div className="relative z-10 max-w-6xl mx-auto px-4 py-8 md:py-12 space-y-6">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3"
        >
          <Button variant="secondary" size="sm" asChild>
            <Link to="/dashboard/studio">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Studio
            </Link>
          </Button>
          <h1 className="text-2xl md:text-3xl font-bold text-white flex items-center gap-2">
            <Palette className="w-8 h-8 text-[#D4A017]" />
            Design Result
          </h1>
        </motion.div>

        {/* Design selections summary */}
        {(lastDesignSelections?.prompt || selectedDesignNames || lastDesignSelections?.neckline) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="rounded-xl bg-white/15 border border-white/20 p-4 text-white/90 text-sm space-y-1"
          >
            <p className="font-semibold text-[#D4A017] mb-1">Your selections</p>
            {selectedDesignNames && <p><span className="text-white/60">Style: </span>{selectedDesignNames}</p>}
            {lastDesignSelections?.prompt && <p><span className="text-white/60">Description: </span>{lastDesignSelections.prompt}</p>}
            {lastDesignSelections?.neckline && <p><span className="text-white/60">Neckline: </span>{lastDesignSelections.neckline}</p>}
          </motion.div>
        )}

        <div className="grid lg:grid-cols-2 gap-6 items-start">

          {/* Feasibility verdict */}
          <motion.aside
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            className="rounded-2xl bg-white/95 border-2 border-[#D4A017]/40 shadow-xl p-6 md:p-8"
          >
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#8B1538]/15">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
              <h2 className="text-xl font-bold text-[#5A0A1F]">Feasibility Analysis</h2>
            </div>

            <p className="text-lg font-semibold text-emerald-700 mb-3">
              ✓ Yes, this design is feasible!
            </p>
            <p className="text-[#3d0f18] leading-relaxed mb-5">{lastFeasibilityResult.reason}</p>

            {detailLoading && (
              <div className="flex items-center gap-2 text-[#7D1432] text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating detailed plan…
              </div>
            )}

            {detail?.reasoning && (
              <div className="mt-4">
                <h3 className="text-sm font-bold text-[#8B1538] uppercase tracking-wide mb-1">Detailed Reasoning</h3>
                <p className="text-sm text-[#3d0f18]/90 whitespace-pre-wrap">{detail.reasoning as string}</p>
              </div>
            )}

            {fabricMapping.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-bold text-[#8B1538] uppercase tracking-wide mb-2">Fabric → Garment Mapping</h3>
                <ul className="space-y-2 text-sm">
                  {fabricMapping.map((m, i) => (
                    <li key={i} className="rounded-lg bg-[#FFE5B4]/40 border border-[#D4A017]/25 p-3">
                      <span className="font-medium">{m.fabric_label || '—'}</span>
                      {m.used_for && <span className="text-[#5A0A1F]/80"> → {m.used_for}</span>}
                      {m.notes && <p className="text-xs mt-1 opacity-80">{m.notes}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {measurementChecks.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-bold text-[#8B1538] uppercase tracking-wide mb-2">Measurement Checks</h3>
                <ul className="text-sm space-y-1">
                  {measurementChecks.map((c, i) => (
                    <li key={i}><span className="font-medium">{c.piece}</span>: {c.check}</li>
                  ))}
                </ul>
              </div>
            )}
          </motion.aside>

          {/* Design specification */}
          <motion.section
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            className="rounded-2xl bg-white/90 border border-white/40 shadow-xl p-6 md:p-8 min-h-[320px]"
          >
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#8B1538]/15">
              <Sparkles className="w-7 h-7 text-[#D4A017]" />
              <h2 className="text-xl font-bold text-[#5A0A1F]">Design Specification</h2>
            </div>

            {detailLoading && !detail && (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-[#7D1432]">
                <Loader2 className="w-12 h-12 animate-spin text-[#D4A017]" />
                <p className="text-center text-sm">Generating your design plan with AI…</p>
              </div>
            )}

            {detail && (
              <div className="space-y-4 text-[#3d0f18]">
                {detail.garment_title && (
                  <h3 className="text-2xl font-bold text-[#5A0A1F]">{detail.garment_title as string}</h3>
                )}
                {detail.customer_facing_summary && (
                  <p className="leading-relaxed">{detail.customer_facing_summary as string}</p>
                )}
                {detail.neckline_description && (
                  <p className="text-sm"><span className="font-semibold">Neckline: </span>{detail.neckline_description as string}</p>
                )}
                {keyElements.length > 0 && (
                  <div>
                    <span className="text-sm font-semibold text-[#8B1538]">Key Style Elements</span>
                    <ul className="list-disc pl-5 text-sm mt-1 space-y-0.5">
                      {keyElements.map((el, i) => <li key={i}>{el}</li>)}
                    </ul>
                  </div>
                )}
                {tailoringSteps.length > 0 && (
                  <div>
                    <h3 className="text-sm font-bold text-[#8B1538] uppercase tracking-wide mb-2">Tailoring Plan</h3>
                    <ol className="list-decimal pl-5 text-sm space-y-2">
                      {tailoringSteps.map((step, i) => <li key={i}>{step}</li>)}
                    </ol>
                  </div>
                )}
              </div>
            )}

            {!detailLoading && !detail && (
              <p className="text-[#7D1432]/70 text-sm">Design spec will appear here once generated.</p>
            )}
          </motion.section>
        </div>
      </div>
    </div>
  );
};

export default FeasibilityResultPage;
