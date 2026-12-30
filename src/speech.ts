import type { Exercise } from './exercises';
import type { Segment } from './segments';

export type ExplainLevel = 'full' | 'short';

/** Explication complète tant que l'exercice a été fait moins de fois que ce seuil. */
export const FULL_EXPLANATIONS = 3;

/**
 * Ce que dit la voix pendant la mise en place. Complète : le nom, le placement et
 * les consignes, puis l'erreur à éviter. Courte (exercice connu) : le nom et
 * l'erreur à éviter. Un exercice fait côté par côté commence toujours à gauche.
 */
export function prepSpeech(ex: Exercise, level: ExplainLevel = 'full', sided = false): string {
  const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  const parts = [`${ex.name}.`, sided && 'Côté gauche d’abord.', ...(level === 'full' ? ex.cues : [])];
  return toSpeech([...parts.filter(Boolean), `À éviter : ${lower(ex.avoid)}`].join(' '));
}

/**
 * Ce que dit la voix à chaque changement d'état : « Tiens », « Pousse », « Étire »,
 * « Change de côté »… Les étapes de 10 s et plus donnent leur durée ; le repos
 * entre séries aussi.
 */
export function segmentSpeech(seg: Segment): string {
  if (seg.kind === 'prep') return '';
  if (seg.label === 'Repos entre séries') return `Repos, ${seg.seconds} secondes`;
  const long = seg.seconds >= 10 && seg.kind !== 'switch';
  return toSpeech(long ? `${seg.label}, ${seg.seconds} secondes` : seg.label);
}

/** Écrit les abréviations comme elles se disent : la synthèse vocale lit mal « 4 s » ou « 90° ». */
export function toSpeech(text: string): string {
  return text
    .replace(/90\/90/g, '90, 90')
    .replace(/(\d+)\s?°/g, '$1 degrés')
    .replace(/(\d+(?:,\d+)?) s\b/g, '$1 secondes')
    .replace(/(\d+(?:,\d+)?) kg\b/g, '$1 kilo')
    .replace(/ × /g, ' fois ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Durée de lecture estimée (s), volontairement large : environ 13 caractères par
 * seconde, plus une courte pause par signe de ponctuation.
 */
export function speechSeconds(text: string): number {
  const pauses = (text.match(/[.,;:!?]/g) ?? []).length;
  return text.length / 13 + pauses * 0.3;
}

/** Marge pour finir de se placer une fois l'explication terminée. */
export const PREP_MARGIN = 2;

/** Mise en place assez longue pour entendre toute l'explication. */
export function prepSeconds(base: number, text: string): number {
  return Math.max(base, Math.ceil(speechSeconds(text) + PREP_MARGIN));
}
