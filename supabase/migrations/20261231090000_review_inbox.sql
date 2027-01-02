-- M3 review inbox: `discarded` status and confirm_place. See openspec/changes/m3-review-inbox/design.md.
alter table public.reels drop constraint reels_status_check;
alter table public.reels add constraint reels_status_check
  check (status in ('queued', 'processing', 'saved', 'needs_review', 'failed', 'discarded'));

-- Resolves one candidate (or, with p_candidate_id null, the reel itself) to the Google place in p_match,
-- which has the shape stored in reel_places.matches. Returns the reel's new status.
-- Definer because users cannot write reel_places; every row touched is tied to auth.uid() through the reel.
create function public.confirm_place(p_reel_id uuid, p_candidate_id uuid, p_match jsonb) returns text
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_place uuid;
begin
  if coalesce(p_match->>'id', '') = '' or coalesce(p_match->>'name', '') = ''
     or p_match->>'lat' is null or p_match->>'lng' is null then
    raise exception 'invalid_match';
  end if;

  select status into v_status from reels
    where id = p_reel_id and user_id = v_user and status in ('needs_review', 'failed')
    for update;
  if not found then raise exception 'reel_not_reviewable'; end if;

  if p_candidate_id is not null then
    perform 1 from reel_places where id = p_candidate_id and reel_id = p_reel_id and not confirmed;
    if not found then raise exception 'candidate_not_found'; end if;
  end if;

  -- Existing place wins: details are stored once, at creation (saved-places spec).
  insert into places (user_id, google_place_id, name, address, location, category, rating)
    values (v_user, p_match->>'id', p_match->>'name', p_match->>'address',
            st_setsrid(st_makepoint((p_match->>'lng')::float8, (p_match->>'lat')::float8), 4326)::geography,
            p_match->>'category', (p_match->>'rating')::numeric)
    on conflict (user_id, google_place_id) do nothing;
  select id into v_place from places where user_id = v_user and google_place_id = p_match->>'id';

  if exists (select 1 from reel_places where reel_id = p_reel_id and place_id = v_place) then
    delete from reel_places where id = p_candidate_id; -- already linked, one link per place
  elsif p_candidate_id is null then
    insert into reel_places (reel_id, place_id, extracted_name, source, confirmed)
      values (p_reel_id, v_place, p_match->>'name', 'manual', true);
  else
    update reel_places set
        place_id = v_place,
        confirmed = true,
        source = case
          when coalesce(matches, '[]') @> jsonb_build_array(jsonb_build_object('id', p_match->>'id')) then source
          else 'manual' end
      where id = p_candidate_id;
  end if;

  if not exists (select 1 from reel_places where reel_id = p_reel_id and not confirmed) then
    update reels set status = 'saved', fail_reason = null, fail_detail = null where id = p_reel_id;
    v_status := 'saved';
  end if;
  return v_status;
end $$;
revoke execute on function public.confirm_place(uuid, uuid, jsonb) from public, anon;
grant execute on function public.confirm_place(uuid, uuid, jsonb) to authenticated;
