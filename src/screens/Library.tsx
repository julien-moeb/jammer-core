import { useMemo, useState } from 'react';
import { ExerciseAnimation } from '../components/ExerciseAnimation';
import { Card, Icon, Pill, ScreenHeader, Segmented, Sheet } from '../components/ui';
import { EXERCISES, EXERCISE_BY_ID } from '../data/exercises';
import { SESSIONS, SESSION_COLORS } from '../data/sessions';
import { SAFETY_DURING } from '../data/safety';
import { EQUIPMENT_LABELS } from '../engine/plan';
import { currentStep, describePrescription, maxStep, prescriptionFor } from '../engine/progression';
import { useStore } from '../state/store';
import type { Category, Exercise, SessionId } from '../types';

export const CATEGORY_LABELS: Record<Category, string> = {
  warmup: 'Mise en route',
  strength: 'Renforcement',
  cooldown: 'Retour au calme',
};

export function Library() {
  const [session, setSession] = useState<SessionId | 'all'>('all');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [open, setOpen] = useState<string | null>(null);

  const list = useMemo(
    () =>
      EXERCISES.filter(
        (e) => (session === 'all' || e.session === session) && (category === 'all' || e.category === category),
      ),
    [session, category],
  );

  return (
    <div className="fade-in px-4">
      <ScreenHeader title="Exercices" subtitle={`${EXERCISES.length} fiches`} />
      <Segmented
        value={session}
        onChange={setSession}
        options={[
          { value: 'all', label: 'Toutes' },
          { value: 'A', label: 'Tronc' },
          { value: 'B', label: 'Hanches' },
          { value: 'C', label: 'Derby' },
        ]}
      />
      <div className="mt-2">
        <Segmented
          value={category}
          onChange={setCategory}
          options={[
            { value: 'all', label: 'Tout' },
            { value: 'warmup', label: 'Échauff.' },
            { value: 'strength', label: 'Renfo.' },
            { value: 'cooldown', label: 'Calme' },
          ]}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {list.map((e) => (
          <Card key={e.id} className="overflow-hidden" onClick={() => setOpen(e.id)}>
            <div className="p-1" style={{ background: `${SESSION_COLORS[e.session]}14` }}>
              <ExerciseAnimation animation={e.animation} still accent={SESSION_COLORS[e.session]} className="block h-24 w-full" />
            </div>
            <div className="p-3">
              <div className="text-[15px] font-semibold leading-tight">{e.name}</div>
              <div className="mt-1 flex items-center gap-1.5 text-[12px]">
                <span className="font-bold" style={{ color: SESSION_COLORS[e.session] }}>{e.session}</span>
                <span className="muted">· {CATEGORY_LABELS[e.category]}</span>
                {e.level > 1 && <span className="muted">· niv. {e.level}</span>}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <ExerciseSheet id={open} onClose={() => setOpen(null)} onOpen={setOpen} />
    </div>
  );
}

export function ExerciseSheet({ id, onClose, onOpen }: { id: string | null; onClose: () => void; onOpen: (id: string) => void }) {
  const { progress } = useStore();
  const ex: Exercise | undefined = id ? EXERCISE_BY_ID[id] : undefined;
  if (!ex) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const color = SESSION_COLORS[ex.session];
  const step = currentStep(progress, ex.id);
  const current = prescriptionFor(ex, step);

  return (
    <Sheet open onClose={onClose} title={ex.name}>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Pill color={color}>Séance {ex.session} · {SESSIONS[ex.session].subtitle}</Pill>
        <Pill>{CATEGORY_LABELS[ex.category]}</Pill>
        <Pill>Niveau {ex.level}</Pill>
        <Pill>{ex.mode === 'time' ? 'Chronométré' : 'Répétitions'}</Pill>
        {ex.anchor && <Pill color="#3CF2C4">Ancrage</Pill>}
      </div>

      <div className="card mt-4 p-2" style={{ background: `${color}12` }}>
        <ExerciseAnimation animation={ex.animation} videoUrl={ex.videoUrl} accent={color} className="mx-auto block h-56 w-full" />
      </div>

      <div className="mt-4 rounded-2xl p-4" style={{ background: 'var(--fill)' }}>
        <div className="muted text-[13px] font-semibold uppercase tracking-wide">Ta prescription actuelle</div>
        <div className="mt-1 text-[18px] font-bold">{describePrescription(ex, current)}</div>
        {ex.category === 'strength' && (
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--fill-strong)' }}>
              <div className="h-full rounded-full" style={{ width: `${((step + 1) / (maxStep(ex) + 1)) * 100}%`, background: color }} />
            </div>
            <span className="muted text-[12px]">palier {step + 1}/{maxStep(ex) + 1}</span>
          </div>
        )}
        <div className="muted mt-2 text-[13px]">
          Par défaut : {describePrescription(ex, prescriptionFor(ex, 0))}
          {ex.defaults.rest ? ` · pause ${ex.defaults.rest} s` : ' · pause selon les réglages'}
        </div>
      </div>

      <h3 className="section-title">Muscles ciblés</h3>
      <p className="text-[15px]">{ex.muscles.join(', ')}</p>

      <h3 className="section-title">Consigne</h3>
      <ol className="flex flex-col gap-2">
        {ex.steps.map((s, i) => (
          <li key={i} className="flex gap-3 text-[15px] leading-snug">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold" style={{ background: `${color}26`, color }}>{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      <h3 className="section-title">Vigilance</h3>
      <div className="rounded-2xl p-3 text-[15px] leading-snug" style={{ background: 'rgba(255,159,10,.10)' }}>
        <ul className="list-disc pl-5">
          {ex.cautions.map((c) => <li key={c}>{c}</li>)}
          <li>{SAFETY_DURING}</li>
        </ul>
      </div>

      <h3 className="section-title">Matériel</h3>
      <p className="text-[15px]">{ex.equipment.length ? ex.equipment.map((e) => EQUIPMENT_LABELS[e]).join(', ') : 'Aucun'}</p>

      <h3 className="section-title">Côté</h3>
      <p className="text-[15px]">
        {ex.side === 'bilateral' ? 'Bilatéral' : ex.side === 'alternate' ? 'Alterné dans la série (gauche, droite)' : 'Un côté, puis l’autre'}
      </p>

      {(ex.easier || ex.harder) && <h3 className="section-title">Variantes</h3>}
      <div className="flex flex-col gap-2">
        {ex.easier && <VariantRow label="Plus facile" text={ex.easier.text} id={ex.easier.id} onOpen={onOpen} />}
        {ex.harder && <VariantRow label="Plus difficile" text={ex.harder.text} id={ex.harder.id} onOpen={onOpen} />}
      </div>
    </Sheet>
  );
}

function VariantRow({ label, text, id, onOpen }: { label: string; text: string; id?: string; onOpen: (id: string) => void }) {
  return (
    <button
      disabled={!id}
      onClick={() => id && onOpen(id)}
      className="fill tap flex items-center gap-3 rounded-2xl px-4 py-3 text-left"
    >
      <div className="flex-1">
        <div className="muted text-[12px] font-semibold uppercase">{label}</div>
        <div className="text-[15px]">{text}</div>
      </div>
      {id && <Icon name="chevron" size={18} className="muted" />}
    </button>
  );
}
