-- Self-check for confirm_place and discard. Everything is rolled back. Any failure raises.
-- Run: npx supabase db query --remote -f supabase/tests/confirm_place.sql   (or paste into the SQL editor)
begin;
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  m1 jsonb := '{"id":"g1","name":"One","address":"1 St","lat":1.3,"lng":103.8,"types":[],"rating":4.5,"category":"Food"}';
  m2 jsonb := '{"id":"g2","name":"Two","address":"2 St","lat":1.4,"lng":103.9,"types":[],"rating":null,"category":"Sights"}';
  r1 uuid; r2 uuid; r3 uuid; r4 uuid; r5 uuid; c1 uuid; c2 uuid; c3 uuid; n int; before text; bad record;
begin
  insert into auth.users (id, email) values (a, a || '@check.test'), (b, b || '@check.test');
  insert into reels (user_id, url, status) values (a, 'r1', 'needs_review') returning id into r1;
  insert into reels (user_id, url, status, fail_reason, fail_detail) values (a, 'r2', 'failed', 'scrape_failed', 'x') returning id into r2;
  insert into reels (user_id, url, status) values (a, 'r3', 'needs_review') returning id into r3;
  insert into reels (user_id, url, status) values (a, 'r4', 'processing') returning id into r4;
  insert into reels (user_id, url, status) values (b, 'r5', 'needs_review') returning id into r5;
  insert into reel_places (reel_id, extracted_name, source, matches) values (r1, 'one', 'llm', jsonb_build_array(m1)) returning id into c1;
  insert into reel_places (reel_id, extracted_name, source, matches) values (r1, 'two', 'llm', '[]') returning id into c2;
  insert into reel_places (reel_id, extracted_name, source, matches) values (r3, 'one', 'llm', jsonb_build_array(m1)) returning id into c3;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  set local role authenticated;

  -- one of two candidates: reel stays in review, source kept
  assert confirm_place(r1, c1, m1) = 'needs_review', 'one of two stays in review';
  assert (select confirmed and source = 'llm' from reel_places where id = c1), 'stored match keeps its source';
  assert (select st_y(location::geometry) = 1.3 and st_x(location::geometry) = 103.8 and category = 'Food'
          from places where user_id = a and google_place_id = 'g1'), 'place details';

  -- rejected calls change nothing
  select string_agg(t, '|' order by t) into before from (
    select r::text t from reels r union all select rp::text from reel_places rp union all select p::text from places p) s;
  for bad in select * from (values
      ('repeat', r1, c1, m1), ('processing', r4, null::uuid, m2), ('other user', r5, null, m2),
      ('candidate of another reel', r3, c2, m2), ('no id', r3, c3, m2 - 'id'), ('no coordinates', r3, c3, m2 - 'lat')
    ) v(what, reel, cand, match) loop
    begin
      perform confirm_place(bad.reel, bad.cand, bad.match);
    exception when raise_exception then continue;
    end;
    assert false, 'should have been rejected: ' || bad.what;
  end loop;
  update reels set status = 'discarded' where id = r5; -- RLS: B's reel, no row changes
  get diagnostics n = row_count;
  assert n = 0, 'A cannot discard B''s reel';
  assert before = (select string_agg(t, '|' order by t) from (
    select r::text t from reels r union all select rp::text from reel_places rp union all select p::text from places p) s), 'rejected calls change nothing';

  -- last candidate resolved to a place the reel already links to: one link, reel saved, first rating kept
  assert confirm_place(r1, c2, jsonb_set(m1, '{rating}', '4.9')) = 'saved', 'last candidate saves the reel';
  assert (select count(*) = 1 from reel_places where reel_id = r1), 'one link per place';
  assert (select rating = 4.5 from places where user_id = a and google_place_id = 'g1'), 'existing rating kept';

  -- picked by search, not among the stored matches
  assert confirm_place(r3, c3, m2) = 'saved', 'search pick saves the reel';
  assert (select source = 'manual' and confirmed from reel_places where id = c3), 'search pick is manual';

  -- failed reel without candidates; place already exists for the user
  assert confirm_place(r2, null, m2) = 'saved', 'failed reel resolved by hand';
  assert (select fail_reason is null and fail_detail is null from reels where id = r2), 'reason cleared';
  assert (select count(*) = 1 from reel_places where reel_id = r2 and source = 'manual' and confirmed), 'manual link';
  assert (select count(*) = 2 from places where user_id = a), 'one row per Google place';

  reset role;
  assert (select status = 'needs_review' from reels where id = r5), 'B''s reel untouched';
  assert not exists (select 1 from places where user_id = b), 'no place for B';
  assert not has_function_privilege('anon', 'public.confirm_place(uuid, uuid, jsonb)', 'execute'), 'anon cannot execute';
  raise notice 'confirm_place: all checks passed';
end $$;
rollback;
