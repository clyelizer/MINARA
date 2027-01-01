# Base de données

| Fichier | Rôle |
|---|---|
| `migrations/20261229000000_socle.sql` | Tables, vues, déclencheurs, règles d'accès |
| `migrations/20261230000000_roles.sql` | Trois rôles (étudiant, contributeur, administrateur) et permissions données une par une |
| `migrations/20261230010000_connexion.sql` | Fonctions appelées par l'application : compte, rôles, permissions, contenus. Aucune écriture directe dans ces tables |
| `generer-seed.mjs` | Produit `seed.sql` depuis `src/data/referentiel.json` |
| `seed.sql` | Référentiel malien provisoire : version `draft`, donc invisible du public. Aucun coefficient, aucune durée |
| `tests/empreinte.sql` | Empreinte de la structure, pour comparer une base installée à celle testée en local |
| `tests/executer.sh` | Rejoue tout sur un PostgreSQL local jetable, code de sortie non nul au premier échec |

## Tester

```bash
node supabase/generer-seed.mjs
supabase/tests/executer.sh        # PostgreSQL 16 requis ; PG_BIN, PG_DOSSIER et PG_PORT sont réglables
```

## Projet installé

La base est installée sur un projet Supabase en Europe (adresse et clé publique dans `src/store/serveur.ts`). La clé d'administration ne va jamais dans le navigateur ni dans le dépôt. `seed.sql` n'y est pas chargé : l'application lit le référentiel dans ses propres fichiers.

Pour un autre projet : `npx supabase link --project-ref <référence>`, `npx supabase db push`, puis changer `src/store/serveur.ts`.

1. Dans Authentication, URL Configuration : indiquer l'adresse web de l'application, et `<adresse>/compte` comme adresse de retour.
2. Choisir l'envoi des e-mails. Le service fourni par défaut écrit seulement aux membres de l'organisation Supabase : il faut un serveur SMTP, ou couper la confirmation par e-mail (la récupération du mot de passe ne marche alors pas).
3. Créer son compte dans l'application, puis attribuer le premier administrateur depuis l'éditeur SQL. Personne ne peut le faire depuis l'application.
   `insert into user_roles (user_id, role_code) values ('<identifiant>', 'admin');`
4. L'administrateur active la double authentification dans Mon compte. La base refuse toute action de l'équipe sans elle.

## Essai contre le vrai projet

`tests/e2e/connexion.mjs` se connecte avec trois comptes d'essai, active la double authentification, donne un rôle, fait passer un contenu du brouillon à la bibliothèque, le retire, puis supprime le compte étudiant. Supprimer ensuite les deux autres comptes et le contenu. Le journal garde la trace de l'essai : il est en ajout seul.

## Pas encore fait

- Envoi d'e-mails à tous : confirmation d'adresse et mot de passe oublié n'ont pas été essayés avec une vraie boîte.
- Palmarès montré aux élèves : encore fictif. Les imports publiés restent dans la base tant que les codes ne sont pas reliés à de vrais lycées.
- Migrations `20261231…` (contenus, palmarès, signalements) : pas encore passées sur le projet en ligne.
- Synchronisation de la progression.
- Performances et restauration d'une sauvegarde.
- Compte d'un mineur : règle d'âge et accord des parents à fixer par le porteur du projet.
