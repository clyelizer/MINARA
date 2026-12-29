-- Trois rôles : étudiant (automatique à l'inscription), contributeur, administrateur.
-- Un contributeur n'a que les permissions données une par une par un administrateur.
begin;

insert into roles values ('student','Étudiant');
insert into permissions values ('course.create','Créer des cours'),('exercise.create','Créer des exercices'),('exam.create','Créer des examens');
alter table permissions add column delegable boolean not null default false;
update permissions set delegable = true where code in
 ('course.create','exercise.create','exam.create','resource.review_pedagogy','resource.review_rights','resource.publish','ranking.edit','ranking.publish','claim.handle');

create table user_permissions (               -- portée : pays et matière facultatifs (NULL = toute portée)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  permission_code text not null references permissions(code),
  country_code char(2) references countries(code), subject_id uuid references subjects(id),
  granted_by uuid default auth.uid() references auth.users(id) on delete set null, granted_at timestamptz not null default now(), revoked_at timestamptz
);
create unique index user_permissions_active_uq on user_permissions
  (user_id, permission_code, coalesce(country_code,'--'), coalesce(subject_id,'00000000-0000-0000-0000-000000000000')) where revoked_at is null;

-- Reprise des anciens rôles : leurs permissions deviennent individuelles.
insert into user_permissions(user_id, permission_code, country_code, subject_id, granted_by)
select distinct on (ur.user_id, p.code, ur.country_code, ur.subject_id) ur.user_id, p.code, ur.country_code, ur.subject_id, ur.granted_by
from user_roles ur join role_permissions rp on rp.role_code = ur.role_code
join permissions p on p.delegable and (p.code = rp.permission_code or (rp.permission_code = 'resource.create' and p.code in ('course.create','exercise.create','exam.create')))
where ur.revoked_at is null and ur.role_code not in ('admin','super_admin');
insert into user_roles(user_id, role_code, country_code, subject_id, granted_by)
select distinct on (user_id, n, country_code, subject_id) user_id, n, country_code, subject_id, granted_by
from (select *, case role_code when 'super_admin' then 'admin' else 'contributor' end n from user_roles
      where revoked_at is null and role_code not in ('admin','contributor')) x
on conflict do nothing;
delete from user_roles where role_code not in ('student','contributor','admin');
delete from role_permissions;
delete from roles where code not in ('student','contributor','admin');

create or replace function has_permission(p_perm text, p_country char(2) default null, p_subject uuid default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal','') = 'aal2' and exists (
    select 1 from public.user_roles ur
    where ur.user_id = auth.uid() and ur.revoked_at is null
      and (ur.country_code is null or ur.country_code = p_country)
      and (ur.subject_id   is null or ur.subject_id   = p_subject)
      and (ur.role_code = 'admin' or (ur.role_code = 'contributor' and exists (
        select 1 from public.user_permissions up
        where up.user_id = ur.user_id and up.revoked_at is null and up.permission_code = p_perm
          and (up.country_code is null or up.country_code = p_country)
          and (up.subject_id   is null or up.subject_id   = p_subject)))))
$$;

-- Le type du contenu décide de la permission de créer.
create function can_create(p_kind resource_kind, p_country char(2)) returns boolean language sql stable set search_path = '' as $$
  select public.has_permission(case
    when p_kind in ('exercise','assignment') then 'exercise.create'
    when p_kind in ('exam','mock_exam','correction') then 'exam.create'
    else 'course.create' end, p_country)
$$;
drop policy team_ins on sources; drop policy ins_draft on resources; drop policy upd_own on resources;
create policy team_ins on sources for insert to authenticated with check (has_permission('course.create', country_code) or has_permission('exercise.create', country_code) or has_permission('exam.create', country_code) or has_permission('ranking.edit', country_code) or has_permission('curriculum.edit', country_code));
create policy ins_draft on resources for insert to authenticated with check (created_by = (select auth.uid()) and status = 'draft' and can_create(kind, country_code));
create policy upd_own on resources for update to authenticated using (created_by = (select auth.uid()) and status in ('draft','rejected') and can_create(kind, country_code)) with check (created_by = (select auth.uid()) and status in ('draft','submitted') and can_create(kind, country_code));
delete from permissions where code = 'resource.create';

-- Inscription : tout compte neuf reçoit un profil et le rôle d'étudiant, rien de plus.
create function on_signup() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(user_id) values (new.id) on conflict do nothing;
  insert into public.user_roles(user_id, role_code) values (new.id, 'student') on conflict do nothing;
  return new;
end $$;
revoke all on function on_signup() from public;
create trigger signup_student after insert on auth.users for each row execute function on_signup();
insert into profiles(user_id) select id from auth.users on conflict do nothing;
insert into user_roles(user_id, role_code) select id, 'student' from auth.users on conflict do nothing;

create trigger audit_user_permissions after insert or update or delete on user_permissions for each row execute function write_audit();
alter table user_permissions enable row level security;
revoke all on user_permissions from anon, authenticated;
create policy own_read on user_permissions for select to authenticated using (user_id = (select auth.uid()) or has_permission('user.manage', country_code));
create policy assign_ins on user_permissions for insert to authenticated with check (has_permission('role.assign', country_code) and user_id <> (select auth.uid()) and granted_by = (select auth.uid())
  and exists (select 1 from permissions p where p.code = permission_code and p.delegable));
create policy assign_upd on user_permissions for update to authenticated using (has_permission('role.assign', country_code) and user_id <> (select auth.uid()))
  with check (has_permission('role.assign', country_code) and user_id <> (select auth.uid()) and exists (select 1 from permissions p where p.code = permission_code and p.delegable));
grant select, insert on user_permissions to authenticated; grant update (revoked_at) on user_permissions to authenticated;

commit;
