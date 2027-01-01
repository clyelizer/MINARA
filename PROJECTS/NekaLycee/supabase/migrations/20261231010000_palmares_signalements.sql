-- Imports du palmarès et signalements, reliés à l'espace de l'équipe.
-- Un import ne garde que des effectifs par code d'établissement : aucune identité. Une personne saisit, une autre publie.
create table ranking_imports (
  id uuid primary key default gen_random_uuid(), country_code char(2) not null default 'ML' references countries(code),
  session_year int not null check (session_year between 2000 and 2100), document text not null check (char_length(btrim(document)) between 1 and 300),
  page_url text not null check (page_url ~ '^https?://'), total int not null check (total > 0), private_candidates int not null check (private_candidates >= 0),
  schools jsonb not null, status text not null default 'submitted' check (status in ('submitted','published','rejected')),
  created_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(),
  decided_by uuid references auth.users(id) on delete set null, decided_at timestamptz, reason text
);
create table ranking_claims (
  reference text primary key check (reference ~ '^[A-Z0-9-]{6,20}$'), country_code char(2) not null default 'ML' references countries(code),
  school text not null check (char_length(school) between 1 and 200), subject text not null check (char_length(subject) between 1 and 200), message text not null check (char_length(message) between 20 and 4000),
  claimant_name text not null check (char_length(claimant_name) between 1 and 200), claimant_role text not null check (char_length(claimant_role) between 1 and 200), claimant_contact text not null check (char_length(claimant_contact) between 1 and 200),
  status claim_status not null default 'received', resolution text, handled_by uuid references auth.users(id) on delete set null, handled_at timestamptz, created_at timestamptz not null default now(),
  check (status not in ('accepted','rejected') or char_length(btrim(coalesce(resolution,''))) >= 10)
);
create trigger audit_ranking_imports after insert or update or delete on ranking_imports for each row execute function write_audit();
create trigger audit_ranking_claims after insert or update or delete on ranking_claims for each row execute function write_audit();
alter table ranking_imports enable row level security; alter table ranking_claims enable row level security;
revoke all on ranking_imports, ranking_claims from anon, authenticated;
create policy team_read on ranking_imports for select to authenticated using (has_permission('ranking.edit', country_code) or has_permission('ranking.publish', country_code));
create policy team_read on ranking_claims for select to authenticated using (has_permission('claim.handle', country_code));
grant select on ranking_imports, ranking_claims to authenticated;

/* Forme fermée : une clé de plus pourrait contenir une identité. */
create function check_ranking_schools(p jsonb) returns int language plpgsql immutable set search_path = '' as $$
declare x jsonb; admis int; total int := 0; k text; vus text[] := '{}';
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) not between 1 and 3000 then raise exception 'Import refusé : liste de lycées illisible.'; end if;
  for x in select * from jsonb_array_elements(p) loop
    if (select count(*) from jsonb_object_keys(x)) <> 4 or not x ?& array['code','admis','series','mentions'] then raise exception 'Import refusé : colonne non prévue.'; end if;
    if x ->> 'code' !~ '^[A-Z0-9][A-Z0-9_/-]{0,19}$' or x ->> 'code' = any (vus) then raise exception 'Import refusé : code d’établissement non valable ou en double.'; end if;
    vus := vus || (x ->> 'code'); admis := (x ->> 'admis')::int;
    if admis < 1 or (select coalesce(sum(value::int),0) from jsonb_each_text(x -> 'series')) <> admis then raise exception 'Import refusé : les séries ne correspondent pas au total d’un lycée.'; end if;
    for k in select jsonb_object_keys(x -> 'series') loop if k !~ '^[A-Za-z]{2,8}$' then raise exception 'Import refusé : série inconnue.'; end if; end loop;
    if jsonb_typeof(x -> 'mentions') = 'object' then
      if admis < 5 then raise exception 'Import refusé : mentions gardées pour moins de 5 admis.'; end if;
      for k in select jsonb_object_keys(x -> 'mentions') loop if k <> all (array['Passable','Assez bien','Bien','Très bien','Excellent']) then raise exception 'Import refusé : mention inconnue.'; end if; end loop;
      if (select sum(value::int) from jsonb_each_text(x -> 'mentions')) <> admis then raise exception 'Import refusé : les mentions ne correspondent pas au total d’un lycée.'; end if;
    elsif jsonb_typeof(x -> 'mentions') <> 'null' then raise exception 'Import refusé : mentions illisibles.'; end if;
    total := total + admis;
  end loop;
  return total;
end $$;
create function submit_ranking_import(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_permission('ranking.edit','ML') then raise exception 'Permission manquante : importer le palmarès.'; end if;
  if public.check_ranking_schools(p -> 'lycees') + (p ->> 'libres')::int <> (p ->> 'total')::int then raise exception 'Le total ne correspond pas au document.'; end if;
  insert into public.ranking_imports(id, session_year, document, page_url, total, private_candidates, schools, created_by)
  values (p_id, (p ->> 'session')::int, btrim(p ->> 'document'), p ->> 'url', (p ->> 'total')::int, (p ->> 'libres')::int, p -> 'lycees', auth.uid());
end $$;
create function decide_ranking_import(p_id uuid, p_publish boolean, p_reason text default '') returns void language plpgsql security definer set search_path = '' as $$
declare i public.ranking_imports;
begin
  if not public.has_permission('ranking.publish','ML') then raise exception 'Permission manquante : publier le palmarès.'; end if;
  select * into i from public.ranking_imports where id = p_id for update;
  if not found or i.status <> 'submitted' then raise exception 'Cet import est déjà traité ou n’existe pas.'; end if;
  if i.created_by = auth.uid() then raise exception 'La personne qui a saisi les résultats ne peut pas les publier.'; end if;
  if not p_publish and char_length(btrim(coalesce(p_reason,''))) < 10 then raise exception 'Expliquez votre décision en 10 caractères au moins.'; end if;
  update public.ranking_imports set status = case when p_publish then 'published' else 'rejected' end, decided_by = auth.uid(), decided_at = now(), reason = nullif(btrim(p_reason),'') where id = p_id;
end $$;
/* Ouvert à tous, sans compte. Volume limité : une avalanche de messages ne remplit pas la base. */
create function submit_claim(p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare r text := 'NL-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
begin
  perform pg_advisory_xact_lock(7262);
  if (select count(*) from public.ranking_claims where created_at > now() - interval '1 hour') >= 30
     or (select count(*) from public.ranking_claims where claimant_contact = btrim(p ->> 'contact') and created_at > now() - interval '1 day') >= 5 then raise exception 'Trop de signalements reçus. Réessayez plus tard.'; end if;
  if char_length(btrim(coalesce(p ->> 'message',''))) not between 20 and 4000 then raise exception 'Le message doit compter entre 20 et 4 000 caractères.'; end if;
  insert into public.ranking_claims(reference, school, subject, message, claimant_name, claimant_role, claimant_contact)
  values (r, btrim(p ->> 'lycee'), btrim(p ->> 'objet'), btrim(p ->> 'message'), btrim(p ->> 'nom'), btrim(p ->> 'fonction'), btrim(p ->> 'contact'));
  return r;
end $$;
create function handle_claim(p_reference text, p_status text, p_resolution text default '') returns void language plpgsql security definer set search_path = '' as $$
declare c public.ranking_claims;
begin
  if not public.has_permission('claim.handle','ML') then raise exception 'Permission manquante : traiter les signalements.'; end if;
  select * into c from public.ranking_claims where reference = p_reference for update;
  if not found then raise exception 'Signalement introuvable.'; end if;
  if not ((c.status = 'received' and p_status = 'under_review') or (c.status = 'under_review' and p_status in ('accepted','rejected'))) then raise exception 'Action impossible à cette étape. Rechargez la page.'; end if;
  if p_status <> 'under_review' and char_length(btrim(coalesce(p_resolution,''))) < 10 then raise exception 'Expliquez votre décision en 10 caractères au moins.'; end if;
  update public.ranking_claims set status = p_status::public.claim_status, resolution = nullif(btrim(p_resolution),''), handled_by = auth.uid(), handled_at = now() where reference = p_reference;
end $$;
revoke execute on all functions in schema public from public;
revoke execute on function check_ranking_schools(jsonb), submit_ranking_import(uuid,jsonb), decide_ranking_import(uuid,boolean,text), submit_claim(jsonb), handle_claim(text,text,text) from anon, authenticated;
grant execute on function submit_claim(jsonb) to anon, authenticated;
grant execute on function submit_ranking_import(uuid,jsonb), decide_ranking_import(uuid,boolean,text), handle_claim(text,text,text) to authenticated;
