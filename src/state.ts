import { allSessions, kvGet, kvSet } from './db';
import { isoDate } from './dates';
import type { Phase } from './exercises';
import { FULL_EXPLANATIONS, type ExplainLevel } from './speech';

export interface Settings {
  phase: Phase;
  /** Début de la phase courante (AAAA-MM-JJ). */
  phaseStart: string;
  /** Proposition de phase suivante repoussée jusqu'à cette date. */
  phaseSnooze: string;
  sound: boolean;
  voice: boolean;
  protocolStart: string;
  /** Toujours l'explication vocale complète (sinon : complète les premières fois, puis courte). */
  fullExplanations: boolean;
  /** L'écran ne reste pas allumé sur cet appareil, et c'est déjà dit. */
  screenWarned: boolean;
  /** Nombre de fois où chaque exercice a été fait (calculé depuis l'historique). */
  doneCounts: Record<string, number>;
}

/** Réglages en mémoire, chargés au démarrage. */
export const settings = {} as Settings;

export async function loadSettings() {
  const today = isoDate(new Date());
  const protocolStart = await kvGet('protocolStart', '');
  Object.assign(settings, {
    phase: await kvGet<Phase>('phase', 1),
    phaseStart: await kvGet('phaseStart', protocolStart || today),
    phaseSnooze: await kvGet('phaseSnooze', ''),
    sound: await kvGet('sound', true),
    voice: await kvGet('voice', true),
    protocolStart: protocolStart || today,
    fullExplanations: await kvGet('fullExplanations', false),
    screenWarned: await kvGet('screenWarned', false),
    doneCounts: {},
  } satisfies Settings);
  if (!protocolStart) await kvSet('protocolStart', today);
  await refreshDoneCounts();
}

/** Recompte les exercices faits (au démarrage, après une séance gardée ou supprimée). */
export async function refreshDoneCounts() {
  const counts: Record<string, number> = {};
  for (const r of await allSessions()) for (const e of r.exercises) if (e.status === 'done') counts[e.id] = (counts[e.id] ?? 0) + 1;
  settings.doneCounts = counts;
}

/** Explication complète les premières fois qu'un exercice est fait, puis courte. */
export const explainLevel = (exerciseId: string): ExplainLevel =>
  settings.fullExplanations || (settings.doneCounts[exerciseId] ?? 0) < FULL_EXPLANATIONS ? 'full' : 'short';

export async function saveSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  settings[key] = value;
  await kvSet(key, value);
}

export async function setPhase(p: Phase) {
  await saveSetting('phase', p);
  await saveSetting('phaseStart', isoDate(new Date()));
  await saveSetting('phaseSnooze', '');
}
