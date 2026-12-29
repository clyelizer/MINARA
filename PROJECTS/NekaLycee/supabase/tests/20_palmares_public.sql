-- Ce que voit un visiteur anonyme
set role anon;
select tests.refuser('anonyme lit les séries non masquées', 'permission denied', $q$ select * from school_series_stats $q$);
select tests.verifier('anonyme voit 3 lignes 2026 (brouillon caché)',count(*)=3) from palmares_public where year=2026;
select tests.verifier('rang calculé pour le seul lycée éligible',count(*)=1 and max(school_id::text) like '%1') from palmares_public where year=2026 and computed_national_rank=1;
select tests.verifier('petit effectif et déclaré sans rang',count(*)=2) from palmares_public where year=2026 and computed_national_rank is null;
select tests.verifier('série à 3 candidats masquée, et une seconde',count(*) filter (where masked)=2 and sum(admitted)=40) from series_public;
select tests.verifier('évolution +10',max(points_vs_previous)=10) from school_evolution;
select tests.refuser('anonyme crée un lycée', 'permission denied', $q$ insert into schools(country_code,slug,official_name,academy_id) values('ML','y','Y','a0000000-0000-0000-0000-000000000001') $q$);
select tests.refuser('anonyme lit les réclamations', 'permission denied', $q$ select * from school_claims $q$);
