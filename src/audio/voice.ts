/**
 * Annonces vocales facultatives (Web Speech API, voix française).
 * Le module musique peut s'abonner pour baisser le volume pendant l'annonce.
 */

type Listener = (speaking: boolean) => void;
const listeners = new Set<Listener>();
let cachedVoice: SpeechSynthesisVoice | null | undefined;

function frenchVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice !== undefined && cachedVoice !== null) return cachedVoice;
  const voices = window.speechSynthesis?.getVoices() ?? [];
  cachedVoice =
    voices.find((v) => v.lang === 'fr-FR' && /Amélie|Audrey|Marie|Thomas/i.test(v.name)) ??
    voices.find((v) => v.lang === 'fr-FR') ??
    voices.find((v) => v.lang.startsWith('fr')) ??
    null;
  return cachedVoice;
}

export function voiceAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function onSpeaking(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function speak(text: string) {
  if (!voiceAvailable()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  const v = frenchVoice();
  if (v) u.voice = v;
  u.rate = 1.02;
  u.onstart = () => listeners.forEach((l) => l(true));
  u.onend = u.onerror = () => listeners.forEach((l) => l(false));
  synth.speak(u);
}

/** Sur iOS, la synthèse vocale doit être amorcée par un geste : énoncé vide au premier toucher. */
export function primeVoice() {
  if (!voiceAvailable()) return;
  const u = new SpeechSynthesisUtterance('');
  u.volume = 0;
  window.speechSynthesis.speak(u);
}
