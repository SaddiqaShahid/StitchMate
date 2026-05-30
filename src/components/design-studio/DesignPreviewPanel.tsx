import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  Layers,
  Maximize2,
  RefreshCw,
  Sparkles,
  Shirt,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DesignPreviewPanelProps {
  resultImage?: string | null;
  isGenerating?: boolean;
  designPrompt?: string;
  onZoom?: () => void;
  onDownload?: () => void;
  onRegenerate?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onFullscreen?: () => void;
}

export const DesignPreviewPanel: React.FC<DesignPreviewPanelProps> = ({
  resultImage,
  isGenerating,
  designPrompt,
  onZoom,
  onDownload,
  onRegenerate,
  onZoomIn,
  onZoomOut,
  onFullscreen,
}) => (
  <div className="rounded-3xl border border-white/20 bg-white/10 backdrop-blur-xl shadow-2xl overflow-hidden">
    <div className="border-b border-white/15 px-5 py-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D4A017]/20">
          <Sparkles className="h-4 w-4 text-[#D4A017]" />
        </div>
        <div>
          <h3 className="text-base font-bold text-white">Generated Design Preview</h3>
          <p className="text-[11px] text-white/55">Dress only · professional fashion showcase</p>
        </div>
      </div>
      {isGenerating && (
        <span className="text-xs font-semibold text-[#D4A017] animate-pulse">Generating dress…</span>
      )}
    </div>

    <div className="p-5">
      <div
        className="relative mx-auto aspect-[3/4] max-h-[560px] w-full overflow-hidden rounded-2xl border-2 border-[#D4A017]/35 bg-gradient-to-b from-white/8 to-black/35 shadow-[0_0_48px_rgba(212,160,23,0.25)]"
        onClick={resultImage && onZoom ? onZoom : undefined}
        role={resultImage && onZoom ? 'button' : undefined}
      >
        <AnimatePresence mode="wait">
          {isGenerating ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#5A0A1F]/50"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                className="h-16 w-16 rounded-full border-2 border-[#D4A017]/30 border-t-[#D4A017]"
              />
              <p className="text-sm font-medium text-white/90 text-center px-6">
                Building your dress design with Nano Banana…
              </p>
            </motion.div>
          ) : resultImage ? (
            <motion.div
              key="preview"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative h-full w-full bg-black/20"
            >
              <img
                src={resultImage}
                alt="Generated dress design"
                className="h-full w-full object-contain"
              />
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/50 p-8 text-center"
            >
              <Shirt className="h-14 w-14 text-white/20" />
              <p className="text-sm max-w-xs leading-relaxed">
                Run feasibility to generate your AI dress design here — no human model, garment visualization only.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {resultImage && !isGenerating && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {onDownload && (
            <Button
              type="button"
              size="sm"
              onClick={onDownload}
              className="h-9 bg-[#D4A017] text-[#5A0A1F] font-semibold hover:opacity-90"
            >
              <Download className="h-4 w-4 mr-1.5" />
              Download
            </Button>
          )}
          {onRegenerate && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onRegenerate}
              className="h-9 border-white/30 bg-white/10 text-white font-semibold"
            >
              <RefreshCw className="h-4 w-4 mr-1.5" />
              Re-generate
            </Button>
          )}
          {onZoomIn && (
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={onZoomIn}
              className="h-9 w-9 border-white/30 bg-white/10 text-white"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
          )}
          {onZoomOut && (
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={onZoomOut}
              className="h-9 w-9 border-white/30 bg-white/10 text-white"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
          )}
          {onFullscreen && (
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={onFullscreen}
              className="h-9 w-9 border-white/30 bg-white/10 text-white"
              aria-label="Full screen"
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      )}

      {designPrompt?.trim() && (
        <div className="mt-4 rounded-xl bg-white/10 border border-white/15 p-3">
          <p className="text-[10px] uppercase tracking-widest text-[#D4A017]/80 mb-1 flex items-center gap-1">
            <Layers className="h-3 w-3" /> Your brief
          </p>
          <p className="text-xs text-white/75 italic line-clamp-2">&ldquo;{designPrompt.trim()}&rdquo;</p>
        </div>
      )}
    </div>
  </div>
);
