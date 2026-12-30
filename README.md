# Mobilité épaules et hanches

Séances de mobilité guidées, 15 minutes au plus, explications comprises. Charte ROBIN.PIQUET. Dérivée de l'app Épaules.

| Séance | Exercices | Premières fois | Ensuite |
| --- | --- | --- | --- |
| Complète | les 5 épaules, puis les 3 hanches | 13 min 41 s | 11 min 53 s |
| Hanches seules | bascule 90/90, grenouille, cossack squat | 4 min 00 s | 3 min 14 s |
| Épaules seules | porte à 90° et 150°, Y à plat ventre | 6 min 56 s | 6 min 23 s |

## Ce qu'il y a dedans

- `src/exercises.ts` : les 8 exercices (consignes, erreur à éviter, raison, exercice écarté, sources, doses par phase).
- `src/routines.ts` : l'ordre des séances et la limite de 900 s. `tests/protocole.test.ts` échoue si une séance la dépasse, voix comprise.
- `src/sources.ts` : les études PubMed citées dans l'app.
- `src/content.ts` : les textes de l'onglet Protocole.
- `src/timer.ts` : le chrono, calculé à partir de l'heure (il rattrape un écran verrouillé).

## Commandes

```bash
npm install
npm run dev            # développement
npm test               # tests
npm run build          # app installable, hors ligne → dist/
npm run build:claude   # version en une page pour un artifact Claude → dist-claude/mobilite.html
```

## Mise en ligne

Le déploiement GitHub Pages se lance à la main (Actions, « Déploiement GitHub Pages », Run workflow), une fois le dépôt public et Pages réglé sur « GitHub Actions ».

## Données

Tout reste sur le téléphone (IndexedDB, base `mobilite`). Export CSV dans Réglages.
