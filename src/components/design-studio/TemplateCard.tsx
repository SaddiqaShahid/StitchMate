import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Sparkles } from 'lucide-react';
import type { DesignTemplate } from '@/lib/designTemplateLoader';

interface TemplateCardProps {
  template: DesignTemplate;
  selected: boolean;
  onToggle: (id: string) => void;
  label?: string;
  /** Picture-only cards — no name, fabric hint, or category badge */
  imageOnly?: boolean;
}

export const TemplateCard: React.FC<TemplateCardProps> = ({
  template,
  selected,
  onToggle,
  label,
  imageOnly = false,
}) => (
  <motion.button
    type="button"
    layout
    whileHover={{ y: -4, scale: 1.01 }}
    whileTap={{ scale: 0.98 }}
    onClick={() => onToggle(template.id)}
    className={`group relative flex flex-col overflow-hidden rounded-2xl border-2 text-left transition-shadow duration-300 ${
      selected
        ? 'border-[#D4A017] shadow-[0_0_32px_rgba(212,160,23,0.55)] ring-2 ring-[#D4A017]/50'
        : 'border-white/25 hover:border-[#D4A017]/45 hover:shadow-[0_8px_32px_rgba(0,0,0,0.25)]'
    } bg-white/10 backdrop-blur-md`}
  >
    <div className="relative aspect-[4/5] w-full overflow-hidden bg-gradient-to-b from-white/10 to-black/20">
      <img
        src={template.image}
        alt={
          imageOnly
            ? template.category === 'necklines'
              ? 'Neckline design'
              : 'Sleeve design'
            : (label ?? template.labelEn)
        }
        loading="lazy"
        className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
      />
      <div
        className={`absolute inset-0 bg-gradient-to-t from-[#5A0A1F]/80 via-transparent to-transparent ${
          imageOnly ? 'opacity-40' : 'opacity-80'
        }`}
      />
      {!imageOnly && (
        <span className="absolute top-3 left-3 rounded-full bg-black/35 backdrop-blur-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#D4A017] border border-[#D4A017]/30">
          {template.category}
        </span>
      )}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#D4A017] shadow-lg"
          >
            <Check className="h-5 w-5 text-[#5A0A1F]" strokeWidth={3} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>

    {!imageOnly && (
      <div className="flex flex-col gap-1 p-4">
        <p className="font-semibold text-white text-sm leading-snug line-clamp-2">
          {label ?? template.labelEn}
        </p>
        {template.minLength > 0 && (
          <p className="flex items-center gap-1 text-[11px] text-white/55">
            <Sparkles className="h-3 w-3 text-[#D4A017]/80" />
            Min fabric: {template.minLength}m
          </p>
        )}
      </div>
    )}
  </motion.button>
);
