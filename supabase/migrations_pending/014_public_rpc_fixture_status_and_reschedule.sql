-- Migration 014: get_public_team_data returns fixtureStatus, rescheduledFromGameId
-- and rescheduledToGameId for each game, so the Parents Page can show a game as
-- Cancelled / Rescheduled. Also excludes cancelled games from the share-card
-- summary count (v_games_played etc.), which counted every past game by date.
-- Idempotent. Rollback: remove the three keys and the cancelled filter.
do $$
declare v_def text; v_new text;
  k1 text := $a$'round', payload->>'round',$a$;
  k2 text := $b$and (g.payload->>'date')::date <= current_date;$b$;
begin
  select pg_get_functiondef('public.get_public_team_data(text)'::regprocedure) into v_def;
  if position('rescheduledToGameId' in v_def) > 0 then raise notice 'already applied'; return; end if;
  if (length(v_def) - length(replace(v_def, k1, ''))) / length(k1) <> 1 then raise exception 'round key not unique'; end if;
  if (length(v_def) - length(replace(v_def, k2, ''))) / length(k2) <> 1 then raise exception 'date filter not unique'; end if;
  v_new := replace(v_def, k1, k1 || $c$ 'fixtureStatus', payload->>'fixtureStatus', 'rescheduledFromGameId', payload->>'rescheduledFromGameId', 'rescheduledToGameId', payload->>'rescheduledToGameId',$c$);
  v_new := replace(v_new, k2, $d$and (g.payload->>'date')::date <= current_date and coalesce(g.payload->>'fixtureStatus','') <> 'cancelled';$d$);
  execute v_new;
end $$;
