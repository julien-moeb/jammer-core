/**
 * Musique, niveau 2 (FACULTATIF, isolé) : lecteur intégré MusicKit JS v3.
 *
 * Prérequis (rappelés dans le README) :
 * - adhésion payante au programme Apple Developer ;
 * - création d'une clé MusicKit (fichier .p8) dans le compte développeur ;
 * - génération d'un jeton développeur : JWT signé ES256, validité maximale de 6 mois.
 *   Ce jeton ne doit JAMAIS figurer dans le code client : une petite fonction serveur
 *   (voir server/musickit-token-worker.js, Cloudflare Worker) le délivre à l'adresse
 *   saisie dans les réglages.
 *
 * Ce module ne bloque jamais l'application : chaque appel échoue silencieusement
 * s'il n'est pas configuré, et le script MusicKit n'est chargé qu'à l'activation.
 */

const SCRIPT_URL = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';

/* Types minimaux de MusicKit JS utilisés ici. */
interface MKPlaylist {
  id: string;
  attributes?: { name?: string };
}
interface MKInstance {
  authorize(): Promise<string>;
  unauthorize(): Promise<void>;
  isAuthorized: boolean;
  setQueue(opts: { playlist: string }): Promise<unknown>;
  play(): Promise<void>;
  pause(): void;
  skipToNextItem(): Promise<void>;
  volume: number;
  playbackState: number;
  nowPlayingItem?: { title?: string; artistName?: string };
  addEventListener(name: string, cb: () => void): void;
  api: { music(path: string, params?: Record<string, unknown>): Promise<{ data: { data: MKPlaylist[] } }> };
}
interface MKGlobal {
  configure(opts: { developerToken: string; app: { name: string; build: string } }): Promise<MKInstance>;
  getInstance(): MKInstance;
}

declare global {
  interface Window {
    MusicKit?: MKGlobal;
  }
}

let instance: MKInstance | null = null;
let loading: Promise<MKInstance | null> | null = null;
let savedVolume = 1;

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.MusicKit) return resolve();
    const s = document.createElement('script');
    s.src = SCRIPT_URL;
    s.async = true;
    s.onerror = () => reject(new Error('Script MusicKit indisponible (hors ligne ?)'));
    document.addEventListener('musickitloaded', () => resolve(), { once: true });
    document.head.appendChild(s);
  });
}

async function fetchDeveloperToken(endpoint: string): Promise<string> {
  const res = await fetch(endpoint, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Jeton refusé (${res.status})`);
  const data = (await res.json()) as { token?: string };
  if (!data.token) throw new Error('Réponse sans jeton');
  return data.token;
}

export async function initMusicKit(tokenEndpoint: string): Promise<MKInstance | null> {
  if (instance) return instance;
  if (!tokenEndpoint) return null;
  loading ??= (async () => {
    try {
      const [token] = await Promise.all([fetchDeveloperToken(tokenEndpoint), loadScript()]);
      instance = await window.MusicKit!.configure({
        developerToken: token,
        app: { name: 'JAMMER CORE', build: '1.0.0' },
      });
      return instance;
    } catch (e) {
      console.warn('[MusicKit] non disponible :', e);
      loading = null;
      return null;
    }
  })();
  return loading;
}

export async function authorize(): Promise<boolean> {
  if (!instance) return false;
  try {
    await instance.authorize();
    return instance.isAuthorized;
  } catch {
    return false;
  }
}

export async function libraryPlaylists(): Promise<{ id: string; name: string }[]> {
  if (!instance?.isAuthorized) return [];
  try {
    const res = await instance.api.music('/v1/me/library/playlists', { limit: 50 });
    return res.data.data.map((p) => ({ id: p.id, name: p.attributes?.name ?? 'Playlist' }));
  } catch {
    return [];
  }
}

export async function playPlaylist(id: string) {
  if (!instance) return;
  try {
    await instance.setQueue({ playlist: id });
    await instance.play();
  } catch (e) {
    console.warn('[MusicKit] lecture impossible :', e);
  }
}

export function togglePlay() {
  if (!instance) return;
  // 2 = lecture en cours dans MusicKit.PlaybackStates
  if (instance.playbackState === 2) instance.pause();
  else void instance.play();
}

export function nextTrack() {
  void instance?.skipToNextItem().catch(() => undefined);
}

export function isPlaying(): boolean {
  return instance?.playbackState === 2;
}

export function nowPlaying(): string | null {
  const item = instance?.nowPlayingItem;
  return item?.title ? `${item.title}${item.artistName ? ` · ${item.artistName}` : ''}` : null;
}

/** Baisse automatique du volume pendant les annonces vocales. */
export function duck(on: boolean) {
  if (!instance) return;
  if (on) {
    savedVolume = instance.volume || 1;
    instance.volume = Math.min(savedVolume, 0.25);
  } else {
    instance.volume = savedVolume;
  }
}

export function musicKitReady(): boolean {
  return instance !== null;
}

export function onMusicKitChange(cb: () => void) {
  instance?.addEventListener('playbackStateDidChange', cb);
  instance?.addEventListener('nowPlayingItemDidChange', cb);
}
