/**
 * Stockage. Dans l'app installée : IndexedDB, tout reste sur le téléphone.
 * Dans la version Claude (artifact), src/store-claude.ts branche un autre support :
 * la page peut y perdre son IndexedDB d'une visite à l'autre.
 */
import type { Phase } from './exercises';
import type { Measure } from './measures';
import type { SessionType } from './routines';
import type { ExerciseStatus } from './timer';

export interface SessionRecord {
  id?: number;
  startedAt: number;
  endedAt: number;
  /** Durée active, pauses exclues. */
  durationSec: number;
  type: SessionType;
  phase: Phase;
  /** pec : secondes d'étirement des pectoraux par côté prévues par l'exercice. */
  exercises: { id: string; status: ExerciseStatus; pec?: number }[];
}

export type Table = 'sessions' | 'measures';

/** Un support de stockage : réglages par clé, et deux listes numérotées. */
export interface Store {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<unknown>;
  del(key: string): Promise<unknown>;
  add(table: Table, row: object): Promise<number>;
  remove(table: Table, id: number): Promise<unknown>;
  all(table: Table): Promise<unknown[]>;
}

/* ---------------- IndexedDB ---------------- */

let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    // Nom propre à cette app : IndexedDB est partagé par toutes les pages du même site.
    const req = indexedDB.open('mobilite', 1);
    req.onupgradeneeded = () => {
      const d = req.result;
      d.createObjectStore('kv');
      d.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
      d.createObjectStore('measures', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function run<T>(name: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const tx = d.transaction(name, mode);
        const req = fn(tx.objectStore(name));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export const idbStore: Store = {
  get: (key) => run('kv', 'readonly', (s) => s.get(key)),
  set: (key, value) => run('kv', 'readwrite', (s) => s.put(value, key)),
  del: (key) => run('kv', 'readwrite', (s) => s.delete(key)),
  add: (table, row) => run<IDBValidKey>(table, 'readwrite', (s) => s.add(row)).then(Number),
  remove: (table, id) => run(table, 'readwrite', (s) => s.delete(id)),
  all: (table) => run(table, 'readonly', (s) => s.getAll()),
};

/** Dernier recours (navigation privée, stockage refusé) : la page marche, rien n'est gardé. */
export function memoryStore(): Store {
  const kv = new Map<string, unknown>();
  const rows: Record<Table, (object & { id: number })[]> = { sessions: [], measures: [] };
  let next = 1;
  return {
    get: async (k) => kv.get(k),
    set: async (k, v) => void kv.set(k, structuredClone(v)),
    del: async (k) => void kv.delete(k),
    add: async (t, row) => {
      const id = next++;
      rows[t].push({ ...structuredClone(row), id });
      return id;
    },
    remove: async (t, id) => void (rows[t] = rows[t].filter((r) => r.id !== id)),
    all: async (t) => structuredClone(rows[t]),
  };
}

let store: Store = idbStore;
export const useStore = (s: Store) => void (store = s);

/** Le stockage du navigateur répond-il ? */
export async function idbWorks(): Promise<boolean> {
  try {
    await idbStore.get('test');
    return true;
  } catch {
    return false;
  }
}

/* ---------------- Accès typés ---------------- */

export const kvGet = <T>(key: string, fallback: T): Promise<T> =>
  store.get(key).then((v) => (v === undefined || v === null ? fallback : (v as T)));
export const kvSet = (key: string, value: unknown) => store.set(key, value);
export const kvDel = (key: string) => store.del(key);

export const addSession = (r: SessionRecord) => store.add('sessions', r);
export const deleteSession = (id: number) => store.remove('sessions', id);
export const allSessions = () => store.all('sessions') as Promise<SessionRecord[]>;

export const addMeasure = (m: Measure) => store.add('measures', m);
export const deleteMeasure = (id: number) => store.remove('measures', id);
export const allMeasures = () => store.all('measures') as Promise<Measure[]>;

/** Demande à iOS de ne pas effacer les données (sans garantie). */
export function requestPersistence() {
  navigator.storage?.persist?.().catch(() => {});
}
