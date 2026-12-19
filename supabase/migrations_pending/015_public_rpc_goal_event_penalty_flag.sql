-- Migration 015: get_public_team_data returns isPenalty on each goal event,
-- so the Parents Page can show "(P)" next to a penalty goal. Idempotent.
-- Rollback: remove the 'isPenalty' key from the goalEvents object.
do $$
declare v_def text; v_new text;
  k text := $a$'scoredAt', ge.payload->>'scoredAt'$a$;
begin
  select pg_get_functiondef('public.get_public_team_data(text)'::regprocedure) into v_def;
  if position('isPenalty' in v_def) > 0 then raise notice 'already applied'; return; end if;
  if (length(v_def) - length(replace(v_def, k, ''))) / length(k) <> 1 then raise exception 'scoredAt key not unique'; end if;
  v_new := replace(v_def, k, k || $b$, 'isPenalty', ge.payload->>'isPenalty'$b$);
  execute v_new;
end $$;
