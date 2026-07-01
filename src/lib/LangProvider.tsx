import { useState, useCallback, useMemo, type ReactNode } from 'react';
import { LangContext, setCurrentLang, tr_, type Lang } from './i18n';

const STORE_KEY = 'envoy.lang';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORE_KEY) as Lang | null;
    if (saved && ['en', 'fr', 'de', 'tr'].includes(saved)) return saved;
    const nav = (navigator.language || 'en').slice(0, 2) as Lang;
    if (['fr', 'de', 'tr'].includes(nav)) return nav;
  } catch { /* ignore */ }
  return 'en';
}

export default function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const l = initialLang();
    setCurrentLang(l);
    return l;
  });

  const setLang = useCallback((l: Lang) => {
    setCurrentLang(l);
    try { localStorage.setItem(STORE_KEY, l); } catch { /* ignore */ }
    setLangState(l);
  }, []);

  // `lang` is in the dep list so `t` changes identity on language switch,
  // which re-renders consumers with the new strings.
  const value = useMemo(() => ({ lang, setLang, t: tr_ }), [lang, setLang]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}
