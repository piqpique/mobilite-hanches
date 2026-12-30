import { isSided, type Dose } from './exercises';

export type SegmentKind = 'prep' | 'work' | 'rest' | 'switch' | 'push' | 'stretch';

export interface Segment {
  kind: SegmentKind;
  /** Ce qu'il faut faire maintenant (« Tiens », « Pousse », « Change de côté »…). */
  label: string;
  /** Où on en est (« Côté gauche · Cycle 2/3 »). */
  counter: string;
  seconds: number;
  /** Rappel affiché sous l'étape, quand le geste change en cours d'exercice. */
  hint?: string;
}

/** Mise en place avant chaque exercice ; « J’y suis » permet de l'écourter. */
const PREP = 10;
/** Changement de niveau (rouleau). */
const SWITCH = 5;
const SIDES = ['gauche', 'droit'];
const join = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' · ');
const of = (i: number, n: number) => `${i + 1}/${n}`;

/** Transforme une dose en suite de segments chronométrés, mise en place incluse. */
export function buildSegments(dose: Dose, prep = PREP): Segment[] {
  const out: Segment[] = [{ kind: 'prep', label: 'Mise en place', counter: isSided(dose) ? 'Côté gauche d’abord' : '', seconds: prep }];
  const push = (s: Segment) => {
    if (s.seconds > 0) out.push(s);
  };

  switch (dose.kind) {
    case 'holds': {
      const sets = dose.sets ?? 1;
      const positions = dose.positions ?? [undefined];
      for (let s = 0; s < sets; s++) {
        positions.forEach((pos, pi) => {
          const where = join(sets > 1 && `Série ${of(s, sets)}`, pos !== undefined && `${dose.positionLabel ?? ''} ${pos}`.trim());
          for (let r = 0; r < dose.reps; r++) {
            const counter = join(where, `Répétition ${of(r, dose.reps)}`);
            push({ kind: 'work', label: dose.holdLabel ?? 'Tiens', counter, seconds: dose.hold });
            if (r < dose.reps - 1) push({ kind: 'rest', label: dose.restLabel ?? 'Relâche', counter, seconds: dose.rest });
          }
          const next = positions[pi + 1];
          if (next !== undefined)
            push({ kind: 'switch', label: `Change : ${dose.positionLabel?.toLowerCase() ?? ''} ${next}`.replace('  ', ' '), counter: where, seconds: SWITCH });
        });
        if (s < sets - 1)
          push({ kind: 'rest', label: 'Repos entre séries', counter: `Série ${of(s, sets)} terminée`, seconds: dose.setRest ?? 5 });
      }
      break;
    }
    case 'sideHold':
      SIDES.forEach((side, i) => {
        push({ kind: 'work', label: 'Tiens', counter: `Côté ${side}`, seconds: dose.seconds });
        if (i === 0) push({ kind: 'switch', label: 'Change de côté', counter: 'Côté droit ensuite', seconds: dose.switchSeconds });
      });
      break;
    case 'contractRelax':
      (dose.both ? [''] : SIDES).forEach((side, i) => {
        for (let c = 0; c < dose.cycles; c++) {
          const counter = join(side && `Côté ${side}`, `Cycle ${of(c, dose.cycles)}`);
          push({ kind: 'push', label: 'Pousse', counter, seconds: dose.push, hint: dose.pushHint });
          push({ kind: 'stretch', label: 'Étire', counter, seconds: dose.stretch, hint: dose.stretchHint });
        }
        if (i === 0 && !dose.both) push({ kind: 'switch', label: 'Change de côté', counter: 'Côté droit ensuite', seconds: dose.switchSeconds });
      });
      break;
    case 'alternate': {
      const total = dose.reps * 2;
      for (let n = 0; n < total; n++) {
        const counter = (k: number) => `Côté ${SIDES[k % 2]} · ${of(Math.floor(k / 2), dose.reps)}`;
        push({ kind: 'work', label: dose.holdLabel, counter: counter(n), seconds: dose.hold });
        if (n < total - 1) push({ kind: 'rest', label: dose.moveLabel, counter: `Ensuite, côté ${SIDES[(n + 1) % 2]}`, seconds: dose.move });
      }
      break;
    }
  }
  return out;
}

export const totalSeconds = (segs: Segment[]) => segs.reduce((t, s) => t + s.seconds, 0);
/** Durée de l'exercice sans sa mise en place. */
export const workSeconds = (dose: Dose) => totalSeconds(buildSegments(dose, 0));
