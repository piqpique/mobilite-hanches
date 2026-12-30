import { daysBetween, isoDate } from './dates';

/**
 * Mesure : distance entre le sol et l'arrière de l'acromion, sur le dos, au repos.
 * Erreur de mesure publiée : 3 à 5 mm (Lewis, 2007), donc un écart sous 1 cm ne prouve rien.
 */
export interface Measure {
  id?: number;
  at: number;
  /** Centimètres. */
  left: number;
  right: number;
}

export const NOISE_CM = 1;
export const MEASURE_EVERY_DAYS = 14;
const MIN = 0.5;
const MAX = 20;

/** « 6,2 » ou « 6.2 » → 6.2 ; null si ce n'est pas une distance plausible. */
export function parseCm(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(t)) return null;
  const v = Math.round(Number(t) * 10) / 10;
  return v >= MIN && v <= MAX ? v : null;
}

export const fmtCm = (v: number) => `${v.toFixed(1).replace('.', ',')} cm`;
/** Écart signé : « −0,8 cm », « +0,3 cm », « 0,0 cm ». */
export const fmtDelta = (d: number) => {
  const r = Math.round(d * 10) / 10;
  return `${r < 0 ? '−' : r > 0 ? '+' : ''}${fmtCm(Math.abs(r))}`;
};

export const byDate = (list: Measure[]) => [...list].sort((a, b) => a.at - b.at);

export interface Trend {
  left: number;
  right: number;
  /** « baisse » ou « hausse » dès qu'un côté bouge d'au moins 1 cm ; sinon « bruit ». */
  verdict: 'bruit' | 'baisse' | 'hausse' | 'mixte';
}

/** Écart entre la dernière mesure et la première (null s'il n'y en a qu'une). */
export function trend(list: Measure[]): Trend | null {
  if (list.length < 2) return null;
  const s = byDate(list);
  const first = s[0];
  const last = s[s.length - 1];
  const round = (n: number) => Math.round(n * 10) / 10;
  const left = round(last.left - first.left);
  const right = round(last.right - first.right);
  const down = Math.min(left, right) <= -NOISE_CM;
  const up = Math.max(left, right) >= NOISE_CM;
  return { left, right, verdict: down && up ? 'mixte' : down ? 'baisse' : up ? 'hausse' : 'bruit' };
}

/** Faut-il proposer une mesure ? Jamais faite, ou la dernière a au moins 14 jours. */
export function measureDue(list: Measure[], today: string): boolean {
  if (!list.length) return true;
  const last = byDate(list).at(-1)!;
  return daysBetween(isoDate(new Date(last.at)), today) >= MEASURE_EVERY_DAYS;
}
