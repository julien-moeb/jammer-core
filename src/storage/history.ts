import type { SessionRecord } from '../types';

/**
 * Historique des séances : IndexedDB (données qui grossissent avec le temps,
 * stockage durable et asynchrone). Repli en mémoire si IndexedDB est indisponible.
 */

const DB_NAME = 'jammer-core';
const STORE = 'sessions';
let dbPromise: Promise<IDBDatabase> | null = null;
let memory: SessionRecord[] = [];

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB indisponible'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('date', 'date');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

export async function getAllSessions(): Promise<SessionRecord[]> {
  try {
    const all = await tx<SessionRecord[]>('readonly', (s) => s.getAll());
    return all.sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [...memory];
  }
}

export async function putSession(r: SessionRecord): Promise<void> {
  try {
    await tx('readwrite', (s) => s.put(r));
  } catch {
    memory = [...memory.filter((m) => m.id !== r.id), r];
  }
}

export async function replaceAllSessions(records: SessionRecord[]): Promise<void> {
  try {
    await tx('readwrite', (s) => s.clear());
    for (const r of records) await putSession(r);
  } catch {
    memory = [...records];
  }
}
