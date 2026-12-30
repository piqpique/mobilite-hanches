/** Textes de l'onglet Protocole : causes, limites, exclusions, prudence. Des données, pas de logique. */
import type { SourceId } from './sources';

export interface Point {
  title: string;
  text: string;
  sources: SourceId[];
}

/** De la plus documentée à la plus fragile. */
export const CAUSES: Point[] = [
  {
    title: 'Petit pectoral court',
    text: 'Il va des côtes à l’avant de l’omoplate. Raccourci, il la garde basculée vers l’avant et l’épaule suit.',
    sources: ['borstad2005'],
  },
  {
    title: 'Haut du dos arrondi',
    text: 'L’omoplate repose sur la cage. Si le dos s’affaisse, elle part vers l’avant et le haut, et le bras monte moins. Les deux vont souvent ensemble, pas toujours.',
    sources: ['kebaetse1999', 'singla2017'],
  },
  {
    title: 'Arrière d’épaule raide',
    text: 'Quand le bras vient devant, une capsule raide emmène l’omoplate avec lui.',
    sources: ['laudner2010'],
  },
  {
    title: 'Un entraînement qui pousse plus qu’il ne tire',
    text: 'Chez les pratiquants de musculation, les programmes favorisent pectoraux et deltoïdes, et délaissent le trapèze inférieur et la rotation externe.',
    sources: ['kolber2009'],
  },
];

export const DOUBTS: Point = {
  title: 'Ce qui reste incertain',
  text: 'Chez 56 volleyeurs, la longueur du petit pectoral n’est pas liée à la position de l’épaule. Chez 16 opérés, le couper en entier n’a rapproché l’épaule de la table que de 0,5 cm : les 2 à 3 cm gagnés en trois semaines dans un autre essai sont à lire avec prudence. Une part vient sans doute de la forme de ta cage et de tes clavicules, et aucun étirement ne la change.',
  sources: ['pecosmartin2022', 'weber2016', 'hasan2023'],
};

/** Ce qui limite la profondeur du squat. */
export const SQUAT: Point[] = [
  {
    title: 'La hanche, ce qu’on travaille ici',
    text: 'Écarter les cuisses en flexion demande des adducteurs longs, et ouvrir les genoux demande de la rotation. Les trois exercices couvrent ces deux besoins.',
    sources: ['ogawa2020'],
  },
  {
    title: 'La cheville, à vérifier d’abord',
    text: 'Chez 37 femmes, la profondeur du squat suivait la souplesse de la cheville, pas celle de la hanche. Le test : squatte pieds à plat, puis avec 2 cm sous les talons. Si tu descends nettement plus bas avec la cale, c’est sans doute ta cheville qui freine, et ces exercices n’y changeront pas grand-chose. Parles-en à ton coach.',
    sources: ['kim2015'],
  },
  {
    title: 'La forme de tes os',
    text: 'L’orientation du col du fémur et du bassin fixe une butée. Si ça bloque net, sans tirer, change la largeur de tes pieds ou leur ouverture au lieu de forcer.',
    sources: [],
  },
];

/** Pourquoi cette dose. */
export const DOSE: Point[] = [
  {
    title: 'Porte : 10 min par semaine, pas plus',
    text: 'Chaque séance étire les pectoraux 2 min par côté. Cinq jours font 10 min par semaine : au-delà, 189 études réunies ne montrent aucun gain d’amplitude de plus.',
    sources: ['ingram2025'],
  },
  {
    title: 'Pousse, relâche, étire',
    text: 'Contracter le muscle étiré puis relâcher allonge le petit pectoral. L’étirement simple donne des résultats contradictoires : dans une étude, six semaines d’étirement quotidien à la maison n’ont rien allongé. Dans l’essai sur le contracté-relâché, un praticien étirait : le faire seul, à la porte, est une adaptation.',
    sources: ['laudner2015', 'lai2019', 'rosa2017'],
  },
  {
    title: 'Le Y, juste après',
    text: 'Sur la posture, le renforcement fait plus que l’étirement seul. Les deux ensemble rapprochent plus l’épaule de la table que l’étirement seul.',
    sources: ['warneke2024', 'hasan2023', 'khorramroo2026'],
  },
  {
    title: 'Hanches : court, mais souvent',
    text: 'Une séance isolée ne donne que 1 à 2° d’écart : c’est la répétition qui compte. La grenouille étire 45 s par séance, un choix de durée, loin du plafond utile. Tes squats profonds font le reste, puisque le travail en charge fait gagner autant d’amplitude que l’étirement.',
    sources: ['hammer2017', 'ingram2025', 'alizadeh2023'],
  },
];

/** Exercices écartés, avec la raison. */
export const EXCLUDED: { what: string; why: string }[] = [
  { what: 'Porte à 30°', why: 'Tension bien plus faible sur le petit pectoral, et 90° couvre déjà le haut du grand pectoral.' },
  { what: 'Étirement tenu 2 min', why: 'Même durée que le contracté-relâché, résultats moins constants.' },
  { what: 'Sleeper stretch', why: 'Ajouté au bras croisé, il n’a rien changé dans l’essai qui l’a testé.' },
  { what: 'Glissé au mur', why: 'Il active le petit pectoral juste après son étirement.' },
  { what: 'Rotation du genou', why: 'Elle fait tourner le tibia, pas la hanche. Le 90/90 travaille la rotation au bon endroit.' },
  { what: 'Open book', why: 'C’est une rotation : elle n’étend pas le haut du dos.' },
];

/** Signes d'arrêt. */
export const STOP: string[] = [
  'Hanches. Pincement net à l’avant de la hanche ou dans l’aine : remonte jusqu’à ce qu’il disparaisse. S’il reste, passe l’exercice.',
  'Hanches. Douleur dans le genou, surtout à l’intérieur : réduis l’écart des jambes, ou passe l’exercice.',
  'Épaules. Fourmillements, engourdissement ou perte de force dans le bras : les nerfs du bras passent sous le petit pectoral. Relâche tout de suite.',
  'Épaules. Douleur vive devant l’épaule ou sous la clavicule.',
  'Épaules. Pincement au-dessus de l’épaule qui reste même à 120°.',
];
export const STOP_AFTER = 'Si l’un de ces signes revient, arrête l’exercice en cause et vois un médecin ou un kiné.';

/** Ce que la séance ne règle pas. */
export const LIMITS: string[] = [
  'Un programme qui pousse plus qu’il ne tire. Compte tes séries de tirage et de poussée avant d’ajouter des étirements.',
  'Un haut du dos faible : quelques minutes de mobilité ne remplacent pas tes tirages lourds.',
  'Une épaule qui fait mal. Chez 80 patients, ajouter cet étirement à 12 semaines d’exercices n’a rien apporté de plus sur la douleur.',
  'Une cheville raide, qui freine le squat autant que la hanche.',
  'La forme de ta cage, de tes clavicules et de tes hanches.',
];
export const NOT_BEFORE = '« Hanches seules » peut se faire juste avant un squat : 60 s d’étirement des adducteurs n’ont pas réduit leur force chez 40 personnes. Les épaules, par prudence, pas juste avant une séance lourde de poussée : un étirement de 60 s d’affilée réduit la force maximale juste après. Ici chaque prise dure 15 s, mais elles s’enchaînent.';

/** Mesure, étape par étape. */
export const MEASURE_STEPS: string[] = [
  'Allonge-toi sur le dos, à même le sol, coudes pliés, mains sur le ventre. Relâche les épaules.',
  'Mesure du sol à l’arrière de l’acromion, l’os au bout de l’épaule. Demande de l’aide, ou pose une règle debout contre un livre et prends une photo au ras du sol.',
  'Trois lectures par côté. Note la moyenne.',
];
