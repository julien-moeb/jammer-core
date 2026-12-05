import { getExercise } from '../data/exercises';
import { COOLDOWN_POOL, SESSIONS } from '../data/sessions';
import type { Equipment, Level, SessionId } from '../types';

/**
 * Générateur de rotation hebdomadaire (cycle de 4 semaines).
 *
 * Règles :
 * - semaine 1 : exercices du document ;
 * - semaines 2, 3 et 4 : 2, 2 puis 1 exercice(s) de renforcement remplacé(s) par une variante,
 *   de façon déterministe (même cycle + même semaine = même séance) ;
 * - un emplacement remplacé une semaine ne l'est pas la semaine suivante : les exercices
 *   d'ancrage reviennent donc au moins une semaine sur deux ;
 * - le niveau autorisé suit la progression du document : niveau 1 en semaines 1 et 2
 *   du premier cycle, niveau 2 ensuite, niveau 3 à partir du deuxième cycle ;
 * - le matériel indisponible écarte les variantes qui en ont besoin.
 */

export type EquipmentMap = Record<Equipment, boolean>;

export interface SlotChoice {
  slot: number;
  exerciseId: string;
  baseId: string;
  rotated: boolean;
}

export interface WeekSession {
  sessionId: SessionId;
  cycle: number;
  week: number;
  warmup: string;
  strength: SlotChoice[];
  cooldown: string;
}

const REPLACEMENTS_PER_WEEK: Record<number, number> = { 2: 2, 3: 2, 4: 1 };

export function maxLevelFor(cycle: number, week: number): Level {
  if (cycle > 0) return 3;
  return week <= 2 ? 1 : 2;
}

export function hasEquipment(id: string, equipment: EquipmentMap): boolean {
  return getExercise(id).equipment.every((e) => equipment[e]);
}

function isEligible(id: string, equipment: EquipmentMap, maxLevel: number): boolean {
  return getExercise(id).level <= maxLevel && hasEquipment(id, equipment);
}

/** Exercice de base d'un emplacement, remplacé si le matériel manque. */
function baseFor(slot: string[], equipment: EquipmentMap): string {
  if (hasEquipment(slot[0], equipment)) return slot[0];
  const alt = slot.slice(1).find((id) => isEligible(id, equipment, 2));
  return alt ?? slot[0];
}

function variantsFor(slot: string[], base: string, equipment: EquipmentMap, maxLevel: number) {
  return slot.filter((id) => id !== base && id !== slot[0] && isEligible(id, equipment, maxLevel));
}

export function signature(ws: WeekSession): string {
  return [ws.warmup, ...ws.strength.map((s) => s.exerciseId), ws.cooldown].join('|');
}

const cache = new Map<string, WeekSession>();

export function generateSession(
  sessionId: SessionId,
  cycle: number,
  week: number,
  equipment: EquipmentMap,
): WeekSession {
  const key = `${sessionId}:${cycle}:${week}:${JSON.stringify(equipment)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const tpl = SESSIONS[sessionId];
  const bases = tpl.slots.map((slot) => baseFor(slot, equipment));
  const baseChoices: SlotChoice[] = bases.map((id, i) => ({
    slot: i,
    exerciseId: id,
    baseId: id,
    rotated: false,
  }));

  let result: WeekSession;
  if (week <= 1) {
    result = { sessionId, cycle, week: 1, warmup: tpl.warmup, strength: baseChoices, cooldown: tpl.cooldown };
  } else {
    const prev = generateSession(sessionId, cycle, week - 1, equipment);
    const prevRotated = new Set(prev.strength.filter((s) => s.rotated).map((s) => s.slot));
    const k = REPLACEMENTS_PER_WEEK[week] ?? 1;

    let strength = baseChoices;
    // On relâche le niveau seulement si aucune variante n'est possible (matériel limité).
    for (let maxLevel = maxLevelFor(cycle, week); maxLevel <= 3; maxLevel++) {
      const replaceable = tpl.slots
        .map((slot, i) => ({ i, variants: variantsFor(slot, bases[i], equipment, maxLevel) }))
        .filter((s) => s.variants.length > 0)
        // Ordre de rotation déterministe, décalé selon le cycle et la semaine.
        .sort((a, b) => ((a.i + cycle + week) % 4) - ((b.i + cycle + week) % 4));
      const fresh = replaceable.filter((s) => !prevRotated.has(s.i));
      const chosen = fresh.slice(0, k);
      if (chosen.length === 0) continue;
      strength = baseChoices.map((c) => {
        const pick = chosen.find((s) => s.i === c.slot);
        if (!pick) return c;
        const variant = pick.variants[(cycle + week) % pick.variants.length];
        return { ...c, exerciseId: variant, rotated: true };
      });
      break;
    }

    const cooldowns = COOLDOWN_POOL.filter((id) => hasEquipment(id, equipment));
    const cooldown = cooldowns.length
      ? cooldowns[(week - 2 + cycle) % cooldowns.length]
      : tpl.cooldown;

    result = { sessionId, cycle, week, warmup: tpl.warmup, strength, cooldown };
  }
  cache.set(key, result);
  return result;
}

/** Les trois séances d'une semaine. */
export function generateWeek(cycle: number, week: number, equipment: EquipmentMap) {
  return (['A', 'B', 'C'] as SessionId[]).map((s) => generateSession(s, cycle, week, equipment));
}
