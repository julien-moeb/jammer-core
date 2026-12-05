import { useMemo, useState } from 'react';
import { Card, Icon, Pill, ScreenHeader, SessionBadge } from '../components/ui';
import { getExercise } from '../data/exercises';
import { SESSIONS, SESSION_COLORS } from '../data/sessions';
import { RESERVE_RULE } from '../data/safety';
import { generateWeek } from '../engine/rotation';
import { addDays, computeToday, cycleInfo, formatDay, scheduledDates, validateMove, weekStart } from '../engine/schedule';
import { useToday } from '../state/hooks';
import { useStore } from '../state/store';
import type { SessionId } from '../types';

const SHORT_DAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];

export function Program() {
  const { settings, history, updateSettings } = useStore();
  const today = useToday();
  const info = useMemo(() => computeToday(today, settings, history), [today, settings, history]);
  const [moving, setMoving] = useState<SessionId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { cycle } = cycleInfo(info.weekIndex);
  const firstWeekOfCycle = cycle * 4;
  const dates = scheduledDates(info.weekIndex, settings);
  const monday = weekStart(info.weekIndex, settings.programStart);

  const move = (sessionId: SessionId, date: string) => {
    const err = validateMove(info.weekIndex, sessionId, date, settings);
    if (err) return setError(err);
    const key = String(info.weekIndex);
    updateSettings({ moves: { ...settings.moves, [key]: { ...(settings.moves[key] ?? {}), [sessionId]: date } } });
    setMoving(null);
    setError(null);
  };

  return (
    <div className="fade-in px-4">
      <ScreenHeader title="Programme" subtitle={`Cycle ${cycle + 1} · semaine ${info.weekInCycle} sur 4`} />

      <div className="section-title">Cette semaine</div>
      <Card>
        {(['A', 'B', 'C'] as SessionId[]).map((s) => {
          const done = info.done.includes(s);
          return (
            <div key={s} className="row">
              <SessionBadge id={s} size={40} />
              <div className="min-w-0 flex-1">
                <div className="text-[16px] font-semibold">{SESSIONS[s].subtitle}</div>
                <div className="muted text-[14px]">{formatDay(dates[s])}</div>
              </div>
              {done ? (
                <Pill color="#3CF2C4"><Icon name="check" size={13} className="mr-1" />Faite</Pill>
              ) : (
                <button className="chip text-[14px]" onClick={() => { setMoving(moving === s ? null : s); setError(null); }}>
                  Déplacer
                </button>
              )}
            </div>
          );
        })}
      </Card>
      {moving && (
        <Card className="fade-in mt-3 p-4">
          <div className="text-[15px] font-semibold">Déplacer la {SESSIONS[moving].title.toLowerCase()} vers :</div>
          <div className="mt-3 grid grid-cols-7 gap-1.5">
            {SHORT_DAYS.map((d, i) => {
              const date = addDays(monday, i);
              const ok = validateMove(info.weekIndex, moving, date, settings) === null;
              const current = dates[moving] === date;
              return (
                <button
                  key={d}
                  onClick={() => move(moving, date)}
                  className="tap flex flex-col items-center rounded-xl py-2 text-[12px] font-semibold"
                  style={{
                    background: current ? SESSION_COLORS[moving] : 'var(--fill)',
                    color: current ? '#07060D' : ok ? 'var(--text)' : 'var(--muted)',
                    opacity: ok || current ? 1 : 0.45,
                  }}
                >
                  {d}
                  <span className="text-[16px]">{Number(date.slice(8, 10))}</span>
                </button>
              );
            })}
          </div>
          {error && <p className="mt-3 text-[14px]" style={{ color: '#FF9F0A' }}>{error}</p>}
          <p className="muted mt-2 text-[13px]">Un jour de récupération est toujours conservé entre deux séances.</p>
        </Card>
      )}

      <div className="section-title">Cycle de 4 semaines</div>
      <div className="flex flex-col gap-3">
        {[1, 2, 3, 4].map((w) => {
          const week = generateWeek(cycle, w, settings.equipment);
          const isCurrent = w === info.weekInCycle;
          return (
            <Card key={w} className="p-4" >
              <div className="flex items-center justify-between">
                <div className="text-[17px] font-bold">Semaine {w}</div>
                {isCurrent ? <Pill color="#FF4FA3">En cours</Pill> : firstWeekOfCycle + w - 1 < info.weekIndex ? <Pill>Passée</Pill> : null}
              </div>
              <div className="muted mt-0.5 text-[13px]">
                {w === 1 && 'Exercices du document'}
                {w > 1 && `${w === 4 ? '1 variante' : '1 à 2 variantes'} par séance`}
                {cycle === 0 && w <= 2 && ' · versions les plus faciles'}
                {cycle === 0 && w >= 3 && ' · quelques répétitions en plus si tout est bien toléré'}
              </div>
              <div className="mt-3 flex flex-col gap-2">
                {week.map((ws) => (
                  <div key={ws.sessionId} className="flex gap-2.5">
                    <span className="mt-0.5 w-5 shrink-0 text-[14px] font-bold" style={{ color: SESSION_COLORS[ws.sessionId] }}>{ws.sessionId}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {ws.strength.map((s) => (
                        <span
                          key={s.slot}
                          className="rounded-lg px-2 py-0.5 text-[13px]"
                          style={s.rotated ? { background: 'rgba(60,242,196,.14)', color: 'var(--rest)' } : { background: 'var(--fill)' }}
                        >
                          {getExercise(s.exerciseId).name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="section-title">Règles de progression</div>
      <Card className="p-4 text-[15px] leading-snug">
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li><b>Semaines 1 et 2 :</b> versions les plus faciles, amplitudes confortables, bas des fourchettes.</li>
          <li><b>Semaines 3 et 4 :</b> si tout est bien toléré pendant la séance et le lendemain, quelques répétitions en plus.</li>
          <li><b>Ensuite :</b> une seule variable à la fois (élastique plus résistant, maintien plus long, variante plus dynamique).</li>
          <li>Deux séances « faciles » sans gêne font progresser ; une douleur fait régresser l’exercice concerné.</li>
          <li>Les exercices d’ancrage (dead bug, bird-dog, planche latérale, pont fessier, clamshell, Pallof press) reviennent au moins une semaine sur deux.</li>
          <li>{RESERVE_RULE}</li>
        </ul>
      </Card>
    </div>
  );
}
