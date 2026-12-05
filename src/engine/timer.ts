/**
 * Moteur de minuteur.
 *
 * Le temps restant est TOUJOURS calculé à partir d'horodatages (performance.now()),
 * jamais en décrémentant un compteur : si iOS ralentit la page (écran verrouillé,
 * onglet en arrière-plan), l'affichage reste juste au retour.
 * Toutes les fonctions sont pures et reçoivent « now » en paramètre, ce qui les rend testables.
 */

export interface TimerState {
  /** Durée prévue en ms ; null pour un temps libre (série en répétitions). */
  durationMs: number | null;
  startedAt: number;
  pausedAt: number | null;
  pausedTotal: number;
}

export function createTimer(durationMs: number | null, now: number): TimerState {
  return { durationMs, startedAt: now, pausedAt: null, pausedTotal: 0 };
}

export function elapsed(t: TimerState, now: number): number {
  const ref = t.pausedAt ?? now;
  return Math.max(0, ref - t.startedAt - t.pausedTotal);
}

export function remaining(t: TimerState, now: number): number {
  if (t.durationMs === null) return Infinity;
  return Math.max(0, t.durationMs - elapsed(t, now));
}

export function isDone(t: TimerState, now: number): boolean {
  return t.durationMs !== null && remaining(t, now) <= 0;
}

/** Horodatage auquel le minuteur atteint zéro (hors pause en cours). */
export function endTime(t: TimerState): number {
  return t.startedAt + t.pausedTotal + (t.durationMs ?? 0);
}

export function pause(t: TimerState, now: number): TimerState {
  return t.pausedAt === null ? { ...t, pausedAt: now } : t;
}

export function resume(t: TimerState, now: number): TimerState {
  if (t.pausedAt === null) return t;
  return { ...t, pausedAt: null, pausedTotal: t.pausedTotal + (now - t.pausedAt) };
}

export function addTime(t: TimerState, ms: number): TimerState {
  if (t.durationMs === null) return t;
  return { ...t, durationMs: t.durationMs + ms };
}

/** Secondes affichées : arrondi supérieur, pour que « 1 » reste affiché jusqu'au zéro. */
export function displaySeconds(ms: number): number {
  return Math.ceil(ms / 1000);
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
