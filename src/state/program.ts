import { buildSteps, estimateTotalMs, planSession } from '../engine/plan';
import { generateSession } from '../engine/rotation';
import { cycleInfo } from '../engine/schedule';
import type { ProgressState, SessionId, Settings } from '../types';

export function sessionFor(sessionId: SessionId, weekIndex: number, settings: Settings, progress: ProgressState) {
  const { cycle, weekInCycle } = cycleInfo(weekIndex);
  const ws = generateSession(sessionId, cycle, weekInCycle, settings.equipment);
  const plan = planSession(ws, progress, weekIndex, settings);
  const steps = buildSteps(plan, settings);
  return { ws, plan, steps, estimateMs: estimateTotalMs(steps), cycle, weekInCycle };
}

export function minutes(ms: number): number {
  return Math.round(ms / 60000);
}
