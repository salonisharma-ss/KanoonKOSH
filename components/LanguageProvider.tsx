"use client";

import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { AppLanguage, TRANSLATIONS, TranslationBundle } from "@/lib/i18n";

export type { AppLanguage };

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: TranslationBundle;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "EN",
  setLang: () => {},
  t: TRANSLATIONS.EN,
});

const STORAGE_KEY = "nyayasetu_lang";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>("EN");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "HI" || saved === "EN") {
        setLangState(saved);
        document.documentElement.lang = saved === "HI" ? "hi" : "en";
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function setLang(next: AppLanguage) {
    setLangState(next);
    if (typeof document !== "undefined") {
      document.documentElement.lang = next === "HI" ? "hi" : "en";
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
