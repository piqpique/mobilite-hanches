import { addDays, isoDate, mondayOf, parseIso } from './dates';
import type { SessionRecord } from './db';
import { EXERCISES, type Zone } from './exercises';

/** Une séance compte dans les statistiques si au moins un exercice a été fait. */
export const counts = (r: SessionRecord) => r.exercises.some((e) => e.status === 'done');
const dayOf = (r: SessionRecord) => isoDate(new Date(r.startedAt));

/**
 * Au-delà de 10 min d'étirement par semaine et par muscle, plus aucun gain
 * d'amplitude mesuré (Ingram, 2025 : 189 études).
 */
export const STRETCH_PLATEAU_MIN = 10;

export interface WeekStats {
  /** Lundi de la semaine (AAAA-MM-JJ). */
  week: string;
  /** Jours avec au moins une séance. */
  days: number;
  /** Secondes d'étirement des pectoraux à la porte, par côté. */
  pecSeconds: number;
  /** Jours avec au moins un exercice de hanches terminé. */
  hipDays: number;
}

/** Les zones travaillées dans une séance : au moins un exercice terminé. */
export const zonesOf = (r: SessionRecord) =>
  new Set(r.exercises.filter((e) => e.status === 'done').map((e) => EXERCISES[e.id]?.zone).filter((z): z is Zone => !!z));

export const zonesDoneOn = (records: SessionRecord[], day: string) =>
  new Set(records.filter((r) => dayOf(r) === day).flatMap((r) => [...zonesOf(r)]));

/** Étirement à la porte, par côté, dans une séance : seuls les exercices terminés comptent. */
export const pecSecondsOf = (r: SessionRecord) =>
  r.exercises.reduce((t, e) => t + (e.status === 'done' ? (e.pec ?? 0) : 0), 0);

/** La porte a-t-elle déjà été faite ce jour-là ? L'étirement fausse alors la mesure (Higuchi, 2021 : 8 mm). */
export const doorDoneOn = (records: SessionRecord[], day: string) => records.some((r) => dayOf(r) === day && pecSecondsOf(r) > 0);

export function weekStats(records: SessionRecord[], monday: Date): WeekStats {
  const start = monday.getTime();
  const end = addDays(monday, 7).getTime();
  const inWeek = records.filter((r) => counts(r) && r.startedAt >= start && r.startedAt < end);
  return {
    week: isoDate(monday),
    days: new Set(inWeek.map(dayOf)).size,
    pecSeconds: inWeek.reduce((t, r) => t + pecSecondsOf(r), 0),
    hipDays: new Set(inWeek.filter((r) => zonesOf(r).has('hanches')).map(dayOf)).size,
  };
}

/** Une entrée par semaine, du début du protocole à la semaine en cours. */
export function weeklySeries(records: SessionRecord[], now: Date, protocolStart: string): WeekStats[] {
  let m = mondayOf(parseIso(protocolStart));
  const earliest = records.reduce((min, r) => Math.min(min, r.startedAt), Infinity);
  if (earliest < m.getTime()) m = mondayOf(new Date(earliest));
  const current = mondayOf(now).getTime();
  const out: WeekStats[] = [];
  for (; m.getTime() <= current; m = addDays(m, 7)) out.push(weekStats(records, m));
  return out;
}

/** Jours consécutifs avec une séance, jusqu'à aujourd'hui (ou hier si pas encore faite). */
export function streak(records: SessionRecord[], now: Date): number {
  const days = new Set(records.filter(counts).map(dayOf));
  let d = addDays(now, 0);
  if (!days.has(isoDate(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(isoDate(d))) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** Dernière séance comptée du jour, ou undefined. */
export const lastOfDay = (records: SessionRecord[], day: string) =>
  records.filter((r) => counts(r) && dayOf(r) === day).sort((a, b) => b.startedAt - a.startedAt)[0];

/** Nombre de fois où chaque exercice a été fait. */
export function totalsByExercise(records: SessionRecord[], nameOf: (id: string) => string): { name: string; count: number }[] {
  const m = new Map<string, number>();
  for (const r of records) for (const e of r.exercises) if (e.status === 'done') m.set(nameOf(e.id), (m.get(nameOf(e.id)) ?? 0) + 1);
  return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
}
