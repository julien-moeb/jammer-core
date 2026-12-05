/**
 * Maintien de l'écran allumé pendant la séance (Screen Wake Lock API, iOS 16.4 et plus).
 * iOS relâche le verrou quand l'app passe en arrière-plan : on le redemande au retour.
 */

let sentinel: WakeLockSentinel | null = null;
let wanted = false;

async function request() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try {
    sentinel = await navigator.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      sentinel = null;
    });
  } catch {
    /* refus (économie d'énergie) : repli silencieux */
  }
}

function onVisibility() {
  if (wanted && document.visibilityState === 'visible' && !sentinel) void request();
}

export function keepAwake() {
  wanted = true;
  document.addEventListener('visibilitychange', onVisibility);
  void request();
}

export function releaseAwake() {
  wanted = false;
  document.removeEventListener('visibilitychange', onVisibility);
  void sentinel?.release();
  sentinel = null;
}

export function wakeLockSupported(): boolean {
  return 'wakeLock' in navigator;
}
