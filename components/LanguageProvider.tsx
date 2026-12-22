"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { createContext, ReactNode, useContext, useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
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
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.accounts.me, isAuthenticated ? {} : "skip");
  const savePreferredLanguage = useMutation(api.accounts.setPreferredLanguage);
  const [lang, setLangState] = useState<AppLanguage>("EN");
  const userToggledRef = useRef(false);

  // 1. Hydrate immediately from localStorage on client mount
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

  // 2. If signed in on a clean browser session without localStorage override, inherit profile preference
  useEffect(() => {
    if (!me?.preferredLanguage || userToggledRef.current) return;
    try {
      const localSaved = window.localStorage.getItem(STORAGE_KEY);
      if (localSaved === "HI" || localSaved === "EN") return;
    } catch {
      // ignore storage errors
    }
    const profileLang: AppLanguage =
      me.preferredLanguage.toLowerCase().includes("hindi") ? "HI" : "EN";
    setLangState(profileLang);
    if (typeof document !== "undefined") {
      document.documentElement.lang = profileLang === "HI" ? "hi" : "en";
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, profileLang);
    } catch {
      // ignore
    }
  }, [me?.preferredLanguage]);

  function setLang(next: AppLanguage) {
    userToggledRef.current = true;
    setLangState(next);
    if (typeof document !== "undefined") {
      document.documentElement.lang = next === "HI" ? "hi" : "en";
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    if (isAuthenticated) {
      void savePreferredLanguage({ language: next }).catch(() => undefined);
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
