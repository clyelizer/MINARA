# Base de données

| Fichier | Rôle |
|---|---|
| `migrations/20261229000000_socle.sql` | Tables, vues, déclencheurs, règles d'accès |
| `migrations/20261230000000_roles.sql` | Trois rôles (étudiant, contributeur, administrateur) et permissions données une par une |
| `generer-seed.mjs` | Produit `seed.sql` depuis `src/data/referentiel.json` |
| `seed.sql` | Référentiel malien provisoire : version `draft`, donc invisible du public. Aucun coefficient, aucune durée |
| `tests/executer.sh` | Rejoue tout sur un PostgreSQL local jetable, code de sortie non nul au premier échec |

## Tester

```bash
node supabase/generer-seed.mjs
supabase/tests/executer.sh        # PostgreSQL 16 requis ; PG_BIN, PG_DOSSIER et PG_PORT sont réglables
```

## Brancher un vrai projet

1. Créer un projet Supabase, région européenne, de préférence un projet d'essai avant la production.
2. `npx supabase link --project-ref <référence>`, puis `npx supabase db push` pour la migration.
3. Charger `seed.sql` depuis l'éditeur SQL ou avec `psql`.
4. Activer la double authentification et créer les comptes de l'équipe.
5. Attribuer le premier `admin` depuis l'éditeur SQL : l'application interdit de s'attribuer un rôle.
   `insert into user_roles (user_id, role_code) values ('<identifiant>', 'admin');`
6. L'application n'utilisera que l'URL du projet et la clé publique. La clé d'administration ne va jamais dans le navigateur ni dans le dépôt.

## Pas encore testé ou écrit

- Exécution sur un vrai projet Supabase : l'authentification est imitée localement (`tests/00_imitation_auth.sql`).
- Fonctions serveur : dépôt de fichier, antivirus, signalement public, suppression de compte.
- Performances et restauration d'une sauvegarde.
- Le module Équipe de l'application travaille en local : il n'est pas relié à cette base.
