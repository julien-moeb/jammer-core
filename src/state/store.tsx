import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ProgressState, SessionRecord, Settings } from '../types';
import { loadProgress, loadSettings, saveProgress, saveSettings } from '../storage/settings';
import { getAllSessions, putSession, replaceAllSessions } from '../storage/history';
import { audio } from '../audio/sounds';

interface Store {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  progress: ProgressState;
  setProgress: (p: ProgressState) => void;
  history: SessionRecord[];
  saveRecord: (r: SessionRecord) => Promise<void>;
  replaceAll: (s: Settings, p: ProgressState, h: SessionRecord[]) => Promise<void>;
  ready: boolean;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [progress, setProgressState] = useState<ProgressState>(loadProgress);
  const [history, setHistory] = useState<SessionRecord[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    getAllSessions().then((h) => {
      setHistory(h);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    audio.theme = settings.sound;
    audio.setVolume(settings.volume);
  }, [settings.sound, settings.volume]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const setProgress = useCallback((p: ProgressState) => {
    saveProgress(p);
    setProgressState(p);
  }, []);

  const saveRecord = useCallback(async (r: SessionRecord) => {
    await putSession(r);
    setHistory((h) => [...h.filter((x) => x.id !== r.id), r].sort((a, b) => a.date.localeCompare(b.date)));
  }, []);

  const replaceAll = useCallback(async (s: Settings, p: ProgressState, h: SessionRecord[]) => {
    saveSettings(s);
    saveProgress(p);
    await replaceAllSessions(h);
    setSettings(s);
    setProgressState(p);
    setHistory([...h].sort((a, b) => a.date.localeCompare(b.date)));
  }, []);

  const value = useMemo(
    () => ({ settings, updateSettings, progress, setProgress, history, saveRecord, replaceAll, ready }),
    [settings, updateSettings, progress, setProgress, history, saveRecord, replaceAll, ready],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider manquant');
  return s;
}
