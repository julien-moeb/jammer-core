import { getExercise } from '../data/exercises';
import type { Exercise, PlannedExercise, ProgressState, Settings } from '../types';
import { currentStep, prescriptionFor, PROGRESSION_START_WEEK } from './progression';
import type { WeekSession } from './rotation';

/**
 * Moteur de séance : transforme la séance de la semaine en liste d'étapes minutées.
 */

export type StepKind = 'prepare' | 'work' | 'rest' | 'switch';

export interface RunStep {
  kind: StepKind;
  exIndex: number;
  set: number;
  totalSets: number;
  side: 'droit' | 'gauche' | null;
  /** Durée en ms ; null pour une série en répétitions (terminée par « Série terminée »). */
  durationMs: number | null;
  /** Estimation de durée (ms), utilisée pour le temps total. */
  estimateMs: number;
  reps?: number;
  /** Intervalle du métronome (ms) pour les séries en répétitions. */
  repIntervalMs?: number;
}

export const SWITCH_SEC = 5;
/** Installation, matériel, changement de position : compté dans l'estimation (« transitions comprises »). */
export const TRANSITION_SEC = 30;

export function planSession(
  ws: WeekSession,
  progress: ProgressState,
  weekIndex: number,
  settings: Pick<Settings, 'restSec'>,
): PlannedExercise[] {
  const ids = [ws.warmup, ...ws.strength.map((s) => s.exerciseId), ws.cooldown];
  return ids.map((id, i) => {
    const exercise = getExercise(id);
    // Semaines 1 et 2 : bas des fourchettes, quelle que soit la progression enregistrée.
    const step = weekIndex < PROGRESSION_START_WEEK ? 0 : currentStep(progress, id);
    const slot = i > 0 && i <= ws.strength.length ? ws.strength[i - 1] : undefined;
    return {
      exercise,
      sets: exercise.defaults.sets,
      prescription: prescriptionFor(exercise, step),
      rest: exercise.defaults.rest ?? settings.restSec,
      step,
      rotated: slot?.rotated,
      replaces: slot?.rotated ? slot.baseId : undefined,
    };
  });
}

export function repIntervalMs(ex: Exercise, secondsPerRep: number, hold: number): number {
  const tempo = ex.unitLabel ? Math.max(1.5, secondsPerRep / 2) : secondsPerRep;
  return Math.round((tempo + hold) * 1000);
}

export function buildSteps(
  plan: PlannedExercise[],
  settings: Pick<Settings, 'prepareSec' | 'secondsPerRep'>,
): RunStep[] {
  const steps: RunStep[] = [];
  plan.forEach((p, exIndex) => {
    const ex = p.exercise;
    const prepMs = settings.prepareSec * 1000;
    steps.push({
      kind: 'prepare', exIndex, set: 1, totalSets: p.sets, side: null,
      durationMs: prepMs, estimateMs: prepMs + TRANSITION_SEC * 1000,
    });
    const sides: ('droit' | 'gauche' | null)[] = ex.side === 'perSide' ? ['droit', 'gauche'] : [null];
    for (let set = 1; set <= p.sets; set++) {
      sides.forEach((side, si) => {
        if (si > 0) {
          steps.push({
            kind: 'switch', exIndex, set, totalSets: p.sets, side,
            durationMs: SWITCH_SEC * 1000, estimateMs: SWITCH_SEC * 1000,
          });
        }
        if (ex.mode === 'time') {
          const ms = (p.prescription.duration ?? 30) * 1000;
          steps.push({ kind: 'work', exIndex, set, totalSets: p.sets, side, durationMs: ms, estimateMs: ms });
        } else {
          const reps = p.prescription.reps ?? 8;
          const interval = repIntervalMs(ex, settings.secondsPerRep, p.prescription.hold);
          const count = ex.side === 'alternate' ? reps * 2 : reps;
          steps.push({
            kind: 'work', exIndex, set, totalSets: p.sets, side,
            durationMs: null, estimateMs: count * interval, reps, repIntervalMs: interval,
          });
        }
      });
      const lastOfSession = exIndex === plan.length - 1 && set === p.sets;
      if (!lastOfSession) {
        const ms = p.rest * 1000;
        steps.push({ kind: 'rest', exIndex, set, totalSets: p.sets, side: null, durationMs: ms, estimateMs: ms });
      }
    }
  });
  return steps;
}

export function estimateTotalMs(steps: RunStep[]): number {
  return steps.reduce((sum, s) => sum + s.estimateMs, 0);
}

export function equipmentFor(plan: PlannedExercise[]): string[] {
  const set = new Set<string>();
  plan.forEach((p) => p.exercise.equipment.forEach((e) => set.add(e)));
  return [...set];
}

export const EQUIPMENT_LABELS: Record<string, string> = {
  tapis: 'Tapis',
  elastique: 'Élastique',
  ballon: 'Ballon',
  chaise: 'Chaise',
  support: 'Support (mur, dossier)',
  baton: 'Bâton (manche à balai)',
  coussin: 'Coussin',
};
