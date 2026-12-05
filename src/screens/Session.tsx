import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExerciseAnimation } from '../components/ExerciseAnimation';
import { Icon, Modal, Ring } from '../components/ui';
import { getExercise } from '../data/exercises';
import { SAFETY_DURING } from '../data/safety';
import { SESSIONS } from '../data/sessions';
import { audio } from '../audio/sounds';
import { speak } from '../audio/voice';
import { keepAwake, releaseAwake } from '../audio/wakeLock';
import { buildSteps, type RunStep } from '../engine/plan';
import { describePrescription, prescriptionFor } from '../engine/progression';
import { hasEquipment } from '../engine/rotation';
import { SessionRunner, type RunnerEvent } from '../engine/runner';
import { toISODate } from '../engine/schedule';
import { displaySeconds, formatClock } from '../engine/timer';
import { sessionFor } from '../state/program';
import { useStore } from '../state/store';
import type { PlannedExercise, SessionId, SessionRecord } from '../types';

interface Props {
  sessionId: SessionId;
  weekIndex: number;
  onExit: () => void;
  onFinish: (record: SessionRecord) => void;
  onOpenRedFlags: () => void;
}

const PHASE: Record<RunStep['kind'], { label: string; color: string }> = {
  prepare: { label: 'Prépare-toi', color: 'var(--work-2)' },
  work: { label: 'Travail', color: 'var(--work)' },
  rest: { label: 'Pause', color: 'var(--rest)' },
  switch: { label: 'Change de côté', color: 'var(--side)' },
};
const ACCENT_HEX: Record<RunStep['kind'], string> = {
  prepare: '#FF4FA3',
  work: '#FF2D55',
  rest: '#3CF2C4',
  switch: '#2FA8FF',
};

function localStamp(): string {
  const d = new Date();
  return `${toISODate(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function Session({ sessionId, weekIndex, onExit, onFinish, onOpenRedFlags }: Props) {
  const { settings, progress } = useStore();
  const initial = useMemo(() => sessionFor(sessionId, weekIndex, settings, progress), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [plan, setPlan] = useState<PlannedExercise[]>(initial.plan);
  const planRef = useRef(plan);
  planRef.current = plan;
  const runnerRef = useRef<SessionRunner>(new SessionRunner(initial.steps));
  const runner = runnerRef.current;
  const [, setFrame] = useState(0);
  const [painOpen, setPainOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [easyNotes, setEasyNotes] = useState<Record<number, string>>({});
  const doneSets = useRef(new Set<string>());
  const skipped = useRef(new Set<number>());
  const painful = useRef<string[]>([]);
  const finishedRef = useRef(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const now = () => performance.now();

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const r = runnerRef.current;
    const exercises: SessionRecord['exercises'] = planRef.current.map((p, i) => {
      const completed = [...doneSets.current].filter((k) => k.startsWith(`${i}:`)).length;
      return {
        id: p.exercise.id,
        step: p.step,
        completedSets: completed,
        skipped: skipped.current.has(i) || completed === 0 ? true : undefined,
      };
    });
    painful.current.forEach((id) => exercises.push({ id, step: 0, completedSets: 0, skipped: true, painful: true }));
    onFinish({
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `s${Date.now().toString(36)}`,
      date: localStamp(),
      sessionId,
      weekIndex,
      cycle: initial.cycle,
      weekInCycle: initial.weekInCycle,
      durationSec: Math.round(r.sessionElapsed(now()) / 1000),
      exercises,
    });
  }, [initial, onFinish, sessionId, weekIndex]);

  /** Traduit les événements du moteur en sons, en voix et en suivi des séries. */
  const handle = useCallback(
    (events: RunnerEvent[], before: RunStep | undefined) => {
      const s = settingsRef.current;
      const r = runnerRef.current;
      for (const e of events) {
        if (e.type === 'beep' && s.beeps) audio.play('beep');
        else if (e.type === 'metronome' && s.metronome) audio.play('tick');
        else if (e.type === 'end') {
          if (e.kind === 'work' && before) doneSets.current.add(`${before.exIndex}:${before.set}`);
          if (!events.some((x) => x.type === 'finished')) {
            if (e.kind === 'work') audio.play('workEnd');
            else if (e.kind === 'rest') audio.play('restEnd');
            else audio.play('go');
          }
        } else if (e.type === 'step') {
          const p = planRef.current[e.step.exIndex];
          if (e.step.kind === 'switch') {
            audio.play('switch');
            if (s.voice) speak('Change de côté');
          } else if (e.step.kind === 'prepare' && s.voice) {
            speak(`${p.exercise.name}. ${describePrescription(p.exercise, p.prescription, p.sets).replace(/×/g, 'fois').replace(/·/g, ',')}`);
          } else if (e.step.kind === 'rest' && s.voice) {
            const nextStep = r.steps[e.index + 1];
            if (nextStep && nextStep.exIndex !== e.step.exIndex) {
              speak(`Pause. Prochain exercice : ${planRef.current[nextStep.exIndex].exercise.name}`);
            } else speak('Pause');
          }
        } else if (e.type === 'finished') {
          audio.play('sessionEnd');
          if (s.voice) speak('Séance terminée. Bravo !');
          setTimeout(finish, 900);
        }
      }
    },
    [finish],
  );

  // Démarrage, boucle d'affichage, écran allumé.
  useEffect(() => {
    keepAwake();
    const r = runnerRef.current;
    if (!r.started) handle(r.start(now()), undefined);
    let raf = 0;
    let last = 0;
    const loop = () => {
      const t = now();
      const before = r.current;
      const ev = r.tick(t);
      if (ev.length) handle(ev, before);
      // Rafraîchissement limité à 10 images par seconde : le temps vient des horodatages.
      if (ev.length || t - last > 100) {
        last = t;
        setFrame((n) => (n + 1) % 1_000_000);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // Au retour sur l'application : rattrapage immédiat.
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        const before = r.current;
        handle(r.tick(now()), before);
        setFrame((n) => n + 1);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      releaseAwake();
    };
  }, [handle]);

  const act = (fn: (t: number) => RunnerEvent[]) => {
    audio.unlock();
    const before = runner.current;
    handle(fn(now()), before);
    setFrame((n) => n + 1);
  };

  const togglePause = () => {
    audio.unlock();
    runner.togglePause(now());
    setFrame((n) => n + 1);
  };

  // ─────────────── Bouton « Gêne » : retirer l'exercice, proposer une variante ───────────────
  const openPain = () => {
    if (!runner.paused) runner.togglePause(now());
    setPainOpen(true);
  };
  const closePain = () => {
    setPainOpen(false);
    if (runner.paused) runner.togglePause(now());
  };
  const step = runner.current;
  const current = plan[step?.exIndex ?? 0];
  const easier = current?.exercise.easier;
  const easierEx = easier?.id && hasEquipment(easier.id, settings.equipment) ? getExercise(easier.id) : null;

  const restartExerciseWith = (exIndex: number, replacement: PlannedExercise, note?: string) => {
    const newPlan = plan.map((p, i) => (i === exIndex ? replacement : p));
    const steps = buildSteps(newPlan, settings);
    const idx = steps.findIndex((s) => s.exIndex === exIndex && s.kind === 'prepare');
    setPlan(newPlan);
    planRef.current = newPlan;
    [...doneSets.current].filter((k) => k.startsWith(`${exIndex}:`)).forEach((k) => doneSets.current.delete(k));
    if (note) setEasyNotes((n) => ({ ...n, [exIndex]: note }));
    setPainOpen(false);
    if (runner.paused) runner.togglePause(now());
    handle(runner.replaceSteps(steps, idx, now()), undefined);
  };

  const painUseVariant = () => {
    const exIndex = step.exIndex;
    painful.current.push(current.exercise.id);
    if (easierEx) {
      restartExerciseWith(exIndex, {
        ...current,
        exercise: easierEx,
        prescription: prescriptionFor(easierEx, 0),
        sets: easierEx.defaults.sets,
        step: 0,
        rotated: true,
        replaces: current.exercise.id,
      });
    } else {
      restartExerciseWith(exIndex, { ...current, prescription: prescriptionFor(current.exercise, 0), step: 0 }, easier?.text);
    }
  };

  const painSkip = () => {
    const exIndex = step.exIndex;
    painful.current.push(current.exercise.id);
    skipped.current.add(exIndex);
    setPainOpen(false);
    if (runner.paused) runner.togglePause(now());
    handle(runner.skipExercise(now()), undefined);
  };

  if (!step || !current) return null;

  const t = now();
  const phaseInfo = PHASE[step.kind];
  const accent = ACCENT_HEX[step.kind];
  const nextStep = runner.steps[runner.index + 1];
  const upcomingNew = step.kind === 'rest' && nextStep && nextStep.exIndex !== step.exIndex;
  const shown = upcomingNew ? plan[nextStep.exIndex] : current;
  const nextExercise = plan.slice(step.exIndex + 1)[0];
  const remainingMs = runner.remainingMs(t);
  const totalMin = Math.round(runner.estimatedTotalMs(t) / 60000);
  const isReps = step.kind === 'work' && step.durationMs === null;
  const repsUnit = current.exercise.unitLabel ?? (current.exercise.side === 'alternate' ? 'par côté' : 'répétitions');
  const repCount = isReps && step.repIntervalMs ? Math.floor(runner.elapsedInStep(t) / step.repIntervalMs) : 0;
  const strengthCount = plan.length;

  return (
    <div className="fixed inset-0 z-40 flex flex-col" style={{ background: 'var(--bg)' }}>
      <div
        className="pointer-events-none absolute inset-0 transition-colors duration-500"
        style={{ background: `radial-gradient(120% 55% at 50% 0%, ${accent}2e, transparent 65%)` }}
      />
      <div className="safe-top relative flex items-center gap-3 px-4">
        <button className="tap fill flex items-center justify-center rounded-full" onClick={() => { runner.paused || runner.togglePause(now()); setExitOpen(true); }} aria-label="Arrêter">
          <Icon name="close" size={20} />
        </button>
        <div className="flex flex-1 gap-1">
          {plan.map((_, i) => (
            <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < step.exIndex ? 'var(--text)' : i === step.exIndex ? accent : 'var(--fill-strong)', opacity: i < step.exIndex ? 0.7 : 1 }} />
          ))}
        </div>
        <button
          className="tap flex items-center gap-1.5 rounded-full px-4 text-[15px] font-bold"
          style={{ background: 'rgba(255,159,10,.16)', color: '#FF9F0A' }}
          onClick={openPain}
        >
          <Icon name="hand" size={18} /> Gêne
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-3">
        <div className="mt-3 flex items-center justify-between">
          <span className="rounded-full px-3 py-1 text-[13px] font-bold uppercase tracking-wide" style={{ background: `${accent}26`, color: phaseInfo.color }}>
            {phaseInfo.label}
          </span>
          <span className="muted text-[14px] font-medium tabular-nums">
            {formatClock(runner.sessionElapsed(t) / 1000)} · environ {totalMin} min
          </span>
        </div>

        <div className="card mt-3 shrink-0 overflow-hidden p-2" style={{ background: `${accent}12` }}>
          <ExerciseAnimation
            key={shown.exercise.id}
            animation={shown.exercise.animation}
            videoUrl={shown.exercise.videoUrl}
            accent={accent}
            mirror={step.side === 'gauche'}
            paused={runner.paused}
            className="mx-auto block h-[30vh] max-h-[280px] w-full"
          />
        </div>

        <div className="mt-4 shrink-0">
          {upcomingNew && <div className="text-[13px] font-bold uppercase tracking-wide" style={{ color: 'var(--rest)' }}>Prochain exercice</div>}
          <h2 className="text-[28px] font-bold leading-tight">{shown.exercise.name}</h2>
          <div className="muted mt-0.5 text-[16px] font-medium">
            {upcomingNew
              ? describePrescription(shown.exercise, shown.prescription, shown.sets)
              : shown.exercise.category === 'strength' || shown.sets > 1
                ? `Série ${step.set} sur ${step.totalSets}${step.side ? ` · côté ${step.side}` : ''}`
                : step.side ? `Côté ${step.side}` : SESSIONS[sessionId].subtitle}
          </div>
        </div>

        {/* Minuteur ou compteur de répétitions */}
        <div className="mt-4 flex flex-1 flex-col items-center justify-center">
          {isReps ? (
            <div className="flex w-full flex-col items-center">
              <div className="text-[84px] font-bold leading-none tabular-nums" style={{ color: phaseInfo.color }}>{step.reps}</div>
              <div className="text-[18px] font-semibold">{repsUnit}</div>
              {current.prescription.hold > 0 && <div className="muted text-[14px]">maintien {current.prescription.hold} s</div>}
              {settings.metronome && (
                <div className="muted mt-1 text-[14px] tabular-nums">Métronome : {repCount}</div>
              )}
              <button className="btn-primary mt-4 h-16 w-full text-[20px]" onClick={() => act((x) => runner.completeSet(x))}>
                <Icon name="check" size={24} strokeWidth={2.6} /> Série terminée
              </button>
            </div>
          ) : (
            <Ring value={remainingMs} max={step.durationMs ?? 1} size={196} stroke={16} color={phaseInfo.color}>
              <div className="text-[60px] font-bold leading-none tabular-nums">
                {step.durationMs !== null && step.durationMs >= 60000
                  ? formatClock(displaySeconds(remainingMs))
                  : displaySeconds(remainingMs)}
              </div>
              <div className="muted mt-1 text-[14px] font-semibold">{runner.paused ? 'En pause' : 'secondes'}</div>
            </Ring>
          )}
        </div>

        {/* Vigilance et suite */}
        <div className="mt-4 shrink-0 rounded-2xl p-3 text-[14px] leading-snug" style={{ background: 'rgba(255,159,10,.10)' }}>
          <b style={{ color: '#FF9F0A' }}>Vigilance : </b>
          {easyNotes[step.exIndex] ? `Version plus facile : ${easyNotes[step.exIndex]} ` : ''}
          {shown.exercise.cautions.join(' ')} {SAFETY_DURING}
        </div>
        {nextExercise && !upcomingNew && (
          <div className="muted mt-2 text-[14px]">
            Ensuite : <b style={{ color: 'var(--text)' }}>{nextExercise.exercise.name}</b>
            <span className="ml-1">({step.exIndex + 2}/{strengthCount})</span>
          </div>
        )}
      </div>

      {/* Commandes : grandes zones tactiles, utilisables allongée au sol */}
      <div className="safe-bottom relative grid grid-cols-4 gap-2 px-4 pt-2">
        <button className="btn-secondary h-16 flex-col gap-0 px-0 text-[12px]" onClick={() => act((x) => runner.prev(x))}>
          <Icon name="prev" size={22} /> Revenir
        </button>
        <button
          className="btn h-16 flex-col gap-0 px-0 text-[12px] text-white"
          style={{ background: runner.paused ? 'var(--work)' : 'var(--fill-strong)', color: runner.paused ? '#fff' : 'var(--text)' }}
          onClick={togglePause}
        >
          <Icon name={runner.paused ? 'play' : 'pause'} size={22} /> {runner.paused ? 'Reprendre' : 'Pause'}
        </button>
        <button className="btn-secondary h-16 flex-col gap-0 px-0 text-[12px]" onClick={() => act((x) => runner.next(x))}>
          <Icon name="next" size={22} /> Passer
        </button>
        <button
          className="btn-secondary h-16 flex-col gap-0 px-0 text-[12px] disabled:opacity-40"
          disabled={step.durationMs === null}
          onClick={() => { runner.addTime(10_000); setFrame((n) => n + 1); }}
        >
          <span className="text-[18px] font-bold leading-none">+10</span> secondes
        </button>
      </div>

      <Modal open={painOpen}>
        <div className="flex items-center gap-2 text-[20px] font-bold" style={{ color: '#FF9F0A' }}>
          <Icon name="hand" /> Gêne signalée
        </div>
        <p className="mt-2 text-[15px] leading-snug">
          <b>{current.exercise.name}</b> est retiré de la séance. {SAFETY_DURING}
        </p>
        {easier && (
          <p className="muted mt-2 text-[14px]">Variante plus facile : {easierEx ? easierEx.name : easier.text}</p>
        )}
        <div className="mt-4 flex flex-col gap-2">
          {easier && (
            <button className="btn-primary h-12" onClick={painUseVariant}>
              Essayer la variante plus facile
            </button>
          )}
          <button className="btn-secondary h-12" onClick={painSkip}>Passer à l’exercice suivant</button>
          <button className="btn-secondary h-12" onClick={() => { setPainOpen(false); onOpenRedFlags(); }}>
            Voir les signes d’alerte
          </button>
          <button className="muted tap text-[15px]" onClick={closePain}>Annuler</button>
        </div>
      </Modal>

      <Modal open={exitOpen}>
        <div className="text-[20px] font-bold">Arrêter la séance ?</div>
        <p className="muted mt-1 text-[15px]">Tu peux enregistrer ce qui a été fait, ou quitter sans enregistrer.</p>
        <div className="mt-4 flex flex-col gap-2">
          <button className="btn-primary h-12" onClick={() => { setExitOpen(false); if (runner.paused) runner.togglePause(now()); }}>
            Continuer la séance
          </button>
          <button className="btn-secondary h-12" onClick={() => { setExitOpen(false); finish(); }}>Terminer et enregistrer</button>
          <button className="muted tap text-[15px]" onClick={onExit}>Quitter sans enregistrer</button>
        </div>
      </Modal>
    </div>
  );
}
