/**
 * Stockage de la version ouverte dans Claude (artifact). La page peut y perdre son
 * IndexedDB, donc l'historique va dans la base de l'artifact, dans l'espace privé de la
 * personne qui l'ouvre. Tout est lu une fois au démarrage, puis servi depuis la mémoire ;
 * chaque écriture part aussitôt, une à la fois par document.
 */
import { idbStore, idbWorks, memoryStore, type Store, type Table } from './db';

interface Snap {
  id: string;
  data(): Record<string, unknown> | undefined;
}
interface DocRef {
  set(data: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
}
interface Collection {
  limit(n: number): { get(): Promise<{ docs: Snap[]; metadata: { fromCache: boolean } }> };
  doc(id: string): DocRef;
}
interface ClaudeApi {
  use(name: 'db'): Promise<{ collection(path: string): Collection } | null>;
  use(name: 'user'): Promise<{ id(): Promise<string | null> } | null>;
  use(name: 'downloads'): Promise<{ save(r: { filename: string; data: string | Blob }): Promise<unknown> } | null>;
}
declare global {
  interface Window {
    claude?: ClaudeApi;
  }
}

const WAIT_MS = 8000;
/** Restent sur l'appareil : séance en cours et mesure en train d'être tapée (elles changent sans cesse), écran de cet appareil. */
const LOCAL_KEYS = ['live', 'draft', 'screenWarned'];

const within = <T>(p: Promise<T>, ms: number): Promise<T | null> =>
  Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);

/** L'heure d'une séance ou d'une mesure la distingue de toutes les autres. */
const stamp = (row: object) => ('startedAt' in row ? row.startedAt : (row as { at?: number }).at);

export type Where = 'claude' | 'navigateur' | 'memoire';

/** Une écriture n'est pas passée. `kept` : la ligne est gardée sur l'appareil en attendant. */
export type OnError = (kept: boolean) => void;

/** Choisit le meilleur support disponible, en 8 s au plus. */
export async function pickStore(onError: OnError): Promise<{ store: Store; where: Where }> {
  const [works, first] = await Promise.all([within(idbWorks(), WAIT_MS), within(readAll(), WAIT_MS)]);
  const local = works ? idbStore : null;
  if (!first) return local ? { store: local, where: 'navigateur' } : { store: memoryStore(), where: 'memoire' };
  const store = claudeStore(first.col, first.docs, local, onError);
  if (local) await moveLocalRows(local, store);
  return { store, where: 'claude' };
}

async function readAll(): Promise<{ col: Collection; docs: Snap[] } | null> {
  const claude = window.claude;
  if (!claude?.use) return null;
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const uid = await user?.id();
  if (!db || !uid) return null;
  const col = db.collection(`data/users/${uid}`);
  const snap = await col.limit(1000).get();
  // Une lecture non confirmée par le serveur peut être vide ou ancienne : on ne s'y fie pas.
  return snap.metadata.fromCache ? null : { col, docs: snap.docs };
}

/** Séances restées sur l'appareil (base muette, écriture refusée) : rangées à la visite suivante. */
export async function moveLocalRows(local: Store, store: Store) {
  for (const table of ['sessions', 'measures'] as Table[]) {
    const known = new Set(((await store.all(table)) as object[]).map(stamp));
    for (const row of (await local.all(table)) as (object & { id: number })[]) {
      const { id, ...rest } = row;
      await local.remove(table, id);
      if (!known.has(stamp(rest))) await store.add(table, rest);
    }
  }
}

/** `device` : le stockage du navigateur, ou null s'il est bloqué. */
export function claudeStore(col: Collection, docs: Snap[], device: Store | null, onError: OnError): Store {
  const local = device ?? memoryStore();
  const kv = new Map<string, unknown>();
  const rows: Record<Table, Map<number, object>> = { sessions: new Map(), measures: new Map() };
  for (const d of docs) {
    const [kind, key] = d.id.split('~');
    const data = d.data();
    if (!data || !key) continue;
    if (kind === 'kv') kv.set(key, data.v);
    else if (kind === 'sessions' || kind === 'measures') rows[kind].set(Number(key), data);
  }

  // Une écriture à la fois par document, un second essai si la première échoue.
  const queues = new Map<string, Promise<void>>();
  const write = (id: string, act: (ref: DocRef) => Promise<void>, rescue?: () => Promise<unknown>) => {
    const once = () => act(col.doc(id));
    const next = (queues.get(id) ?? Promise.resolve())
      .then(once)
      .catch(() => new Promise<void>((r) => setTimeout(r, 800 + Math.random() * 800)).then(once))
      .catch(async () => {
        const kept = !!device && !!rescue && (await rescue().then(() => true, () => false));
        onError(kept);
      });
    queues.set(id, next);
    return next;
  };
  const newId = () => {
    let id = Date.now();
    while (rows.sessions.has(id) || rows.measures.has(id)) id++;
    return id;
  };
  const isLocal = (key: string) => LOCAL_KEYS.includes(key);

  return {
    get: async (key) => (isLocal(key) ? local.get(key) : structuredClone(kv.get(key))),
    set: async (key, value) => {
      if (isLocal(key)) return local.set(key, value);
      kv.set(key, structuredClone(value));
      void write(`kv~${key}`, (ref) => ref.set({ v: value }));
    },
    del: async (key) => {
      if (isLocal(key)) return local.del(key);
      kv.delete(key);
      void write(`kv~${key}`, (ref) => ref.delete());
    },
    add: async (table, row) => {
      const id = newId();
      const body = structuredClone(row) as Record<string, unknown>;
      rows[table].set(id, body);
      const rescue = async () => {
        if (rows[table].has(id)) await local.add(table, body);
      };
      void write(`${table}~${id}`, (ref) => ref.set(body), rescue);
      return id;
    },
    remove: async (table, id) => {
      const gone = rows[table].get(id);
      rows[table].delete(id);
      void write(`${table}~${id}`, (ref) => ref.delete());
      // Sa copie de secours, s'il y en a une, ne doit pas la faire revenir.
      for (const r of (await local.all(table)) as (object & { id: number })[])
        if (gone && stamp(r) === stamp(gone)) await local.remove(table, r.id);
    },
    all: async (table) => [...rows[table]].map(([id, row]) => ({ ...structuredClone(row), id })),
  };
}
