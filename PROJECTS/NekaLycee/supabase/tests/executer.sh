#!/usr/bin/env bash
# Rejoue migration, règles et référentiel sur un PostgreSQL local jetable.
# Usage : supabase/tests/executer.sh     Variables : PG_BIN, PG_DOSSIER, PG_PORT
set -euo pipefail
ici="$(cd "$(dirname "$0")" && pwd)"; racine="$(dirname "$ici")"
bin="${PG_BIN:-/usr/lib/postgresql/16/bin}"; dossier="${PG_DOSSIER:-/tmp/equ/pg}"; port="${PG_PORT:-5498}"
comme() { if [ "$(id -u)" = 0 ]; then su postgres -c "$1"; else bash -c "$1"; fi; }
mkdir -p "$dossier"; if [ "$(id -u)" = 0 ]; then chown postgres "$dossier"; fi
[ -d "$dossier/d" ] || comme "$bin/initdb -D $dossier/d -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null"
comme "$bin/pg_ctl -D $dossier/d -o '-p $port -k $dossier -h \"\"' -l $dossier/journal -w start >/dev/null"
trap 'comme "$bin/pg_ctl -D $dossier/d stop -m fast >/dev/null"' EXIT
psql() { command psql -X -q -At -v ON_ERROR_STOP=1 -h "$dossier" -p "$port" -U postgres "$@"; }
base() { psql -d postgres -c "set client_min_messages=error" -c "drop database if exists $1" -c "create database $1"; psql -d "$1" -f "$ici/00_imitation_auth.sql"; for m in "$racine"/migrations/*.sql; do psql -1 -d "$1" -f "$m"; done; psql -d "$1" -f "$ici/01_outils.sql"; }

base regles
psql -d regles -f "$ici/10_donnees_fictives.sql" -f "$ici/20_palmares_public.sql" -f "$ici/30_ressources.sql" -f "$ici/40_palmares_equipe.sql" -f "$ici/60_roles.sql" -f "$ici/70_documents.sql" -f "$ici/80_palmares_signalements.sql" -f "$ici/50_eleve_journal.sql" | grep . | tee "$dossier/resultat"
base referentiel
psql -d referentiel -f "$racine/seed.sql" -f "$racine/seed.sql" -f "$ici/90_referentiel.sql" | tee -a "$dossier/resultat"
echo "Tous les contrôles passent : $(grep -c '^OK' "$dossier/resultat") vérifications, $(grep -c '^REFUSÉ' "$dossier/resultat") opérations refusées."
