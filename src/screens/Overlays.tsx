import { useState } from 'react';
import { Icon, Logo, Modal, Sheet } from '../components/ui';
import { PainPicker } from '../components/PainPicker';
import {
  INTENSITY_GUIDE, INTENSITY_RULES, PAIN_CAUTION, SAFETY_DURING, SAFETY_INTRO, SAFETY_RED_FLAGS, SAFETY_RED_FLAGS_INTRO, SILENT_MODE_NOTE,
} from '../data/safety';
import { getExercise } from '../data/exercises';
import { applyNextDay } from '../engine/progression';
import { programStartFor, toISODate } from '../engine/schedule';
import { useStore } from '../state/store';
import type { NextDay } from '../types';
import { audio } from '../audio/sounds';
import { primeVoice } from '../audio/voice';

/** Écran d'alerte dédié (signes nécessitant une prise en charge urgente). */
export function RedFlags({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Signes d’alerte" z={80}>
      <div className="mt-4 rounded-2xl p-4" style={{ background: 'rgba(255,69,58,.12)' }}>
        <div className="flex items-center gap-2 text-[17px] font-bold" style={{ color: '#FF453A' }}>
          <Icon name="alert" /> Urgence médicale
        </div>
        <p className="mt-2 text-[16px] leading-snug">{SAFETY_RED_FLAGS_INTRO}</p>
        <ul className="mt-2 list-disc pl-5 text-[16px] font-semibold leading-relaxed">
          {SAFETY_RED_FLAGS.map((f) => <li key={f}>{f}</li>)}
        </ul>
        <p className="mt-3 text-[15px]">Dans ce cas, arrête les exercices et appelle le 15 (ou le 112).</p>
        <a href="tel:15" className="btn mt-3 w-full text-white" style={{ background: '#FF453A' }}>Appeler le 15</a>
      </div>
      <h3 className="section-title">Pendant chaque exercice</h3>
      <p className="text-[15px] leading-snug">{SAFETY_DURING} Le bouton « Gêne », toujours visible, retire l’exercice et propose une variante plus facile.</p>
      <h3 className="section-title">Repère d’intensité</h3>
      <p className="text-[15px] leading-snug">{INTENSITY_GUIDE.join(', ')}. {INTENSITY_RULES}</p>
      <h3 className="section-title">Avant de commencer</h3>
      <p className="text-[15px] leading-snug">{SAFETY_INTRO}</p>
    </Sheet>
  );
}

/** Premier lancement : accroche, message de sécurité, informations iPhone. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState(0);
  const { updateSettings, settings } = useStore();
  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto" style={{ background: 'radial-gradient(130% 70% at 50% 0%, #2a1660 0%, #07060D 65%)', color: '#f6f3ff' }}>
      <div className="safe-top safe-bottom mx-auto flex w-full max-w-md flex-1 flex-col px-6">
        {page === 0 ? (
          <div className="fade-in flex flex-1 flex-col items-center justify-center text-center">
            <Logo size={128} />
            <h1 className="mt-6 text-[40px] font-black tracking-tight">JAMMER CORE</h1>
            <p className="mt-2 text-[20px] font-medium" style={{ color: '#FF4FA3' }}>Un dos solide pour tenir la piste.</p>
            <p className="mt-6 text-[16px] leading-relaxed opacity-75">
              Trois séances de 20 minutes par semaine pour renforcer le tronc, les hanches et les fessiers, avec une rotation sur 4 semaines.
            </p>
          </div>
        ) : (
          <div className="fade-in flex flex-1 flex-col justify-center">
            <div className="flex items-center gap-2 text-[22px] font-bold" style={{ color: '#FF9F0A' }}>
              <Icon name="alert" size={26} /> Avant de commencer
            </div>
            <p className="mt-4 text-[18px] leading-relaxed">{SAFETY_INTRO}</p>
            <div className="mt-5 rounded-2xl p-4 text-[15px] leading-snug" style={{ background: 'rgba(255,69,58,.14)' }}>
              <b>{SAFETY_RED_FLAGS_INTRO}</b> {SAFETY_RED_FLAGS.join(' ')}
            </div>
            <div className="mt-3 rounded-2xl p-4 text-[15px] leading-snug" style={{ background: 'rgba(255,255,255,.08)' }}>
              <b>Sur iPhone :</b> {SILENT_MODE_NOTE} Ajoute l’application à l’écran d’accueil (Partager, puis « Sur l’écran d’accueil ») pour l’utiliser hors ligne et en plein écran.
            </div>
          </div>
        )}
        <div className="pb-4 pt-6">
          <div className="mb-4 flex justify-center gap-2">
            {[0, 1].map((i) => <span key={i} className="h-2 rounded-full transition-all" style={{ width: page === i ? 22 : 8, background: page === i ? '#FF4FA3' : 'rgba(255,255,255,.3)' }} />)}
          </div>
          <button
            className="btn-primary h-14 w-full text-[18px]"
            onClick={() => {
              audio.unlock();
              primeVoice();
              if (page === 0) setPage(1);
              else {
                const today = toISODate(new Date());
                updateSettings({ onboarded: true, safetyAccepted: true, programStart: programStartFor(today, settings.days) });
                onDone();
              }
            }}
          >
            {page === 0 ? 'Découvrir' : 'J’ai compris, c’est parti'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Rappel du lendemain, affiché à l'ouverture de l'application. */
export function NextDayCheck({ onClose, onOpenRedFlags }: { onClose: () => void; onOpenRedFlags: () => void }) {
  const { progress, setProgress, history, saveRecord } = useStore();
  const [answer, setAnswer] = useState<NextDay | null>(null);
  const [painful, setPainful] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const pending = progress.pending;
  const record = history.find((r) => r.id === pending?.recordId);

  const submit = async (a: NextDay) => {
    const date = new Date().toISOString().slice(0, 10);
    const res = applyNextDay(progress, a, date, painful);
    setProgress(res.state);
    if (record) await saveRecord({ ...record, nextDay: a });
    if (a === 'douleur') setDone(PAIN_CAUTION);
    else if (res.progressed.length) setDone(`Bien joué ! Progression d’un cran pour : ${res.progressed.map((id) => getExercise(id).name).join(', ')}.`);
    else setDone('Merci, c’est noté.');
  };

  return (
    <Modal open>
      {done ? (
        <>
          <p className="text-[17px] leading-snug">{done}</p>
          {answer === 'douleur' && <button className="btn-secondary mt-3 w-full" onClick={onOpenRedFlags}>Voir les signes d’alerte</button>}
          <button className="btn-primary mt-3 h-12 w-full" onClick={onClose}>Fermer</button>
        </>
      ) : (
        <>
          <div className="text-[20px] font-bold">Comment te sens-tu après ta dernière séance ?</div>
          <p className="muted mt-1 text-[14px]">La progression n’est appliquée que si le lendemain se passe bien.</p>
          <div className="mt-4 flex flex-col gap-2">
            <button className="btn-secondary h-12" onClick={() => submit('bien')}>😊 Bien</button>
            <button className="btn-secondary h-12" onClick={() => submit('courbatures')}>🙂 Courbatures légères</button>
            <button className="btn-secondary h-12" onClick={() => setAnswer('douleur')} style={answer === 'douleur' ? { boxShadow: 'inset 0 0 0 2px #FF9F0A' } : undefined}>😣 Douleur</button>
          </div>
          {answer === 'douleur' && (
            <div className="mt-3">
              <div className="text-[15px] font-semibold">Quel exercice semble en cause ? (facultatif)</div>
              <PainPicker ids={record?.exercises.map((e) => e.id) ?? []} selected={painful} onChange={setPainful} />
              <button className="btn-primary mt-3 h-12 w-full" onClick={() => submit('douleur')}>Valider</button>
            </div>
          )}
          <button className="muted tap mt-2 w-full text-[15px]" onClick={onClose}>Plus tard</button>
        </>
      )}
    </Modal>
  );
}
