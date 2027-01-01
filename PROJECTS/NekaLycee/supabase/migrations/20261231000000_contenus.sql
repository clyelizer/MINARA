-- Contenus écrits dans la base : documents en markdown, exercices, images, anciennes versions, relectures.
-- Une leçon, un exercice, un quiz, un devoir ou un sujet d'examen est toujours un document ; sa découpe donne ses exercices.
-- Les classes, matières et chapitres sont les identifiants de src/data/referentiel.json, comme dans resources.
-- Aucune écriture directe : tout passe par les fonctions de la fin, qui refont les contrôles.

create type document_kind as enum ('lecon','exercice','quiz','devoir','examen');

create table documents (
  id uuid primary key default gen_random_uuid(),
  country_code char(2) not null default 'ML' references countries(code),
  source_ref text unique,                              -- identifiant du paquet d'origine
  aliases text[] not null default '{}',                -- anciennes adresses dans l'application
  kind document_kind not null,
  title text not null check (char_length(btrim(title)) between 5 and 300),
  class_codes text[] not null default '{}',            -- vide : classe à choisir
  subject_keys text[] not null default '{}',
  chapter_keys text[] not null default '{}',
  subject_hint text,                                   -- matière lue dans le document, tant que la place n'est pas choisie
  year int check (year between 1960 and 2100), session text, duration_minutes int check (duration_minutes between 5 and 600),
  coefficient numeric(4,1) check (coefficient > 0), school text,
  instructions text not null default '',
  origin text, origin_url text check (origin_url ~ '^https?://'),
  rights rights_status not null default 'unknown', rights_evidence text,
  solution_of uuid references documents(id) on delete set null,
  status workflow_status not null default 'draft',
  split_method text, splitter_version text,
  alerts jsonb not null default '[]', to_check jsonb not null default '[]',   -- découpe à contrôler ; fiche à compléter
  import_fingerprint text, edited_by_team boolean not null default false,
  version int not null default 1,
  created_by uuid references auth.users(id) on delete set null,
  submitted_at timestamptz, published_at timestamptz, withdrawn_reason text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (solution_of is distinct from id)
);
create index documents_classes_idx on documents using gin (class_codes);
create index documents_status_idx on documents (status, kind);

create table exercises (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(id) on delete restrict,
  stable_id text not null unique,                      -- adresse et clé de la progression : ne change jamais
  position int not null, part int not null default 1, number text not null default '',
  label text not null default '', title text not null, markdown text not null,
  chapter_keys text[] not null default '{}', chapter_hint text,
  solution text not null default '', has_solution boolean not null generated always as (solution <> '') stored, active boolean not null default true,
  updated_at timestamptz not null default now()
);
create index exercises_document_idx on exercises (document_id, position);
create index exercises_chapters_idx on exercises using gin (chapter_keys);

create table document_assets (                         -- l'image vit dans la base : une seule sauvegarde suffit
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(id) on delete cascade,
  name text not null check (name ~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,118}$'),
  data bytea not null check (octet_length(data) between 1 and 5000000),
  content_type text not null check (content_type in ('image/webp','image/png','image/jpeg')),
  sha256 text not null, bytes int not null generated always as (octet_length(data)) stored, width int not null check (width > 0), height int not null check (height > 0), alt text not null default '',
  unique (document_id, name)
);
create table document_revisions (
  id bigint generated always as identity primary key,
  document_id uuid not null references documents(id) on delete cascade,
  author uuid references auth.users(id) on delete set null,
  instructions text not null, exercises jsonb not null, exercise_count int not null generated always as (jsonb_array_length(exercises)) stored, created_at timestamptz not null default now()
);
create index document_revisions_idx on document_revisions (document_id, id desc);
create table document_editors (                        -- toute personne qui a écrit dans le document en est auteur
  document_id uuid not null references documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade, primary key (document_id, user_id)
);
create table document_reviews (
  id bigint generated always as identity primary key,
  document_id uuid not null references documents(id) on delete cascade,
  kind text not null check (kind in ('pedagogy','rights')), decision text not null check (decision in ('approved','changes_requested')),
  comment text, reviewer_id uuid not null references auth.users(id), created_at timestamptz not null default clock_timestamp(),
  check (decision <> 'changes_requested' or char_length(btrim(coalesce(comment,''))) >= 10)
);
create index document_reviews_idx on document_reviews (document_id, id desc);

-- ───────────────────────── Garde-fous ─────────────────────────
create function guard_document() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    if new.class_codes = '{}' or new.subject_keys = '{}' then raise exception 'Publication refusée : choisissez la classe et la matière.'; end if;
    -- Reprise d'un contenu déjà en ligne : seulement hors de l'application (clé d'administration), jamais par un compte.
    if auth.uid() is not null then
      if new.rights not in ('permission_granted','open_licence','public_domain','minara_owned') or btrim(coalesce(new.rights_evidence,'')) = '' then
        raise exception 'Publication refusée : le droit de diffuser ce texte et sa preuve sont requis.'; end if;
      if (select count(*) from (select distinct on (r.kind) r.kind, r.decision from public.document_reviews r
            where r.document_id = new.id and r.created_at >= new.submitted_at
              and not exists (select 1 from public.document_editors e where e.document_id = new.id and e.user_id = r.reviewer_id)
            order by r.kind, r.id desc) x where decision = 'approved') < 2 then
        raise exception 'Publication refusée : deux relectures approuvées (contenu et droits), faites par une autre personne que l''auteur, sont requises'; end if;
    end if;
    new.published_at := now();
  end if;
  new.updated_at := now(); return new;
end $$;
create trigger documents_guard before insert or update on documents for each row execute function guard_document();

-- Le journal garde qui a fait quoi, sans recopier les textes : ils sont dans document_revisions.
create function audit_document() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end; n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  insert into public.audit_log(actor, action, entity, entity_id, old_row, new_row)
  values (auth.uid(), tg_op, tg_table_name, coalesce(n ->> 'id', o ->> 'id'), o - 'instructions' - 'alerts' - 'to_check', n - 'instructions' - 'alerts' - 'to_check');
  return null;
end $$;
create trigger audit_documents after insert or update or delete on documents for each row execute function audit_document();
create trigger audit_document_reviews after insert or update or delete on document_reviews for each row execute function write_audit();

-- ───────────────────────── Lecture ─────────────────────────
create function is_team() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal','') = 'aal2' and public.role_of(auth.uid()) <> 'student'
$$;
do $$ declare t text; begin
  foreach t in array array['documents','exercises','document_assets','document_revisions','document_editors','document_reviews'] loop
    execute format('alter table %I enable row level security', t); execute format('revoke all on %I from anon, authenticated', t);
    execute format('create policy team_read on %I for select to authenticated using ((select is_team()))', t);
  end loop; end $$;
create policy public_read on documents for select to anon, authenticated using (status = 'published');
create policy public_read on exercises for select to anon, authenticated using (active and exists (select 1 from documents d where d.id = document_id and d.status = 'published'));
create policy public_read on document_assets for select to anon, authenticated using (exists (select 1 from documents d where d.id = document_id and d.status = 'published'));
grant select (id,aliases,country_code,kind,title,class_codes,subject_keys,chapter_keys,year,session,duration_minutes,coefficient,school,instructions,origin,origin_url,rights,solution_of,status,version,published_at,updated_at) on documents to anon;
grant select (id,document_id,position,part,number,label,title,markdown,chapter_keys,solution,has_solution,active,stable_id) on exercises to anon;
grant select on documents, exercises, document_revisions, document_editors, document_reviews to authenticated;
grant select (id,document_id,name,content_type,sha256,bytes,width,height,alt) on document_assets to anon, authenticated;

-- Adresse d'une image : /rest/v1/rpc/document_image?p_id=…&apikey=… Les règles de lecture ci-dessus s'appliquent.
create domain "*/*" as bytea;
create function document_image(p_id uuid) returns "*/*" language plpgsql stable security definer set search_path = '' as $$
declare a public.document_assets;
begin
  select x.* into a from public.document_assets x join public.documents d on d.id = x.document_id where x.id = p_id and (d.status = 'published' or public.is_team());
  if not found then raise sqlstate 'PT404' using message = 'Image introuvable'; end if;
  perform set_config('response.headers', jsonb_build_array(jsonb_build_object('Content-Type', a.content_type), jsonb_build_object('X-Content-Type-Options', 'nosniff'),
    jsonb_build_object('Cache-Control', case when public.is_team() then 'private, max-age=300' else 'public, max-age=604800' end))::text, true);
  return a.data;
end $$;

-- ───────────────────────── Écriture ─────────────────────────
create function can_write_document(p_kind document_kind) returns boolean language sql stable set search_path = '' as $$
  select public.has_permission(case p_kind when 'lecon' then 'course.create' when 'examen' then 'exam.create' else 'exercise.create' end, 'ML')
$$;
create function text_array(p jsonb) returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct btrim(x)) filter (where btrim(x) <> ''), '{}') from jsonb_array_elements_text(case jsonb_typeof(p) when 'array' then p else '[]' end) x
$$;

/* Fiche d'un document. Une matière ou un chapitre appartient toujours à une classe choisie. */
create function apply_document_card(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare c text[] := public.text_array(p -> 'classes'); m text[] := public.text_array(p -> 'matieres'); h text[] := public.text_array(p -> 'chapitres');
begin
  if char_length(btrim(coalesce(p ->> 'titre',''))) not between 5 and 300 then raise exception 'Donnez un titre de 5 caractères au moins.'; end if;
  if exists (select 1 from unnest(m) x where not exists (select 1 from unnest(c) y where starts_with(x, y || '-'))) then raise exception 'Une matière ne correspond à aucune des classes choisies.'; end if;
  if exists (select 1 from unnest(h) x where not exists (select 1 from unnest(m) y where starts_with(x, y || '-'))) then raise exception 'Un chapitre ne correspond à aucune des matières choisies.'; end if;
  if coalesce(p ->> 'url','') <> '' and p ->> 'url' !~ '^https?://[^/\s]+\.[^/\s]+' then raise exception 'Indiquez une adresse complète, qui commence par https://.'; end if;
  update public.documents set kind = (p ->> 'type')::public.document_kind, title = btrim(p ->> 'titre'), class_codes = c, subject_keys = m, chapter_keys = h,
    subject_hint = coalesce(p ->> 'indice', subject_hint), year = nullif(p ->> 'annee','')::int, session = nullif(btrim(p ->> 'session'),''), duration_minutes = nullif(p ->> 'duree','')::int,
    coefficient = nullif(p ->> 'coefficient','')::numeric, school = nullif(btrim(p ->> 'lycee'),''), origin = nullif(btrim(p ->> 'origine'),''), origin_url = nullif(btrim(p ->> 'url'),''),
    rights = coalesce(nullif(p ->> 'droits',''),'unknown')::public.rights_status, rights_evidence = nullif(btrim(p ->> 'preuve'),''), solution_of = nullif(p ->> 'corrige_de','')::uuid,
    to_check = coalesce(p -> 'a_verifier', to_check)
  where id = p_id;
end $$;

/* Remplace le texte : la liste reçue est la nouvelle découpe. Un exercice absent est retiré, jamais effacé. */
create function apply_document_text(p_id uuid, p_instructions text, p_exercises jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare e jsonb; n int := 0; cle uuid; stable text; gardes uuid[] := '{}'; ref text;
begin
  if jsonb_typeof(p_exercises) <> 'array' or jsonb_array_length(p_exercises) > 500 then raise exception 'Découpe illisible, ou plus de 500 exercices.'; end if;
  select coalesce(source_ref, left(id::text, 8)) into ref from public.documents where id = p_id;
  update public.documents set instructions = coalesce(p_instructions,'') where id = p_id;
  for e in select * from jsonb_array_elements(p_exercises) loop
    n := n + 1;
    if btrim(coalesce(e ->> 'markdown','')) = '' then raise exception 'L’exercice % est vide.', n; end if;
    if char_length(e ->> 'markdown') > 2000000 then raise exception 'L’exercice % est trop long.', n; end if;
    cle := null; stable := nullif(e ->> 'stable','');
    if coalesce(e ->> 'id','') <> '' then
      select id into cle from public.exercises where id = (e ->> 'id')::uuid and document_id = p_id;
      if cle is null then raise exception 'Un exercice n’appartient pas à ce document.'; end if;
    elsif stable is not null then select id into cle from public.exercises where stable_id = stable and document_id = p_id; end if;
    if cle is null then
      if stable is null then
        select ref || '-n' || (count(*) + 1) into stable from public.exercises where document_id = p_id;
        while exists (select 1 from public.exercises where stable_id = stable) loop stable := stable || 'b'; end loop;
      end if;
      insert into public.exercises(document_id, stable_id, position, title, markdown) values (p_id, stable, n, '…', '…') returning id into cle;
    end if;
    if cle = any (gardes) then raise exception 'Un exercice est présent deux fois.'; end if;
    gardes := gardes || cle;
    update public.exercises set position = n, part = coalesce((e ->> 'epreuve')::int, 1), number = left(coalesce(e ->> 'numero',''),20), label = left(coalesce(e ->> 'libelle',''),80),
      title = left(coalesce(nullif(btrim(e ->> 'titre'),''), nullif(e ->> 'libelle',''), 'Exercice ' || n),250), markdown = e ->> 'markdown',
      chapter_keys = public.text_array(e -> 'chapitres'), chapter_hint = coalesce(e ->> 'indice', chapter_hint), solution = coalesce(e ->> 'corrige',''), active = true, updated_at = now() where id = cle;
  end loop;
  update public.exercises set active = false, updated_at = now() where document_id = p_id and active and id <> all (gardes);
end $$;

create function apply_document_image(p_id uuid, p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare octets bytea := decode(p ->> 'base64','base64'); empreinte text; nom text := p ->> 'nom'; racine text; suffixe text; n int := 1; a public.document_assets; genre text;
begin
  -- Le type vient des premiers octets, jamais du nom ou de ce que l'envoi annonce.
  genre := case when substr(octets,1,4) = '\x89504e47' then 'image/png' when substr(octets,1,3) = '\xffd8ff' then 'image/jpeg' when substr(octets,1,4) = '\x52494646' and substr(octets,9,4) = '\x57454250' then 'image/webp' end;
  if genre is null then raise exception 'Image refusée : PNG, JPEG ou WebP seulement.'; end if;
  empreinte := encode(sha256(octets),'hex'); racine := regexp_replace(nom,'\.[^.]*$',''); suffixe := substr(nom, char_length(racine) + 1);
  loop
    select * into a from public.document_assets where document_id = p_id and name = nom;
    exit when not found; if a.sha256 = empreinte then return nom; end if;
    n := n + 1; nom := racine || '-' || n || suffixe;
  end loop;
  insert into public.document_assets(document_id,name,data,content_type,sha256,width,height,alt) values (p_id,nom,octets,genre,empreinte,(p ->> 'largeur')::int,(p ->> 'hauteur')::int,left(coalesce(p ->> 'description',''),300));
  return nom;
end $$;

create function lock_document(p_id uuid, p_version int) returns documents language plpgsql security definer set search_path = '' as $$
declare d public.documents;
begin
  select * into d from public.documents where id = p_id for update;
  if not found then raise exception 'Document introuvable.'; end if;
  if not public.can_write_document(d.kind) then raise exception 'Permission manquante pour ce type de contenu.'; end if;
  if d.status not in ('draft','rejected') then raise exception 'Ce document est en relecture ou en ligne : il ne se modifie plus à cette étape.'; end if;
  if d.version is distinct from p_version then raise exception 'Ce document a changé depuis son ouverture. Copiez votre texte, puis rechargez la page.'; end if;
  insert into public.document_editors values (p_id, auth.uid()) on conflict do nothing;
  return d;
end $$;
create function keep_document_revision(p_id uuid) returns void language sql security definer set search_path = '' as $$
  insert into public.document_revisions(document_id, author, instructions, exercises)
  select d.id, auth.uid(), d.instructions, coalesce((select jsonb_agg(jsonb_build_object('stable',e.stable_id,'epreuve',e.part,'numero',e.number,'libelle',e.label,'titre',e.title,'markdown',e.markdown,
    'chapitres',e.chapter_keys,'corrige',e.solution) order by e.position) from public.exercises e where e.document_id = d.id and e.active),'[]') from public.documents d where d.id = p_id
$$;

/* Nouveau document, en brouillon : fiche, texte découpé et images en une seule opération. */
create function create_document(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare cle uuid; i jsonb; nom text; k public.document_kind := (p -> 'fiche' ->> 'type')::public.document_kind;
begin
  if k is null or not public.can_write_document(k) then raise exception 'Permission manquante pour ce type de contenu.'; end if;
  insert into public.documents(kind, title, created_by, edited_by_team, split_method, splitter_version, alerts) values (k, 'Nouveau document', auth.uid(), true, p ->> 'methode', p ->> 'moteur', coalesce(p -> 'alertes','[]')) returning id into cle;
  insert into public.document_editors values (cle, auth.uid());
  perform public.apply_document_card(cle, p -> 'fiche');
  for i in select * from jsonb_array_elements(coalesce(p -> 'images','[]')) loop
    nom := public.apply_document_image(cle, i);
    if nom <> i ->> 'nom' then raise exception 'Deux images portent le même nom : %.', i ->> 'nom'; end if;
  end loop;
  perform public.apply_document_text(cle, p ->> 'consignes', p -> 'exercices');
  return cle;
end $$;
create function save_document_card(p_id uuid, p_version int, p jsonb) returns int language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_document(p_id, p_version);
  if not public.can_write_document((p ->> 'type')::public.document_kind) then raise exception 'Permission manquante pour ce type de contenu.'; end if;
  perform public.apply_document_card(p_id, p);
  update public.documents set version = version + 1, edited_by_team = true where id = p_id; return p_version + 1;
end $$;
create function save_document_text(p_id uuid, p_version int, p_instructions text, p_exercises jsonb) returns int language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_document(p_id, p_version); perform public.keep_document_revision(p_id);
  perform public.apply_document_text(p_id, p_instructions, p_exercises);
  update public.documents set version = version + 1, edited_by_team = true, alerts = '[]' where id = p_id; return p_version + 1;
end $$;
create function restore_document(p_id uuid, p_version int, p_revision bigint) returns int language plpgsql security definer set search_path = '' as $$
declare r public.document_revisions;
begin
  select * into r from public.document_revisions where id = p_revision and document_id = p_id;
  if not found then raise exception 'Version introuvable.'; end if;
  return public.save_document_text(p_id, p_version, r.instructions, r.exercises);
end $$;
create function add_document_image(p_id uuid, p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare v int; begin select version into v from public.documents where id = p_id; perform public.lock_document(p_id, v); return public.apply_document_image(p_id, p); end $$;

/* Même circuit que resource_action. Toute personne qui a écrit dans le document en est auteur. */
create function document_action(p_id uuid, p_action text, p_reason text default '') returns void language plpgsql security definer set search_path = '' as $$
declare d public.documents; moi uuid := auth.uid(); motif text := btrim(coalesce(p_reason,'')); attendu text[]; perm text;
begin
  select * into d from public.documents where id = p_id for update;
  if not found or moi is null then raise exception 'Document introuvable.'; end if;
  attendu := case p_action when 'envoyer' then array['draft','rejected'] when 'commencer' then array['submitted'] when 'approuver_contenu' then array['review_pedagogy'] when 'approuver_droits' then array['review_rights']
    when 'refuser' then array['review_pedagogy','review_rights'] when 'publier' then array['approved'] when 'retirer' then array['published'] when 'reprendre' then array['withdrawn'] end;
  if attendu is null then raise exception 'Action inconnue.'; end if;
  if d.status::text <> all (attendu) then raise exception 'Action impossible à cette étape. Rechargez la page.'; end if;
  if p_action in ('envoyer','reprendre') then
    if not public.can_write_document(d.kind) then raise exception 'Permission manquante pour ce type de contenu.'; end if;
    if p_action = 'reprendre' then update public.documents set status = 'draft', withdrawn_reason = null, version = version + 1 where id = p_id; return; end if;
    if d.class_codes = '{}' or d.subject_keys = '{}' then raise exception 'Choisissez la classe et la matière avant l’envoi.'; end if;
    if not exists (select 1 from public.exercises where document_id = p_id and active) then raise exception 'Ce document est vide.'; end if;
    update public.documents set status = 'submitted', submitted_at = clock_timestamp() where id = p_id; return;
  end if;
  perm := case when p_action in ('publier','retirer') then 'resource.publish' when p_action = 'approuver_droits' or (p_action = 'refuser' and d.status = 'review_rights') then 'resource.review_rights' else 'resource.review_pedagogy' end;
  if not public.has_permission(perm, d.country_code) then raise exception 'Permission manquante : %.', (select lower(label) from public.permissions where code = perm); end if;
  if p_action <> 'retirer' and exists (select 1 from public.document_editors where document_id = p_id and user_id = moi) then raise exception 'L’auteur ne relit pas et ne publie pas son propre document.'; end if;
  if p_action in ('refuser','retirer') and char_length(motif) < 10 then raise exception 'Expliquez votre décision en 10 caractères au moins.'; end if;
  if p_action like 'approuver%' or p_action = 'refuser' then
    insert into public.document_reviews(document_id, kind, decision, comment, reviewer_id)
    values (p_id, case d.status when 'review_rights' then 'rights' else 'pedagogy' end, case p_action when 'refuser' then 'changes_requested' else 'approved' end, nullif(motif,''), moi);
  end if;
  update public.documents set status = (case p_action when 'commencer' then 'review_pedagogy' when 'approuver_contenu' then 'review_rights' when 'approuver_droits' then 'approved' when 'refuser' then 'rejected' when 'publier' then 'published' else 'withdrawn' end)::public.workflow_status,
    withdrawn_reason = case when p_action = 'retirer' then motif else withdrawn_reason end where id = p_id;
end $$;

/* Import d'un lot préparé hors de l'application. « en_ligne » : reprise d'un contenu que l'application montrait déjà. Aucun compte ne peut l'appeler : seulement la clé d'administration. */
create function import_document(p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare d public.documents; cle uuid; i jsonb; neuf boolean;
begin
  select * into d from public.documents where source_ref = p ->> 'ref' for update; neuf := not found;
  if not neuf and d.import_fingerprint = p ->> 'empreinte' then return 'inchangé'; end if;
  if not neuf and (d.edited_by_team or d.status not in ('draft','published')) then return 'conflit'; end if;
  if neuf then insert into public.documents(source_ref, kind, title) values (p ->> 'ref', (p -> 'fiche' ->> 'type')::public.document_kind, 'Document importé') returning id into cle;
  else cle := d.id; perform public.keep_document_revision(cle); delete from public.document_assets where document_id = cle; end if;
  perform public.apply_document_card(cle, p -> 'fiche');
  for i in select * from jsonb_array_elements(coalesce(p -> 'images','[]')) loop perform public.apply_document_image(cle, i); end loop;
  perform public.apply_document_text(cle, p ->> 'consignes', p -> 'exercices');
  update public.documents set split_method = p ->> 'methode', splitter_version = p ->> 'moteur', alerts = coalesce(p -> 'alertes','[]'), import_fingerprint = p ->> 'empreinte',
    aliases = public.text_array(p -> 'anciennes_adresses'), status = case when p ->> 'etat' = 'en_ligne' then 'published' else status end where id = cle;
  return case when neuf then 'ajouté' else 'mis à jour' end;
end $$;

-- ───────────────────────── Droits d'exécution ─────────────────────────
revoke execute on all functions in schema public from public;
revoke execute on function guard_document(), audit_document(), is_team(), document_image(uuid), can_write_document(document_kind), text_array(jsonb), apply_document_card(uuid,jsonb), apply_document_text(uuid,text,jsonb),
  apply_document_image(uuid,jsonb), lock_document(uuid,int), keep_document_revision(uuid), create_document(jsonb), save_document_card(uuid,int,jsonb), save_document_text(uuid,int,text,jsonb), restore_document(uuid,int,bigint),
  add_document_image(uuid,jsonb), document_action(uuid,text,text), import_document(jsonb) from anon, authenticated;
grant execute on function document_image(uuid) to anon, authenticated;
grant execute on function is_team(), create_document(jsonb), save_document_card(uuid,int,jsonb), save_document_text(uuid,int,text,jsonb), restore_document(uuid,int,bigint), add_document_image(uuid,jsonb), document_action(uuid,text,text) to authenticated;
grant execute on function import_document(jsonb) to service_role;
