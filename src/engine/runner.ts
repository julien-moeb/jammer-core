import type { RunStep } from './plan';
import * as T from './timer';

/**
 * Déroulé d'une séance : machine à états pure, pilotée par des horodatages.
 * L'interface appelle tick(now) à chaque image ; le moteur renvoie des événements
 * (bips, fins de phase, métronome) que l'interface traduit en sons et en voix.
 */

export type RunnerEvent =
  | { type: 'step'; index: number; step: RunStep }
  | { type: 'beep'; remaining: number }
  | { type: 'end'; kind: RunStep['kind'] }
  | { type: 'metronome'; count: number }
  | { type: 'finished' };

export class SessionRunner {
  steps: RunStep[];
  index = 0;
  timer: T.TimerState;
  finished = false;
  started = false;
  private lastBeep = Infinity;
  private lastTick = 0;
  private sessionStart = 0;
  private sessionPaused = 0;
  private pausedAt: number | null = null;

  constructor(steps: RunStep[]) {
    this.steps = steps;
    this.timer = T.createTimer(steps[0]?.durationMs ?? null, 0);
  }

  get current(): RunStep {
    return this.steps[this.index];
  }

  get paused(): boolean {
    return this.pausedAt !== null;
  }

  start(now: number): RunnerEvent[] {
    this.started = true;
    this.sessionStart = now;
    return this.enter(0, now);
  }

  private enter(index: number, startAt: number): RunnerEvent[] {
    this.index = index;
    this.timer = T.createTimer(this.steps[index].durationMs, startAt);
    if (this.pausedAt !== null) this.timer = T.pause(this.timer, this.pausedAt);
    this.lastBeep = Infinity;
    this.lastTick = 0;
    return [{ type: 'step', index, step: this.steps[index] }];
  }

  private finish(): RunnerEvent[] {
    this.finished = true;
    return [{ type: 'finished' }];
  }

  tick(now: number): RunnerEvent[] {
    if (!this.started || this.finished || this.paused) return [];
    const events: RunnerEvent[] = [];
    const step = this.current;

    if (step.durationMs === null) {
      // Série en répétitions : métronome facultatif, fin à la demande.
      if (step.repIntervalMs) {
        const count = Math.floor(T.elapsed(this.timer, now) / step.repIntervalMs);
        if (count > this.lastTick) {
          this.lastTick = count;
          events.push({ type: 'metronome', count });
        }
      }
      return events;
    }

    // Phase minutée. Si la page a été ralentie, on rattrape les phases écoulées
    // sans rejouer leurs bips, en enchaînant à partir de l'heure de fin théorique.
    let guard = 0;
    while (!this.finished && this.current.durationMs !== null && T.isDone(this.timer, now) && guard++ < 500) {
      const endAt = T.endTime(this.timer);
      const kind = this.current.kind;
      if (this.index >= this.steps.length - 1) {
        events.push({ type: 'end', kind }, ...this.finish());
        return events;
      }
      events.length = 0;
      events.push({ type: 'end', kind }, ...this.enter(this.index + 1, endAt));
    }
    if (!this.finished && this.current.durationMs !== null) {
      const sec = T.displaySeconds(T.remaining(this.timer, now));
      if (sec <= 3 && sec >= 1 && sec < this.lastBeep && this.current.durationMs >= 4000) {
        this.lastBeep = sec;
        events.push({ type: 'beep', remaining: sec });
      }
    }
    return events;
  }

  /** « Série terminée » pour une série en répétitions. */
  completeSet(now: number): RunnerEvent[] {
    return this.next(now);
  }

  next(now: number): RunnerEvent[] {
    if (this.finished) return [];
    const kind = this.current.kind;
    if (this.index >= this.steps.length - 1) return [{ type: 'end', kind }, ...this.finish()];
    return [{ type: 'end', kind }, ...this.enter(this.index + 1, now)];
  }

  /** Revenir : au début de la phase, ou à la phase précédente si elle vient de commencer. */
  prev(now: number): RunnerEvent[] {
    if (this.finished) return [];
    const target = T.elapsed(this.timer, now) < 2000 && this.index > 0 ? this.index - 1 : this.index;
    return this.enter(target, now);
  }

  togglePause(now: number) {
    if (this.pausedAt === null) {
      this.pausedAt = now;
      this.timer = T.pause(this.timer, now);
    } else {
      this.sessionPaused += now - this.pausedAt;
      this.pausedAt = null;
      this.timer = T.resume(this.timer, now);
    }
  }

  addTime(ms: number) {
    this.timer = T.addTime(this.timer, ms);
    if (this.current.durationMs !== null) this.lastBeep = Infinity;
  }

  /** Passer directement à l'exercice suivant (bouton « Gêne »). */
  skipExercise(now: number): RunnerEvent[] {
    const ex = this.current.exIndex;
    const nextIdx = this.steps.findIndex((s, i) => i > this.index && s.exIndex > ex && s.kind === 'prepare');
    if (nextIdx === -1) return this.finish();
    return this.enter(nextIdx, now);
  }

  /** Remplace les étapes (variante plus facile) et reprend à l'index donné. */
  replaceSteps(steps: RunStep[], index: number, now: number): RunnerEvent[] {
    this.steps = steps;
    this.finished = false;
    return this.enter(index, now);
  }

  remainingMs(now: number): number {
    if (this.finished) return 0;
    return T.remaining(this.timer, now);
  }

  elapsedInStep(now: number): number {
    return T.elapsed(this.timer, now);
  }

  /** Temps actif écoulé depuis le début de la séance (pauses exclues). */
  sessionElapsed(now: number): number {
    const ref = this.pausedAt ?? now;
    return Math.max(0, ref - this.sessionStart - this.sessionPaused);
  }

  /** Estimation du temps total recalculée en direct : écoulé + reste de la phase + phases suivantes. */
  estimatedTotalMs(now: number): number {
    const step = this.current;
    const inStep = T.elapsed(this.timer, now);
    const currentLeft = step.durationMs === null
      ? Math.max(0, step.estimateMs - inStep)
      : T.remaining(this.timer, now);
    const after = this.steps.slice(this.index + 1).reduce((s, x) => s + x.estimateMs, 0);
    return this.sessionElapsed(now) + currentLeft + after;
  }
}
