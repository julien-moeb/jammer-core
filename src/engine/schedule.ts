import type { SessionId, SessionRecord, Settings } from '../types';

/**
 * Calendrier : semaines du programme, jours des séances, déplacements.
 * Les dates sont manipulées en « jours locaux » (AAAA-MM-JJ) pour éviter les
 * décalages d'heure d'été.
 */

const DAY_MS = 86_400_000;

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d, 12); // midi : à l'abri des changements d'heure
}

export function addDays(iso: string, n: number): string {
  const d = fromISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((fromISODate(b).getTime() - fromISODate(a).getTime()) / DAY_MS);
}

/** Lundi de la semaine contenant la date. */
export function mondayOf(iso: string): string {
  const d = fromISODate(iso);
  const dow = (d.getDay() + 6) % 7; // 0 = lundi
  return addDays(iso, -dow);
}

export function weekIndexOf(iso: string, programStart: string): number {
  return Math.max(0, Math.floor(daysBetween(mondayOf(programStart), mondayOf(iso)) / 7));
}

/**
 * Début du programme : la semaine en cours si la première séance n'est pas encore passée,
 * sinon le lundi suivant (pour ne pas démarrer avec des séances « à rattraper »).
 */
export function programStartFor(todayIso: string, days: number[]): string {
  const monday = mondayOf(todayIso);
  const firstOffset = (sortDays(days)[0] + 6) % 7;
  return daysBetween(monday, todayIso) <= firstOffset ? monday : addDays(monday, 7);
}

export function cycleInfo(weekIndex: number) {
  return { cycle: Math.floor(weekIndex / 4), weekInCycle: (weekIndex % 4) + 1 };
}

/** Jours triés du lundi au dimanche (0 = dimanche devient 7). */
export function sortDays(days: number[]): number[] {
  return [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
}

/** Trois jours, sans deux jours consécutifs (dimanche et lundi comptent comme consécutifs). */
export function validateDays(days: number[]): string | null {
  if (days.length !== 3) return 'Choisis exactement 3 jours.';
  const idx = sortDays(days).map((d) => (d + 6) % 7);
  for (let i = 0; i < idx.length; i++) {
    const a = idx[i];
    const b = idx[(i + 1) % idx.length];
    const gap = (b - a + 7) % 7;
    if (gap === 1) return 'Laisse au moins un jour de récupération entre deux séances.';
  }
  return null;
}

export function weekStart(weekIndex: number, programStart: string): string {
  return addDays(mondayOf(programStart), weekIndex * 7);
}

export function scheduledDates(
  weekIndex: number,
  settings: Pick<Settings, 'days' | 'programStart' | 'moves'>,
): Record<SessionId, string> {
  const monday = weekStart(weekIndex, settings.programStart);
  const [d1, d2, d3] = sortDays(settings.days).map((d) => addDays(monday, (d + 6) % 7));
  const base: Record<SessionId, string> = { A: d1, B: d2, C: d3 };
  return { ...base, ...(settings.moves[String(weekIndex)] ?? {}) };
}

/** Vérifie qu'un déplacement garde un jour de récupération avec les autres séances. */
export function validateMove(
  weekIndex: number,
  sessionId: SessionId,
  newDate: string,
  settings: Pick<Settings, 'days' | 'programStart' | 'moves'>,
): string | null {
  const monday = weekStart(weekIndex, settings.programStart);
  const offset = daysBetween(monday, newDate);
  if (offset < 0 || offset > 6) return 'La séance doit rester dans la même semaine.';
  const dates = scheduledDates(weekIndex, settings);
  for (const other of ['A', 'B', 'C'] as SessionId[]) {
    if (other === sessionId) continue;
    const gap = Math.abs(daysBetween(dates[other], newDate));
    if (gap === 0) return `La séance ${other} est déjà prévue ce jour-là.`;
    if (gap === 1) return `Il faut un jour de récupération avec la séance ${other}.`;
  }
  return null;
}

export type NextStatus = 'today' | 'late' | 'upcoming';

export interface TodayInfo {
  today: string;
  weekIndex: number;
  cycle: number;
  weekInCycle: number;
  dates: Record<SessionId, string>;
  done: SessionId[];
  next: { sessionId: SessionId; date: string; status: NextStatus } | null;
  /** Une séance a déjà été faite hier ou aujourd'hui. */
  recoveryWarning: boolean;
}

export function computeToday(
  todayIso: string,
  settings: Pick<Settings, 'days' | 'programStart' | 'moves'>,
  history: SessionRecord[],
): TodayInfo {
  const weekIndex = weekIndexOf(todayIso, settings.programStart);
  const { cycle, weekInCycle } = cycleInfo(weekIndex);
  const dates = scheduledDates(weekIndex, settings);
  const done = (['A', 'B', 'C'] as SessionId[]).filter((s) =>
    history.some((r) => r.weekIndex === weekIndex && r.sessionId === s),
  );
  const nextId = (['A', 'B', 'C'] as SessionId[]).find((s) => !done.includes(s));
  let next: TodayInfo['next'] = null;
  if (nextId) {
    const date = dates[nextId];
    const diff = daysBetween(todayIso, date);
    next = { sessionId: nextId, date, status: diff === 0 ? 'today' : diff < 0 ? 'late' : 'upcoming' };
  }
  const recoveryWarning = history.some((r) => {
    const gap = daysBetween(r.date.slice(0, 10), todayIso);
    return gap === 0 || gap === 1;
  });
  return { today: todayIso, weekIndex, cycle, weekInCycle, dates, done, next, recoveryWarning };
}

/** Séances par semaine du programme. */
export function sessionsPerWeek(history: SessionRecord[]): Map<number, number> {
  const map = new Map<number, Set<SessionId>>();
  for (const r of history) {
    if (!map.has(r.weekIndex)) map.set(r.weekIndex, new Set());
    map.get(r.weekIndex)!.add(r.sessionId);
  }
  return new Map([...map].map(([k, v]) => [k, v.size]));
}

/** Une semaine est réussie à partir de 2 séances (le document accepte 1 à 2 séances en cas de récupération incomplète). */
export const SUCCESS_THRESHOLD = 2;

export function weekStreak(history: SessionRecord[], currentWeek: number): number {
  const counts = sessionsPerWeek(history);
  let w = (counts.get(currentWeek) ?? 0) >= SUCCESS_THRESHOLD ? currentWeek : currentWeek - 1;
  let streak = 0;
  while (w >= 0 && (counts.get(w) ?? 0) >= SUCCESS_THRESHOLD) {
    streak++;
    w--;
  }
  return streak;
}

const DAY_NAMES = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function dayName(day: number): string {
  return DAY_NAMES[day];
}

export function formatDay(iso: string, withMonth = true): string {
  const d = fromISODate(iso);
  const base = `${DAY_NAMES[d.getDay()]} ${d.getDate()}`;
  return withMonth ? `${base} ${MONTHS[d.getMonth()]}` : base;
}

export function monthName(m: number): string {
  return MONTHS[m];
}
