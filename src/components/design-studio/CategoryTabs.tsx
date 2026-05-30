import React from 'react';
import { motion } from 'framer-motion';
import {
  DESIGN_TEMPLATE_CATEGORIES,
  type DesignTemplateCategory,
} from '@/lib/designTemplateLoader';

interface CategoryTabsProps {
  active: DesignTemplateCategory;
  onChange: (category: DesignTemplateCategory) => void;
  counts?: Partial<Record<DesignTemplateCategory, number>>;
}

export const CategoryTabs: React.FC<CategoryTabsProps> = ({
  active,
  onChange,
  counts = {},
}) => (
  <div className="flex flex-wrap gap-2 p-1 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
    {DESIGN_TEMPLATE_CATEGORIES.map((cat) => {
      const selected = active === cat.id;
      return (
        <button
          key={cat.id}
          type="button"
          onClick={() => onChange(cat.id)}
          className={`relative flex-1 min-w-[72px] px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
            selected ? 'text-[#5A0A1F]' : 'text-white/75 hover:text-white hover:bg-white/10'
          }`}
        >
          {selected && (
            <motion.span
              layoutId="studio-category-tab"
              className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#D4A017] to-amber-400 shadow-[0_0_20px_rgba(212,160,23,0.45)]"
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            />
          )}
          <span className="relative z-10 flex items-center justify-center gap-2">
            {cat.label}
            {counts[cat.id] != null && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  selected ? 'bg-[#5A0A1F]/15' : 'bg-white/15'
                }`}
              >
                {counts[cat.id]}
              </span>
            )}
          </span>
        </button>
      );
    })}
  </div>
);
