-- Création, relectures et publication
reset role; insert into auth.users values('00000000-0000-0000-0000-000000000009'); insert into user_roles(user_id,role_code) values('00000000-0000-0000-0000-000000000009','super_admin'); set role authenticated;
set t.uid='00000000-0000-0000-0000-000000000002'; set t.aal='aal1';
select tests.refuser('contributeur sans MFA', 'row-level security', $q$ insert into resources(country_code,kind,title,source_id,external_url,created_by) values('ML','exam','S','50000000-0000-0000-0000-000000000001','https://exemple.test',auth.uid()) $q$);
set t.aal='aal2';
insert into resources(id,country_code,kind,title,source_id,external_url,created_by) values('90000000-0000-0000-0000-000000000001','ML','exam','Équations différentielles','50000000-0000-0000-0000-000000000001','https://exemple.test',auth.uid());
select tests.refuser('contributeur hors de son pays', 'row-level security', $q$ insert into resources(country_code,kind,title,source_id,external_url,created_by) values('SN','exam','S','50000000-0000-0000-0000-000000000001','https://exemple.test',auth.uid()) $q$);
select tests.refuser('auteur publie sa ressource', 'Publication refusée', $q$ update resources set status='published' $q$);
update resources set status='submitted';
set t.uid='00000000-0000-0000-0000-000000000005';
select tests.refuser('publication sans relectures', 'deux relectures', $q$ update resources set status='published' $q$);
set t.uid='00000000-0000-0000-0000-000000000003';
insert into reviews(resource_id,kind,decision,reviewer_id) values('90000000-0000-0000-0000-000000000001','pedagogy','approved',auth.uid());
select tests.refuser('relecteur du contenu valide les droits', 'row-level security', $q$ insert into reviews(resource_id,kind,decision,reviewer_id) values('90000000-0000-0000-0000-000000000001','rights','approved',auth.uid()) $q$);
set t.uid='00000000-0000-0000-0000-000000000004';
insert into reviews(resource_id,kind,decision,reviewer_id) values('90000000-0000-0000-0000-000000000001','rights','approved',auth.uid());
set t.uid='00000000-0000-0000-0000-000000000005';
update resources set status='published';
