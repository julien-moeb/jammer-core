import type { ProgressState, SessionRecord, Settings } from '../types';

/** Export et import JSON de toutes les données (réglages, progression, historique). */

export interface Backup {
  app: 'jammer-core';
  version: 1;
  exportedAt: string;
  settings: Settings;
  progress: ProgressState;
  history: SessionRecord[];
}

export function makeBackup(settings: Settings, progress: ProgressState, history: SessionRecord[]): Backup {
  return { app: 'jammer-core', version: 1, exportedAt: new Date().toISOString(), settings, progress, history };
}

export function downloadBackup(b: Backup) {
  const blob = new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jammer-core-${b.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackup(text: string): Backup {
  const data = JSON.parse(text) as Partial<Backup>;
  if (data.app !== 'jammer-core' || !data.settings || !data.progress || !Array.isArray(data.history)) {
    throw new Error('Ce fichier n’est pas une sauvegarde JAMMER CORE.');
  }
  return data as Backup;
}
