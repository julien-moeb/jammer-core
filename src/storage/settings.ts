import { mondayOf, toISODate } from '../engine/schedule';
import { emptyProgress } from '../engine/progression';
import type { ProgressState, Settings } from '../types';

/** Réglages et progression : localStorage (petits objets, lecture synchrone au démarrage). */

const SETTINGS_KEY = 'jammer-core.settings.v1';
const PROGRESS_KEY = 'jammer-core.progress.v1';

export function defaultSettings(): Settings {
  return {
    onboarded: false,
    safetyAccepted: false,
    days: [1, 3, 5],
    restSec: 30,
    prepareSec: 5,
    secondsPerRep: 3,
    sound: 'cristal',
    volume: 0.8,
    beeps: true,
    metronome: false,
    voice: true,
    equipment: { tapis: true, elastique: true, ballon: false, chaise: true, support: true, baton: true, coussin: false },
    theme: 'system',
    playlists: [],
    selectedPlaylist: 0,
    musicKit: { enabled: false, tokenEndpoint: '' },
    programStart: mondayOf(toISODate(new Date())),
    moves: {},
  };
}

function read<T>(key: string): Partial<T> | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Partial<T>) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* stockage plein ou indisponible (navigation privée) */
  }
}

export function loadSettings(): Settings {
  const def = defaultSettings();
  const saved = read<Settings>(SETTINGS_KEY);
  if (!saved) return def;
  return {
    ...def,
    ...saved,
    equipment: { ...def.equipment, ...(saved.equipment ?? {}) },
    musicKit: { ...def.musicKit, ...(saved.musicKit ?? {}) },
  };
}

export function saveSettings(s: Settings) {
  write(SETTINGS_KEY, s);
}

export function loadProgress(): ProgressState {
  return { ...emptyProgress(), ...(read<ProgressState>(PROGRESS_KEY) ?? {}) };
}

export function saveProgress(p: ProgressState) {
  write(PROGRESS_KEY, p);
}

export function clearAll() {
  localStorage.removeItem(SETTINGS_KEY);
  localStorage.removeItem(PROGRESS_KEY);
}
