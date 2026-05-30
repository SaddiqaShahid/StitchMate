import { useLanguage } from '@/contexts/LanguageContext';
import { translations, TranslationKey } from '@/i18n/translations';

/**
 * Returns a translation function `t(key)` that resolves text for the
 * currently active language (read from LanguageContext / localStorage).
 *
 * Usage:
 *   const t = useTranslation();
 *   <h1>{t('welcomeBack')}</h1>
 */
export function useTranslation() {
  const { language } = useLanguage();
  const dict = translations[language];

  return function t(key: TranslationKey): string {
    // Fall back to English if a key is missing in the active language
    return (dict as Record<string, string>)[key] ?? (translations.en as Record<string, string>)[key] ?? key;
  };
}

export default useTranslation;
