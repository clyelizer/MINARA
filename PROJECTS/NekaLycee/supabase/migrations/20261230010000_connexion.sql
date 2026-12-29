-- Ce que l'application appelle : comptes, rôles, circuit des contenus. Chaque écriture de l'équipe passe par une fonction
-- qui refait les contrôles de src/features/equipe/regles.ts. Aucune écriture directe sur ces tables.

insert into countries (code, name, is_open) values ('ML', 'Mali', true) on conflict (code) do nothing;

-- Place dans l'application (identifiants de src/data), et suivi de la version envoyée.
alter table resources add column class_code text, add column subject_key text, add column chapter_key text,
  add column submitted_at timestamptz, add column published_by uuid references auth.users(id) on delete set null, add column withdrawn_reason text;
-- La source d'un brouillon reste invisible du public.
alter table sources add column is_public boolean not null default true;
drop policy read_all on sources;
create policy read_all on sources for select to anon, authenticated using (is_public or exists (select 1 from resources r where r.source_id = sources.id));

drop policy ins_draft on resources; drop policy upd_own on resources; drop policy upd_publish on resources;
drop policy ins_review on reviews; drop policy team_ins on sources;
create policy team_ins on sources for insert to authenticated with check (has_permission('ranking.edit', country_code) or has_permission('curriculum.edit', country_code));
drop policy assign_ins on user_roles; drop policy assign_upd on user_roles;
drop policy assign_ins on user_permissions; drop policy assign_upd on user_permissions;
revoke insert, update on resources, reviews, user_roles from authenticated;
revoke insert on user_permissions from authenticated; revoke update (revoked_at) on user_permissions from authenticated;

-- ───────────────────────── Comptes ─────────────────────────
create or replace function on_signup() returns trigger language plpgsql security definer set search_path = '' as $$
declare n text := left(btrim(coalesce(new.raw_user_meta_data ->> 'nom', '')), 40);
begin
  insert into public.profiles(user_id, pseudonym) values (new.id, case when char_length(n) >= 2 then n end) on conflict do nothing;
  insert into public.user_roles(user_id, role_code) values (new.id, 'student') on conflict do nothing;
  return new;
end $$;

create function role_of(p_user uuid) returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select role_code from public.user_roles where user_id = p_user and revoked_at is null
    order by array_position(array['admin','contributor','student'], role_code) limit 1), 'student')
$$;
create function permissions_of(p_user uuid) returns text[] language sql stable security definer set search_path = '' as $$
  select case when public.role_of(p_user) = 'contributor'
    then coalesce((select array_agg(distinct permission_code) from public.user_permissions where user_id = p_user and revoked_at is null), '{}') else '{}' end
$$;

create function my_access() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nom', p.pseudonym, 'role', public.role_of(u.id), 'permissions', public.permissions_of(u.id))
  from auth.users u left join public.profiles p on p.user_id = u.id where u.id = auth.uid()
$$;
create function rename_me(p_name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if char_length(btrim(p_name)) not between 2 and 40 then raise exception 'Écris un nom de 2 à 40 caractères.'; end if;
  update public.profiles set pseudonym = btrim(p_name), updated_at = now() where user_id = auth.uid();
end $$;
-- Un membre de l'équipe demande d'abord à l'administrateur de retirer son rôle : ses décisions restent attribuées.
create function delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Connecte-toi d’abord.'; end if;
  if public.role_of(auth.uid()) <> 'student' or exists (select 1 from public.reviews where reviewer_id = auth.uid())
     or exists (select 1 from public.user_roles where granted_by = auth.uid()) then
    raise exception 'Ce compte a servi à l’équipe : demande sa suppression à l’administrateur.';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

/* L'administrateur voit tous les comptes et leur adresse ; un contributeur voit seulement le nom des membres de l'équipe. */
create function team_people() returns table (id uuid, nom text, email text, role text, permissions text[])
language plpgsql stable security definer set search_path = '' as $$
declare chef boolean := public.has_permission('user.manage');
begin
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' or public.role_of(auth.uid()) = 'student' then raise exception 'Réservé à l’équipe, avec la double authentification.'; end if;
  return query select u.id, coalesce(p.pseudonym, 'Sans nom'), case when chef then u.email::text end, public.role_of(u.id), public.permissions_of(u.id)
    from auth.users u left join public.profiles p on p.user_id = u.id
    where chef or public.role_of(u.id) <> 'student' order by u.id = auth.uid() desc, 2, 1;
end $$;

create function set_role(p_user uuid, p_role text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_permission('role.assign') then raise exception 'Permission manquante : attribuer les rôles et les permissions.'; end if;
  if p_user = auth.uid() then raise exception 'Personne ne modifie son propre rôle ni ses permissions.'; end if;
  if p_role is null or p_role not in ('student','contributor','admin') then raise exception 'Rôle inconnu.'; end if;
  perform 1 from auth.users where id = p_user for update;
  if not found then raise exception 'Compte inconnu.'; end if;
  if public.role_of(p_user) = p_role then return; end if;
  update public.user_permissions set revoked_at = now() where user_id = p_user and revoked_at is null;
  update public.user_roles set revoked_at = now() where user_id = p_user and revoked_at is null and role_code not in ('student', p_role);
  insert into public.user_roles(user_id, role_code, granted_by) values (p_user, p_role, auth.uid()) on conflict do nothing;
end $$;
create function set_permission(p_user uuid, p_permission text, p_give boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_permission('role.assign') then raise exception 'Permission manquante : attribuer les rôles et les permissions.'; end if;
  if p_user = auth.uid() then raise exception 'Personne ne modifie son propre rôle ni ses permissions.'; end if;
  perform 1 from auth.users where id = p_user for update;
  if not found or public.role_of(p_user) <> 'contributor' then raise exception 'Les permissions se donnent à un contributeur.'; end if;
  if not exists (select 1 from public.permissions where code = p_permission and delegable) then raise exception 'Cette permission est réservée à l’administrateur.'; end if;
  if p_give then insert into public.user_permissions(user_id, permission_code, granted_by) values (p_user, p_permission, auth.uid()) on conflict do nothing;
  else update public.user_permissions set revoked_at = now() where user_id = p_user and permission_code = p_permission and revoked_at is null; end if;
end $$;

-- ───────────────────────── Contenus ─────────────────────────
create function save_resource(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare r public.resources; k public.resource_kind := (p ->> 'type')::public.resource_kind; s uuid;
begin
  if not public.can_create(k, 'ML') then raise exception 'Permission manquante pour ce type de contenu.'; end if;
  if char_length(btrim(coalesce(p ->> 'titre', ''))) not between 5 and 300 then raise exception 'Donnez un titre de 5 caractères au moins.'; end if;
  if coalesce(p ->> 'classe', '') = '' or coalesce(p ->> 'matiere', '') = '' then raise exception 'Choisissez une classe et une matière.'; end if;
  if btrim(coalesce(p ->> 'sourceTitre', '')) = '' or btrim(coalesce(p ->> 'organisme', '')) = '' then raise exception 'Indiquez la source et son auteur.'; end if;
  if coalesce(p ->> 'url', '') !~ '^https?://[^/\s]+\.[^/\s]+' then raise exception 'Indiquez une adresse complète, qui commence par https://.'; end if;
  if p ->> 'diffusion' is distinct from 'lien' then raise exception 'Le dépôt de fichiers n’est pas encore ouvert : proposez un lien.'; end if;
  select * into r from public.resources where id = p_id for update;
  if found then
    if r.created_by is distinct from auth.uid() then raise exception 'Seul l’auteur modifie sa ressource.'; end if;
    if r.status not in ('draft','rejected') then raise exception 'Une ressource envoyée ne se modifie plus.'; end if;
    if not public.can_create(r.kind, 'ML') then raise exception 'Permission manquante pour ce type de contenu.'; end if;
    update public.sources set title = btrim(p ->> 'sourceTitre'), organisation = btrim(p ->> 'organisme'), url = p ->> 'url', source_class = (p ->> 'sourceClasse')::public.source_class where id = r.source_id;
    update public.resources set title = btrim(p ->> 'titre'), kind = k, class_code = p ->> 'classe', subject_key = p ->> 'matiere', chapter_key = nullif(p ->> 'chapitre', ''),
      author = btrim(p ->> 'organisme'), external_url = p ->> 'url', rights = (p ->> 'droits')::public.rights_status, rights_evidence = nullif(btrim(p ->> 'preuve'), '') where id = p_id;
  else
    insert into public.sources(country_code, source_class, title, organisation, url, is_public)
      values ('ML', (p ->> 'sourceClasse')::public.source_class, btrim(p ->> 'sourceTitre'), btrim(p ->> 'organisme'), p ->> 'url', false) returning id into s;
    insert into public.resources(id, country_code, kind, title, author, source_id, external_url, rights, rights_evidence, class_code, subject_key, chapter_key, created_by)
      values (p_id, 'ML', k, btrim(p ->> 'titre'), btrim(p ->> 'organisme'), s, p ->> 'url', (p ->> 'droits')::public.rights_status, nullif(btrim(p ->> 'preuve'), ''), p ->> 'classe', p ->> 'matiere', nullif(p ->> 'chapitre', ''), auth.uid());
  end if;
end $$;

create function resource_action(p_id uuid, p_action text, p_reason text default '') returns void language plpgsql security definer set search_path = '' as $$
declare r public.resources; moi uuid := auth.uid(); motif text := btrim(coalesce(p_reason, '')); attendu text[]; perm text;
begin
  select * into r from public.resources where id = p_id for update;
  if not found or moi is null then raise exception 'Ressource introuvable.'; end if;
  attendu := case p_action when 'envoyer' then array['draft','rejected'] when 'commencer' then array['submitted'] when 'approuver_contenu' then array['review_pedagogy']
    when 'approuver_droits' then array['review_rights'] when 'refuser' then array['review_pedagogy','review_rights'] when 'publier' then array['approved'] when 'retirer' then array['published'] end;
  if attendu is null then raise exception 'Action inconnue.'; end if;
  if r.status::text <> all (attendu) then raise exception 'Action impossible à cette étape. Rechargez la page.'; end if;
  if p_action = 'envoyer' then
    if r.created_by is distinct from moi then raise exception 'Seul l’auteur envoie sa ressource.'; end if;
    if not public.can_create(r.kind, r.country_code) then raise exception 'Permission manquante pour ce type de contenu.'; end if;
    update public.resources set status = 'submitted', submitted_at = clock_timestamp() where id = p_id; return;
  end if;
  perm := case when p_action in ('publier','retirer') then 'resource.publish'
    when p_action = 'approuver_droits' or (p_action = 'refuser' and r.status = 'review_rights') then 'resource.review_rights' else 'resource.review_pedagogy' end;
  if not public.has_permission(perm, r.country_code) then raise exception 'Permission manquante : %.', (select lower(label) from public.permissions where code = perm); end if;
  if p_action <> 'retirer' and r.created_by is not distinct from moi then raise exception 'L’auteur ne relit pas et ne publie pas sa propre ressource.'; end if;
  if p_action in ('refuser','retirer') and char_length(motif) < 10 then raise exception 'Expliquez votre décision en 10 caractères au moins.'; end if;
  case p_action
    when 'commencer' then update public.resources set status = 'review_pedagogy' where id = p_id;
    when 'approuver_contenu' then
      insert into public.reviews(resource_id, kind, decision, reviewer_id, created_at) values (p_id, 'pedagogy', 'approved', moi, clock_timestamp());
      update public.resources set status = 'review_rights' where id = p_id;
    when 'approuver_droits' then
      insert into public.reviews(resource_id, kind, decision, reviewer_id, created_at) values (p_id, 'rights', 'approved', moi, clock_timestamp());
      update public.resources set status = 'approved' where id = p_id;
    when 'refuser' then
      insert into public.reviews(resource_id, kind, decision, comment, reviewer_id, created_at) values (p_id, case r.status when 'review_rights' then 'rights' else 'pedagogy' end, 'changes_requested', motif, moi, clock_timestamp());
      update public.resources set status = 'rejected' where id = p_id;
    when 'publier' then
      update public.resources set status = 'published', published_by = moi where id = p_id;
      update public.sources set is_public = true where id = r.source_id;
    when 'retirer' then update public.resources set status = 'withdrawn', withdrawn_reason = motif where id = p_id;
  end case;
end $$;

-- ───────────────────────── Droits d'exécution ─────────────────────────
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function has_permission(text, char, uuid) to anon, authenticated;   -- appelée par les règles d'accès
grant execute on function my_access(), rename_me(text), delete_my_account(), team_people(), set_role(uuid, text), set_permission(uuid, text, boolean),
  save_resource(uuid, jsonb), resource_action(uuid, text, text) to authenticated;
