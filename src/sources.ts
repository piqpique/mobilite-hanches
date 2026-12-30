/**
 * Études lues sur PubMed pour ce protocole. Le résumé dit ce que l'étude a mesuré et sur
 * combien de personnes, pour que chaque choix de l'app soit vérifiable.
 */
export interface Source {
  ref: string;
  finding: string;
  doi: string;
  /** Pour les articles anciens sans DOI sur PubMed. */
  pmid?: string;
}

const S = {
  /* Causes */
  borstad2005: {
    ref: 'Borstad, 2005',
    finding: '50 personnes. Petit pectoral court : l’omoplate reste basculée vers l’avant quand le bras monte.',
    doi: '10.2519/jospt.2005.35.4.227',
  },
  kebaetse1999: {
    ref: 'Kebaetse, 1999',
    finding: '34 personnes. Dos affaissé : 24° d’élévation active en moins, omoplate moins basculée vers l’arrière en fin de mouvement.',
    doi: '10.1016/s0003-9993(99)90088-6',
  },
  singla2017: {
    ref: 'Singla, 2017',
    finding: 'Revue de 4 études. Épaules enroulées et dos rond vont souvent ensemble, mais chacun existe aussi sans l’autre.',
    doi: '10.1016/j.jcm.2017.03.004',
  },
  laudner2010: {
    ref: 'Laudner, 2010',
    finding: '40 joueurs de baseball. La raideur de l’arrière d’épaule explique la moitié de la variation de position de l’omoplate (r² = 0,50).',
    doi: '10.1177/0363546510370291',
  },
  kolber2009: {
    ref: 'Kolber, 2009',
    finding: '60 pratiquants de musculation et 30 témoins. Mobilité réduite, sauf en rotation externe, et programmes centrés sur pectoraux et deltoïdes.',
    doi: '10.1519/JSC.0b013e31818eafb4',
  },
  /* Doutes */
  pecosmartin2022: {
    ref: 'Pecos-Martín, 2022',
    finding: '56 volleyeurs. Aucun lien entre l’angle de l’épaule et la longueur du petit pectoral.',
    doi: '10.3390/jcm11061472',
  },
  weber2016: {
    ref: 'Weber, 2016',
    finding: '16 opérés. Couper le petit pectoral ne rapproche l’acromion de la table que de 0,5 cm.',
    doi: '10.1016/j.math.2015.09.015',
  },
  /* Porte : angle et méthode */
  borstad2006: {
    ref: 'Borstad, 2006',
    finding: '50 personnes. Pendant l’étirement, la version faite seul allonge plus le petit pectoral (2,2 cm) que les deux versions manuelles d’un praticien (1,7 et 0,8 cm).',
    doi: '10.1016/j.jse.2005.08.011',
  },
  umehara2017: {
    ref: 'Umehara, 2017',
    finding: '18 hommes, élastographie, 9 positions. Le bras tiré vers l’arrière à 150° et à 90° tend le plus le petit pectoral, sans écart net entre les deux.',
    doi: '10.1016/j.jse.2016.12.074',
  },
  umehara2018: {
    ref: 'Umehara, 2018',
    finding: '30 bras, 5 min d’étirement à 150° : muscle moins raide, et 3° de bascule arrière de l’omoplate en plus quand le bras monte. Effet mesuré juste après.',
    doi: '10.1016/j.jse.2018.02.037',
  },
  umehara2021pma: {
    ref: 'Umehara, 2021 (grand pectoral)',
    finding: '15 hommes. Le haut du grand pectoral s’étire à 45° ou 90°, le milieu à 90°, le bas à 135°.',
    doi: '10.1016/j.jbiomech.2021.110416',
  },
  umehara2021dose: {
    ref: 'Umehara, 2021 (dose)',
    finding: '20 personnes. La raideur du petit pectoral baisse après 30 s d’étirement, puis encore après 90 s cumulées.',
    doi: '10.52082/jssm.2021.17',
  },
  higuchi2021: {
    ref: 'Higuchi, 2021',
    finding: '34 joueurs de baseball, 5 × 30 s à la porte, omoplate tenue en arrière. Juste après, petit pectoral plus long et acromion 8 mm plus près de la table. Pas de groupe témoin.',
    doi: '10.1016/j.jseint.2021.07.002',
  },
  laudner2015: {
    ref: 'Laudner, 2015',
    finding: 'Essai, 39 nageuses. 4 cycles de contracté-relâché à 25 % de la force, 2 fois par semaine, 6 semaines : petit pectoral plus long, épaule moins en avant. Fait par un praticien.',
    doi: '10.4085/1062-6050-50.11.07',
  },
  lai2019: {
    ref: 'Lai, 2019',
    finding: '6 essais, 263 personnes. Le contracté-relâché améliore la longueur du petit pectoral ; l’étirement tenu seul, non.',
    doi: '10.1016/j.ptsp.2019.08.003',
  },
  rosa2017: {
    ref: 'Rosa, 2017',
    finding: '25 patients et 25 personnes au petit pectoral court. Étirement quotidien à la maison, 6 semaines : longueur inchangée, moins de douleur chez les patients.',
    doi: '10.1016/j.jht.2016.06.006',
  },
  gutierrez2019: {
    ref: 'Gutiérrez-Espinoza, 2019',
    finding: 'Essai, 80 patients à l’épaule douloureuse, 12 semaines. Ajouter l’étirement du petit pectoral aux exercices n’apporte rien de plus sur la douleur ni la fonction.',
    doi: '10.1016/j.msksp.2019.102052',
  },
  ingram2025: {
    ref: 'Ingram, 2025',
    finding: '189 études, 6 654 adultes. Aucun gain de plus au-delà de 4 min par séance ou 10 min par semaine et par muscle.',
    doi: '10.1007/s40279-024-02143-9',
  },
  rancour2009: {
    ref: 'Rancour, 2009',
    finding: 'Essai, 32 personnes, ischio-jambiers. Après 4 semaines d’étirement quotidien, 2 à 3 jours par semaine gardent l’amplitude.',
    doi: '10.1519/JSC.0b013e3181b869c7',
  },
  warneke2024force: {
    ref: 'Warneke, 2024 (force)',
    finding: '83 études, 2 012 personnes. Étirer un muscle 60 s d’affilée ou plus fait baisser sa force maximale juste après.',
    doi: '10.1016/j.jshs.2024.05.002',
  },
  /* Arrière d'épaule */
  salamh2015: {
    ref: 'Salamh, 2015',
    finding: 'Essai, 60 volleyeuses. Omoplate bloquée : 83° de bras croisé après l’étirement, contre 65° sans blocage.',
    doi: '10.1016/j.apmr.2014.09.038',
  },
  mcclure2007: {
    ref: 'McClure, 2007',
    finding: 'Essai, 54 personnes, 4 semaines. Bras croisé : 20° de rotation interne gagnés, contre 6° sans étirement.',
    doi: '10.2519/jospt.2007.2337',
  },
  tahran2020: {
    ref: 'Tahran, 2020',
    finding: 'Essai, 67 patients. Bras croisé avec omoplate calée : plus de mobilité, sans effet indésirable.',
    doi: '10.1177/1941738119900532',
  },
  kawakami2025: {
    ref: 'Kawakami, 2025',
    finding: 'Essai, 24 jeunes joueurs. Ajouter le sleeper stretch au bras croisé ne change rien.',
    doi: '10.7759/cureus.92975',
  },
  /* Haut du dos */
  jung2022: {
    ref: 'Jung, 2022',
    finding: '19 personnes, 8 semaines de mobilisation du haut du dos : dos et épaules moins en avant. Pas de groupe témoin.',
    doi: '10.1016/j.clinbiomech.2022.105707',
  },
  /* Actif */
  warneke2024: {
    ref: 'Warneke, 2024 (posture)',
    finding: '23 études, 969 personnes. Sur la posture, l’étirement seul ne change rien de net ; le renforcement, si.',
    doi: '10.1186/s40798-024-00733-5',
  },
  khorramroo2026: {
    ref: 'Khorramroo, 2026',
    finding: '28 essais, 901 personnes. Les exercices correctifs réduisent l’angle d’épaule en avant. Rien de net sur la douleur ni la fonction.',
    doi: '10.1186/s13102-026-01707-8',
  },
  hasan2023: {
    ref: 'Hasan, 2023',
    finding: 'Essai, 60 femmes, 3 semaines. Étirement plus Y à plat ventre : 3,0 cm de moins entre l’acromion et la table, contre 2,4 cm avec l’étirement seul.',
    doi: '10.3390/healthcare11040500',
  },
  lee2014: {
    ref: 'Lee, 2015 (posture)',
    finding: '15 hommes. La bascule arrière de l’omoplate faite après l’étirement réduit plus l’enroulement et recrute plus le trapèze inférieur que sans étirement.',
    doi: '10.1016/j.jelekin.2014.10.010',
  },
  lee2015ptsp: {
    ref: 'Lee, 2015 (petit pectoral court)',
    finding: '15 personnes. Même résultat : l’exercice actif place mieux l’omoplate juste après l’étirement.',
    doi: '10.1016/j.ptsp.2015.01.002',
  },
  garcia2023: {
    ref: 'Garcia, 2023',
    finding: '32 personnes. Rotation externe sur le côté et glissé au mur : 33 % et 29 % de moins que le Y pour le trapèze inférieur.',
    doi: '10.1016/j.jelekin.2023.102777',
  },
  castelein2016: {
    ref: 'Castelein, 2016',
    finding: '21 personnes. Des trois élévations comparées, le glissé au mur à la serviette est celle qui active le plus le petit pectoral.',
    doi: '10.2519/jospt.2016.5927',
  },
  /* Mesure */
  lewis2007: {
    ref: 'Lewis, 2007',
    finding: '90 personnes. Distance acromion-table : environ 6 cm en moyenne, erreur de mesure de 3 à 5 mm. Le seuil « normal » de 2,6 cm ne trie pas : tout le monde est au-dessus.',
    doi: '10.1186/1471-2474-8-64',
  },
  carvalho2019: {
    ref: 'Carvalho, 2019',
    finding: '21 personnes. La distance acromion-table donne des valeurs stables d’une mesure à l’autre.',
    doi: '10.1016/j.jmpt.2019.03.006',
  },
  /* Prudence */
  jung2021: {
    ref: 'Jung, 2021',
    finding: 'Un cas, 29 ans : nerfs des deux bras lésés après des étirements vigoureux du petit pectoral et du coraco-brachial. Force revenue après traitement.',
    doi: '10.12998/wjcc.v9.i5.1237',
  },
  /* Hanches et squat */
  kim2015: {
    ref: 'Kim, 2015',
    finding: '101 personnes. Chez les 37 femmes, la profondeur du squat va avec la souplesse de la cheville et la force qui relève le pied ; chez les 64 hommes, avec la cheville et la flexion de hanche. Les rotations de hanche ne sont retenues chez personne.',
    doi: '10.1515/hukin-2015-0007',
  },
  ogawa2020: {
    ref: 'Ogawa, 2020',
    finding: '16 hommes, élastographie, 5 angles de hanche. La partie arrière du grand adducteur s’étire le plus à 90° de flexion, et pas du tout à 0°.',
    doi: '10.1016/j.jbiomech.2020.109649',
  },
  moller1985: {
    ref: 'Möller, 1985',
    finding: '8 hommes, contracté-relâché de six groupes musculaires, 15 min en tout. L’écart des jambes gagne 17 %, encore présent 90 min après. Pas de groupe témoin dans le résumé.',
    doi: '',
    pmid: '3977571',
  },
  hammer2017: {
    ref: 'Hammer, 2017',
    finding: 'Essai croisé, 40 personnes aux adducteurs courts. Une seule séance d’étirement ne donne que 1,0 à 1,7° d’écart en plus.',
    doi: '10.1016/j.msksp.2017.08.011',
  },
  fjerstad2018: {
    ref: 'Fjerstad, 2018',
    finding: 'Essai croisé, 40 personnes. 60 s d’étirement des adducteurs : force maximale inchangée juste après.',
    doi: '10.70252/ZFUC8076',
  },
  cotteret2025: {
    ref: 'Cotteret, 2025',
    finding: 'Essai croisé, 31 personnes actives. L’étirement des fessiers améliore les rotations passives de hanche juste après, moins qu’un appareil de compression.',
    doi: '10.7717/peerj.18523',
  },
  yan2024: {
    ref: 'Yan, 2024',
    finding: 'Essai, 46 jeunes footballeurs à la hanche raide. Après 6 semaines d’étirement, 2 fois 20 min par jour, la hanche raide rejoint l’autre, rotations comprises.',
    doi: '10.1097/MD.0000000000039223',
  },
  alizadeh2023: {
    ref: 'Alizadeh, 2023',
    finding: '55 études. La musculation avec charge augmente l’amplitude autant que l’étirement ; au poids du corps seul, pas de gain net.',
    doi: '10.1007/s40279-022-01804-x',
  },
  afonso2021: {
    ref: 'Afonso, 2021',
    finding: '11 essais, 452 personnes. Renforcement et étirement font gagner la même amplitude.',
    doi: '10.3390/healthcare9040427',
  },
  delmore2014: {
    ref: 'Delmore, 2014',
    finding: '24 personnes, 6 exercices. La fente latérale arrive troisième pour l’activation du long adducteur, sans écart net en pic avec le squat sumo.',
    doi: '10.1123/jsr.2012-0046',
  },
} satisfies Record<string, Source>;

export type SourceId = keyof typeof S;
export const SOURCES: Record<SourceId, Source> = S;
export const doiUrl = (id: SourceId) => {
  const { doi, pmid } = SOURCES[id];
  return doi ? `https://doi.org/${doi}` : `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
};
