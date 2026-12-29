-- Données de l’élève, journal, provenance
set t.uid='00000000-0000-0000-0000-000000000001'; set t.aal='aal1';
insert into notes(id,body) values(gen_random_uuid(),'privé');
select tests.verifier('élève voit sa note',count(*)=1) from notes;
select tests.verifier('élève ne voit pas le journal',count(*)=0) from audit_log;
set t.uid='00000000-0000-0000-0000-000000000003';
select tests.verifier('autre compte ne voit pas la note',count(*)=0) from notes;
reset role;
set role anon; select tests.verifier('ressource publiée visible et trouvée sans accents',count(*)=1) from resources where search @@ to_tsquery('french','equation'); reset role;
select tests.verifier('journal alimenté',count(*)>10) from audit_log;
select tests.refuser('journal modifié', 'ajout seul', $q$ delete from audit_log $q$);
insert into files(id,storage_key,sha256,mime,bytes) values('80000000-0000-0000-0000-000000000001','k',repeat('a',64),'application/pdf',10);
select tests.refuser('fichier hébergé publié sans relecture', 'deux relectures', $q$ insert into resources(country_code,kind,title,source_id,file_id,status) values('ML','exam','F','50000000-0000-0000-0000-000000000001','80000000-0000-0000-0000-000000000001','published') $q$);
insert into curriculum_versions(id,country_code,system_id,label,source_id) values('60000000-0000-0000-0000-000000000001','ML','e0000000-0000-0000-0000-000000000001','v','50000000-0000-0000-0000-000000000001');
insert into subjects(id,country_code,code,original_label) values('20000000-0000-0000-0000-000000000001','ML','MATH','Maths');
select tests.refuser('coefficient sans source', 'check constraint', $q$ insert into track_subjects(country_code,curriculum_version_id,track_id,subject_id,coefficient) values('ML','60000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',4) $q$);
alter table resources disable trigger resources_guard;
select tests.refuser('fichier hébergé sans droit établi', 'check constraint', $q$ insert into resources(country_code,kind,title,source_id,file_id,status) values('ML','exam','F','50000000-0000-0000-0000-000000000001','80000000-0000-0000-0000-000000000001','published') $q$);
select 'Tables: '||count(*)||', sans RLS: '||count(*) filter (where not rowsecurity) from pg_tables where schemaname='public';
