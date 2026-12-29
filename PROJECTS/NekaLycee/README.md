# NekaLycee

Application web installable pour le lycée malien (10e, 11e, Terminale). Une initiative Minara.
État : version 0.7.0, en développement. Les cours rédigés sont des brouillons à relire par un enseignant.

```
npm ci
npm run dev                         développement
npm test                            tests unitaires
npm run contenu                     contrôle contenu/ et recherche/, met à jour les index
npm run build                       version installable, dans dist/
node tests/e2e/parcours.mjs         essais dans Chrome sur dist/ (CHROME=/chemin/vers/chrome si besoin)
bash supabase/tests/executer.sh     schéma et règles d'accès, sur un PostgreSQL 16 local
VITE_ROUTER=memoire npx vite build  aperçu en trois fichiers, sans serveur, dans dist-apercu/
```

## Organisation
- `src/data` : classes, matières, chapitres, catalogue. `referentiel.json` est produit par `scripts/referentiel.py`.
- `contenu` : un fichier JSON par matière (fiches, quiz, sujets), brouillons à relire. `recherche` : liens relevés, avec leur preuve.
- `src/store` : données de l'élève, sur l'appareil (IndexedDB).
- `src/ui` : composants communs. `src/features` : un dossier par module, sans dépendance entre modules.
- `supabase` : migration, données de départ et tests.

## Règles
- Aucun chiffre, coefficient ou programme sans source. Ce qui est inconnu s'affiche « à vérifier ».
- Tout contenu rédigé et non relu porte `demo: true` et la mention « Brouillon, à relire par un enseignant ».
- Les lycées du palmarès sont fictifs tant qu'aucune donnée officielle n'est importée.
