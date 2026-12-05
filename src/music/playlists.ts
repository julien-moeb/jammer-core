/**
 * Musique, niveau 1 (obligatoire, gratuit) :
 * l'utilisatrice lance sa musique dans l'app Musique ; elle continue en arrière-plan
 * et les sons de JAMMER CORE s'y superposent grâce à la session audio « ambient ».
 * Les liens de playlists (https://music.apple.com/...) ouvrent directement l'app Musique.
 */

export const MAX_PLAYLISTS = 5;

export function isAppleMusicUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' && (u.hostname === 'music.apple.com' || u.hostname.endsWith('.music.apple.com'));
  } catch {
    return false;
  }
}

/**
 * Ouvre la playlist. Sur iPhone, un lien universel music.apple.com ouvert depuis une
 * action de l'utilisatrice bascule vers l'app Musique ; ailleurs, il ouvre la page web.
 */
export function openPlaylist(url: string) {
  // Un lien <a> cliqué (plutôt que window.open) fonctionne en mode autonome comme dans un cadre intégré.
  const a = document.createElement('a');
  a.href = url.trim();
  a.target = '_blank';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
