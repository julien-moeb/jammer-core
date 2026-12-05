import { useRef, useState } from 'react';
import { Card, Icon, ScreenHeader, Segmented, Toggle } from '../components/ui';
import { SAFETY_INTRO, SILENT_MODE_NOTE } from '../data/safety';
import { audio, SOUND_THEME_LABELS } from '../audio/sounds';
import { speak, voiceAvailable } from '../audio/voice';
import { wakeLockSupported } from '../audio/wakeLock';
import { EQUIPMENT_LABELS } from '../engine/plan';
import { dayName, programStartFor, sortDays, toISODate, validateDays } from '../engine/schedule';
import { isAppleMusicUrl, MAX_PLAYLISTS, openPlaylist } from '../music/playlists';
import { downloadBackup, makeBackup, parseBackup } from '../storage/backup';
import { defaultSettings } from '../storage/settings';
import { emptyProgress } from '../engine/progression';
import { useStore } from '../state/store';
import type { Equipment, SoundTheme, ThemeMode } from '../types';

function SliderRow({ label, value, min, max, step = 1, unit, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void;
}) {
  return (
    <div className="px-4 py-2.5" style={{ borderTop: '0.5px solid var(--separator)' }}>
      <div className="flex items-center justify-between text-[16px]">
        <span>{label}</span>
        <span className="muted tabular-nums">{value} {unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
    </div>
  );
}

function ToggleRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="row">
      <div>
        <div className="text-[16px]">{label}</div>
        {hint && <div className="muted text-[13px]">{hint}</div>}
      </div>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

export function SettingsScreen({ onOpenRedFlags }: { onOpenRedFlags: () => void }) {
  const { settings, updateSettings, progress, history, replaceAll } = useStore();
  const [days, setDays] = useState<number[]>(settings.days);
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const daysError = validateDays(days);

  const toggleDay = (d: number) => {
    const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d];
    setDays(next);
    if (!validateDays(next)) updateSettings({ days: sortDays(next), moves: {} });
  };

  const addPlaylist = () => {
    if (!isAppleMusicUrl(newUrl)) return setMessage('Le lien doit commencer par https://music.apple.com/');
    updateSettings({ playlists: [...settings.playlists, { name: newName.trim() || `Playlist ${settings.playlists.length + 1}`, url: newUrl.trim() }] });
    setNewName('');
    setNewUrl('');
    setMessage(null);
  };

  const onImport = async (file: File) => {
    try {
      const b = parseBackup(await file.text());
      await replaceAll({ ...defaultSettings(), ...b.settings }, b.progress, b.history);
      setDays(b.settings.days);
      setMessage(`Import réussi : ${b.history.length} séance(s).`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Import impossible.');
    }
  };

  const testSound = (s: SoundTheme) => {
    audio.unlock();
    audio.play('workEnd', s);
  };

  return (
    <div className="fade-in px-4">
      <ScreenHeader title="Réglages" />

      <div className="section-title">Minuteurs</div>
      <Card>
        <div className="row"><span className="text-[16px]">Préparation avant chaque exercice</span><span className="muted">{settings.prepareSec} s</span></div>
        <SliderRow label="Pause entre séries et exercices" value={settings.restSec} min={10} max={90} step={5} unit="s" onChange={(v) => updateSettings({ restSec: v })} />
        <SliderRow label="Préparation" value={settings.prepareSec} min={3} max={15} unit="s" onChange={(v) => updateSettings({ prepareSec: v })} />
        <SliderRow label="Tempo d’une répétition" value={settings.secondsPerRep} min={2} max={6} unit="s" onChange={(v) => updateSettings({ secondsPerRep: v })} />
      </Card>

      <div className="section-title">Sons et voix</div>
      <Card>
        <ToggleRow label="Bips des 3 dernières secondes" checked={settings.beeps} onChange={(v) => updateSettings({ beeps: v })} />
        <ToggleRow label="Métronome" hint="Un clic à chaque répétition" checked={settings.metronome} onChange={(v) => updateSettings({ metronome: v })} />
        <ToggleRow
          label="Annonce vocale"
          hint={voiceAvailable() ? 'Annonce le prochain exercice (voix française)' : 'Non disponible sur cet appareil'}
          checked={settings.voice}
          onChange={(v) => { updateSettings({ voice: v }); if (v) speak('Annonces vocales activées'); }}
        />
        <SliderRow label="Volume" value={Math.round(settings.volume * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => updateSettings({ volume: v / 100 })} />
        <div className="px-4 pb-3 pt-1" style={{ borderTop: '0.5px solid var(--separator)' }}>
          <div className="py-2 text-[16px]">Son</div>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(SOUND_THEME_LABELS) as SoundTheme[]).map((s) => (
              <button key={s} className={`chip ${settings.sound === s ? 'chip-on' : ''}`} onClick={() => { updateSettings({ sound: s }); testSound(s); }}>
                {SOUND_THEME_LABELS[s]}
              </button>
            ))}
          </div>
        </div>
      </Card>
      <p className="muted px-1 pt-2 text-[13px] leading-snug">
        {SILENT_MODE_NOTE} Les bips se mélangent à ta musique sans l’interrompre.
        {!wakeLockSupported() && ' Le maintien de l’écran allumé n’est pas pris en charge par ce navigateur.'}
      </p>

      <div className="section-title">Jours d’entraînement</div>
      <Card className="p-4">
        <div className="grid grid-cols-7 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button
              key={d}
              onClick={() => toggleDay(d)}
              className={`tap rounded-xl text-[13px] font-semibold capitalize ${days.includes(d) ? 'chip-on' : 'fill'}`}
            >
              {dayName(d).slice(0, 3)}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[14px]" style={{ color: daysError ? '#FF9F0A' : 'var(--muted)' }}>
          {daysError ?? `Séance A le ${dayName(sortDays(days)[0])}, B le ${dayName(sortDays(days)[1])}, C le ${dayName(sortDays(days)[2])}.`}
        </p>
      </Card>

      <div className="section-title">Matériel disponible</div>
      <Card>
        {(Object.keys(EQUIPMENT_LABELS) as Equipment[]).map((e) => (
          <ToggleRow
            key={e}
            label={EQUIPMENT_LABELS[e]}
            checked={settings.equipment[e]}
            onChange={(v) => updateSettings({ equipment: { ...settings.equipment, [e]: v } })}
          />
        ))}
      </Card>
      <p className="muted px-1 pt-2 text-[13px]">Les variantes qui demandent un matériel absent sont écartées de la rotation.</p>

      <div className="section-title">Musique</div>
      <Card>
        <div className="px-4 py-3 text-[14px] leading-snug">
          Lance ta musique dans l’app Musique : elle continue en arrière-plan et les sons de Jammer Core s’y superposent.
          Enregistre jusqu’à {MAX_PLAYLISTS} playlists pour le bouton « Ma musique ».
        </div>
        {settings.playlists.map((p, i) => (
          <div key={i} className="row">
            <button className="flex flex-1 items-center gap-2 text-left" onClick={() => updateSettings({ selectedPlaylist: i })}>
              <span className="flex h-6 w-6 items-center justify-center rounded-full" style={{ background: settings.selectedPlaylist === i ? 'var(--rest)' : 'var(--fill-strong)' }}>
                {settings.selectedPlaylist === i && <Icon name="check" size={14} className="text-black" />}
              </span>
              <span className="truncate text-[16px]">{p.name}</span>
            </button>
            <button className="tap muted" onClick={() => openPlaylist(p.url)} aria-label="Ouvrir"><Icon name="play" size={18} /></button>
            <button
              className="tap text-[14px]"
              style={{ color: '#FF453A' }}
              onClick={() => updateSettings({ playlists: settings.playlists.filter((_, j) => j !== i), selectedPlaylist: 0 })}
            >
              Retirer
            </button>
          </div>
        ))}
        {settings.playlists.length < MAX_PLAYLISTS && (
          <div className="flex flex-col gap-2 px-4 py-3" style={{ borderTop: '0.5px solid var(--separator)' }}>
            <input className="fill h-11 rounded-xl px-3" placeholder="Nom (ex. : Échauffement derby)" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <input className="fill h-11 rounded-xl px-3" placeholder="https://music.apple.com/…" inputMode="url" autoCapitalize="off" autoCorrect="off" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} />
            <button className="btn-secondary h-11" onClick={addPlaylist}><Icon name="plus" size={18} /> Ajouter la playlist</button>
          </div>
        )}
      </Card>

      <div className="section-title">Lecteur Apple Music intégré (facultatif)</div>
      <Card>
        <ToggleRow
          label="Activer MusicKit"
          hint="Demande un compte Apple Developer et un serveur de jeton"
          checked={settings.musicKit.enabled}
          onChange={(v) => updateSettings({ musicKit: { ...settings.musicKit, enabled: v } })}
        />
        {settings.musicKit.enabled && (
          <div className="px-4 py-3" style={{ borderTop: '0.5px solid var(--separator)' }}>
            <input
              className="fill h-11 w-full rounded-xl px-3"
              placeholder="Adresse du serveur de jeton (https://…)"
              inputMode="url"
              autoCapitalize="off"
              value={settings.musicKit.tokenEndpoint}
              onChange={(e) => updateSettings({ musicKit: { ...settings.musicKit, tokenEndpoint: e.target.value.trim() } })}
            />
            <p className="muted mt-2 text-[13px] leading-snug">
              Le jeton développeur ne doit jamais être placé dans l’application : il est délivré par une petite fonction serveur (voir le README). Sans configuration, l’application fonctionne normalement.
            </p>
          </div>
        )}
      </Card>

      <div className="section-title">Apparence</div>
      <Card className="p-3">
        <Segmented<ThemeMode>
          value={settings.theme}
          onChange={(v) => updateSettings({ theme: v })}
          options={[
            { value: 'system', label: 'Système' },
            { value: 'dark', label: 'Sombre' },
            { value: 'light', label: 'Clair' },
          ]}
        />
      </Card>

      <div className="section-title">Données</div>
      <Card>
        <button className="row w-full text-left text-[16px]" onClick={() => downloadBackup(makeBackup(settings, progress, history))}>
          <span>Exporter mes données (JSON)</span><Icon name="download" size={20} className="muted" />
        </button>
        <button className="row w-full text-left text-[16px]" onClick={() => fileRef.current?.click()}>
          <span>Importer une sauvegarde</span><Icon name="upload" size={20} className="muted" />
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
        {!confirmReset ? (
          <button className="row w-full text-left text-[16px]" style={{ color: '#FF453A' }} onClick={() => setConfirmReset(true)}>
            Tout réinitialiser
          </button>
        ) : (
          <div className="row">
            <span className="text-[15px]">Effacer réglages, progression et historique ?</span>
            <div className="flex gap-2">
              <button className="chip text-[14px]" onClick={() => setConfirmReset(false)}>Non</button>
              <button
                className="chip text-[14px]"
                style={{ background: '#FF453A', color: '#fff' }}
                onClick={async () => {
                  await replaceAll({ ...defaultSettings(), onboarded: true, programStart: programStartFor(toISODate(new Date()), [1, 3, 5]) }, emptyProgress(), []);
                  setDays([1, 3, 5]);
                  setConfirmReset(false);
                }}
              >
                Effacer
              </button>
            </div>
          </div>
        )}
      </Card>
      {message && <p className="px-1 pt-2 text-[14px]" style={{ color: 'var(--rest)' }}>{message}</p>}

      <div className="section-title">Sécurité</div>
      <Card className="p-4">
        <p className="text-[15px] leading-snug">{SAFETY_INTRO}</p>
        <button className="btn-secondary mt-3 w-full" onClick={onOpenRedFlags}>
          <Icon name="alert" size={18} className="text-[#FF9F0A]" /> Signes d’alerte
        </button>
      </Card>

      <p className="muted px-1 pb-2 pt-6 text-center text-[13px]">
        JAMMER CORE · « Un dos solide pour tenir la piste. »<br />Données stockées uniquement sur cet appareil.
      </p>
    </div>
  );
}
