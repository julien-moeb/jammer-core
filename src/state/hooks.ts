import { useEffect, useState } from 'react';

export function useMediaQuery(query: string): boolean {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const fn = () => setMatch(mq.matches);
    fn();
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, [query]);
  return match;
}

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)');
}

export function useSystemDark(): boolean {
  return useMediaQuery('(prefers-color-scheme: dark)');
}

/** Date du jour (AAAA-MM-JJ), mise à jour au retour sur l'application. */
export function useToday(): string {
  const get = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const [today, setToday] = useState(get);
  useEffect(() => {
    const fn = () => document.visibilityState === 'visible' && setToday(get());
    document.addEventListener('visibilitychange', fn);
    const id = window.setInterval(() => setToday(get()), 60_000);
    return () => {
      document.removeEventListener('visibilitychange', fn);
      window.clearInterval(id);
    };
  }, []);
  return today;
}
