import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { memoryStore } from '../src/db';
import { claudeStore, moveLocalRows } from '../src/store-claude';

/** Base de l'artifact simulée : une collection de documents, avec pannes sur commande. */
function fakeCollection(initial: Record<string, Record<string, unknown>> = {}) {
  const docs = new Map(Object.entries(initial));
  const log: string[] = [];
  let failures = 0;
  const attempt = async (what: string, act: () => void) => {
    await Promise.resolve();
    if (failures > 0) {
      failures--;
      log.push(`échec ${what}`);
      throw { code: 'unavailable' };
    }
    log.push(what);
    act();
  };
  return {
    docs,
    log,
    fail: (n: number) => void (failures = n),
    snaps: () => [...docs].map(([id, d]) => ({ id, data: () => Object.freeze(d) })),
    col: {
      limit: () => ({ get: async () => ({ docs: [], metadata: { fromCache: false } }) }),
      doc: (id: string) => ({
        set: (d: Record<string, unknown>) => attempt(`set ${id}`, () => void docs.set(id, structuredClone(d))),
        delete: () => attempt(`delete ${id}`, () => void docs.delete(id)),
      }),
    },
  };
}
const flush = () => vi.runAllTimersAsync();

describe('stockage de la version Claude', () => {
  beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 11, 27, 8) }));
  afterEach(() => void vi.useRealTimers());

  test('ce qui est écrit se relit à la visite suivante', async () => {
    const f = fakeCollection();
    const a = claudeStore(f.col, f.snaps(), memoryStore(), () => {});
    await a.set('phase', 2);
    const id = await a.add('sessions', { startedAt: 1, exercises: [{ id: 'y', status: 'done' }] });
    await a.add('measures', { at: 2, left: 7.4, right: 8 });
    await flush();

    const b = claudeStore(f.col, f.snaps(), memoryStore(), () => {});
    expect(await b.get('phase')).toBe(2);
    expect(await b.all('sessions')).toEqual([{ id, startedAt: 1, exercises: [{ id: 'y', status: 'done' }] }]);
    expect(await b.all('measures')).toHaveLength(1);
    await b.remove('sessions', id);
    await flush();
    expect(await claudeStore(f.col, f.snaps(), memoryStore(), () => {}).all('sessions')).toEqual([]);
  });

  test('deux séances ajoutées dans la même milliseconde gardent deux numéros', async () => {
    const f = fakeCollection();
    const s = claudeStore(f.col, [], memoryStore(), () => {});
    const ids = [await s.add('sessions', {}), await s.add('sessions', {}), await s.add('measures', {})];
    expect(new Set(ids).size).toBe(3);
  });

  test('une panne : second essai, sans prévenir ; deux pannes : la personne est prévenue', async () => {
    const f = fakeCollection();
    const onError = vi.fn();
    const s = claudeStore(f.col, [], memoryStore(), onError);
    f.fail(1);
    await s.set('voice', false);
    await flush();
    expect(f.docs.get('kv~voice')).toEqual({ v: false });
    expect(onError).not.toHaveBeenCalled();
    f.fail(2);
    await s.set('sound', false);
    await flush();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(await s.get('sound')).toBe(false); // l'app continue avec la valeur choisie
  });

  test('séance refusée deux fois : gardée sur l’appareil, rangée une seule fois à la visite suivante', async () => {
    const f = fakeCollection();
    const device = memoryStore();
    const onError = vi.fn();
    const a = claudeStore(f.col, [], device, onError);
    f.fail(2);
    await a.add('sessions', { startedAt: 42 });
    await flush();
    expect(onError).toHaveBeenCalledWith(true);
    expect(await device.all('sessions')).toHaveLength(1);

    const b = claudeStore(f.col, f.snaps(), device, onError);
    await moveLocalRows(device, b);
    await flush();
    expect(await b.all('sessions')).toMatchObject([{ startedAt: 42 }]);
    expect(await device.all('sessions')).toEqual([]);

    // L'écriture était en fait passée : la copie locale ne fait pas de doublon.
    await device.add('sessions', { startedAt: 42 });
    const c = claudeStore(f.col, f.snaps(), device, onError);
    await moveLocalRows(device, c);
    expect(await c.all('sessions')).toHaveLength(1);
  });

  test('séance refusée puis supprimée : elle ne revient pas', async () => {
    const f = fakeCollection();
    const device = memoryStore();
    const a = claudeStore(f.col, [], device, () => {});
    f.fail(2);
    const id = await a.add('sessions', { startedAt: 42 });
    await flush();
    await a.remove('sessions', id);
    await flush();
    expect(await device.all('sessions')).toEqual([]);
  });

  test('stockage du navigateur bloqué : la perte est annoncée', async () => {
    const f = fakeCollection();
    const onError = vi.fn();
    const s = claudeStore(f.col, [], null, onError);
    f.fail(2);
    await s.add('measures', { at: 1, left: 7, right: 7 });
    await flush();
    expect(onError).toHaveBeenCalledWith(false);
    await s.set('live', { run: 1 });
    expect(await s.get('live')).toEqual({ run: 1 });
  });

  test('écritures du même document dans l’ordre', async () => {
    const f = fakeCollection();
    const s = claudeStore(f.col, [], memoryStore(), () => {});
    for (const p of [1, 2, 3]) await s.set('phase', p);
    await flush();
    expect(f.docs.get('kv~phase')).toEqual({ v: 3 });
    expect(f.log).toEqual(['set kv~phase', 'set kv~phase', 'set kv~phase']);
  });

  test('la séance en cours reste sur l’appareil', async () => {
    const f = fakeCollection();
    const local = memoryStore();
    const s = claudeStore(f.col, [], local, () => {});
    await s.set('live', { run: 1 });
    await flush();
    expect(f.docs.size).toBe(0);
    expect(await local.get('live')).toEqual({ run: 1 });
    await s.del('live');
    expect(await s.get('live')).toBeUndefined();
  });
});
