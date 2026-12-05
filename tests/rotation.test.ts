import { describe, expect, it } from 'vitest';
import { SESSIONS } from '../src/data/sessions';
import { EXERCISE_BY_ID } from '../src/data/exercises';
import { generateSession, signature, type EquipmentMap } from '../src/engine/rotation';
import {
  applyNextDay,
  applySessionFeedback,
  buildLadder,
  changedVariables,
  emptyProgress,
  prescriptionFor,
} from '../src/engine/progression';
import { buildSteps, estimateTotalMs, planSession } from '../src/engine/plan';
import { validateDays, validateMove } from '../src/engine/schedule';
import type { ProgressState, SessionId, SessionRecord } from '../src/types';

const ALL: EquipmentMap = { tapis: true, elastique: true, ballon: true, chaise: true, support: true, baton: true, coussin: true };
const DEFAULT: EquipmentMap = { ...ALL, ballon: false, coussin: false };
const MINIMAL: EquipmentMap = { tapis: true, elastique: false, ballon: false, chaise: true, support: true, baton: false, coussin: false };
const IDS: SessionId[] = ['A', 'B', 'C'];
const ANCHORS = ['dead-bug', 'bird-dog', 'planche-laterale-genoux', 'pont-fessier', 'clamshell', 'pallof-press'];

function sequence(s: SessionId, eq: EquipmentMap, cycles = 6) {
  const out = [];
  for (let c = 0; c < cycles; c++) for (let w = 1; w <= 4; w++) out.push(generateSession(s, c, w, eq));
  return out;
}

describe('générateur de rotation', () => {
  it('semaine 1 = exercices du document', () => {
    for (const s of IDS) {
      const ws = generateSession(s, 0, 1, DEFAULT);
      expect(ws.strength.map((x) => x.exerciseId)).toEqual(SESSIONS[s].slots.map((slot) => slot[0]));
    }
  });

  for (const [label, eq] of [['matériel par défaut', DEFAULT], ['tout le matériel', ALL], ['matériel minimal', MINIMAL]] as const) {
    it(`aucune semaine identique à la précédente (${label})`, () => {
      for (const s of IDS) {
        const seq = sequence(s, eq);
        for (let i = 1; i < seq.length; i++) {
          expect(signature(seq[i]), `${s} semaine ${i}`).not.toBe(signature(seq[i - 1]));
        }
      }
    });
  }

  it('remplace 1 à 2 exercices de renforcement en semaines 2 à 4, de façon déterministe', () => {
    for (const s of IDS) {
      for (let c = 0; c < 4; c++) {
        for (let w = 2; w <= 4; w++) {
          const ws = generateSession(s, c, w, DEFAULT);
          const n = ws.strength.filter((x) => x.rotated).length;
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThanOrEqual(2);
          expect(generateSession(s, c, w, { ...DEFAULT })).toEqual(ws);
        }
      }
    }
  });

  it('les exercices d’ancrage reviennent au moins une semaine sur deux', () => {
    for (const s of IDS) {
      const seq = sequence(s, DEFAULT);
      for (const anchor of ANCHORS) {
        const present = seq.map((ws) => ws.strength.some((x) => x.exerciseId === anchor));
        if (!present.some(Boolean)) continue;
        for (let i = 1; i < present.length; i++) {
          expect(present[i] || present[i - 1], `${anchor} absent deux semaines de suite`).toBe(true);
        }
      }
    }
  });

  it('respecte le niveau : niveau 1 en semaines 1 et 2 du premier cycle, pas de niveau 3 au premier cycle', () => {
    for (const s of IDS) {
      for (let w = 1; w <= 2; w++) {
        generateSession(s, 0, w, DEFAULT).strength
          .filter((x) => x.rotated)
          .forEach((x) => expect(EXERCISE_BY_ID[x.exerciseId].level).toBe(1));
      }
      for (let w = 3; w <= 4; w++) {
        generateSession(s, 0, w, DEFAULT).strength.forEach((x) =>
          expect(EXERCISE_BY_ID[x.exerciseId].level).toBeLessThanOrEqual(2));
      }
    }
  });

  it('écarte les variantes dont le matériel manque', () => {
    for (const s of IDS) {
      for (const ws of sequence(s, MINIMAL)) {
        ws.strength.filter((x) => x.rotated).forEach((x) =>
          EXERCISE_BY_ID[x.exerciseId].equipment.forEach((e) => expect(MINIMAL[e]).toBe(true)));
      }
    }
  });
});

describe('progression', () => {
  it('une seule variable change entre deux marches, pour chaque exercice', () => {
    for (const ex of Object.values(EXERCISE_BY_ID)) {
      const ladder = buildLadder(ex);
      for (let i = 1; i < ladder.length; i++) {
        expect(changedVariables(ladder[i - 1], ladder[i]), `${ex.id} marche ${i}`).toHaveLength(1);
      }
    }
  });

  it('commence en bas des fourchettes', () => {
    expect(prescriptionFor(EXERCISE_BY_ID['dead-bug'], 0).reps).toBe(6);
    expect(prescriptionFor(EXERCISE_BY_ID['planche-laterale-genoux'], 0).duration).toBe(15);
    expect(prescriptionFor(EXERCISE_BY_ID['equilibre-une-jambe'], 0).duration).toBe(20);
  });

  const record = (weekIndex: number, n: number): SessionRecord => ({
    id: `r${n}`, date: `2027-01-${String(n + 10).padStart(2, '0')}`, sessionId: 'A', weekIndex,
    cycle: 0, weekInCycle: weekIndex + 1, durationSec: 1200,
    exercises: ['dead-bug', 'bird-dog', 'planche-laterale-genoux', 'pont-fessier'].map((id) => ({ id, step: 0, completedSets: 2 })),
  });

  it('deux séances faciles sans gêne puis un lendemain sans douleur font monter d’UNE marche, une variable à la fois', () => {
    let state: ProgressState = emptyProgress();
    state = applySessionFeedback(state, record(2, 1), 'facile', 'aucune', []).state;
    expect(state.pending).toBeUndefined();
    const res = applySessionFeedback(state, record(2, 2), 'facile', 'aucune', []);
    expect(res.candidates).toHaveLength(4);
    const before = { ...res.state.exercises };
    const after = applyNextDay(res.state, 'bien', '2027-01-13');
    for (const id of res.candidates) {
      const ex = EXERCISE_BY_ID[id];
      expect(after.state.exercises[id].step).toBe(before[id].step + 1);
      const diff = changedVariables(prescriptionFor(ex, before[id].step), prescriptionFor(ex, after.state.exercises[id].step));
      expect(diff).toHaveLength(1);
    }
  });

  it('ne progresse pas en semaines 1 et 2', () => {
    let state = emptyProgress();
    state = applySessionFeedback(state, record(0, 1), 'facile', 'aucune', []).state;
    const res = applySessionFeedback(state, record(1, 2), 'facile', 'aucune', []);
    expect(res.candidates).toHaveLength(0);
  });

  it('une douleur fait régresser l’exercice concerné et annule la progression du lendemain', () => {
    let state: ProgressState = { exercises: { 'pont-fessier': { step: 2, easyStreak: 1 } }, changes: [] };
    const res = applySessionFeedback(state, record(3, 1), 'adapte', 'douleur', ['pont-fessier']);
    expect(res.regressed).toEqual(['pont-fessier']);
    expect(res.state.exercises['pont-fessier'].step).toBe(1);
    state = { ...res.state, pending: { recordId: 'x', date: '2027-01-11', candidates: ['dead-bug'] } };
    const next = applyNextDay(state, 'douleur', '2027-01-12');
    expect(next.progressed).toHaveLength(0);
    expect(next.state.exercises['dead-bug']?.step ?? 0).toBe(0);
  });
});

describe('séance et calendrier', () => {
  it('la durée estimée reste proche de 20 minutes', () => {
    for (const s of IDS) {
      for (let w = 1; w <= 4; w++) {
        const ws = generateSession(s, 0, w, DEFAULT);
        const plan = planSession(ws, emptyProgress(), w - 1, { restSec: 30 });
        const min = estimateTotalMs(buildSteps(plan, { prepareSec: 5, secondsPerRep: 3 })) / 60000;
        expect(min, `${s} semaine ${w} : ${min.toFixed(1)} min`).toBeGreaterThan(17);
        expect(min).toBeLessThan(23);
      }
    }
  });

  it('impose un jour de récupération', () => {
    expect(validateDays([1, 3, 5])).toBeNull();
    expect(validateDays([1, 2, 5])).not.toBeNull();
    expect(validateDays([0, 1, 4])).not.toBeNull(); // dimanche puis lundi
    const settings = { days: [1, 3, 5], programStart: '2027-01-04', moves: {} };
    expect(validateMove(0, 'B', '2027-01-07', settings)).not.toBeNull(); // jeudi, collé à vendredi
    expect(validateMove(0, 'C', '2027-01-09', settings)).toBeNull(); // samedi
  });
});
