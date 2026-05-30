import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Language } from '@/i18n/translations';

const STORAGE_KEY = 'app_language';

interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  isRTL: boolean;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => {},
  isRTL: false,
});

function applyDirection(lang: Language) {
  const dir = lang === 'ur' ? 'rtl' : 'ltr';
  document.documentElement.dir = dir;
  document.documentElement.lang = lang;
  document.documentElement.classList.toggle('rtl', lang === 'ur');
  // All inputs (OTP, forms, chat) inherit dir from document — Urdu typing works in RTL.
  // Email inputs are explicitly set to dir="ltr" in auth forms so email addresses type correctly.
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'ur' ? 'ur' : 'en';
  });

  // Apply direction on mount and whenever language changes
  useEffect(() => {
    applyDirection(language);
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    localStorage.setItem(STORAGE_KEY, lang);
    setLanguageState(lang);
    applyDirection(lang);
  }, []);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, isRTL: language === 'ur' }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);

/** Returns true if the user has already chosen a language (localStorage key exists). */
export function hasChosenLanguage(): boolean {
  return localStorage.getItem(STORAGE_KEY) !== null;
}
