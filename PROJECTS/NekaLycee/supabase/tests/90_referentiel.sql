-- Le référentiel provisoire se charge deux fois sans doublon et reste invisible du public.
select tests.verifier('10 séries', count(*) = 10) from tracks;
select tests.verifier('34 coefficients, tous reliés au Journal officiel', count(*) = 34 and bool_and(s.source_class = 'official' and s.url like 'https://sgg-mali.ml/%')) from track_subjects t join sources s on s.id = t.exam_facts_source_id where t.coefficient is not null and t.exam_duration_minutes is not null;
select tests.verifier('aucune série dite vérifiée', count(*) = 0) from tracks where label_verified;
select tests.verifier('chapitres et sous-chapitres présents', count(*) filter (where parent_id is null) > 0 and count(*) filter (where parent_id is not null) > 0) from chapters;
set role anon;
select tests.verifier('brouillon invisible du public', (select count(*) from curriculum_versions) = 0 and (select count(*) from chapters) = 0);
reset role;
