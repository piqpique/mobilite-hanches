import { doseFor, EXERCISES, isSided, type Dose, type Phase, type Zone } from './exercises';
import { buildSegments, totalSeconds } from './segments';
import { prepSeconds, prepSpeech, type ExplainLevel } from './speech';

export type SessionType = 'complete' | 'hanches' | 'epaules';
export const SESSION_TYPES: SessionType[] = ['complete', 'hanches', 'epaules'];

export const SESSION_LABELS: Record<SessionType, string> = {
  complete: 'Séance complète',
  hanches: 'Hanches seules',
  epaules: 'Épaules seules',
};

/** Aucune séance ne dépasse 15 minutes, mises en place et explications comprises. */
export const SESSION_LIMIT_SECONDS = 900;

/**
 * Ordre des exercices. Le dos d'abord (l'omoplate repose dessus), l'arrière d'épaule,
 * la porte aux deux angles, puis l'exercice actif juste après l'étirement. Même logique
 * pour les hanches : tourner, étirer, puis se servir de l'amplitude debout, au cossack.
 * « Épaules seules » garde le noyau : la porte et le Y, dans le même ordre.
 */
const HANCHES = ['rotation90', 'grenouille', 'cossack'];
export const SESSIONS: Record<SessionType, string[]> = {
  complete: ['rouleau', 'croise', 'porte90', 'porte150', 'y', ...HANCHES],
  hanches: HANCHES,
  epaules: ['porte90', 'porte150', 'y'],
};

/** Séance proposée en premier : ce qui n'a pas encore été fait aujourd'hui (null : tout est fait). */
export function suggested(done: Set<Zone>): SessionType | null {
  if (done.has('epaules')) return done.has('hanches') ? null : 'hanches';
  return done.has('hanches') ? 'epaules' : 'complete';
}

export interface PlanItem {
  exerciseId: string;
  dose: Dose;
  /** Secondes de mise en place avant l'exercice. */
  prep: number;
  /** Explication vocale pendant la mise en place. */
  explain: ExplainLevel;
}

/**
 * voice : la voix explique chaque exercice pendant la mise en place, qui dure alors le temps de l'explication.
 * explain : explication complète ou courte selon l'exercice (complète par défaut).
 */
export function buildPlan(
  type: SessionType,
  phase: Phase,
  opts: { voice?: boolean; explain?: (exerciseId: string) => ExplainLevel } = {},
): PlanItem[] {
  return SESSIONS[type].map((id) => {
    const ex = EXERCISES[id];
    const dose = doseFor(ex, phase);
    const explain = opts.explain?.(id) ?? 'full';
    const prep = opts.voice ? prepSeconds(ex.setup, prepSpeech(ex, explain, isSided(dose))) : ex.setup;
    return { exerciseId: id, dose, prep, explain };
  });
}

export const itemSeconds = (i: PlanItem) => totalSeconds(buildSegments(i.dose, i.prep));
export const planSeconds = (items: PlanItem[]) => items.reduce((t, i) => t + itemSeconds(i), 0);
