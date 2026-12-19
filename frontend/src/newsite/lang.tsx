import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { EN, HI, UI } from "./strings";

export type Lang = "en" | "hi";
type UiKey = keyof (typeof UI)["en"];

type LangValue = {
  lang: Lang;
  /** Page text by key: Hindi when Hindi is on and a translation exists, else English. */
  t: (key: string) => string;
  /** Code strings (button label, errors, titles). */
  ui: (key: UiKey) => string;
  toggle: () => void;
};

const STORAGE_KEY = "ms-lang";
const LangContext = createContext<LangValue | null>(null);

const readSaved = (): Lang => {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    const saved = fromUrl || window.localStorage.getItem(STORAGE_KEY);
    return saved === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
};

/* englishOnly: pages whose content has no Hindi version show the header in
   English too (and leave the visitor's saved choice alone). */
export const LangProvider = ({ children, englishOnly = false }: { children: ReactNode; englishOnly?: boolean }) => {
  const [lang, setLang] = useState<Lang>(() => (englishOnly ? "en" : readSaved()));

  useEffect(() => {
    if (englishOnly) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Private mode: the choice just isn't remembered.
    }
  }, [lang, englishOnly]);

  // Hindi pages are marked as Hindi for screen readers and fonts; the rest
  // of the site never changes language, so put it back on the way out.
  useEffect(() => {
    const root = document.documentElement;
    const before = root.lang;
    root.lang = lang;
    return () => {
      root.lang = before || "en";
    };
  }, [lang]);

  const t = useCallback(
    (key: string) => {
      if (lang === "hi") {
        const hiKey = key.startsWith("ph:") ? key.slice(3) : key;
        if (HI[hiKey] != null) return HI[hiKey];
      }
      return EN[key] ?? key;
    },
    [lang],
  );

  const ui = useCallback((key: UiKey) => UI[lang][key], [lang]);
  const toggle = useCallback(() => setLang((l) => (l === "hi" ? "en" : "hi")), []);

  const value = useMemo(() => ({ lang, t, ui, toggle }), [lang, t, ui, toggle]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
};

export const useLang = () => {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used inside LangProvider");
  return ctx;
};
