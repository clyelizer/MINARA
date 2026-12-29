-- Saisie et publication du palmarès, rôles
set t.uid='00000000-0000-0000-0000-000000000006';
insert into school_rankings(id,country_code,school_id,session_id,ranking_source_id,admitted,created_by) values('b0000000-0000-0000-0000-000000000006','ML','c0000000-0000-0000-0000-000000000002','d0000000-0000-0000-0000-000000000001','f0000000-0000-0000-0000-000000000001',5,auth.uid());
select tests.refuser('éditeur du palmarès publie sa saisie', 'ne peut pas le publier', $q$ update school_rankings set status='published' where id='b0000000-0000-0000-0000-000000000006' $q$);
select tests.refuser('éditeur du palmarès publie celle d’un autre', 'row-level security', $q$ update school_rankings set status='published' where id='b0000000-0000-0000-0000-000000000005' $q$);
set t.uid='00000000-0000-0000-0000-000000000009';
insert into school_rankings(id,country_code,school_id,session_id,ranking_source_id,admitted,created_by) values('b0000000-0000-0000-0000-000000000007','ML','c0000000-0000-0000-0000-000000000003','d0000000-0000-0000-0000-000000000001','f0000000-0000-0000-0000-000000000001',5,auth.uid());
select tests.refuser('super-administrateur publie sa saisie', 'ne peut pas le publier', $q$ update school_rankings set status='published' where id='b0000000-0000-0000-0000-000000000007' $q$);
select tests.refuser('auteur d’un résultat effacé', 'ne se modifie pas', $q$ update school_rankings set created_by=null where id='b0000000-0000-0000-0000-000000000007' $q$);
select tests.refuser('super-administrateur s’attribue un rôle', 'row-level security', $q$ insert into user_roles(user_id,role_code) values(auth.uid(),'admin') $q$);
update school_rankings set status='published' where id='b0000000-0000-0000-0000-000000000006';
select tests.verifier('super-admin publie la saisie d un autre',status='published') from school_rankings where id='b0000000-0000-0000-0000-000000000006';
