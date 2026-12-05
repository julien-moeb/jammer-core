import { useState } from 'react';
import { Card, Icon, Ring } from '../components/ui';
import { PainPicker } from '../components/PainPicker';
import { getExercise } from '../data/exercises';
import { PAIN_CAUTION } from '../data/safety';
import { SESSIONS, SESSION_COLORS } from '../data/sessions';
import { applySessionFeedback } from '../engine/progression';
import { formatClock } from '../engine/timer';
import { useStore } from '../state/store';
import type { Discomfort, Feeling, SessionRecord } from '../types';

const FEELINGS: { value: Feeling; label: string; emoji: string }[] = [
  { value: 'facile', label: 'Facile', emoji: '😌' },
  { value: 'adapte', label: 'Adapté', emoji: '💪' },
  { value: 'difficile', label: 'Difficile', emoji: '🥵' },
];
const DISCOMFORTS: { value: Discomfort; label: string }[] = [
  { value: 'aucune', label: 'Aucune' },
  { value: 'legere', label: 'Légère' },
  { value: 'douleur', label: 'Douleur' },
];

const CHEERS: Record<Feeling, string[]> = {
  facile: [
    'Belle maîtrise. Si tout va bien demain, on montera d’un cran, une seule chose à la fois.',
    'Solide comme une jammeuse en fin de jam. Garde cette qualité de mouvement.',
  ],
  adapte: [
    'Exactement le bon niveau : c’est la régularité qui construit un dos solide.',
    'Séance bouclée. Ton tronc te remerciera sur la piste.',
  ],
  difficile: [
    'Bravo d’avoir terminé. On garde le même niveau la prochaine fois, sans forcer.',
    'Séance exigeante : récupère bien, la qualité prime sur la quantité.',
  ],
};

export function SessionEnd({ record, onDone, onOpenRedFlags }: { record: SessionRecord; onDone: () => void; onOpenRedFlags: () => void }) {
  const { progress, setProgress, saveRecord } = useStore();
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [discomfort, setDiscomfort] = useState<Discomfort | null>(null);
  const [painful, setPainful] = useState<string[]>(record.exercises.filter((e) => e.painful).map((e) => e.id));
  const [result, setResult] = useState<{ regressed: string[]; candidates: string[] } | null>(null);
  const done = record.exercises.filter((e) => !e.skipped);
  const color = SESSION_COLORS[record.sessionId];
  const [cheer] = useState(() => Math.floor(Math.random() * 2));

  const save = async () => {
    if (!feeling || !discomfort) return;
    const full: SessionRecord = {
      ...record,
      feeling,
      discomfort,
      painfulExercises: discomfort === 'douleur' ? painful : record.exercises.filter((e) => e.painful).map((e) => e.id),
    };
    const res = applySessionFeedback(progress, full, feeling, discomfort, full.painfulExercises ?? []);
    setProgress(res.state);
    await saveRecord(full);
    setResult({ regressed: res.regressed, candidates: res.candidates });
  };

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto" style={{ background: 'var(--bg)' }}>
      <div className="safe-top safe-bottom fade-in mx-auto max-w-xl px-5">
        <div className="mt-4 flex flex-col items-center text-center">
          <Ring value={1} max={1} size={132} stroke={14} gradient={['#3CF2C4', '#2FA8FF']}>
            <Icon name="check" size={52} strokeWidth={2.8} />
          </Ring>
          <h1 className="large-title mt-4">Séance terminée</h1>
          <div className="mt-1 text-[17px] font-semibold" style={{ color }}>
            {SESSIONS[record.sessionId].title} · {SESSIONS[record.sessionId].subtitle}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <Card className="p-3">
            <div className="text-[24px] font-bold tabular-nums">{formatClock(record.durationSec)}</div>
            <div className="muted text-[12px]">durée</div>
          </Card>
          <Card className="p-3">
            <div className="text-[24px] font-bold">{done.length}</div>
            <div className="muted text-[12px]">exercices</div>
          </Card>
          <Card className="p-3">
            <div className="text-[24px] font-bold">{done.reduce((s, e) => s + e.completedSets, 0)}</div>
            <div className="muted text-[12px]">séries</div>
          </Card>
        </div>

        {!result ? (
          <>
            <div className="section-title">Ressenti</div>
            <div className="grid grid-cols-3 gap-2">
              {FEELINGS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFeeling(f.value)}
                  className="card tap flex flex-col items-center gap-1 py-3 transition"
                  style={feeling === f.value ? { boxShadow: `inset 0 0 0 2px ${color}` } : undefined}
                >
                  <span className="text-[28px]">{f.emoji}</span>
                  <span className="text-[15px] font-semibold">{f.label}</span>
                </button>
              ))}
            </div>

            <div className="section-title">Gêne éventuelle</div>
            <div className="grid grid-cols-3 gap-2">
              {DISCOMFORTS.map((d) => (
                <button
                  key={d.value}
                  onClick={() => setDiscomfort(d.value)}
                  className={`chip h-12 ${discomfort === d.value ? 'chip-on' : ''}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            {discomfort === 'douleur' && (
              <Card className="mt-3 p-4">
                <div className="text-[15px] font-semibold">Quel exercice a provoqué la douleur ?</div>
                <PainPicker ids={record.exercises.map((e) => e.id)} selected={painful} onChange={setPainful} />
                <p className="muted mt-3 text-[13px]">Sans choix précis, tous les exercices de la séance reviennent un cran en arrière.</p>
              </Card>
            )}
            <button className="btn-primary mt-6 h-14 w-full text-[18px] disabled:opacity-40" disabled={!feeling || !discomfort} onClick={save}>
              Enregistrer
            </button>
          </>
        ) : (
          <div className="fade-in">
            <Card className="mt-5 p-5">
              <p className="text-[17px] leading-snug">{CHEERS[feeling!][cheer]}</p>
              {result.candidates.length > 0 && (
                <p className="muted mt-3 text-[15px]">
                  Si tu te sens bien demain, progression prévue pour : {result.candidates.map((id) => getExercise(id).name).join(', ')}.
                  Je te demanderai comment tu te sens à ta prochaine ouverture de l’application.
                </p>
              )}
            </Card>
            {result.regressed.length > 0 && (
              <Card className="mt-3 p-4" >
                <div className="flex items-center gap-2 font-bold" style={{ color: '#FF9F0A' }}>
                  <Icon name="alert" size={20} /> Prudence
                </div>
                <p className="mt-2 text-[15px] leading-snug">{PAIN_CAUTION}</p>
                <p className="muted mt-2 text-[14px]">Revient à un niveau plus facile : {result.regressed.map((id) => getExercise(id).name).join(', ')}.</p>
                <button className="btn-secondary mt-3 w-full" onClick={onOpenRedFlags}>Voir les signes d’alerte</button>
              </Card>
            )}
            <button className="btn-primary mt-6 h-14 w-full text-[18px]" onClick={onDone}>Terminer</button>
          </div>
        )}
      </div>
    </div>
  );
}
