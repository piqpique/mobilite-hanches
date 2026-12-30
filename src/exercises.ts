/**
 * Épaules et hanches : les exercices, leurs doses et leur raison d'être (données, pas de logique).
 *
 * Budget : 15 min par séance au plus, mises en place et explications vocales comprises.
 * Ce plafond est vérifié par un test automatique (tests/protocole.test.ts), pour chaque
 * séance, chaque phase et chaque niveau d'explication.
 */
import type { SourceId } from './sources';

export type Phase = 1 | 2 | 3;
/** Partie du corps travaillée : décide des séances et des statistiques. */
export type Zone = 'epaules' | 'hanches';

export type Dose =
  /** n répétitions × tenue de x s, relâche de y s ; éventuellement par niveau et en séries. */
  | {
      kind: 'holds';
      reps: number;
      hold: number;
      rest: number;
      sets?: number;
      setRest?: number;
      positions?: string[];
      positionLabel?: string;
      holdLabel?: string;
      restLabel?: string;
      note?: string;
    }
  /** Étirement tenu, un côté puis l'autre. */
  | { kind: 'sideHold'; seconds: number; switchSeconds: number; note?: string }
  /**
   * Contracté-relâché : de chaque côté, n cycles « pousse x s, puis étire y s ».
   * Pousser contre un appui fixe, dans la position d'étirement.
   * both : les deux côtés en même temps (grenouille), donc une seule série de cycles.
   */
  | {
      kind: 'contractRelax';
      cycles: number;
      push: number;
      stretch: number;
      switchSeconds: number;
      both?: boolean;
      pushHint: string;
      stretchHint: string;
      note?: string;
    }
  /** Un côté puis l'autre à chaque répétition : reps par côté, tenue de x s, passage de y s. */
  | { kind: 'alternate'; reps: number; hold: number; move: number; holdLabel: string; moveLabel: string; note?: string };

export interface Exercise {
  id: string;
  name: string;
  zone: Zone;
  illustration: string;
  /** Secondes minimales pour se mettre en place (15 s quand il faut changer d'endroit). */
  setup: number;
  /** Le geste, dit par la voix et affiché pendant la séance. */
  cues: string[];
  /** Critère d'échec : l'erreur qui annule l'effet. */
  avoid: string;
  /** Pourquoi cet exercice. */
  why: string;
  /** Pourquoi celui-là et pas l'autre. */
  instead: string;
  /** Comment il progresse, à durée constante. */
  progress: string;
  sources: SourceId[];
  /** Dose par phase : la phase courante prend la dernière définie à son niveau ou en dessous. */
  doses: Partial<Record<Phase, Dose>> & { 1: Dose };
}

/** Une porte, un angle : 3 × (5 s de poussée + 15 s d'étirement) par côté, soit 1 min. */
const porte: Dose = {
  kind: 'contractRelax',
  cycles: 3,
  push: 5,
  stretch: 15,
  switchSeconds: 8,
  pushHint: 'Au quart de ta force, dans le montant',
  stretchHint: 'Relâche, tourne un peu plus, omoplate en arrière',
};

const yPhase1: Dose = { kind: 'holds', reps: 8, hold: 3, rest: 2, sets: 2, setRest: 5 };

export const EXERCISES: Record<string, Exercise> = {
  rouleau: {
    id: 'rouleau',
    name: 'Extension sur rouleau',
    zone: 'epaules',
    illustration: 'rouleau.svg',
    setup: 10,
    cues: [
      'Rouleau sous les omoplates, fesses au sol, mains derrière la tête.',
      'Bascule par-dessus le rouleau en expirant.',
      'Change de niveau en remontant le rouleau.',
    ],
    avoid: 'Cambrer le bas du dos : garde les côtes basses.',
    why: 'L’omoplate glisse sur la cage thoracique. Quand le haut du dos s’affaisse, elle bascule moins vers l’arrière et le bras perd 24° d’élévation. On ouvre donc le dos avant d’étirer l’épaule.',
    instead: 'Pas d’open book : c’est une rotation, elle n’étend pas le haut du dos.',
    progress: 'Mêmes répétitions, amplitude plus grande.',
    sources: ['kebaetse1999', 'singla2017', 'jung2022'],
    doses: {
      1: {
        kind: 'holds',
        reps: 3,
        hold: 3,
        rest: 2,
        positions: ['bas', 'milieu', 'haut'],
        positionLabel: 'Niveau',
        holdLabel: 'Étends',
      },
    },
  },
  croise: {
    id: 'croise',
    name: 'Bras croisé, omoplate calée',
    zone: 'epaules',
    illustration: 'croise.svg',
    setup: 10,
    cues: [
      'Sur le côté, le dos un peu basculé en arrière : ton poids cale l’omoplate au sol.',
      'Bras du dessous tendu devant toi, à hauteur d’épaule.',
      'De l’autre main, tire le coude vers l’épaule opposée.',
    ],
    avoid: 'Laisser l’omoplate partir avec le bras.',
    why: 'Un arrière d’épaule raide emmène l’omoplate vers l’avant. Chez 40 joueurs de baseball, cette raideur explique la moitié des écarts de position de l’omoplate.',
    instead: 'Omoplate calée, parce que l’étirement devient plus efficace que sans blocage. Pas de sleeper stretch en plus : dans un essai, l’ajouter n’a rien changé.',
    progress: 'Même durée, coude tiré plus loin.',
    sources: ['laudner2010', 'salamh2015', 'mcclure2007', 'tahran2020', 'kawakami2025'],
    doses: { 1: { kind: 'sideHold', seconds: 30, switchSeconds: 5 } },
  },
  porte90: {
    id: 'porte90',
    name: 'Porte, coude à 90°',
    zone: 'epaules',
    illustration: 'porte90.svg',
    setup: 15,
    cues: [
      'Avant-bras sur le montant, coude à hauteur d’épaule.',
      'Omoplate en arrière, tourne le buste à l’opposé jusqu’à sentir l’étirement.',
      'Pousse dans le montant au quart de ta force, relâche, tourne un peu plus.',
    ],
    avoid: 'Laisser l’épaule rouler vers l’avant.',
    why: 'Sur neuf positions comparées par élastographie, 90° et 150° sont les deux qui tendent le plus le petit pectoral. À 90°, le milieu du grand pectoral s’étire aussi. Pas besoin d’un praticien : fait seul, l’étirement allonge plus ce muscle que les deux versions manuelles testées.',
    instead: 'Pas plus bas : à 30°, la tension sur le petit pectoral est nettement plus faible, et 90° couvre déjà le haut du grand pectoral.',
    progress: 'Même durée. À chaque cycle, le buste tourne un peu plus.',
    sources: ['umehara2017', 'borstad2006', 'umehara2021pma', 'laudner2015', 'lai2019', 'higuchi2021', 'umehara2021dose'],
    doses: { 1: porte },
  },
  porte150: {
    id: 'porte150',
    name: 'Porte, bras à 150°',
    zone: 'epaules',
    illustration: 'porte150.svg',
    setup: 10,
    cues: [
      'Même geste, avant-bras plus haut : bras à 150°, presque à la verticale.',
      'Omoplate en arrière, buste tourné à l’opposé.',
    ],
    avoid: 'Insister si ça pince au-dessus de l’épaule. Dans ce cas, redescends vers 120°.',
    why: '150° arrive en tête des neuf positions, sans écart net avec 90°. Il prend en plus le bas du grand pectoral, qui s’étire vers 135° et que 90° laisse de côté.',
    instead: 'Les deux angles plutôt qu’un seul tenu deux fois plus longtemps : même temps, plus de fibres étirées.',
    progress: 'Même durée. L’avant-bras monte tant que rien ne pince.',
    sources: ['umehara2017', 'umehara2018', 'umehara2021pma', 'laudner2015'],
    doses: { 1: porte },
  },
  y: {
    id: 'y',
    name: 'Y à plat ventre',
    zone: 'epaules',
    illustration: 'y.svg',
    setup: 15,
    cues: [
      'Front sur une serviette, bras en Y, pouces vers le plafond.',
      'Décolle les bras en glissant les omoplates vers les poches arrière.',
      'Tiens 3 s, redescends lentement.',
    ],
    avoid: 'Hausser les épaules ou cambrer.',
    why: 'L’étirement donne de la place, le trapèze inférieur s’en sert. Faire basculer l’omoplate vers l’arrière juste après l’étirement place mieux l’épaule que le même exercice seul.',
    instead: 'Le Y est la référence pour le trapèze inférieur. Pas de glissé au mur ici : il fait travailler le petit pectoral que tu viens d’étirer.',
    progress: '0,5 kg par main quand 2 × 8 est propre, puis 1 kg. Jamais plus de répétitions.',
    sources: ['lee2014', 'lee2015ptsp', 'garcia2023', 'castelein2016', 'warneke2024'],
    doses: {
      1: yPhase1,
      2: { ...yPhase1, note: 'Ajoute 0,5 kg dans chaque main, puis 1 kg quand 2 × 8 est propre.' },
    },
  },
  rotation90: {
    id: 'rotation90',
    name: 'Bascule 90/90',
    zone: 'hanches',
    illustration: 'rotation90.svg',
    setup: 12,
    cues: [
      'Au sol, jambe gauche pliée devant toi, jambe droite pliée sur le côté, genoux à angle droit.',
      'Grandis-toi, mains au sol derrière toi.',
      'Soulève les genoux et bascule de l’autre côté.',
    ],
    avoid: 'Forcer sur le genou : c’est la hanche qui tourne.',
    why: 'En bas du squat, les genoux s’ouvrent parce que le fémur tourne dans la hanche. Ici la jambe de devant travaille la rotation externe, celle de côté la rotation interne : les deux sens en un seul exercice.',
    instead: 'Pas de rotation du genou seul : elle fait tourner le tibia sous la cuisse et ne donne rien à la hanche.',
    progress: 'Même durée. D’abord mains au sol, puis sans les mains.',
    sources: ['cotteret2025', 'yan2024'],
    doses: {
      1: { kind: 'alternate', reps: 4, hold: 3, move: 3, holdLabel: 'Tiens', moveLabel: 'Bascule' },
      2: { kind: 'alternate', reps: 4, hold: 3, move: 3, holdLabel: 'Tiens', moveLabel: 'Bascule', note: 'Essaie sans les mains, buste droit.' },
    },
  },
  grenouille: {
    id: 'grenouille',
    name: 'Grenouille',
    zone: 'hanches',
    illustration: 'grenouille.svg',
    setup: 12,
    cues: [
      'Sur les avant-bras, genoux écartés sur un tapis, cuisses à angle droit du buste.',
      'Presse les genoux dans le sol, au quart de ta force.',
      'Relâche et recule le bassin vers les talons, dos plat.',
    ],
    avoid: 'Creuser le bas du dos, ou insister si ça tire dans le genou.',
    why: 'Le grand adducteur retient les cuisses quand elles s’écartent en flexion. Sur cinq angles comparés par élastographie, c’est hanche fléchie à 90° que sa partie arrière s’étire le plus : la position de la grenouille.',
    instead: 'Pas de grand écart jambes tendues, hanche ouverte : à 0° de flexion, cette partie du muscle ne s’étire pas.',
    progress: 'Même durée, genoux un peu plus écartés.',
    sources: ['ogawa2020', 'moller1985', 'hammer2017'],
    doses: {
      1: {
        kind: 'contractRelax',
        cycles: 3,
        push: 5,
        stretch: 15,
        switchSeconds: 0,
        both: true,
        pushHint: 'Genoux dans le sol, au quart de ta force',
        stretchHint: 'Relâche, recule le bassin, dos plat',
      },
    },
  },
  cossack: {
    id: 'cossack',
    name: 'Cossack squat',
    zone: 'hanches',
    illustration: 'cossack.svg',
    setup: 12,
    cues: [
      'Debout, pieds très écartés.',
      'Descends sur la jambe gauche, talon au sol, genou dans l’axe du pied.',
      'L’autre jambe reste tendue, orteils vers le plafond. Remonte et change de côté.',
    ],
    avoid: 'Décoller le talon ou laisser le genou rentrer.',
    why: 'L’étirement donne de l’amplitude, le cossack apprend à s’en servir : une hanche se plie à fond pendant que l’adducteur de l’autre jambe s’allonge, en charge, comme au squat.',
    instead: 'Pas de fente avant : elle ne travaille pas l’écart des jambes.',
    progress: 'Support, puis sans support, puis 2 à 4 kg contre la poitrine. Sans charge ajoutée, 55 études réunies ne montrent pas de gain net d’amplitude.',
    sources: ['alizadeh2023', 'afonso2021', 'delmore2014'],
    doses: {
      1: { kind: 'alternate', reps: 4, hold: 4, move: 3, holdLabel: 'Descends', moveLabel: 'Remonte', note: 'Tiens un support devant toi : chaise lourde, table ou montant de porte.' },
      2: { kind: 'alternate', reps: 4, hold: 4, move: 3, holdLabel: 'Descends', moveLabel: 'Remonte', note: 'Sans support. Quand 4 par côté est propre, tiens 2 à 4 kg contre la poitrine.' },
    },
  },
};

export function doseFor(ex: Exercise, phase: Phase): Dose {
  for (let p = phase; p >= 1; p--) {
    const d = ex.doses[p as Phase];
    if (d) return d;
  }
  return ex.doses[1];
}

/** Exercices faits un côté puis l'autre (on commence à gauche). */
export const isSided = (d: Dose) => d.kind !== 'holds' && !(d.kind === 'contractRelax' && d.both);

/** Secondes passées, par côté, à étirer les pectoraux à la porte (poussée comprise : le muscle reste en position allongée). */
export const pecSecondsPerSide = (ex: Exercise, d: Dose) =>
  ex.zone === 'epaules' && d.kind === 'contractRelax' ? d.cycles * (d.push + d.stretch) : 0;
