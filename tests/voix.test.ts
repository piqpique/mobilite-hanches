import { describe, expect, test } from 'vitest';
import { EXERCISES, isSided } from '../src/exercises';
import { buildPlan } from '../src/routines';
import { buildSegments } from '../src/segments';
import { prepSeconds, prepSpeech, PREP_MARGIN, segmentSpeech, speechSeconds, toSpeech } from '../src/speech';

const full = (id: string) => prepSpeech(EXERCISES[id], 'full', isSided(EXERCISES[id].doses[1]));

describe('voix', () => {
  test('explication complète : nom, côté, consignes, erreur à éviter', () => {
    const t = full('porte90');
    expect(t).toMatch(/^Porte, coude à 90 degrés\. Côté gauche d’abord\. Avant-bras sur le montant/);
    expect(t).toContain('au quart de ta force');
    expect(t).toMatch(/À éviter : laisser l’épaule rouler vers l’avant\.$/);
  });

  test('explication courte : nom, côté et erreur à éviter seulement', () => {
    expect(prepSpeech(EXERCISES.porte150, 'short', true)).toBe(
      'Porte, bras à 150 degrés. Côté gauche d’abord. À éviter : insister si ça pince au-dessus de l’épaule. Dans ce cas, redescends vers 120 degrés.',
    );
    expect(prepSpeech(EXERCISES.y, 'short', false)).toBe('Y à plat ventre. À éviter : hausser les épaules ou cambrer.');
  });

  test('aucun symbole que la synthèse lit mal', () => {
    for (const ex of Object.values(EXERCISES)) expect(full(ex.id), ex.id).not.toMatch(/[°×/]|\d s\b|\d kg\b/);
    expect(toSpeech('2 × 8, tiens 3 s à 90° avec 0,5 kg')).toBe('2 fois 8, tiens 3 secondes à 90 degrés avec 0,5 kilo');
  });

  test('chaque changement d’état est annoncé, la durée à partir de 10 s', () => {
    const said = buildSegments(EXERCISES.porte90.doses[1]).map(segmentSpeech);
    expect(said.slice(0, 4)).toEqual(['', 'Pousse', 'Étire, 15 secondes', 'Pousse']);
    expect(said).toContain('Change de côté');
    expect(buildSegments(EXERCISES.croise.doses[1]).map(segmentSpeech)).toContain('Tiens, 30 secondes');
    expect(buildSegments(EXERCISES.y.doses[1]).map(segmentSpeech)).toContain('Repos, 5 secondes');
    expect(buildSegments(EXERCISES.rouleau.doses[1]).map(segmentSpeech)).toContain('Change : niveau milieu');
  });

  test('la mise en place laisse le temps de tout entendre', () => {
    for (const type of ['complete', 'hanches', 'epaules'] as const)
      for (const item of buildPlan(type, 2, { voice: true })) {
        const text = full(item.exerciseId);
        expect(item.prep).toBeGreaterThanOrEqual(speechSeconds(text) + PREP_MARGIN);
      }
    expect(prepSeconds(15, 'Court.')).toBe(15);
  });
});
