import type { SessionId } from '../types';

export interface SessionTemplate {
  id: SessionId;
  title: string;
  subtitle: string;
  objective: string;
  warmup: string;
  cooldown: string;
  /**
   * Quatre emplacements de renforcement. Le premier identifiant de chaque emplacement
   * est l'exercice du document (semaine 1) ; les suivants sont les variantes autorisées
   * pour la rotation, de même catégorie et de même niveau de prudence.
   */
  slots: string[][];
}

export const SESSIONS: Record<SessionId, SessionTemplate> = {
  A: {
    id: 'A',
    title: 'Séance A',
    subtitle: 'Stabilité du tronc',
    objective: 'Stabiliser le bassin et le tronc sans cambrer ni bloquer la respiration.',
    warmup: 'warmup-a',
    cooldown: 'cooldown-a',
    slots: [
      ['dead-bug', 'curl-up-mcgill', 'dead-bug-ballon'],
      ['bird-dog', 'bird-dog-coude-genou'],
      ['planche-laterale-genoux', 'planche-ventrale-genoux', 'planche-laterale-pieds'],
      ['pont-fessier', 'pont-elastique'],
    ],
  },
  B: {
    id: 'B',
    title: 'Séance B',
    subtitle: 'Hanches et fessiers',
    objective: 'Renforcer les muscles qui contrôlent le bassin et les appuis latéraux.',
    warmup: 'warmup-b',
    cooldown: 'cooldown-b',
    slots: [
      ['pas-lateraux-elastique', 'monster-walk'],
      ['clamshell', 'abduction-allongee'],
      ['assis-debout', 'pont-unilateral'],
      ['equilibre-une-jambe', 'equilibre-yeux-fermes'],
    ],
  },
  C: {
    id: 'C',
    title: 'Séance C',
    subtitle: 'Contrôle et derby',
    objective: 'Contrôler les appuis et le tronc dans des mouvements fonctionnels.',
    warmup: 'warmup-c',
    cooldown: 'cooldown-c',
    slots: [
      ['charniere-hanches', 'charniere-baton'],
      ['fente-arriere-appui', 'montee-genou-equilibre'],
      ['pallof-press', 'pallof-fente'],
      ['pas-lateraux-controles', 'position-derby-iso', 'pas-croises'],
    ],
  },
};

/** Retours au calme proposés en rotation (semaines 2 à 4), toujours sans forcer. */
export const COOLDOWN_POOL = ['chat-vache', 'posture-enfant', 'piriforme-figure4', 'psoas-fente-basse'];

export const SESSION_ORDER: SessionId[] = ['A', 'B', 'C'];

export const SESSION_COLORS: Record<SessionId, string> = {
  A: '#FF4FA3',
  B: '#3CF2C4',
  C: '#2FA8FF',
};
