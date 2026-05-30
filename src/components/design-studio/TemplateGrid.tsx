import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { DesignTemplate } from '@/lib/designTemplateLoader';
import { TemplateCard } from './TemplateCard';

interface TemplateGridProps {
  templates: DesignTemplate[];
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  getLabel?: (template: DesignTemplate) => string;
  emptyMessage?: string;
  imageOnly?: boolean;
}

export const TemplateGrid: React.FC<TemplateGridProps> = ({
  templates,
  selectedIds,
  onToggle,
  getLabel,
  emptyMessage = 'No templates in this category yet. Add images to src/assets/designs/.',
  imageOnly = false,
}) => {
  if (templates.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/25 bg-white/5 p-10 text-center text-sm text-white/60">
        {emptyMessage}
      </div>
    );
  }

  return (
    <AnimatePresence mode="popLayout">
      <motion.div
        key={templates.map((t) => t.id).join(',')}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-2 gap-4 studio-scrollbar max-h-[520px] overflow-y-auto pr-2"
      >
        {templates.map((template) => (
          <TemplateCard
            key={template.id}
            template={template}
            selected={selectedIds.has(template.id)}
            onToggle={onToggle}
            label={getLabel?.(template)}
            imageOnly={imageOnly}
          />
        ))}
      </motion.div>
    </AnimatePresence>
  );
};
