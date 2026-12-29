-- NekaLycee, une initiative Minara
-- Migration initiale (PostgreSQL 16+, conventions Supabase : auth.uid(), rôles anon / authenticated / service_role).
-- Reprise fidèle de docs/DATABASE_SCHEMA_DRAFT.sql. Aucune donnée scolaire ici : voir supabase/seed.sql.
-- Une migration déjà appliquée ne se modifie pas : toute évolution passe par un nouveau fichier.
-- Principes :
--   1. Isolation par pays garantie par des clés étrangères composites (country_code, id), pas seulement par l'interface.
--   2. Aucune donnée factuelle publiée sans source.
--   3. Ce qui est inconnu vaut NULL et s'affiche « À vérifier », jamais 0.
--   4. RLS active sur toutes les tables ; les écritures d'équipe exigent une permission ET une session MFA (aal2).

create schema if not exists extensions;
create extension if not exists pg_trgm schema extensions;
create extension if not exists unaccent schema extensions;
-- Supabase donne par défaut tous les droits à anon et authenticated : ici, chaque droit est accordé explicitement.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

-- resource_kind : 'assignment' = devoir ou composition de classe (10e, 11e, Terminale) ; 'exam' = sujet d'examen national
-- ───────────────────────── Types ─────────────────────────
create type source_class        as enum ('official','independent_educational','community');
create type source_authenticity as enum ('original','rehosted_copy','unknown');
create type verif_status        as enum ('unverified','page_checked','document_checked','authenticated','broken');
create type rights_status       as enum ('unknown','link_only','permission_granted','open_licence','public_domain','minara_owned');
create type access_status       as enum ('free','freemium','account_required','paid','unknown');
create type resource_kind       as enum ('programme','course','summary','exercise','assignment','exam','mock_exam','correction','video','platform');
create type workflow_status     as enum ('draft','submitted','quarantined','review_pedagogy','review_rights','approved','published','rejected','withdrawn','superseded');
create type school_status       as enum ('public','prive','communautaire','confessionnel','technique');
create type ranking_source_type as enum ('official_cnece','press_reported','school_submitted','unverified');
create type ranking_method      as enum ('published','computed_from_official_list');
create type claim_status        as enum ('received','under_review','accepted','rejected');
create type sync_op             as enum ('opened','completed','reopened');

-- ───────────────────────── Fonctions utilitaires ─────────────────────────
create function f_unaccent(t text) returns text language sql immutable parallel safe strict
  set search_path = '' as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, t)) $$;

create function touch_updated_at() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at := now(); return new; end $$;

-- ───────────────────────── Pays et géographie ─────────────────────────
create table countries (
  code char(2) primary key check (code ~ '^[A-Z]{2}$'),
  name text not null,
  is_open boolean not null default false,
  ranking_min_candidates int not null default 30 check (ranking_min_candidates > 0),
  small_cell_threshold   int not null default 5  check (small_cell_threshold > 0)
);
create table regions (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references countries(code),
  name text not null,
  unique (country_code, name), unique (country_code, id)
);
create table academies (                      -- AE au Mali ; équivalent national ailleurs
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references countries(code),
  region_id uuid,
  code text not null, name text not null,
  unique (country_code, code), unique (country_code, id),
  foreign key (country_code, region_id) references regions(country_code, id)
);

-- ───────────────────────── Provenance commune ─────────────────────────
create table sources (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) references countries(code),
  source_class source_class not null,
  authenticity source_authenticity not null default 'unknown',
  title text not null, organisation text, url text check (url ~ '^https?://'),
  verification verif_status not null default 'unverified',
  last_checked_at date, page_reference text, sha256 text check (sha256 ~ '^[0-9a-f]{64}$'), notes text,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Référentiel scolaire ─────────────────────────
create table education_systems (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references countries(code),
  code text not null, name text not null,
  unique (country_code, code), unique (country_code, id)
);
create table curriculum_versions (            -- immuable une fois publiée ; une nouvelle édition = une nouvelle ligne
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, system_id uuid not null,
  label text not null, valid_from date, valid_to date,
  source_id uuid not null references sources(id),
  status workflow_status not null default 'draft',
  unique (system_id, label), unique (country_code, id),
  foreign key (country_code, system_id) references education_systems(country_code, id),
  check (valid_to is null or valid_from is null or valid_to > valid_from)
);
create table levels (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, system_id uuid not null,
  code text not null, original_label text not null, sort_order int not null,
  unique (system_id, code), unique (country_code, id),
  foreign key (country_code, system_id) references education_systems(country_code, id)
);
create table tracks (                         -- filière / série
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, level_id uuid not null,
  code text not null, original_label text not null, label_verified boolean not null default false,
  unique (level_id, code), unique (country_code, id),
  foreign key (country_code, level_id) references levels(country_code, id)
);
create table subjects (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references countries(code),
  code text not null, original_label text not null,
  unique (country_code, code), unique (country_code, id)
);
create table track_subjects (                 -- matière d'une série dans une version du programme
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null,
  curriculum_version_id uuid not null, track_id uuid not null, subject_id uuid not null,
  coefficient numeric(4,1) check (coefficient > 0),
  exam_duration_minutes int check (exam_duration_minutes > 0),
  exam_facts_source_id uuid references sources(id),
  coverage text not null default 'unknown' check (coverage in ('unknown','labels_only','partial','complete')),
  unique (curriculum_version_id, track_id, subject_id), unique (country_code, id),
  foreign key (country_code, curriculum_version_id) references curriculum_versions(country_code, id),
  foreign key (country_code, track_id)   references tracks(country_code, id),
  foreign key (country_code, subject_id) references subjects(country_code, id),
  -- Zéro invention : pas de coefficient ni de durée sans source
  check ((coefficient is null and exam_duration_minutes is null) or exam_facts_source_id is not null)
);
create table modules (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, track_subject_id uuid not null,
  stable_key text not null, original_label text not null, sort_order int not null,
  source_id uuid not null references sources(id),
  unique (track_subject_id, stable_key), unique (country_code, id),
  foreign key (country_code, track_subject_id) references track_subjects(country_code, id) on delete cascade
);
create table chapters (                       -- parent_id non nul = sous-chapitre
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, module_id uuid not null, parent_id uuid,
  stable_key text not null, original_label text not null, sort_order int not null,
  unique (module_id, stable_key), unique (country_code, id), unique (module_id, id),
  foreign key (country_code, module_id) references modules(country_code, id) on delete cascade,
  foreign key (module_id, parent_id) references chapters(module_id, id) on delete cascade,
  check (parent_id is distinct from id)
);
create table level_equivalences (             -- jamais implicites entre pays
  level_a uuid not null references levels(id), level_b uuid not null references levels(id),
  status text not null default 'proposed' check (status in ('proposed','reviewed','approved')),
  justification text not null, source_id uuid references sources(id),
  primary key (level_a, level_b), check (level_a <> level_b)
);

-- ───────────────────────── Comptes, rôles, permissions ─────────────────────────
create table profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pseudonym text check (char_length(pseudonym) between 2 and 40),
  country_code char(2) references countries(code), track_id uuid,
  guardian_consent_at timestamptz,            -- règle d'âge : à fixer après avis juridique
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (country_code, track_id) references tracks(country_code, id)
);
create table roles (code text primary key, label text not null);
create table permissions (code text primary key, label text not null);
create table role_permissions (
  role_code text references roles(code) on delete cascade,
  permission_code text references permissions(code) on delete cascade,
  primary key (role_code, permission_code)
);
create table user_roles (                     -- portée : pays et matière facultatifs (NULL = toute portée)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_code text not null references roles(code),
  country_code char(2) references countries(code), subject_id uuid references subjects(id),
  granted_by uuid references auth.users(id), granted_at timestamptz not null default now(), revoked_at timestamptz
);
create unique index user_roles_active_uq on user_roles
  (user_id, role_code, coalesce(country_code,'--'), coalesce(subject_id,'00000000-0000-0000-0000-000000000000')) where revoked_at is null;

create function has_permission(p_perm text, p_country char(2) default null, p_subject uuid default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal','') = 'aal2' and exists (
    select 1 from public.user_roles ur
    join public.role_permissions rp on rp.role_code = ur.role_code
    where ur.user_id = auth.uid() and ur.revoked_at is null and rp.permission_code = p_perm
      and (ur.country_code is null or ur.country_code = p_country)
      and (ur.subject_id   is null or ur.subject_id   = p_subject))
$$;

insert into roles values
 ('contributor','Contributeur'),('reviewer_pedagogy','Relecteur pédagogique'),('reviewer_rights','Relecteur des droits'),
 ('ranking_editor','Éditeur du palmarès'),('publisher','Responsable de publication'),('admin','Administrateur'),('super_admin','Super-administrateur');
insert into permissions values
 ('resource.create','Créer un brouillon'),('resource.review_pedagogy','Relire le contenu'),('resource.review_rights','Relire les droits'),
 ('resource.publish','Publier ou retirer une ressource'),('curriculum.edit','Modifier un référentiel'),('curriculum.approve','Approuver un référentiel'),
 ('ranking.edit','Saisir et importer le palmarès'),('ranking.publish','Publier le palmarès'),('claim.handle','Traiter les signalements'),
 ('user.manage','Gérer les comptes'),('role.assign','Attribuer les rôles'),('audit.read','Lire le journal');
insert into role_permissions
select r, p from (values
 ('contributor',array['resource.create']),
 ('reviewer_pedagogy',array['resource.create','resource.review_pedagogy']),
 ('reviewer_rights',array['resource.review_rights','claim.handle']),
 ('ranking_editor',array['ranking.edit','claim.handle']),
 ('publisher',array['resource.publish','ranking.publish']),
 ('admin',array['resource.create','resource.review_pedagogy','resource.review_rights','resource.publish','curriculum.edit','ranking.edit','ranking.publish','claim.handle','user.manage','audit.read'])
) v(r,ps), unnest(ps) p
union all select 'super_admin', code from permissions;

-- ───────────────────────── Ressources ─────────────────────────
create table files (
  id uuid primary key default gen_random_uuid(),
  storage_key text not null unique, sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  mime text not null check (mime in ('application/pdf','image/jpeg','image/png','image/webp')),
  bytes bigint not null check (bytes between 1 and 20971520), pages int check (pages > 0),
  scan_result text not null default 'pending' check (scan_result in ('pending','clean','infected','error')),
  uploaded_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now()
);
create index files_sha_idx on files (sha256);

create table resources (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references countries(code),
  kind resource_kind not null, title text not null, description text, author text,
  source_id uuid not null references sources(id),
  external_url text check (external_url ~ '^https?://'), file_id uuid references files(id),
  access access_status not null default 'unknown', rights rights_status not null default 'unknown', rights_evidence text,
  session_year int check (session_year between 1960 and 2100),
  status workflow_status not null default 'draft',
  created_by uuid references auth.users(id) on delete set null,
  published_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  search tsvector generated always as (to_tsvector('french', f_unaccent(title || ' ' || coalesce(description,'') || ' ' || coalesce(author,'')))) stored,
  unique (country_code, id),
  check (external_url is not null or file_id is not null),
  -- Un fichier hébergé n'est publiable que si le droit de redistribution est établi et justifié
  check (status <> 'published' or file_id is null
         or (rights in ('permission_granted','open_licence','public_domain','minara_owned') and rights_evidence is not null))
);
create index resources_search_idx on resources using gin (search);
create index resources_browse_idx on resources (country_code, kind, session_year desc) where status = 'published';

create table resource_placements (            -- 0..n rattachements au référentiel du même pays
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, resource_id uuid not null, track_subject_id uuid not null,
  module_id uuid, chapter_id uuid,
  foreign key (country_code, resource_id) references resources(country_code, id) on delete cascade,
  foreign key (country_code, track_subject_id) references track_subjects(country_code, id) on delete cascade,
  foreign key (country_code, module_id)  references modules(country_code, id),
  foreign key (module_id, chapter_id) references chapters(module_id, id),
  check (chapter_id is null or module_id is not null),
  unique nulls not distinct (resource_id, track_subject_id, module_id, chapter_id)
);
create index placements_nav_idx on resource_placements (track_subject_id, module_id, chapter_id);

create table exam_corrections (               -- un corrigé n'est jamais associé sans preuve
  country_code char(2) not null, exam_id uuid not null, correction_id uuid not null,
  origin text not null check (origin in ('official','teacher','platform','community')),
  evidence text not null, confirmed_by uuid references auth.users(id), confirmed_at timestamptz,
  primary key (exam_id, correction_id),
  foreign key (country_code, exam_id) references resources(country_code, id) on delete cascade,
  foreign key (country_code, correction_id) references resources(country_code, id) on delete cascade,
  check (exam_id <> correction_id)
);
create table exam_papers (
  resource_id uuid primary key references resources(id) on delete cascade,
  duration_minutes int check (duration_minutes > 0),
  marking_scheme jsonb, marking_verified boolean not null default false,
  check (not marking_verified or marking_scheme is not null)
);
create table reviews (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references resources(id) on delete cascade,
  kind text not null check (kind in ('pedagogy','rights')),
  decision text not null check (decision in ('approved','changes_requested','rejected')),
  comment text, reviewer_id uuid not null references auth.users(id), created_at timestamptz not null default now(),
  check (decision = 'approved' or comment is not null)
);
create index reviews_res_idx on reviews (resource_id, kind, created_at desc);

create function guard_resource_publication() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.created_by is not null and new.created_by is distinct from old.created_by
     and exists (select 1 from auth.users u where u.id = old.created_by) then
    raise exception 'L''auteur d''une ressource ne se modifie pas';
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    if (select count(*) from (select distinct on (kind) kind, decision from public.reviews
          where resource_id = new.id and reviewer_id is distinct from new.created_by order by kind, created_at desc) r
        where decision = 'approved') < 2 then
      raise exception 'Publication refusée : deux relectures approuvées (contenu et droits), faites par une autre personne que l''auteur, sont requises';
    end if;
    if new.file_id is not null and (select scan_result from public.files where id = new.file_id) <> 'clean' then
      raise exception 'Publication refusée : contrôle antivirus non validé';
    end if;
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger resources_guard before insert or update on resources for each row execute function guard_resource_publication();
create trigger resources_touch before update on resources for each row execute function touch_updated_at();

-- ───────────────────────── Palmarès des lycées ─────────────────────────
create table schools (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references countries(code),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  official_name text not null, acronym text,
  region_id uuid, academy_id uuid not null, commune text,
  status school_status, status_source_id uuid references sources(id),   -- NULL = « Statut à vérifier »
  contact jsonb, contact_source_id uuid references sources(id),
  latitude numeric(8,5), longitude numeric(8,5), location_source_id uuid references sources(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (country_code, slug), unique (country_code, id),
  foreign key (country_code, region_id)  references regions(country_code, id),
  foreign key (country_code, academy_id) references academies(country_code, id),
  check (status is null or status_source_id is not null),
  check (contact is null or contact_source_id is not null),
  check ((latitude is null) = (longitude is null)),
  check (latitude is null or location_source_id is not null)
);
create index schools_name_trgm on schools using gin (f_unaccent(official_name || ' ' || coalesce(acronym,'') || ' ' || coalesce(commune,'')) extensions.gin_trgm_ops);
create index schools_filter_idx on schools (country_code, academy_id, status);
create trigger schools_touch before update on schools for each row execute function touch_updated_at();

create table school_aliases (                 -- codes et graphies rencontrés dans les listes (ex. colonne « établissement »)
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, school_id uuid, academy_id uuid not null,
  alias text not null, confirmed_by uuid references auth.users(id), confirmed_at timestamptz,
  source_id uuid references sources(id),
  unique (academy_id, alias),
  foreign key (country_code, school_id)  references schools(country_code, id) on delete cascade,
  foreign key (country_code, academy_id) references academies(country_code, id),
  check (school_id is null or confirmed_at is not null)
);
create table school_tracks (                  -- séries enseignées, seulement si une source l'atteste
  country_code char(2) not null, school_id uuid not null, track_id uuid not null, source_id uuid not null references sources(id),
  primary key (school_id, track_id),
  foreign key (country_code, school_id) references schools(country_code, id) on delete cascade,
  foreign key (country_code, track_id) references tracks(country_code, id)
);
create table exam_sessions (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null references countries(code),
  exam_code text not null default 'BAC', year int not null check (year between 1960 and 2100), label text not null,
  ranking_published boolean not null default false,
  unique (country_code, exam_code, year, label), unique (country_code, id)
);
create table ranking_sources (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, session_id uuid not null,
  source_id uuid not null references sources(id),
  source_type ranking_source_type not null,
  method ranking_method not null default 'published',
  confirmed_at timestamptz, confirmed_by uuid references auth.users(id),
  unique (country_code, id), unique (country_code, session_id, id),
  foreign key (country_code, session_id) references exam_sessions(country_code, id),
  check (method <> 'computed_from_official_list' or source_type = 'official_cnece')
);
create table school_rankings (                -- une ligne par lycée, session et source
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, school_id uuid not null, session_id uuid not null, ranking_source_id uuid not null,
  registered int check (registered >= 0), candidates int check (candidates >= 0),   -- candidats présents
  admitted int check (admitted >= 0), mentions jsonb,
  published_rate numeric(5,2) check (published_rate between 0 and 100),
  pass_rate numeric(5,2) generated always as (
    coalesce(published_rate, case when candidates > 0 and admitted is not null then round(100.0 * admitted / candidates, 2) end)) stored,
  official_national_rank int check (official_national_rank > 0),
  official_regional_rank int check (official_regional_rank > 0),
  is_current boolean not null default true,   -- la source retenue pour l'affichage
  status workflow_status not null default 'draft',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (school_id, session_id, ranking_source_id), unique (country_code, id),
  foreign key (country_code, school_id)  references schools(country_code, id) on delete cascade,
  foreign key (country_code, session_id, ranking_source_id) references ranking_sources(country_code, session_id, id),
  check (admitted is null or candidates is null or admitted <= candidates),
  check (candidates is null or registered is null or candidates <= registered),
  check (published_rate is not null or admitted is not null),
  check (mentions is null or admitted >= 5)   -- pas de mention lisible sur un très petit effectif
);
create unique index school_rankings_current_uq on school_rankings (school_id, session_id) where is_current;
create index school_rankings_browse_idx on school_rankings (country_code, session_id, pass_rate desc nulls last) where is_current and status = 'published';
-- Les politiques RLS permissives se cumulent : la séparation saisie / publication est donc tenue par un déclencheur.
create function guard_ranking_publication() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.created_by is not null and new.created_by is distinct from old.created_by
     and exists (select 1 from auth.users u where u.id = old.created_by) then
    raise exception 'L''auteur d''un résultat ne se modifie pas';
  end if;
  if new.status = 'published' and auth.uid() is not null and new.created_by = auth.uid()
     and (tg_op = 'INSERT' or old.status <> 'published') then
    raise exception 'Publication refusée : la personne qui a saisi le résultat ne peut pas le publier';
  end if;
  return new;
end $$;
create trigger school_rankings_guard before insert or update on school_rankings for each row execute function guard_ranking_publication();
create trigger school_rankings_touch before update on school_rankings for each row execute function touch_updated_at();

create table school_series_stats (
  country_code char(2) not null, ranking_id uuid not null, track_id uuid not null,
  candidates int check (candidates >= 0), admitted int not null check (admitted >= 0),
  pass_rate numeric(5,2) generated always as (case when candidates > 0 then round(100.0 * admitted / candidates, 2) end) stored,
  primary key (ranking_id, track_id),
  foreign key (country_code, ranking_id) references school_rankings(country_code, id) on delete cascade,
  foreign key (country_code, track_id) references tracks(country_code, id),
  check (candidates is null or admitted <= candidates)
);
create table school_distinctions (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, school_id uuid not null, session_id uuid not null,
  code text not null check (code in ('top10_national','best_progress','science_hub')),
  basis text not null,                        -- règle appliquée et valeurs utilisées
  unique (school_id, session_id, code),
  foreign key (country_code, school_id) references schools(country_code, id) on delete cascade,
  foreign key (country_code, session_id) references exam_sessions(country_code, id)
);
create table school_claims (                  -- signalement et rectification
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null, school_id uuid not null, ranking_id uuid,
  claimant_name text not null, claimant_role text not null, claimant_contact text not null,
  message text not null check (char_length(message) between 20 and 4000), evidence_file_id uuid references files(id),
  status claim_status not null default 'received', resolution text,
  handled_by uuid references auth.users(id), handled_at timestamptz, created_at timestamptz not null default now(),
  foreign key (country_code, school_id) references schools(country_code, id),
  foreign key (country_code, ranking_id) references school_rankings(country_code, id),
  check (status not in ('accepted','rejected') or (resolution is not null and handled_at is not null))
);

-- Lecture publique : rang calculé seulement à partir de données confirmées, officielles et d'effectif suffisant.
create view palmares_public with (security_invoker = true) as
with base as (
  select r.*, s.slug, s.official_name, s.acronym, s.commune, s.academy_id, s.status as school_status,
         rs.source_type, rs.method, rs.source_id, e.year,
         (rs.source_type = 'official_cnece' and rs.confirmed_at is not null
          and r.pass_rate is not null and r.candidates >= c.ranking_min_candidates) as eligible
  from school_rankings r
  join schools s on s.id = r.school_id join countries c on c.code = r.country_code
  join ranking_sources rs on rs.id = r.ranking_source_id join exam_sessions e on e.id = r.session_id
  where r.is_current and r.status = 'published'
)
select id, country_code, session_id, year, school_id, slug, official_name, acronym, commune, academy_id, school_status,
  candidates, admitted, mentions, pass_rate, source_type, method, source_id, eligible,
  official_national_rank, official_regional_rank,
  case when eligible then rank() over (partition by country_code, session_id, eligible order by pass_rate desc) end as computed_national_rank,
  case when eligible then rank() over (partition by country_code, session_id, academy_id, eligible order by pass_rate desc) end as computed_academy_rank
from base;

-- Vue à droits du propriétaire, volontairement : la table brute n'est pas lisible par le public,
-- sinon le masquage des petits effectifs serait contournable. Si une seule série est masquée,
-- la plus petite des autres l'est aussi : le total du lycée permettrait sinon de la retrouver.
create view series_public with (security_barrier = true) as
with t as (
  select st.*, coalesce(st.candidates, st.admitted) < c.small_cell_threshold as small
  from school_series_stats st
  join school_rankings r on r.id = st.ranking_id and r.status = 'published' and r.is_current
  join ranking_sources rs on rs.id = r.ranking_source_id and rs.confirmed_at is not null
  join exam_sessions e on e.id = r.session_id and e.ranking_published
  join countries c on c.code = st.country_code
), m as (
  select t.*, count(*) filter (where small) over (partition by ranking_id) as n_small,
         row_number() over (partition by ranking_id order by small desc, coalesce(candidates, admitted), track_id) as pos
  from t
), z as (select *, small or (n_small = 1 and pos = 2) as masked from m)
select country_code, ranking_id, track_id,
  case when not masked then candidates end as candidates,
  case when not masked then admitted end as admitted,
  case when not masked then pass_rate end as pass_rate, masked
from z;

create view school_evolution with (security_invoker = true) as   -- jamais d'écart entre sources non comparables
select school_id, year, pass_rate, source_type,
  case when lag(source_type) over w = source_type and lag(year) over w = year - 1 and eligible and lag(eligible) over w
       then round(pass_rate - lag(pass_rate) over w, 2) end as points_vs_previous
from palmares_public window w as (partition by school_id order by year);

-- ───────────────────────── Données personnelles de l'élève ─────────────────────────
create table progress_events (                -- journal ajouté seulement, fusion par identifiant généré sur l'appareil
  op_id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chapter_id uuid not null references chapters(id) on delete cascade, op sync_op not null,
  occurred_at timestamptz not null, received_at timestamptz not null default now()
);
create index progress_user_idx on progress_events (user_id, chapter_id, occurred_at desc);
create table notes (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  resource_id uuid references resources(id) on delete set null, body text not null check (char_length(body) <= 20000),
  version int not null default 1, conflict_of uuid references notes(id) on delete set null,
  updated_at timestamptz not null default now(), deleted_at timestamptz
);
create index notes_user_idx on notes (user_id, updated_at desc);
create table favorites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  resource_id uuid not null references resources(id) on delete cascade, created_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);
create table exam_attempts (
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_id uuid not null references exam_papers(resource_id), mode text not null check (mode in ('training','timed')),
  started_at timestamptz not null, submitted_at timestamptz, active_seconds int check (active_seconds >= 0),
  answers jsonb not null default '{}', self_score numeric(4,2) check (self_score between 0 and 20),
  check (submitted_at is null or submitted_at >= started_at)
);
create index attempts_user_idx on exam_attempts (user_id, started_at desc);
create table scans (                          -- cahiers numérisés : privés, jamais publiés automatiquement
  id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null, file_id uuid references files(id), page_count int not null default 0,
  created_at timestamptz not null default now(), deleted_at timestamptz
);
create table scan_ocr (
  scan_id uuid not null references scans(id) on delete cascade, page_no int not null check (page_no > 0),
  engine text not null, engine_version text not null, raw_text text, corrected_text text,
  confidence numeric(4,3) check (confidence between 0 and 1), created_at timestamptz not null default now(),
  primary key (scan_id, page_no)
);
create table ocr_usage (user_id uuid references auth.users(id) on delete cascade, day date, pages int not null default 0, primary key (user_id, day));

-- Évolution économique : capacités facultatives. Une ressource éducative n'y figure jamais.
create table optional_features (code text primary key, label text not null, is_enabled boolean not null default false);
create table user_entitlements (
  user_id uuid references auth.users(id) on delete cascade, feature_code text references optional_features(code),
  starts_at timestamptz not null default now(), ends_at timestamptz, primary key (user_id, feature_code)
);

-- ───────────────────────── Journal d'audit ─────────────────────────
create table audit_log (
  id bigint generated always as identity primary key, at timestamptz not null default now(),
  actor uuid, action text not null, entity text not null, entity_id text, old_row jsonb, new_row jsonb
);
create index audit_entity_idx on audit_log (entity, entity_id, at desc);
create function write_audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end; n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  o := o - 'search' - 'claimant_name' - 'claimant_contact'; n := n - 'search' - 'claimant_name' - 'claimant_contact';
  insert into public.audit_log(actor, action, entity, entity_id, old_row, new_row)
  values (auth.uid(), tg_op, tg_table_name, coalesce(n ->> 'id', o ->> 'id'), o, n);
  return null;
end $$;
create function forbid_change() returns trigger language plpgsql set search_path = '' as $$ begin raise exception 'Le journal est en ajout seul'; end $$;
create trigger audit_append_only before update or delete or truncate on audit_log for each statement execute function forbid_change();
do $$ declare t text; begin
  foreach t in array array['resources','reviews','sources','curriculum_versions','track_subjects','modules','chapters','user_roles','schools',
    'school_aliases','ranking_sources','school_rankings','school_series_stats','school_distinctions','school_claims','exam_sessions'] loop
    execute format('create trigger audit_%1$s after insert or update or delete on %1$I for each row execute function write_audit()', t);
  end loop; end $$;

-- ───────────────────────── RLS ─────────────────────────
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
  end loop; end $$;
revoke all on all tables in schema public from anon, authenticated;

-- Référentiel : lecture publique
do $$ declare t text; begin
  foreach t in array array['countries','regions','academies','sources','education_systems','levels','tracks','subjects','level_equivalences','optional_features'] loop
    execute format('create policy read_all on %I for select to anon, authenticated using (true)', t);
    execute format('grant select on %I to anon, authenticated', t);
  end loop; end $$;
create policy read_pub on curriculum_versions for select to anon, authenticated using (status = 'published' or has_permission('curriculum.edit', country_code));
create policy read_pub on track_subjects for select to anon, authenticated using (exists (select 1 from curriculum_versions v where v.id = curriculum_version_id));
create policy read_pub on modules  for select to anon, authenticated using (exists (select 1 from track_subjects t where t.id = track_subject_id));
create policy read_pub on chapters for select to anon, authenticated using (exists (select 1 from modules m where m.id = module_id));
do $$ declare t text; begin
  foreach t in array array['education_systems','levels','tracks','subjects','track_subjects','modules','chapters'] loop
    execute format('create policy team_write on %I for all to authenticated using (has_permission(''curriculum.edit'', country_code)) with check (has_permission(''curriculum.edit'', country_code))', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop; end $$;
create policy team_ins on curriculum_versions for insert to authenticated with check (has_permission('curriculum.edit', country_code) and status = 'draft');
create policy team_upd on curriculum_versions for update to authenticated using (has_permission('curriculum.approve', country_code)) with check (has_permission('curriculum.approve', country_code));
create policy team_ins on sources for insert to authenticated with check (has_permission('resource.create', country_code) or has_permission('ranking.edit', country_code) or has_permission('curriculum.edit', country_code));
grant insert, update on curriculum_versions to authenticated; grant insert on sources to authenticated;
grant select on curriculum_versions, track_subjects, modules, chapters to anon;

-- Ressources
create policy read_pub on resources for select to anon, authenticated using (status = 'published');
create policy read_team on resources for select to authenticated using (created_by = (select auth.uid()) or has_permission('resource.review_pedagogy', country_code) or has_permission('resource.review_rights', country_code) or has_permission('resource.publish', country_code));
create policy ins_draft on resources for insert to authenticated with check (created_by = (select auth.uid()) and status = 'draft' and has_permission('resource.create', country_code));
create policy upd_own on resources for update to authenticated using (created_by = (select auth.uid()) and status in ('draft','rejected') and has_permission('resource.create', country_code)) with check (created_by = (select auth.uid()) and status in ('draft','submitted'));
create policy upd_publish on resources for update to authenticated using (has_permission('resource.publish', country_code)) with check (has_permission('resource.publish', country_code));
grant select on resources to anon, authenticated; grant insert, update on resources to authenticated;
create policy read_linked on resource_placements for select to anon, authenticated using (exists (select 1 from resources r where r.id = resource_id));
create policy read_linked on exam_corrections for select to anon, authenticated using (confirmed_at is not null and exists (select 1 from resources r where r.id = exam_id) and exists (select 1 from resources r where r.id = correction_id));
create policy read_linked on exam_papers for select to anon, authenticated using (exists (select 1 from resources r where r.id = resource_id));
grant select on resource_placements, exam_corrections, exam_papers to anon, authenticated;
create policy team_write on resource_placements for all to authenticated using (has_permission('resource.review_pedagogy', country_code)) with check (has_permission('resource.review_pedagogy', country_code));
create policy team_write on exam_corrections for all to authenticated using (has_permission('resource.review_pedagogy', country_code)) with check (has_permission('resource.review_pedagogy', country_code));
grant insert, update, delete on resource_placements, exam_corrections to authenticated;
create policy read_team on reviews for select to authenticated using (exists (select 1 from resources r where r.id = resource_id));
create policy ins_review on reviews for insert to authenticated with check (reviewer_id = (select auth.uid()) and exists (select 1 from resources r where r.id = resource_id
  and r.created_by is distinct from auth.uid() and has_permission(case reviews.kind when 'pedagogy' then 'resource.review_pedagogy' else 'resource.review_rights' end, r.country_code)));
grant select, insert on reviews to authenticated;
-- files, exam_papers (écriture), scan_ocr (écriture), ocr_usage : écrits par la fonction serveur (service_role) uniquement.
create policy read_own on files for select to authenticated using (uploaded_by = (select auth.uid())); grant select on files to authenticated;

-- Palmarès
create policy read_all on schools for select to anon, authenticated using (is_active or has_permission('ranking.edit', country_code));
create policy read_pub on school_tracks for select to anon, authenticated using (true);
create policy read_pub on exam_sessions for select to anon, authenticated using (ranking_published or has_permission('ranking.edit', country_code));
create policy read_pub on ranking_sources for select to anon, authenticated using (confirmed_at is not null or has_permission('ranking.edit', country_code));
create policy read_pub on school_rankings for select to anon, authenticated using ((status = 'published' and exists (select 1 from exam_sessions e where e.id = session_id)) or has_permission('ranking.edit', country_code) or has_permission('ranking.publish', country_code));
create policy read_team on school_series_stats for select to authenticated using (has_permission('ranking.edit', country_code) or has_permission('ranking.publish', country_code));
create policy read_pub on school_distinctions for select to anon, authenticated using (exists (select 1 from exam_sessions e where e.id = session_id));
grant select on schools, school_tracks, exam_sessions, ranking_sources, school_rankings, school_distinctions, palmares_public, series_public, school_evolution to anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['schools','school_aliases','school_tracks','school_series_stats','school_distinctions'] loop
    execute format('create policy team_write on %I for all to authenticated using (has_permission(''ranking.edit'', country_code)) with check (has_permission(''ranking.edit'', country_code))', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop; end $$;
create policy ed_ins on school_rankings for insert to authenticated with check (has_permission('ranking.edit', country_code) and status = 'draft' and created_by = (select auth.uid()));
create policy ed_upd on school_rankings for update to authenticated using (has_permission('ranking.edit', country_code) and status in ('draft','rejected')) with check (has_permission('ranking.edit', country_code) and status in ('draft','submitted'));
create policy pub_upd on school_rankings for update to authenticated using (has_permission('ranking.publish', country_code) and created_by is distinct from (select auth.uid())) with check (has_permission('ranking.publish', country_code));
grant insert, update on school_rankings to authenticated;
create policy ed_ins on ranking_sources for insert to authenticated with check (has_permission('ranking.edit', country_code) and confirmed_at is null);
create policy pub_upd on ranking_sources for update to authenticated using (has_permission('ranking.publish', country_code)) with check (has_permission('ranking.publish', country_code));
create policy pub_all on exam_sessions for all to authenticated using (has_permission('ranking.publish', country_code)) with check (has_permission('ranking.publish', country_code));
grant insert, update on ranking_sources, exam_sessions to authenticated;
-- Un signalement passe par une fonction serveur (anti-abus) ; seule l'équipe le lit.
create policy team_claims on school_claims for select to authenticated using (has_permission('claim.handle', country_code));
create policy team_claims_upd on school_claims for update to authenticated using (has_permission('claim.handle', country_code)) with check (has_permission('claim.handle', country_code));
grant select, update on school_claims to authenticated;

-- Données de l'élève : lui seul
do $$ declare t text; begin
  foreach t in array array['profiles','notes','favorites','exam_attempts','scans'] loop
    execute format('create policy own_rows on %I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop; end $$;
create policy own_read on progress_events for select to authenticated using (user_id = (select auth.uid()));
create policy own_ins  on progress_events for insert to authenticated with check (user_id = (select auth.uid()));
grant select, insert on progress_events to authenticated;
create policy own_read on scan_ocr for select to authenticated using (exists (select 1 from scans s where s.id = scan_id));
create policy own_fix  on scan_ocr for update to authenticated using (exists (select 1 from scans s where s.id = scan_id));
grant select, update (corrected_text) on scan_ocr to authenticated;
create policy own_read on ocr_usage for select to authenticated using (user_id = (select auth.uid()));
create policy own_read on user_entitlements for select to authenticated using (user_id = (select auth.uid()));
grant select on ocr_usage, user_entitlements to authenticated;

-- Rôles et journal
create policy own_roles on user_roles for select to authenticated using (user_id = (select auth.uid()) or has_permission('user.manage', country_code));
create policy assign_ins on user_roles for insert to authenticated with check (has_permission('role.assign', country_code) and user_id <> (select auth.uid()));
create policy assign_upd on user_roles for update to authenticated using (has_permission('role.assign', country_code) and user_id <> (select auth.uid()));
grant select, insert, update on user_roles to authenticated;
create policy team_read on roles for select to authenticated using (true);
create policy team_read on permissions for select to authenticated using (true);
create policy team_read on role_permissions for select to authenticated using (true);
grant select on roles, permissions, role_permissions to authenticated;
create policy read_audit on audit_log for select to authenticated using (has_permission('audit.read')); grant select on audit_log to authenticated;

