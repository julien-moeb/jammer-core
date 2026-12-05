// Modèle de données de JAMMER CORE

export type SessionId = 'A' | 'B' | 'C';
export type Category = 'warmup' | 'strength' | 'cooldown';
export type Mode = 'time' | 'reps';
/**
 * Côté :
 * - bilateral : les deux côtés travaillent ensemble (pont fessier) ;
 * - alternate : on alterne gauche et droite dans la même série (dead bug) ;
 * - perSide : un côté complet, puis l'autre (planche latérale, clamshell).
 */
export type Side = 'bilateral' | 'alternate' | 'perSide';
export type Equipment = 'tapis' | 'elastique' | 'ballon' | 'chaise' | 'support' | 'baton' | 'coussin';
export type Level = 1 | 2 | 3;

export interface ExerciseDefaults {
  sets: number;
  /** Fourchette de répétitions (par côté si alterné ou perSide). */
  reps?: [number, number];
  /** Fourchette de durée en secondes (par côté si perSide). */
  duration?: [number, number];
  /** Pause en fin de mouvement (s), par exemple 2 s pour le bird-dog. */
  hold?: number;
  /** Tempo estimé d'une répétition (s), sert au métronome et à l'estimation. */
  secondsPerRep?: number;
  /** Pause entre les séries (s). La valeur des réglages s'applique si absente. */
  rest?: number;
}

export interface Variant {
  /** Identifiant d'un exercice de la bibliothèque, si la variante en est un. */
  id?: string;
  text: string;
}

export interface Exercise {
  id: string;
  name: string;
  session: SessionId;
  category: Category;
  muscles: string[];
  steps: string[];
  cautions: string[];
  equipment: Equipment[];
  level: Level;
  mode: Mode;
  defaults: ExerciseDefaults;
  side: Side;
  easier?: Variant;
  harder?: Variant;
  /** Exercice d'ancrage : revient au moins une semaine sur deux. */
  anchor?: boolean;
  /** L'exercice se fait avec un élastique dont la résistance peut progresser. */
  usesBand?: boolean;
  /** Identifiant du schéma animé. */
  animation: string;
  /** Vidéo personnelle facultative (MP4 local ou lien), lue en boucle sans son. */
  videoUrl?: string;
  /** Libellé court pour les pas ou directions (« pas par direction »). */
  unitLabel?: string;
}

/** Une marche de progression : une seule variable change entre deux marches. */
export interface Prescription {
  reps?: number;
  duration?: number;
  hold: number;
  band: number;
}

export interface PlannedExercise {
  exercise: Exercise;
  sets: number;
  prescription: Prescription;
  rest: number;
  step: number;
  /** Variante de rotation (remplace l'exercice du document cette semaine). */
  rotated?: boolean;
  replaces?: string;
}

export type Feeling = 'facile' | 'adapte' | 'difficile';
export type Discomfort = 'aucune' | 'legere' | 'douleur';
export type NextDay = 'bien' | 'courbatures' | 'douleur';

export interface SessionRecord {
  id: string;
  date: string; // ISO
  sessionId: SessionId;
  weekIndex: number;
  cycle: number;
  weekInCycle: number;
  durationSec: number;
  exercises: { id: string; step: number; completedSets: number; skipped?: boolean; painful?: boolean }[];
  feeling?: Feeling;
  discomfort?: Discomfort;
  painfulExercises?: string[];
  nextDay?: NextDay;
}

export type SoundTheme = 'cristal' | 'bip' | 'bois' | 'arcade';
export type ThemeMode = 'system' | 'dark' | 'light';

export interface Playlist {
  name: string;
  url: string;
}

export interface Settings {
  onboarded: boolean;
  safetyAccepted: boolean;
  /** Jours d'entraînement (0 = dimanche, 1 = lundi...). */
  days: number[];
  restSec: number;
  prepareSec: number;
  secondsPerRep: number;
  sound: SoundTheme;
  volume: number;
  beeps: boolean;
  metronome: boolean;
  voice: boolean;
  equipment: Record<Equipment, boolean>;
  theme: ThemeMode;
  playlists: Playlist[];
  selectedPlaylist: number;
  musicKit: { enabled: boolean; tokenEndpoint: string };
  /** Date ISO (lundi) du début du programme. */
  programStart: string;
  /** Déplacements de séances : clé = index de semaine, valeur = date ISO par séance. */
  moves: Record<string, Partial<Record<SessionId, string>>>;
}

export interface ProgressEntry {
  step: number;
  easyStreak: number;
}

export interface ProgressChange {
  date: string;
  exerciseId: string;
  from: number;
  to: number;
  reason: 'progression' | 'regression';
}

export interface ProgressState {
  exercises: Record<string, ProgressEntry>;
  changes: ProgressChange[];
  /** Progression en attente de la vérification du lendemain. */
  pending?: { recordId: string; date: string; candidates: string[] };
}
