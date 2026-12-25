-- The Puzzles section: fifteen classic puzzles, each a daily game with a board (fewer moves, or
-- for the dissections fewer seconds, is better), and level stars that sync to a signed-in
-- player's account alongside their stats. Adds rows and widens one key check; deletes nothing.
insert into app.games (slug) values
  ('huarong-pass'), ('chinese-rings'), ('peg-solitaire'), ('river-crossing'), ('tangram'),
  ('stomachion'), ('four-pieces'), ('pentomino-box'), ('rolling-die'), ('four-cubes'),
  ('twin-rings'), ('matchsticks'), ('water-jugs'), ('twelve-coins'), ('secret-box')
on conflict do nothing;

insert into app.board_rules (game, lower_is_better, lo, hi) values
  ('huarong-pass', true, 1, 2000),
  ('chinese-rings', true, 1, 2000),
  ('peg-solitaire', true, 1, 500),
  ('river-crossing', true, 1, 500),
  ('tangram', true, 1, 7200),
  ('stomachion', true, 1, 7200),
  ('four-pieces', true, 1, 7200),
  ('pentomino-box', true, 1, 7200),
  ('rolling-die', true, 1, 1000),
  ('four-cubes', true, 1, 7200),
  ('twin-rings', true, 1, 1000),
  ('matchsticks', true, 1, 7200),
  ('water-jugs', true, 1, 500),
  ('twelve-coins', true, 1, 7200),
  ('secret-box', true, 1, 1000)
on conflict do nothing;

-- Level stars ("levels:<game>") are kept with stats and today's tries.
create or replace function public.put_data(p_items jsonb)
returns integer
language plpgsql security definer set search_path = '' as $$
declare uid uuid := app.need_me(); item record; n int := 0;
begin
  if jsonb_typeof(p_items) <> 'object' then raise exception 'bad data'; end if;
  for item in select * from jsonb_each(p_items) loop
    if item.key !~ '^(stats|today|levels):[a-z0-9-]{2,40}$' then raise exception 'bad key %', item.key; end if;
    if length(item.value::text) > 32000 then raise exception 'too big %', item.key; end if;
    insert into app.user_data (user_id, key, value, updated_at) values (uid, item.key, item.value, now())
      on conflict (user_id, key) do update set value = excluded.value, updated_at = now();
    n := n + 1;
  end loop;
  if (select count(*) from app.user_data where user_id = uid) > 300 then raise exception 'too many keys'; end if;
  return n;
end;
$$;
