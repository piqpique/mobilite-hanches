import { isoDate } from './dates';
import type { SessionRecord } from './db';
import type { Measure } from './measures';
import { SESSION_LABELS } from './routines';

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const cell = (v: string | number) => {
  const s = String(v);
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const cm = (v: number) => v.toFixed(1).replace('.', ',');

/**
 * Export CSV : une ligne par séance et par mesure, dans l'ordre des dates. Séparateur
 * « ; », virgule décimale et BOM UTF-8 pour qu'Excel et Numbers en français ouvrent le
 * fichier correctement.
 */
export function toCsv(records: SessionRecord[], measures: Measure[], nameOf: (id: string) => string): string {
  const header = ['date', 'debut', 'ligne', 'duree_s', 'phase', 'exercices_faits', 'exercices_sautes', 'detail', 'gauche_cm', 'droite_cm'];
  const rows: { at: number; cells: (string | number)[] }[] = [
    ...records.map((r) => {
      const done = r.exercises.filter((e) => e.status === 'done').length;
      return {
        at: r.startedAt,
        cells: [
          isoDate(new Date(r.startedAt)),
          hhmm(r.startedAt),
          SESSION_LABELS[r.type],
          r.durationSec,
          r.phase,
          done,
          r.exercises.length - done,
          r.exercises.map((e) => `${nameOf(e.id)} : ${e.status === 'done' ? 'fait' : 'sauté'}`).join(' | '),
          '',
          '',
        ],
      };
    }),
    ...measures.map((m) => ({
      at: m.at,
      cells: [isoDate(new Date(m.at)), hhmm(m.at), 'Mesure', '', '', '', '', '', cm(m.left), cm(m.right)],
    })),
  ];
  rows.sort((a, b) => a.at - b.at);
  return '\ufeff' + [header, ...rows.map((r) => r.cells)].map((row) => row.map(cell).join(';')).join('\r\n') + '\r\n';
}
