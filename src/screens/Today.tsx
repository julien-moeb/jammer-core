import { useMemo } from 'react';
import { SESSIONS, SESSION_COLORS } from '../data/sessions';
import { EARLY_WEEKS_NOTE, INTENSITY_GUIDE, INTENSITY_RULES, RESERVE_RULE } from '../data/safety';
import { describePrescription } from '../engine/progression';
import { computeToday, formatDay, weekStreak } from '../engine/schedule';
import { EQUIPMENT_LABELS, equipmentFor } from '../engine/plan';
import { openPlaylist } from '../music/playlists';
import { useStore } from '../state/store';
import { minutes, sessionFor } from '../state/program';
import { useToday } from '../state/hooks';
import { Card, Icon, Logo, Pill, Ring, ScreenHeader, SessionBadge } from '../components/ui';
import { MusicKitPlayer } from '../components/MusicKitPlayer';
import type { SessionId } from '../types';

interface Props {
  onStart: (sessionId: SessionId, weekIndex: number) => void;
  onOpenRedFlags: () => void;
  onGoSettings: () => void;
}

export function Today({ onStart, onOpenRedFlags, onGoSettings }: Props) {
  const { settings, progress, history, updateSettings } = useStore();
  const today = useToday();
  const info = useMemo(() => computeToday(today, settings, history), [today, settings, history]);
  const streak = weekStreak(history, info.weekIndex);
  const session = info.next ? sessionFor(info.next.sessionId, info.weekIndex, settings, progress) : null;
  const early = info.cycle === 0 && info.weekInCycle <= 2;
  const playlist = settings.playlists[settings.selectedPlaylist] ?? settings.playlists[0];

  const statusText = (() => {
    if (!info.next) return null;
    const { status, date } = info.next;
    if (status === 'today') return 'Prévue aujourd’hui';
    if (status === 'late') return `À rattraper (prévue ${formatDay(date, false)})`;
    return `Prévue ${formatDay(date, false)}`;
  })();

  return (
    <div className="fade-in px-4">
      <ScreenHeader
        title="Aujourd’hui"
        subtitle={formatDay(today)}
        right={<Logo size={40} />}
      />

      {/* Séance du jour */}
      {info.next && session ? (
        <Card className="overflow-hidden">
          <div
            className="p-5"
            style={{ background: `linear-gradient(160deg, ${SESSION_COLORS[info.next.sessionId]}26, transparent 70%)` }}
          >
            <div className="flex items-center gap-3">
              <SessionBadge id={info.next.sessionId} size={52} />
              <div className="min-w-0">
                <div className="muted text-[13px] font-semibold">
                  Semaine {info.weekInCycle} sur 4 · cycle {info.cycle + 1}
                </div>
                <div className="text-[24px] font-bold leading-tight">{SESSIONS[info.next.sessionId].title}</div>
                <div className="text-[17px] font-medium" style={{ color: SESSION_COLORS[info.next.sessionId] }}>
                  {SESSIONS[info.next.sessionId].subtitle}
                </div>
              </div>
            </div>
            <p className="muted mt-3 text-[15px] leading-snug">{SESSIONS[info.next.sessionId].objective}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Pill color={SESSION_COLORS[info.next.sessionId]}>{statusText}</Pill>
              <Pill>
                <Icon name="timer" size={13} className="mr-1" /> environ {minutes(session.estimateMs)} min
              </Pill>
              {equipmentFor(session.plan).map((e) => (
                <Pill key={e}>{EQUIPMENT_LABELS[e]}</Pill>
              ))}
            </div>
          </div>
          <ol className="px-5 pb-2">
            {session.plan.map((p, i) => (
              <li key={i} className="flex items-center justify-between gap-3 border-t py-2.5" style={{ borderColor: 'var(--separator)' }}>
                <span className="min-w-0 flex-1 text-[15px] font-medium">
                  {p.exercise.name}
                  {p.rotated && <span className="ml-2 align-middle text-[11px] font-bold uppercase" style={{ color: 'var(--rest)' }}>variante</span>}
                </span>
                <span className="muted max-w-[52%] text-right text-[13px]">
                  {describePrescription(p.exercise, p.prescription, p.sets)}
                </span>
              </li>
            ))}
          </ol>
          {today < settings.programStart && (
            <p className="mx-5 mb-3 rounded-xl p-3 text-[14px]" style={{ background: 'rgba(60,242,196,.12)', color: 'var(--rest)' }}>
              Ton programme commence {formatDay(settings.programStart)}. Tu peux déjà faire une première séance pour découvrir les exercices.
            </p>
          )}
          {info.recoveryWarning && (
            <p className="mx-5 mb-3 rounded-xl p-3 text-[14px]" style={{ background: 'rgba(47,168,255,.12)', color: 'var(--side)' }}>
              Tu as fait une séance hier ou aujourd’hui : garde si possible un jour de récupération.
            </p>
          )}
          <div className="flex gap-3 px-5 pb-5">
            <button className="btn-primary h-14 flex-1 text-[18px]" onClick={() => onStart(info.next!.sessionId, info.weekIndex)}>
              <Icon name="play" size={20} /> Commencer
            </button>
            {playlist && (
              <button className="btn-secondary h-14" onClick={() => openPlaylist(playlist.url)} aria-label="Ma musique">
                <Icon name="music" size={20} /> Ma musique
              </button>
            )}
          </div>
        </Card>
      ) : (
        <Card className="p-6 text-center">
          <div className="text-[44px]">⭐</div>
          <div className="mt-1 text-[22px] font-bold">Semaine terminée</div>
          <p className="muted mt-1 text-[15px]">
            Les trois séances sont faites. Récupère bien : la semaine prochaine apporte de nouvelles variantes.
          </p>
        </Card>
      )}

      {!playlist && (
        <button onClick={onGoSettings} className="card mt-3 flex w-full items-center gap-3 p-4 text-left">
          <Icon name="music" className="shrink-0" />
          <span className="flex-1 text-[15px]">
            <b>Ma musique</b>
            <span className="muted block text-[13px]">Ajoute une playlist Apple Music dans les réglages.</span>
          </span>
          <Icon name="chevron" size={18} className="muted" />
        </button>
      )}

      {settings.musicKit.enabled && settings.musicKit.tokenEndpoint && (
        <MusicKitPlayer endpoint={settings.musicKit.tokenEndpoint} />
      )}

      {early && (
        <Card className="mt-3 flex gap-3 p-4">
          <Icon name="info" className="shrink-0" />
          <p className="text-[15px] leading-snug">
            <b>Semaines 1 et 2 :</b> versions les plus faciles et bas des fourchettes. {EARLY_WEEKS_NOTE}
          </p>
        </Card>
      )}

      {/* Anneau hebdomadaire et série */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Card className="flex flex-col items-center p-4">
          <Ring value={info.done.length} max={3} size={112} stroke={14} gradient={['#FF4FA3', '#FF2D55']}>
            <div className="text-[30px] font-bold leading-none">{info.done.length}<span className="muted text-[17px]">/3</span></div>
          </Ring>
          <div className="mt-2 text-[14px] font-semibold">Cette semaine</div>
          <div className="mt-1 flex gap-1.5">
            {(['A', 'B', 'C'] as SessionId[]).map((s) => (
              <span key={s} className="h-2 w-6 rounded-full" style={{ background: info.done.includes(s) ? SESSION_COLORS[s] : 'var(--fill-strong)' }} />
            ))}
          </div>
        </Card>
        <Card className="flex flex-col items-center justify-center p-4 text-center">
          <Icon name="flame" size={34} className="text-[#FF4FA3]" />
          <div className="mt-1 text-[34px] font-bold leading-none">{streak}</div>
          <div className="mt-1 text-[14px] font-semibold">semaine{streak > 1 ? 's' : ''} réussie{streak > 1 ? 's' : ''}</div>
          <div className="muted mt-0.5 text-[12px]">à la suite (2 séances ou plus)</div>
        </Card>
      </div>

      {/* Repère d'intensité */}
      <div className="section-title">Repère d’intensité</div>
      <Card className="p-4">
        <div className="flex flex-wrap gap-2">
          {INTENSITY_GUIDE.map((t) => (
            <Pill key={t} color="#3CF2C4">{t}</Pill>
          ))}
        </div>
        <p className="muted mt-3 text-[14px] leading-snug">{INTENSITY_RULES} {RESERVE_RULE}</p>
      </Card>

      <button onClick={onOpenRedFlags} className="card mt-3 flex w-full items-center gap-3 p-4 text-left">
        <Icon name="alert" className="shrink-0 text-[#FF9F0A]" />
        <span className="flex-1 text-[15px] font-semibold">Signes d’alerte à connaître</span>
        <Icon name="chevron" size={18} className="muted" />
      </button>

      {!settings.safetyAccepted && (
        <button className="btn-secondary mt-3 w-full" onClick={() => updateSettings({ safetyAccepted: true })}>
          J’ai lu les consignes de sécurité
        </button>
      )}
    </div>
  );
}
