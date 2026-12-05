import { getExercise } from '../data/exercises';
import type {
  Discomfort,
  Exercise,
  Feeling,
  NextDay,
  Prescription,
  ProgressState,
  SessionRecord,
} from '../types';

/**
 * Moteur de progression.
 *
 * Chaque exercice possède une « échelle » de prescriptions. Deux marches consécutives
 * ne diffèrent que par UNE variable (répétitions, durée, résistance de l'élastique ou
 * temps de maintien) : il est donc structurellement impossible d'augmenter deux
 * variables à la fois. Une progression ou une régression déplace d'une seule marche.
 */

export const PROGRESSION_VARIABLES = ['reps', 'duration', 'band', 'hold'] as const;
export type ProgressionVariable = (typeof PROGRESSION_VARIABLES)[number];

/** Semaine globale (0 = première) à partir de laquelle la progression est permise. */
export const PROGRESSION_START_WEEK = 2;
export const EASY_SESSIONS_TO_PROGRESS = 2;

const ladderCache = new Map<string, Prescription[]>();

export function buildLadder(ex: Exercise): Prescription[] {
  const cached = ladderCache.get(ex.id);
  if (cached) return cached;
  const d = ex.defaults;
  const hold = d.hold ?? 0;
  const steps: Prescription[] = [];

  if (ex.category !== 'strength') {
    steps.push({ duration: d.duration?.[0], reps: d.reps?.[0], hold, band: 0 });
  } else if (ex.mode === 'reps' && d.reps) {
    const [lo, hi] = d.reps;
    // Bas de fourchette, puis une répétition à la fois jusqu'au haut de fourchette.
    for (let r = lo; r <= hi; r++) steps.push({ reps: r, hold, band: 0 });
    // Semaines 3 et 4 : « ajouter quelques répétitions ».
    steps.push({ reps: hi + 2, hold, band: 0 });
  } else if (ex.mode === 'time' && d.duration) {
    const [lo, hi] = d.duration;
    for (let t = lo; t <= hi; t += 5) steps.push({ duration: t, hold, band: 0 });
    if (steps[steps.length - 1].duration !== hi) steps.push({ duration: hi, hold, band: 0 });
    // Maintien plus long.
    steps.push({ duration: hi + 5, hold, band: 0 });
    steps.push({ duration: hi + 10, hold, band: 0 });
  }

  // Ensuite : une seule variable à la fois.
  const last = () => steps[steps.length - 1];
  if (ex.category === 'strength' && ex.usesBand) {
    steps.push({ ...last(), band: 1 });
    steps.push({ ...last(), band: 2 });
  }
  if (ex.category === 'strength' && hold > 0) {
    steps.push({ ...last(), hold: hold + 1 });
  }
  ladderCache.set(ex.id, steps);
  return steps;
}

export function maxStep(ex: Exercise): number {
  return buildLadder(ex).length - 1;
}

export function prescriptionFor(ex: Exercise, step: number): Prescription {
  const ladder = buildLadder(ex);
  return ladder[Math.max(0, Math.min(step, ladder.length - 1))];
}

export function changedVariables(a: Prescription, b: Prescription): ProgressionVariable[] {
  return PROGRESSION_VARIABLES.filter((k) => (a[k] ?? 0) !== (b[k] ?? 0));
}

export function bandLabel(ex: Exercise, band: number): string | null {
  if (!ex.usesBand) return null;
  const startsWithBand = ex.equipment.includes('elastique');
  const labels = startsWithBand
    ? ['élastique léger', 'élastique moyen', 'élastique fort']
    : ['sans élastique', 'élastique léger', 'élastique moyen'];
  return labels[Math.min(band, labels.length - 1)];
}

export function describePrescription(ex: Exercise, p: Prescription, sets?: number): string {
  const parts: string[] = [];
  const perSide = ex.side !== 'bilateral';
  const s = sets ?? ex.defaults.sets;
  if (ex.mode === 'reps' && p.reps) {
    const unit = ex.unitLabel ?? (perSide ? 'par côté' : 'répétitions');
    parts.push(s > 1 ? `${s} × ${p.reps} ${unit}` : `${p.reps} ${unit}`);
  } else if (p.duration) {
    const dur = p.duration >= 60 ? `${Math.round(p.duration / 60)} min` : `${p.duration} s`;
    parts.push(s > 1 ? `${s} × ${dur}${perSide ? ' par côté' : ''}` : `${dur}${perSide ? ' par côté' : ''}`);
  }
  if (p.hold > 0 && ex.mode === 'reps') parts.push(`maintien ${p.hold} s`);
  const band = bandLabel(ex, p.band);
  if (band) parts.push(band);
  return parts.join(' · ');
}

export function emptyProgress(): ProgressState {
  return { exercises: {}, changes: [] };
}

function entry(state: ProgressState, id: string) {
  return state.exercises[id] ?? { step: 0, easyStreak: 0 };
}

export function currentStep(state: ProgressState, id: string): number {
  return entry(state, id).step;
}

function moveStep(
  state: ProgressState,
  id: string,
  delta: 1 | -1,
  date: string,
): ProgressState {
  const ex = getExercise(id);
  const e = entry(state, id);
  const to = Math.max(0, Math.min(maxStep(ex), e.step + delta));
  if (to === e.step) {
    return { ...state, exercises: { ...state.exercises, [id]: { ...e, easyStreak: 0 } } };
  }
  return {
    ...state,
    exercises: { ...state.exercises, [id]: { step: to, easyStreak: 0 } },
    changes: [
      ...state.changes,
      { date, exerciseId: id, from: e.step, to, reason: delta > 0 ? 'progression' : 'regression' },
    ],
  };
}

export function regress(state: ProgressState, id: string, date: string): ProgressState {
  return moveStep(state, id, -1, date);
}

export interface FeedbackResult {
  state: ProgressState;
  regressed: string[];
  candidates: string[];
}

/**
 * Ressenti en fin de séance.
 * - douleur : l'exercice concerné régresse d'une marche (tous les exercices de la séance
 *   si aucun n'est précisé) ;
 * - facile sans gêne : la série de séances faciles augmente ; à 2, l'exercice devient
 *   candidat à la progression, appliquée seulement si le lendemain se passe bien ;
 * - difficile ou gêne légère : la série repart de zéro ;
 * - adapté : rien ne change.
 */
export function applySessionFeedback(
  state: ProgressState,
  record: SessionRecord,
  feeling: Feeling,
  discomfort: Discomfort,
  painful: string[],
): FeedbackResult {
  let next: ProgressState = { ...state, exercises: { ...state.exercises } };
  const done = record.exercises
    .filter((e) => !e.skipped && getExercise(e.id).category === 'strength')
    .map((e) => e.id);
  const flagged = new Set([
    ...painful,
    ...record.exercises.filter((e) => e.painful).map((e) => e.id),
  ]);
  if (discomfort === 'douleur' && flagged.size === 0) done.forEach((id) => flagged.add(id));

  const regressed: string[] = [];
  const candidates: string[] = [];
  const canProgress = record.weekIndex >= PROGRESSION_START_WEEK;

  for (const id of flagged) {
    next = regress(next, id, record.date);
    regressed.push(id);
  }
  for (const id of done) {
    if (flagged.has(id)) continue;
    const e = entry(next, id);
    let streak = e.easyStreak;
    if (feeling === 'facile' && discomfort === 'aucune') streak += 1;
    else if (feeling === 'difficile' || discomfort !== 'aucune') streak = 0;
    next.exercises[id] = { ...e, easyStreak: streak };
    if (canProgress && streak >= EASY_SESSIONS_TO_PROGRESS && e.step < maxStep(getExercise(id))) {
      candidates.push(id);
    }
  }
  next.pending = candidates.length
    ? { recordId: record.id, date: record.date, candidates }
    : undefined;
  return { state: next, regressed, candidates };
}

/**
 * Réponse du lendemain. Si tout est bien toléré, les candidats montent d'UNE marche.
 * Une douleur annule la progression et fait régresser les exercices désignés.
 */
export function applyNextDay(
  state: ProgressState,
  answer: NextDay,
  date: string,
  painful: string[] = [],
): { state: ProgressState; progressed: string[]; regressed: string[] } {
  const pending = state.pending;
  let next: ProgressState = { ...state, pending: undefined };
  const progressed: string[] = [];
  const regressed: string[] = [];
  if (answer === 'douleur') {
    for (const id of painful) {
      next = regress(next, id, date);
      regressed.push(id);
    }
    for (const id of pending?.candidates ?? []) {
      const e = entry(next, id);
      next.exercises = { ...next.exercises, [id]: { ...e, easyStreak: 0 } };
    }
    return { state: next, progressed, regressed };
  }
  for (const id of pending?.candidates ?? []) {
    next = moveStep(next, id, 1, date);
    progressed.push(id);
  }
  return { state: next, progressed, regressed };
}
