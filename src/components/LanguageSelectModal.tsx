import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import { Language } from '@/i18n/translations';
import { Scissors, Check, Globe } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

const BgThreads = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none rounded-2xl" aria-hidden>
    {[...Array(6)].map((_, i) => (
      <motion.div
        key={i}
        className="absolute h-px bg-gradient-to-r from-transparent via-[#D4A017]/25 to-transparent"
        style={{ top: `${12 + i * 14}%`, left: 0, right: 0 }}
        animate={{ opacity: [0.15, 0.45, 0.15], scaleX: [0.85, 1, 0.85] }}
        transition={{ duration: 3.5 + i * 0.5, repeat: Infinity, delay: i * 0.25 }}
      />
    ))}
  </div>
);

interface LangCardProps {
  flag: string;
  langLabel: string;
  sublabel: string;
  isSelected: boolean;
  onClick: () => void;
  delay: number;
}

const LangCard: React.FC<LangCardProps> = ({
  flag,
  langLabel,
  sublabel,
  isSelected,
  onClick,
  delay,
}) => (
  <motion.button
    type="button"
    initial={{ opacity: 0, y: 24 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    whileHover={{ scale: 1.02, y: -2 }}
    whileTap={{ scale: 0.98 }}
    onClick={onClick}
    className={`
      relative w-full rounded-2xl border-2 p-5 text-left transition-all duration-300 cursor-pointer
      outline-none focus-visible:ring-2 focus-visible:ring-[#D4A017]
      ${
        isSelected
          ? 'border-[#D4A017] bg-[#D4A017]/10 shadow-[0_0_28px_rgba(212,160,23,0.25)]'
          : 'border-white/15 bg-white/5 hover:border-[#D4A017]/45 hover:bg-white/10'
      }
    `}
    aria-pressed={isSelected}
  >
    <AnimatePresence>
      {isSelected && (
        <motion.span
          key="check"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#D4A017] flex items-center justify-center"
        >
          <Check className="w-3.5 h-3.5 text-[#1a0a00]" strokeWidth={3} />
        </motion.span>
      )}
    </AnimatePresence>
    <div className="text-4xl mb-2 leading-none">{flag}</div>
    <p className="text-xl font-bold text-white leading-tight">{langLabel}</p>
    <p className="text-xs text-white/55 mt-1 font-medium">{sublabel}</p>
  </motion.button>
);

interface LanguageSelectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmed?: () => void;
}

/**
 * Overlay on the landing page: user picks language, then landing (and the rest of the app) use that locale.
 */
export const LanguageSelectModal: React.FC<LanguageSelectModalProps> = ({ open, onOpenChange, onConfirmed }) => {
  const { setLanguage } = useLanguage();
  const [selected, setSelected] = useState<Language | null>(null);
  const [confirming, setConfirming] = useState(false);

  const handleConfirm = async () => {
    if (!selected || confirming) return;
    setConfirming(true);
    await new Promise((r) => setTimeout(r, 200));
    setLanguage(selected);
    setConfirming(false);
    setSelected(null);
    onOpenChange(false);
    onConfirmed?.();
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="max-w-[min(100vw-1.5rem,28rem)] border-[#8B1538]/40 bg-[#0d0509]/95 p-0 gap-0 overflow-hidden text-white shadow-2xl [&>button]:hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="relative px-5 py-8 sm:px-8">
          <div className="absolute inset-0 pointer-events-none" aria-hidden>
            <div className="absolute -top-24 -left-24 w-64 h-64 rounded-full bg-[#8B1538]/20 blur-[80px]" />
            <div className="absolute -bottom-24 -right-24 w-64 h-64 rounded-full bg-[#D4A017]/12 blur-[80px]" />
          </div>
          <BgThreads />

          <DialogHeader className="relative z-10 text-center sm:text-center space-y-0">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[#D4A017] to-[#8B1538] flex items-center justify-center shadow-xl mb-4">
              <Scissors className="w-8 h-8 text-white" strokeWidth={1.5} />
            </div>
            <p className="text-[#D4A017] font-semibold text-xs tracking-[0.2em] uppercase mb-3">
              StitchMate
            </p>
            <DialogTitle className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              Choose Your Language
            </DialogTitle>
            <DialogDescription asChild>
              <div>
                <p
                  className="text-xl sm:text-2xl font-extrabold mt-1 leading-tight pt-1"
                  style={{
                    background: 'linear-gradient(135deg, #D4A017 0%, #FFD700 60%, #E8861A 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                    fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
                  }}
                >
                  اپنی زبان منتخب کریں
                </p>
                <p className="flex items-center justify-center gap-2 text-white/50 text-xs mt-4">
                  <Globe className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Select a language to continue · زبان منتخب کریں</span>
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>

          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
            <LangCard
              flag="🇬🇧"
              langLabel="English"
              sublabel="Continue in English"
              isSelected={selected === 'en'}
              onClick={() => setSelected('en')}
              delay={0.1}
            />
            <LangCard
              flag="🇵🇰"
              langLabel="اردو"
              sublabel="Urdu"
              isSelected={selected === 'ur'}
              onClick={() => setSelected('ur')}
              delay={0.18}
            />
          </div>

          <div className="relative z-10 mt-6">
            <motion.button
              type="button"
              whileHover={selected ? { scale: 1.02 } : {}}
              whileTap={selected ? { scale: 0.98 } : {}}
              onClick={handleConfirm}
              disabled={!selected || confirming}
              className={`
                w-full h-12 rounded-2xl text-sm font-bold tracking-wide transition-all duration-300
                ${
                  selected
                    ? 'bg-gradient-to-r from-[#D4A017] to-[#C48A0F] text-[#1a0a00] shadow-[0_8px_28px_rgba(212,160,23,0.35)]'
                    : 'bg-white/5 text-white/30 cursor-not-allowed border border-white/10'
                }
              `}
            >
              {confirming ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                  {selected === 'ur' ? 'جاری ہے...' : 'Continuing...'}
                </span>
              ) : selected ? (
                selected === 'ur' ? (
                  'جاری رکھیں ←'
                ) : (
                  'Continue →'
                )
              ) : (
                'Select a language above'
              )}
            </motion.button>
          </div>

          <p className="relative z-10 mt-4 text-center text-white/35 text-[11px] leading-relaxed">
            You can change your language anytime from Settings.
            <br />
            <span style={{ fontFamily: 'system-ui' }}>
              آپ سیٹنگز سے کسی بھی وقت زبان تبدیل کر سکتے ہیں۔
            </span>
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};
