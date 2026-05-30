import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTranslation } from '@/hooks/useTranslation';
import { Language } from '@/i18n/translations';

interface LanguageSwitcherProps {
  /** 'dropdown' shows a small pill toggle; 'full' shows two labelled buttons */
  variant?: 'pill' | 'full';
  className?: string;
}

const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ variant = 'pill', className = '' }) => {
  const { language, setLanguage } = useLanguage();
  const t = useTranslation();

  const toggle = () => setLanguage(language === 'en' ? 'ur' : 'en');

  if (variant === 'full') {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <Globe className="w-4 h-4 text-white/60 flex-shrink-0" />
        {(['en', 'ur'] as Language[]).map((lang) => (
          <button
            key={lang}
            onClick={() => setLanguage(lang)}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${
              language === lang
                ? 'bg-[#D4A017] text-[#1a0a00]'
                : 'bg-white/10 text-white/70 hover:bg-white/20 hover:text-white'
            }`}
          >
            {lang === 'en' ? '🇬🇧 EN' : '🇵🇰 UR'}
          </button>
        ))}
      </div>
    );
  }

  return (
    <button
      onClick={toggle}
      title={t('changeLanguage')}
      className={`
        inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold
        bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-all border border-white/15
        ${className}
      `}
    >
      <Globe className="w-3.5 h-3.5" />
      {language === 'en' ? '🇬🇧 EN' : '🇵🇰 UR'}
    </button>
  );
};

export default LanguageSwitcher;
