import { useEffect, useState } from 'react';
import * as MK from '../music/musickit';
import { onSpeaking } from '../audio/voice';
import { Card, Icon } from './ui';

/**
 * Lecteur intégré Apple Music (niveau 2, facultatif).
 * S'il n'est pas configuré ou si le jeton est refusé, il affiche une ligne discrète
 * et l'application continue normalement.
 */
export function MusicKitPlayer({ endpoint, compact }: { endpoint: string; compact?: boolean }) {
  const [state, setState] = useState<'loading' | 'unavailable' | 'signedOut' | 'ready'>('loading');
  const [playlists, setPlaylists] = useState<{ id: string; name: string }[]>([]);
  const [, force] = useState(0);

  useEffect(() => {
    let alive = true;
    MK.initMusicKit(endpoint).then(async (inst) => {
      if (!alive) return;
      if (!inst) return setState('unavailable');
      MK.onMusicKitChange(() => force((n) => n + 1));
      if (inst.isAuthorized) {
        setPlaylists(await MK.libraryPlaylists());
        setState('ready');
      } else setState('signedOut');
    });
    // Baisse automatique du volume pendant les annonces vocales.
    const off = onSpeaking((speaking) => MK.duck(speaking));
    return () => {
      alive = false;
      off();
    };
  }, [endpoint]);

  if (state === 'loading') return null;
  if (state === 'unavailable') {
    return compact ? null : (
      <p className="muted mt-3 px-1 text-[13px]">Lecteur Apple Music intégré indisponible (jeton ou connexion). L’application fonctionne sans.</p>
    );
  }

  return (
    <Card className="mt-3 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: 'linear-gradient(135deg,#FA2D48,#FF4FA3)' }}>
          <Icon name="music" size={20} className="text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold">Apple Music</div>
          <div className="muted truncate text-[13px]">{MK.nowPlaying() ?? (state === 'ready' ? 'Choisis une playlist' : 'Connexion nécessaire')}</div>
        </div>
        {state === 'ready' && (
          <>
            <button className="tap fill flex items-center justify-center rounded-full" onClick={() => MK.togglePlay()} aria-label="Lecture ou pause">
              <Icon name={MK.isPlaying() ? 'pause' : 'play'} size={18} />
            </button>
            <button className="tap fill flex items-center justify-center rounded-full" onClick={() => MK.nextTrack()} aria-label="Morceau suivant">
              <Icon name="next" size={18} />
            </button>
          </>
        )}
      </div>
      {state === 'signedOut' && (
        <button
          className="btn-secondary mt-3 w-full"
          onClick={async () => {
            if (await MK.authorize()) {
              setPlaylists(await MK.libraryPlaylists());
              setState('ready');
            }
          }}
        >
          Se connecter à Apple Music
        </button>
      )}
      {state === 'ready' && !compact && playlists.length > 0 && (
        <select
          className="fill mt-3 h-11 w-full rounded-xl px-3"
          defaultValue=""
          onChange={(e) => e.target.value && MK.playPlaylist(e.target.value)}
        >
          <option value="" disabled>Lancer une playlist de ma bibliothèque…</option>
          {playlists.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      )}
    </Card>
  );
}
