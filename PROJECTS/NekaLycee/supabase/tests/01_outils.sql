-- Outils de test : toute anomalie arrête le script.
create schema tests; grant usage on schema tests to public;
create function tests.verifier(l text, b boolean) returns text language plpgsql as $$
begin if b is not true then raise exception 'ECHEC : %', l; end if; return 'OK      ' || l; end $$;
create function tests.refuser(l text, motif text, requete text) returns text language plpgsql as $$
begin
  begin execute requete;
  exception when others then
    if position(motif in sqlerrm) = 0 then raise exception 'ECHEC : % refusé pour une autre raison : %', l, sqlerrm; end if;
    return 'REFUSÉ  ' || l;
  end;
  raise exception 'ECHEC : % aurait dû être refusé', l;
end $$;
grant execute on all functions in schema tests to public;
