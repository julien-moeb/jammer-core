import { describe, expect, it } from 'vitest';
import * as T from '../src/engine/timer';
import { SessionRunner } from '../src/engine/runner';
import type { RunStep } from '../src/engine/plan';

const step = (kind: RunStep['kind'], sec: number | null, extra: Partial<RunStep> = {}): RunStep => ({
  kind, exIndex: 0, set: 1, totalSets: 1, side: null,
  durationMs: sec === null ? null : sec * 1000,
  estimateMs: (sec ?? 30) * 1000,
  ...extra,
});

describe('minuteur basé sur les horodatages', () => {
  it('calcule le temps restant à partir de l’heure, sans compteur', () => {
    const t = T.createTimer(30_000, 1000);
    expect(T.remaining(t, 1000)).toBe(30_000);
    expect(T.remaining(t, 11_000)).toBe(20_000);
    // Même si la page n'a reçu aucun « tick » pendant 25 s, la valeur est juste.
    expect(T.remaining(t, 26_000)).toBe(5_000);
    expect(T.isDone(t, 31_000)).toBe(true);
    expect(T.remaining(t, 99_000)).toBe(0);
  });

  it('gère la pause et la reprise', () => {
    let t = T.createTimer(10_000, 0);
    t = T.pause(t, 4_000);
    expect(T.remaining(t, 9_000)).toBe(6_000); // figé pendant la pause
    t = T.resume(t, 9_000);
    expect(T.remaining(t, 10_000)).toBe(5_000);
    expect(T.endTime(t)).toBe(15_000);
  });

  it('ajoute 10 secondes', () => {
    const t = T.addTime(T.createTimer(5_000, 0), 10_000);
    expect(T.remaining(t, 1_000)).toBe(14_000);
  });

  it('formate l’affichage', () => {
    expect(T.displaySeconds(2_001)).toBe(3);
    expect(T.displaySeconds(3_000)).toBe(3);
    expect(T.formatClock(75)).toBe('1:15');
  });
});

describe('déroulé de séance', () => {
  it('émet les bips des 3 dernières secondes une seule fois chacun', () => {
    const r = new SessionRunner([step('work', 10), step('rest', 30)]);
    r.start(0);
    const beeps: number[] = [];
    for (let now = 0; now < 10_000; now += 16) {
      r.tick(now).forEach((e) => e.type === 'beep' && beeps.push(e.remaining));
    }
    expect(beeps).toEqual([3, 2, 1]);
  });

  it('enchaîne les phases à partir de l’heure de fin théorique (aucune dérive)', () => {
    const r = new SessionRunner([step('prepare', 5), step('work', 20), step('rest', 30)]);
    r.start(0);
    // La page est gelée 12 s (écran verrouillé), puis reprend.
    const events = r.tick(12_000);
    expect(r.index).toBe(1);
    expect(events.some((e) => e.type === 'step')).toBe(true);
    // La phase de travail a commencé à 5 s, pas à 12 s.
    expect(r.remainingMs(12_000)).toBe(13_000);
  });

  it('rattrape plusieurs phases écoulées sans rejouer leurs bips', () => {
    const r = new SessionRunner([step('work', 5), step('rest', 5), step('work', 30)]);
    r.start(0);
    const events = r.tick(12_000);
    expect(r.index).toBe(2);
    expect(events.filter((e) => e.type === 'beep')).toHaveLength(0);
    expect(r.remainingMs(12_000)).toBe(28_000);
  });

  it('attend « Série terminée » pour une série en répétitions et fait battre le métronome', () => {
    const r = new SessionRunner([step('work', null, { reps: 8, repIntervalMs: 3000 }), step('rest', 30)]);
    r.start(0);
    const ticks: number[] = [];
    for (let now = 0; now <= 60_000; now += 100) {
      r.tick(now).forEach((e) => e.type === 'metronome' && ticks.push(e.count));
    }
    expect(r.index).toBe(0); // pas de passage automatique
    expect(ticks.slice(0, 3)).toEqual([1, 2, 3]);
    r.completeSet(60_000);
    expect(r.index).toBe(1);
  });

  it('pause, reprise, passer, revenir et +10 s', () => {
    const r = new SessionRunner([step('work', 20), step('rest', 30), step('work', 20)]);
    r.start(0);
    r.togglePause(5_000);
    r.tick(50_000);
    expect(r.index).toBe(0);
    expect(r.remainingMs(50_000)).toBe(15_000);
    r.togglePause(50_000);
    r.addTime(10_000);
    expect(r.remainingMs(50_000)).toBe(25_000);
    r.next(51_000);
    expect(r.index).toBe(1);
    r.prev(51_500); // moins de 2 s : retour à la phase précédente
    expect(r.index).toBe(0);
    expect(r.sessionElapsed(51_500)).toBe(6_500);
  });

  it('signale la fin de séance', () => {
    const r = new SessionRunner([step('work', 5)]);
    r.start(0);
    const ev = r.tick(6_000);
    expect(ev.some((e) => e.type === 'finished')).toBe(true);
    expect(r.finished).toBe(true);
  });
});
