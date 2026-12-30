import { describe, expect, test } from 'vitest';
import type { Segment } from '../src/segments';
import {
  activeMs,
  advance,
  currentSegment,
  elapsedSeconds,
  finishRun,
  pause,
  remaining,
  remainingTotal,
  resume,
  resumeAfterAbsence,
  skipExercise,
  skipSegment,
  startRun,
} from '../src/timer';

const seg = (seconds: number, kind: Segment['kind'] = 'work'): Segment => ({ kind, label: '', counter: '', seconds });

test("calcule le temps depuis l'heure de début", () => {
  expect(elapsedSeconds(0, 65_400)).toBe(65);
  expect(elapsedSeconds(1000, 0)).toBe(0);
});

describe('moteur de séance', () => {
  const plan = [[seg(5), seg(3, 'rest')], [seg(10)]];

  test('rattrape les segments écoulés écran verrouillé', () => {
    const s0 = startRun(plan, 0);
    const { state, events } = advance(s0, 12_000); // 5 + 3 écoulés, 4 s dans le 3e
    expect(state.ex).toBe(1);
    expect(state.seg).toBe(0);
    expect(remaining(state, 12_000)).toBeCloseTo(6);
    expect(state.statuses).toEqual(['done', 'pending']);
    expect(events.filter((e) => e.type === 'segmentEnd')).toHaveLength(2);
  });

  test('termine la séance quand tout est écoulé', () => {
    const { state, events } = advance(startRun(plan, 0), 60_000);
    expect(state.finished).toBe(true);
    expect(state.statuses).toEqual(['done', 'done']);
    expect(events.at(-1)).toEqual({ type: 'finished' });
  });

  test('la pause ne consomme pas de temps', () => {
    let s = startRun(plan, 0);
    s = pause(s, 2_000);
    expect(advance(s, 100_000).state.seg).toBe(0);
    expect(remaining(s, 100_000)).toBeCloseTo(3);
    s = resume(s, 100_000);
    expect(remaining(s, 101_000)).toBeCloseTo(2);
  });

  test('passer un exercice le marque sauté', () => {
    const { state } = skipExercise(startRun(plan, 0), 1_000);
    expect(state.statuses).toEqual(['skipped', 'pending']);
    expect(state.ex).toBe(1);
    expect(remaining(state, 1_000)).toBeCloseTo(10);
  });

  test('terminer marque le reste sauté', () => {
    expect(finishRun(startRun(plan, 0)).statuses).toEqual(['skipped', 'skipped']);
  });

  test('étape suivante : passe le segment sans sauter l’exercice', () => {
    let r = skipSegment(startRun(plan, 0), 1_000);
    expect(r.state.seg).toBe(1);
    expect(remaining(r.state, 1_000)).toBeCloseTo(3);
    r = skipSegment(r.state, 2_000);
    expect(r.state.ex).toBe(1);
    expect(r.state.statuses).toEqual(['done', 'pending']);
    expect(r.events[0]).toEqual({ type: 'segmentEnd', kind: 'rest' });
  });

  test('temps restant de la séance', () => {
    expect(remainingTotal(startRun(plan, 0), 2_000)).toBeCloseTo(16);
  });

  test('durée active : pauses exclues', () => {
    let s = startRun(plan, 0);
    s = pause(s, 4_000);
    s = resume(s, 64_000); // 1 min de pause
    expect(activeMs(s, 0, 70_000)).toBe(10_000);
    expect(activeMs(pause(s, 70_000), 0, 100_000)).toBe(10_000);
  });

  test('absence courte : le chrono rattrape', () => {
    const r = resumeAfterAbsence(startRun(plan, 0), 2_000, 60_000, 300_000);
    expect(r.autoPaused).toBe(false);
    expect(advance(r.state, 60_000).state.finished).toBe(true);
  });

  test('absence longue : pause à l’heure du départ, rien n’est compté comme fait', () => {
    const r = resumeAfterAbsence(startRun(plan, 0), 2_000, 2_000 + 600_000, 300_000);
    expect(r.autoPaused).toBe(true);
    expect(r.state.pausedAt).toBe(2_000);
    expect(r.state.statuses).toEqual(['pending', 'pending']);
    expect(remaining(r.state, 999_999)).toBeCloseTo(3);
  });
});

test('segment courant', () => {
  const s = startRun([[seg(5)]], 0);
  expect(currentSegment(s)?.seconds).toBe(5);
  expect(currentSegment(advance(s, 6_000).state)?.seconds).toBe(5);
});
