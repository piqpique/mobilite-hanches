import { describe, expect, test } from 'vitest';
import { EXERCISES, pecSecondsPerSide, type Phase } from '../src/exercises';
import { buildPlan, SESSION_LIMIT_SECONDS, itemSeconds, planSeconds, SESSION_TYPES, SESSIONS, suggested } from '../src/routines';
import { buildSegments, workSeconds } from '../src/segments';
import { doiUrl, SOURCES, type SourceId } from '../src/sources';

const PHASES: Phase[] = [1, 2, 3];
const SHOULDER_SESSIONS = ['complete', 'epaules'] as const;
const LEVELS = ['full', 'short'] as const;

describe('15 minutes par séance au plus', () => {
  test('chaque séance, chaque phase, chaque niveau d’explication, voix comprise', () => {
    for (const type of SESSION_TYPES)
      for (const phase of PHASES)
        for (const level of LEVELS)
          for (const voice of [true, false]) {
            const s = planSeconds(buildPlan(type, phase, { voice, explain: () => level }));
            expect(s, `${type}, phase ${phase}, ${level}, voix ${voice} : ${s} s`).toBeLessThanOrEqual(SESSION_LIMIT_SECONDS);
          }
  });

  test('la durée ne grandit pas d’une phase à l’autre', () => {
    for (const type of SESSION_TYPES) {
      const secs = PHASES.map((p) => planSeconds(buildPlan(type, p, { voice: true })));
      expect(new Set(secs).size).toBe(1);
    }
  });

  test('durées (info)', () => {
    for (const type of SESSION_TYPES)
      for (const level of LEVELS) {
        const items = buildPlan(type, 1, { voice: true, explain: () => level });
        console.log(type, level, planSeconds(items), 's =', (planSeconds(items) / 60).toFixed(2), 'min |', items.map((i) => `${i.exerciseId} ${i.prep}+${itemSeconds(i) - i.prep}`).join(' · '));
      }
  });
});

describe('étirement à la porte', () => {
  test('deux angles, 90° et 150°, dans les séances qui comptent les épaules', () => {
    for (const type of SHOULDER_SESSIONS) expect(SESSIONS[type]).toEqual(expect.arrayContaining(['porte90', 'porte150']));
  });

  test('contracté-relâché : 3 cycles de 5 s de poussée puis 15 s d’étirement, de chaque côté', () => {
    const segs = buildSegments(EXERCISES.porte90.doses[1]).slice(1);
    expect(segs.map((s) => `${s.label} ${s.seconds}`)).toEqual([
      'Pousse 5', 'Étire 15', 'Pousse 5', 'Étire 15', 'Pousse 5', 'Étire 15',
      'Change de côté 8',
      'Pousse 5', 'Étire 15', 'Pousse 5', 'Étire 15', 'Pousse 5', 'Étire 15',
    ]);
    expect(segs[0].counter).toBe('Côté gauche · Cycle 1/3');
    expect(segs.at(-1)!.counter).toBe('Côté droit · Cycle 3/3');
  });

  test('2 min par côté et par séance : 5 jours atteignent le plafond utile de 10 min par semaine', () => {
    for (const type of SHOULDER_SESSIONS) {
      const perSide = buildPlan(type, 1).reduce((t, i) => t + pecSecondsPerSide(EXERCISES[i.exerciseId], i.dose), 0);
      expect(perSide).toBe(120);
      expect(perSide * 5).toBe(600);
    }
  });

  test('le travail actif suit l’étirement', () => {
    expect(SESSIONS.epaules).toEqual(['porte90', 'porte150', 'y']);
    expect(SESSIONS.complete.slice(2, 5)).toEqual(['porte90', 'porte150', 'y']);
    expect(SESSIONS.hanches.at(-1)).toBe('cossack');
  });
});

describe('autres exercices', () => {
  test('rouleau : 3 niveaux × 3, tenue 3 s, relâche 2 s', () => {
    const work = buildSegments(EXERCISES.rouleau.doses[1]).filter((s) => s.kind === 'work');
    expect(work).toHaveLength(9);
    expect(work.every((s) => s.seconds === 3 && s.label === 'Étends')).toBe(true);
    expect(workSeconds(EXERCISES.rouleau.doses[1])).toBe(3 * 13 + 2 * 5);
  });

  test('bras croisé : 30 s par côté', () => {
    expect(buildSegments(EXERCISES.croise.doses[1]).slice(1).map((s) => `${s.label} ${s.seconds}`)).toEqual(['Tiens 30', 'Change de côté 5', 'Tiens 30']);
  });

  test('Y : 2 × 8, tenue 3 s, relâche 2 s, 5 s entre les séries ; la charge arrive en phase 2, pas le volume', () => {
    expect(EXERCISES.y.doses[1]).toMatchObject({ reps: 8, hold: 3, rest: 2, sets: 2, setRest: 5 });
    expect(EXERCISES.y.doses[2]).toMatchObject({ reps: 8, hold: 3, rest: 2, sets: 2, setRest: 5 });
    expect(EXERCISES.y.doses[2]!.note).toContain('0,5 kg');
  });
});

describe('hanches', () => {
  test('les trois exercices, seuls en moins de 5 min, et compris dans la séance complète', () => {
    expect(SESSIONS.hanches).toEqual(['rotation90', 'grenouille', 'cossack']);
    expect(SESSIONS.complete.slice(-3)).toEqual(SESSIONS.hanches);
    for (const phase of PHASES) expect(planSeconds(buildPlan('hanches', phase, { voice: true }))).toBeLessThan(300);
  });

  test('90/90 et cossack : un côté puis l’autre à chaque répétition, 4 par côté', () => {
    for (const id of ['rotation90', 'cossack']) {
      const work = buildSegments(EXERCISES[id].doses[1]).filter((s) => s.kind === 'work');
      expect(work.map((s) => s.counter), id).toEqual([1, 2, 3, 4].flatMap((n) => [`Côté gauche · ${n}/4`, `Côté droit · ${n}/4`]));
    }
  });

  test('grenouille : les deux côtés à la fois, moins de 60 s d’étirement, rien dans les minutes de porte', () => {
    const d = EXERCISES.grenouille.doses[1];
    const segs = buildSegments(d);
    expect(segs[0].counter).toBe('');
    expect(segs.slice(1).map((s) => `${s.label} ${s.seconds} ${s.counter}`)).toEqual(
      [1, 2, 3].flatMap((n) => [`Pousse 5 Cycle ${n}/3`, `Étire 15 Cycle ${n}/3`]),
    );
    expect(segs[1].hint).toContain('Genoux');
    expect(pecSecondsPerSide(EXERCISES.grenouille, d)).toBe(0);
  });

  test('la séance proposée est ce qui reste à faire', () => {
    expect(suggested(new Set())).toBe('complete');
    expect(suggested(new Set(['hanches']))).toBe('epaules');
    expect(suggested(new Set(['epaules']))).toBe('hanches');
    expect(suggested(new Set(['epaules', 'hanches']))).toBeNull();
  });
});

describe('tout exercice est justifié', () => {
  test('une raison, une alternative écartée, une progression et des sources', () => {
    for (const ex of Object.values(EXERCISES)) {
      expect(ex.why.length, ex.id).toBeGreaterThan(40);
      expect(ex.instead.length, ex.id).toBeGreaterThan(20);
      expect(ex.progress.length, ex.id).toBeGreaterThan(10);
      expect(ex.sources.length, ex.id).toBeGreaterThan(1);
    }
  });

  test('chaque source a un DOI ou un numéro PubMed bien formé, sans doublon', () => {
    const list = Object.entries(SOURCES);
    for (const [id, s] of list) expect(s.doi ? /^10\.\d{4,9}\/\S+$/.test(s.doi) : /^\d+$/.test(s.pmid ?? ''), id).toBe(true);
    expect(new Set(list.map(([id]) => doiUrl(id as SourceId))).size).toBe(list.length);
  });
});
