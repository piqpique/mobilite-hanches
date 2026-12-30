import { describe, expect, test } from 'vitest';
import { toCsv } from '../src/csv';
import type { SessionRecord } from '../src/db';
import { fmtCm, fmtDelta, measureDue, parseCm, trend, type Measure } from '../src/measures';
import { phaseProposal, phaseWeekLabel, phaseWeekShort, snoozeDate } from '../src/phases';
import { SESSIONS, type SessionType } from '../src/routines';
import { counts, doorDoneOn, lastOfDay, pecSecondsOf, streak, totalsByExercise, weeklySeries, weekStats, zonesDoneOn } from '../src/stats';

/** Séance faite à une date locale, tous les exercices terminés sauf ceux de `skipped`. */
const session = (day: string, type: SessionType = 'complete', skipped: string[] = [], hour = 8): SessionRecord => {
  const [y, m, d] = day.split('-').map(Number);
  const at = new Date(y, m - 1, d, hour, 30).getTime();
  return {
    startedAt: at,
    endedAt: at + 500_000,
    durationSec: 500,
    type,
    phase: 1,
    exercises: SESSIONS[type].map((id) => ({
      id,
      status: skipped.includes(id) ? 'skipped' : 'done',
      pec: id.startsWith('porte') ? 60 : 0,
    })),
  };
};

describe('statistiques', () => {
  test('minutes de porte : 2 par séance et par côté, un exercice sauté ne compte pas', () => {
    expect(pecSecondsOf(session('2026-12-21'))).toBe(120);
    expect(pecSecondsOf(session('2026-12-21', 'epaules'))).toBe(120);
    expect(pecSecondsOf(session('2026-12-21', 'complete', ['porte150']))).toBe(60);
  });

  test('semaine : deux séances le même jour font un seul jour', () => {
    const list = [session('2026-12-21'), session('2026-12-21', 'epaules', [], 19), session('2026-12-23'), session('2026-12-20')];
    expect(weekStats(list, new Date(2026, 11, 21))).toEqual({ week: '2026-12-21', days: 2, pecSeconds: 360, hipDays: 2 });
  });

  test('cinq séances atteignent les 10 min par semaine', () => {
    const list = ['21', '22', '23', '24', '25'].map((d) => session(`2026-12-${d}`));
    expect(weekStats(list, new Date(2026, 11, 21)).pecSeconds).toBe(600);
  });

  test('une séance sans exercice terminé ne compte pas', () => {
    const none = session('2026-12-22', 'epaules', ['porte90', 'porte150', 'y']);
    expect(counts(none)).toBe(false);
    expect(weekStats([none], new Date(2026, 11, 21)).days).toBe(0);
    expect(lastOfDay([none], '2026-12-22')).toBeUndefined();
  });

  test('porte déjà faite aujourd’hui : la mesure attend demain', () => {
    const list = [session('2026-12-21', 'epaules'), session('2026-12-22', 'complete', ['porte90', 'porte150'])];
    expect(doorDoneOn(list, '2026-12-21')).toBe(true);
    expect(doorDoneOn(list, '2026-12-22')).toBe(false);
    expect(doorDoneOn(list, '2026-12-23')).toBe(false);
  });

  test('série de jours : garde celle d’hier tant que la séance du jour n’est pas faite', () => {
    const list = ['24', '25', '26'].map((d) => session(`2026-12-${d}`));
    expect(streak(list, new Date(2026, 11, 26, 20))).toBe(3);
    expect(streak(list, new Date(2026, 11, 27, 9))).toBe(3);
    expect(streak(list, new Date(2026, 11, 28, 9))).toBe(0);
  });

  test('une entrée par semaine depuis le début, semaines vides comprises', () => {
    const list = [session('2026-12-02'), session('2026-12-21')];
    const series = weeklySeries(list, new Date(2026, 11, 27), '2026-12-02');
    expect(series.map((w) => [w.week, w.days])).toEqual([
      ['2026-11-30', 1],
      ['2026-12-07', 0],
      ['2026-12-14', 0],
      ['2026-12-21', 1],
    ]);
  });

  test('semaine du changement d’heure : le dimanche soir reste dans sa semaine', () => {
    // Passage à l'heure d'été le 28 mars 2027 en France.
    expect(weekStats([session('2027-03-28', 'epaules', [], 23)], new Date(2027, 2, 22)).days).toBe(1);
  });

  test('zones faites : une séance arrêtée après les épaules laisse les hanches à faire', () => {
    const list = [session('2026-12-21', 'complete', SESSIONS.hanches), session('2026-12-22', 'hanches')];
    expect([...zonesDoneOn(list, '2026-12-21')]).toEqual(['epaules']);
    expect([...zonesDoneOn(list, '2026-12-22')]).toEqual(['hanches']);
    expect(weekStats(list, new Date(2026, 11, 21)).hipDays).toBe(1);
    expect(weekStats(list, new Date(2026, 11, 21)).pecSeconds).toBe(120);
  });

  test('totaux par exercice', () => {
    const t = totalsByExercise([session('2026-12-21'), session('2026-12-22', 'epaules')], (id) => id);
    expect(t.find((x) => x.name === 'porte90')!.count).toBe(2);
    expect(t.find((x) => x.name === 'rouleau')!.count).toBe(1);
  });
});

describe('phases', () => {
  test('proposition après la durée minimale, repoussée de 7 jours si refusée', () => {
    expect(phaseProposal(1, '2026-12-01', '', '2026-12-14')).toBeNull();
    expect(phaseProposal(1, '2026-12-01', '', '2026-12-15')).toMatchObject({ next: 2, weeks: 2 });
    const snooze = snoozeDate('2026-12-15');
    expect(snooze).toBe('2026-12-22');
    expect(phaseProposal(1, '2026-12-01', snooze, '2026-12-20')).toBeNull();
    expect(phaseProposal(1, '2026-12-01', snooze, '2026-12-22')).not.toBeNull();
    expect(phaseProposal(2, '2026-11-01', '', '2026-12-12')).toBeNull();
    expect(phaseProposal(2, '2026-11-01', '', '2026-12-13')).toMatchObject({ next: 3, weeks: 6 });
    expect(phaseProposal(3, '2020-01-01', '', '2026-12-13')).toBeNull();
  });

  test('libellés', () => {
    expect(phaseWeekLabel(1, '2026-12-27', '2026-12-27')).toBe('Semaine 1 sur 2');
    expect(phaseWeekLabel(1, '2026-12-01', '2026-12-27')).toContain('durée minimale atteinte');
    expect(phaseWeekShort(2, '2026-12-01', '2026-12-27')).toBe('sem. 4/6');
    expect(phaseWeekShort(3, '2026-12-01', '2026-12-27')).toBe('sem. 4');
  });
});

describe('mesure', () => {
  const m = (day: number, left: number, right: number): Measure => ({ at: new Date(2026, 10, day, 9).getTime(), left, right });

  test('lecture des centimètres : virgule ou point, bornes plausibles', () => {
    expect(parseCm('6,2')).toBe(6.2);
    expect(parseCm(' 6.25 ')).toBe(6.3);
    expect(parseCm('7')).toBe(7);
    for (const bad of ['', 'abc', '0', '0,2', '25', '62 mm', '-3', '6,2,1']) expect(parseCm(bad), bad).toBeNull();
  });

  test('moins de 1 cm des deux côtés : du bruit', () => {
    expect(trend([m(1, 7.4, 7.0)])).toBeNull();
    expect(trend([m(1, 7.4, 7.0), m(15, 6.6, 6.9)])).toEqual({ left: -0.8, right: -0.1, verdict: 'bruit' });
  });

  test('1 cm ou plus : baisse, hausse, ou sens contraires', () => {
    expect(trend([m(15, 6.4, 7.0), m(1, 7.4, 7.0)])!.verdict).toBe('baisse');
    expect(trend([m(1, 6.0, 6.0), m(15, 7.1, 6.0)])!.verdict).toBe('hausse');
    expect(trend([m(1, 6.0, 7.0), m(15, 7.0, 6.0)])!.verdict).toBe('mixte');
  });

  test('à refaire tous les 14 jours', () => {
    expect(measureDue([], '2026-11-01')).toBe(true);
    expect(measureDue([m(1, 7, 7)], '2026-11-14')).toBe(false);
    expect(measureDue([m(1, 7, 7)], '2026-11-15')).toBe(true);
  });

  test('écriture à la française', () => {
    expect(fmtCm(6)).toBe('6,0 cm');
    expect(fmtDelta(-0.8)).toBe('−0,8 cm');
    expect(fmtDelta(0.3)).toBe('+0,3 cm');
    expect(fmtDelta(-0.04)).toBe('0,0 cm');
  });
});

test('export CSV : séances et mesures dans l’ordre des dates, lisible par un tableur français', () => {
  const csv = toCsv(
    [session('2026-12-22', 'complete', ['y'])],
    [{ at: new Date(2026, 11, 21, 9, 5).getTime(), left: 7.4, right: 8.1 }],
    (id) => id,
  );
  expect(csv.startsWith('\ufeff')).toBe(true);
  const lines = csv.slice(1).trim().split('\r\n');
  expect(lines[0].split(';')).toHaveLength(10);
  expect(lines[1]).toBe('2026-12-21;09:05;Mesure;;;;;;7,4;8,1');
  expect(lines[2]).toBe(
    '2026-12-22;08:30;Séance complète;500;1;7;1;rouleau : fait | croise : fait | porte90 : fait | porte150 : fait | y : sauté | rotation90 : fait | grenouille : fait | cossack : fait;;',
  );
});
