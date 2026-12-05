import { useMemo, useState } from 'react';
import { Card, Icon, Pill, ScreenHeader } from '../components/ui';
import { EXERCISES, getExercise } from '../data/exercises';
import { SESSION_COLORS } from '../data/sessions';
import { currentStep, describePrescription, maxStep, prescriptionFor } from '../engine/progression';
import {
  addDays, computeToday, formatDay, monthName, scheduledDates, sessionsPerWeek, SUCCESS_THRESHOLD, toISODate, weekIndexOf, weekStreak,
} from '../engine/schedule';
import { formatClock } from '../engine/timer';
import { useToday } from '../state/hooks';
import { useStore } from '../state/store';
import type { SessionId } from '../types';

const FEELING_LABEL = { facile: 'Facile', adapte: 'Adapté', difficile: 'Difficile' } as const;
const DISCOMFORT_LABEL = { aucune: 'sans gêne', legere: 'gêne légère', douleur: 'douleur' } as const;

export function History() {
  const { history, progress, settings } = useStore();
  const today = useToday();
  const info = useMemo(() => computeToday(today, settings, history), [today, settings, history]);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  // Calendrier du mois (semaines commençant le lundi).
  const first = new Date(month.y, month.m, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(month.y, month.m + 1, 0).getDate();
  const firstIso = toISODate(first);
  const byDay = new Map<string, SessionId[]>();
  history.forEach((r) => {
    const d = r.date.slice(0, 10);
    byDay.set(d, [...(byDay.get(d) ?? []), r.sessionId]);
  });
  const planned = new Map<string, SessionId>();
  for (let i = 0; i < daysInMonth; i += 7) {
    const iso = addDays(firstIso, i);
    const w = weekIndexOf(iso, settings.programStart);
    const dates = scheduledDates(w, settings);
    (Object.entries(dates) as [SessionId, string][]).forEach(([s, d]) => planned.set(d, s));
  }
  // Dernière semaine du mois.
  {
    const w = weekIndexOf(addDays(firstIso, daysInMonth - 1), settings.programStart);
    (Object.entries(scheduledDates(w, settings)) as [SessionId, string][]).forEach(([s, d]) => planned.set(d, s));
  }

  const counts = sessionsPerWeek(history);
  const weeksElapsed = info.weekIndex + 1;
  const successWeeks = [...counts.values()].filter((c) => c >= SUCCESS_THRESHOLD).length;
  const last4 = history.filter((r) => r.weekIndex > info.weekIndex - 4).length;
  const regularity = weeksElapsed > 0 ? Math.round((successWeeks / weeksElapsed) * 100) : 0;
  const streak = weekStreak(history, info.weekIndex);

  const tracked = EXERCISES.filter(
    (e) => e.category === 'strength' && (e.anchor || progress.exercises[e.id] || history.some((r) => r.exercises.some((x) => x.id === e.id))),
  );

  return (
    <div className="fade-in px-4">
      <ScreenHeader title="Historique" subtitle={`${history.length} séance${history.length > 1 ? 's' : ''}`} />

      <div className="grid grid-cols-3 gap-3 text-center">
        <Card className="p-3">
          <div className="text-[26px] font-bold">{last4}</div>
          <div className="muted text-[12px] leading-tight">séances sur 4 semaines</div>
        </Card>
        <Card className="p-3">
          <div className="text-[26px] font-bold">{regularity} %</div>
          <div className="muted text-[12px] leading-tight">semaines réussies</div>
        </Card>
        <Card className="p-3">
          <div className="text-[26px] font-bold">{streak}</div>
          <div className="muted text-[12px] leading-tight">semaines à la suite</div>
        </Card>
      </div>

      <div className="section-title">Calendrier</div>
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <button className="tap fill flex items-center justify-center rounded-full" aria-label="Mois précédent"
            onClick={() => setMonth(({ y, m }) => (m === 0 ? { y: y - 1, m: 11 } : { y, m: m - 1 }))}>
            <Icon name="back" size={18} />
          </button>
          <div className="text-[17px] font-bold capitalize">{monthName(month.m)} {month.y}</div>
          <button className="tap fill flex items-center justify-center rounded-full" aria-label="Mois suivant"
            onClick={() => setMonth(({ y, m }) => (m === 11 ? { y: y + 1, m: 0 } : { y, m: m + 1 }))}>
            <Icon name="chevron" size={18} />
          </button>
        </div>
        <div className="muted grid grid-cols-7 text-center text-[12px] font-semibold">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <div key={i}>{d}</div>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-y-1 text-center">
          {Array.from({ length: offset }).map((_, i) => <div key={`e${i}`} />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const iso = addDays(firstIso, i);
            const done = byDay.get(iso) ?? [];
            const plan = planned.get(iso);
            const isToday = iso === today;
            return (
              <div key={iso} className="flex flex-col items-center py-1">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[15px] font-medium"
                  style={{
                    background: done.length ? SESSION_COLORS[done[0]] : 'transparent',
                    color: done.length ? '#07060D' : isToday ? 'var(--work)' : 'var(--text)',
                    boxShadow: !done.length && plan && iso >= settings.programStart ? `inset 0 0 0 1.5px ${SESSION_COLORS[plan]}88` : undefined,
                    fontWeight: isToday ? 800 : 500,
                  }}
                >
                  {i + 1}
                </div>
              </div>
            );
          })}
        </div>
        <div className="muted mt-3 flex flex-wrap gap-3 text-[12px]">
          {(['A', 'B', 'C'] as SessionId[]).map((s) => (
            <span key={s} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: SESSION_COLORS[s] }} /> Séance {s}
            </span>
          ))}
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ boxShadow: 'inset 0 0 0 1.5px var(--muted)' }} /> prévue</span>
        </div>
      </Card>

      <div className="section-title">Évolution des niveaux</div>
      <Card>
        {tracked.map((e) => {
          const step = currentStep(progress, e.id);
          const max = maxStep(e);
          return (
            <div key={e.id} className="row">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold">{e.name}</div>
                <div className="muted text-[13px]">{describePrescription(e, prescriptionFor(e, step))}</div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--fill-strong)' }}>
                  <div className="h-full rounded-full" style={{ width: `${((step + 1) / (max + 1)) * 100}%`, background: SESSION_COLORS[e.session] }} />
                </div>
              </div>
              <span className="muted w-12 shrink-0 text-right text-[13px]">{step + 1}/{max + 1}</span>
            </div>
          );
        })}
      </Card>

      {progress.changes.length > 0 && (
        <>
          <div className="section-title">Derniers changements</div>
          <Card>
            {[...progress.changes].reverse().slice(0, 8).map((c, i) => (
              <div key={i} className="row text-[14px]">
                <span className="flex-1">
                  <b>{getExercise(c.exerciseId).name}</b>{' '}
                  {c.reason === 'progression' ? 'progresse' : 'revient un cran en arrière'}
                </span>
                <span className="muted">{formatDay(c.date.slice(0, 10), false)}</span>
              </div>
            ))}
          </Card>
        </>
      )}

      <div className="section-title">Séances</div>
      {history.length === 0 ? (
        <Card className="muted p-5 text-center text-[15px]">Ta première séance apparaîtra ici.</Card>
      ) : (
        <Card>
          {[...history].reverse().slice(0, 30).map((r) => (
            <div key={r.id} className="row">
              <span className="h-8 w-8 shrink-0 rounded-full text-center text-[15px] font-bold leading-8" style={{ background: `${SESSION_COLORS[r.sessionId]}26`, color: SESSION_COLORS[r.sessionId] }}>
                {r.sessionId}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold capitalize">{formatDay(r.date.slice(0, 10))}</div>
                <div className="muted text-[13px]">
                  {formatClock(r.durationSec)} · semaine {r.weekInCycle}
                  {r.feeling && ` · ${FEELING_LABEL[r.feeling]}`}
                  {r.discomfort && `, ${DISCOMFORT_LABEL[r.discomfort]}`}
                </div>
              </div>
              {r.nextDay && <Pill color={r.nextDay === 'douleur' ? '#FF9F0A' : '#3CF2C4'}>J+1 : {r.nextDay === 'bien' ? 'bien' : r.nextDay === 'courbatures' ? 'courbatures' : 'douleur'}</Pill>}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
