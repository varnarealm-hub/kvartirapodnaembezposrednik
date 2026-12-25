-- Вход Б: кой какво вижда и какво може.
-- Писането в чувствителните таблици минава само през функциите по-долу.

-- ───────────────────────── помощни ─────────────────────────
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
$$;

create or replace function private.is_banned(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_user and p.banned_at is not null)
$$;

create or replace function private.me() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if private.is_banned(v) then raise exception 'banned' using errcode = 'P0001'; end if;
  return v;
end $$;

create or replace function private.notify(p_user uuid, p_kind text, p_listing uuid default null, p_ring uuid default null, p_body text default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notices (user_id, kind, listing_id, ring_id, body) values (p_user, p_kind, p_listing, p_ring, left(p_body, 300))
$$;

-- ───────────────────────── нов човек ─────────────────────────
create table private.admin_emails (email text primary key);

create or replace function private.on_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(coalesce(new.raw_user_meta_data ->> 'name', ''));
begin
  if tg_op = 'INSERT' then
    if char_length(v_name) not between 2 and 40 then v_name := 'Съсед'; end if;
    insert into public.profiles (id, name, patch)
    values (new.id, v_name, (array['roza','nebe','limon','kaisia','lila','shamfastak','tuhla'])[1 + floor(random() * 7)::int])
    on conflict (id) do nothing;
  end if;
  if new.email_confirmed_at is not null and exists (select 1 from private.admin_emails e where lower(e.email) = lower(new.email)) then
    insert into public.admins (user_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;

create trigger vhod_on_auth_user after insert or update of email_confirmed_at on auth.users
for each row execute function private.on_auth_user();

-- ───────────────────────── проверка на обявата („бабите“) ─────────────────────────
create or replace function private.smells_of_broker(p text) returns boolean
language sql immutable set search_path = '' as $$
  -- „без посредник“, „агенции да не звънят“, „не съм брокер“ са честни изрази и се махат преди проверката
  select regexp_replace(
           regexp_replace(lower(coalesce(p, '')),
             '(без|не съм|не сме|никакв\S*|не работя с|не желая|не ползвам)\s+(\S+\s+){0,2}?(посредни|комисион|агенци|брокер)\S*(\s+(и|или)\s+(без\s+)?(посредни|комисион|агенци|брокер)\S*)*', ' ', 'g'),
           '(посредни|агенци|брокер)\S*(\s+(и|или)\s+(посредни|агенци|брокер)\S*)*\s*,?\s*(моля\s+)?(да\s+)?не(\s+(ме\s+)?(звън|безпоко|търс|пиш)\S*)?', ' ', 'g')
         ~ '(комисион|агенци|брокер|посредни|имотна къща|такса\s+(за\s+)?оглед|огледът?\s+(е\s+платен|се\s+заплаща)|консултант недвижими)'
$$;

create or replace function private.has_phone(p text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p, '') ~ '(\+|00)?\s?(359|0)[\s\-./]?8[789]([\s\-./]?\d){7}'
$$;

create or replace function private.inspect(p_listing uuid) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare l public.listings; f text[] := '{}'; v_rate numeric;
begin
  select * into l from public.listings where id = p_listing;
  if private.smells_of_broker(l.title) or private.smells_of_broker(l.about) then f := array_append(f, 'broker_words'); end if;
  if exists (
    select 1 from public.listing_photos a
    join public.listing_photos b on b.owner_id <> a.owner_id and b.dhash is not null
    where a.listing_id = p_listing and a.dhash is not null
      and bit_count(a.dhash::bit(64)) between 10 and 54
      and bit_count((a.dhash # b.dhash)::bit(64)) <= 5
  ) then f := array_append(f, 'photo_twin'); end if;
  select r.eur_m2 into v_rate from public.city_rates r where r.city = l.city;
  if v_rate is not null and l.kind <> 'room' and l.price::numeric / l.area < v_rate * 0.4 then f := array_append(f, 'too_cheap'); end if;
  return f;
end $$;

-- ───────────────────────── действия на собственика ─────────────────────────
create or replace function public.publish_listing(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); l public.listings; f text[]; v_live int; v_max int; v_review text;
begin
  select * into l from public.listings where id = p_id and owner_id = v_me for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if l.review = 'blocked' then raise exception 'blocked' using errcode = 'P0001'; end if;
  if private.has_phone(l.title) or private.has_phone(l.about) then raise exception 'phone_in_text' using errcode = 'P0001'; end if;
  if (select count(*) from public.listing_photos p where p.listing_id = p_id) < 3 then raise exception 'need_photos' using errcode = 'P0001'; end if;
  select case when owner_checked_at is null then 3 else 10 end into v_max from public.profiles where id = v_me;
  select count(*) into v_live from public.listings where owner_id = v_me and status = 'active' and id <> p_id;
  if v_live >= v_max then raise exception 'too_many' using errcode = 'P0001'; end if;
  f := private.inspect(p_id);
  -- думи на посредник, чужди снимки и цена „за стръв“ чакат човек
  v_review := case when cardinality(f) > 0 then 'hold' else 'ok' end;
  update public.listings set status = 'active', review = v_review, flags = f, confirmed_at = now(), updated_at = now(), published_at = coalesce(published_at, now()) where id = p_id;
  return jsonb_build_object('status', 'active', 'review', v_review, 'flags', to_jsonb(f), 'code', l.code);
end $$;

create or replace function public.set_listing_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r record;
begin
  if p_status not in ('paused','rented') then raise exception 'bad_status' using errcode = 'P0001'; end if;
  update public.listings set status = p_status, updated_at = now() where id = p_id and owner_id = v_me;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if p_status = 'rented' then
    -- никой не виси на звънеца: всички чакащи научават веднага
    for r in update public.rings set status = 'closed', last_at = now() where listing_id = p_id and status = 'ringing' returning id, tenant_id loop
      perform private.notify(r.tenant_id, 'rented', p_id, r.id);
    end loop;
  end if;
end $$;

create or replace function public.confirm_listing(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me();
begin
  update public.listings set confirmed_at = now(), updated_at = now() where id = p_id and owner_id = v_me and status = 'active';
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
end $$;

-- ───────────────────────── домофон ─────────────────────────
create or replace function public.ring_listing(p_listing uuid, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); l public.listings; c public.cards; v_id uuid; v_name text;
begin
  select * into l from public.listings where id = p_listing and status = 'active' and review = 'ok' and confirmed_at > now() - interval '21 days';
  if not found or private.is_banned(l.owner_id) then raise exception 'not_available' using errcode = 'P0001'; end if;
  if l.owner_id = v_me then raise exception 'own_listing' using errcode = 'P0001'; end if;
  select * into c from public.cards where user_id = v_me;
  if not found or c.work is null or c.people is null then raise exception 'need_card' using errcode = 'P0001'; end if;
  if exists (select 1 from public.rings where listing_id = p_listing and tenant_id = v_me) then raise exception 'already_rang' using errcode = 'P0001'; end if;
  if (select count(*) from public.rings where tenant_id = v_me and created_at > now() - interval '24 hours') >= 20 then raise exception 'too_many_rings' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_listing::text, 0));
  if (select count(*) from public.rings where listing_id = p_listing and status = 'ringing') >= 10 then raise exception 'queue_full' using errcode = 'P0001'; end if;
  insert into public.rings (listing_id, tenant_id, owner_id, note, card)
  values (p_listing, v_me, l.owner_id, nullif(btrim(left(p_note, 500)), ''),
    jsonb_strip_nulls(jsonb_build_object('work', c.work, 'people', c.people, 'pets', c.pets, 'smoker', c.smoker, 'move_in', c.move_in, 'stay_months', c.stay_months, 'about', c.about)))
  returning id into v_id;
  update public.profiles set rings_got = rings_got + 1 where id = l.owner_id;
  select name into v_name from public.profiles where id = v_me;
  perform private.notify(l.owner_id, 'ring', p_listing, v_id, v_name);
  return v_id;
end $$;

create or replace function public.answer_ring(p_ring uuid, p_open boolean, p_text text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.rings;
begin
  select * into r from public.rings where id = p_ring and owner_id = v_me for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if r.status not in ('ringing','expired') then raise exception 'already_answered' using errcode = 'P0001'; end if;
  update public.rings set status = case when p_open then 'open' else 'declined' end, answered_at = now(), last_at = now() where id = p_ring;
  if r.status = 'ringing' then
    update public.profiles p set rings_answered = rings_answered + 1,
      answer_minutes = (select round(percentile_cont(0.5) within group (order by extract(epoch from (x.answered_at - x.created_at)) / 60))::int
                        from public.rings x where x.owner_id = v_me and x.answered_at is not null)
    where p.id = v_me;
  end if;
  if p_open and nullif(btrim(p_text), '') is not null then
    insert into public.messages (ring_id, sender_id, body) values (p_ring, v_me, left(btrim(p_text), 2000));
  end if;
  perform private.notify(r.tenant_id, case when p_open then 'opened' else 'declined' end, r.listing_id, p_ring);
end $$;

create or replace function public.leave_ring(p_ring uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.rings; v_other uuid;
begin
  select * into r from public.rings where id = p_ring and v_me in (tenant_id, owner_id) for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  update public.rings set status = case when status = 'ringing' then 'cancelled' else 'closed' end, last_at = now() where id = p_ring;
  update public.slots set ring_id = null where ring_id = p_ring and starts_at > now();
  v_other := case when v_me = r.tenant_id then r.owner_id else r.tenant_id end;
  if r.status = 'open' then perform private.notify(v_other, 'left', r.listing_id, p_ring); end if;
end $$;

create or replace function public.ring_contact(p_ring uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.rings; v_other uuid; v_phone text; pl public.listing_places;
begin
  select * into r from public.rings where id = p_ring and status = 'open' and v_me in (tenant_id, owner_id);
  if not found then return null; end if;
  v_other := case when v_me = r.tenant_id then r.owner_id else r.tenant_id end;
  select c.phone into v_phone from public.cards c where c.user_id = v_other;
  select * into pl from public.listing_places where listing_id = r.listing_id;
  return jsonb_build_object('phone', v_phone, 'address', pl.address, 'bell', pl.bell, 'note', pl.note);
end $$;

create or replace function private.on_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.rings; v_to uuid;
begin
  update public.rings set last_at = now() where id = new.ring_id returning * into r;
  v_to := case when new.sender_id = r.tenant_id then r.owner_id else r.tenant_id end;
  -- едно известие за разговор, докато не бъде прочетено
  if not exists (select 1 from public.notices n where n.user_id = v_to and n.ring_id = r.id and n.kind = 'message' and n.read_at is null) then
    perform private.notify(v_to, 'message', r.listing_id, r.id, left(new.body, 120));
  end if;
  return new;
end $$;
create trigger vhod_on_message after insert on public.messages for each row execute function private.on_message();

create or replace function public.mark_read(p_ring uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me();
begin
  update public.messages m set read_at = now() from public.rings r
  where m.ring_id = p_ring and r.id = p_ring and v_me in (r.tenant_id, r.owner_id) and m.sender_id <> v_me and m.read_at is null;
  update public.notices set read_at = now() where user_id = v_me and ring_id = p_ring and read_at is null;
end $$;

-- ───────────────────────── огледи ─────────────────────────
create or replace function public.book_slot(p_slot uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); s public.slots; r public.rings;
begin
  select * into s from public.slots where id = p_slot for update;
  if not found or s.starts_at < now() then raise exception 'slot_gone' using errcode = 'P0001'; end if;
  if s.ring_id is not null then raise exception 'slot_taken' using errcode = 'P0001'; end if;
  select * into r from public.rings where listing_id = s.listing_id and tenant_id = v_me and status = 'open';
  if not found then raise exception 'not_open' using errcode = 'P0001'; end if;
  update public.slots set ring_id = null where ring_id = r.id and starts_at > now();
  update public.slots set ring_id = r.id where id = p_slot;
  update public.rings set last_at = now() where id = r.id;
  perform private.notify(r.owner_id, 'viewing', s.listing_id, r.id, to_char(s.starts_at at time zone 'Europe/Sofia', 'DD.MM HH24:MI'));
end $$;

create or replace function public.cancel_slot(p_slot uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); s public.slots; r public.rings;
begin
  select * into s from public.slots where id = p_slot for update;
  if not found or s.ring_id is null then raise exception 'not_found' using errcode = 'P0001'; end if;
  select * into r from public.rings where id = s.ring_id and v_me in (tenant_id, owner_id);
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  update public.slots set ring_id = null where id = p_slot;
  perform private.notify(case when v_me = r.tenant_id then r.owner_id else r.tenant_id end, 'viewing_off', s.listing_id, r.id, to_char(s.starts_at at time zone 'Europe/Sofia', 'DD.MM HH24:MI'));
end $$;

create or replace function public.my_viewings() returns table (slot_id uuid, ring_id uuid, listing_id uuid, starts_at timestamptz, minutes smallint, as_owner boolean, with_name text)
language sql stable security definer set search_path = '' as $$
  select s.id, r.id, s.listing_id, s.starts_at, s.minutes, r.owner_id = (select auth.uid()), p.name
  from public.slots s join public.rings r on r.id = s.ring_id
  join public.profiles p on p.id = case when r.owner_id = (select auth.uid()) then r.tenant_id else r.owner_id end
  where (select auth.uid()) in (r.owner_id, r.tenant_id) and s.starts_at > now() - interval '2 hours'
  order by s.starts_at
$$;

-- ───────────────────────── сигнали и числа ─────────────────────────
create or replace function public.report_listing(p_listing uuid, p_reason text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); v_owner uuid;
begin
  select owner_id into v_owner from public.listings where id = p_listing;
  if not found or v_owner = v_me then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.reports (listing_id, reporter_id, reason, note) values (p_listing, v_me, p_reason, nullif(btrim(left(p_note, 500)), ''))
  on conflict (listing_id, reporter_id) do update set reason = excluded.reason, note = excluded.note, status = 'new', created_at = now();
  -- трима различни съседи стигат, за да се скрие обявата, докато я види човек
  if (select count(*) from public.reports where listing_id = p_listing and status = 'new') >= 3 then
    update public.listings set review = 'hold', flags = array(select distinct unnest(flags || 'reported'::text)) where id = p_listing and review = 'ok';
  end if;
end $$;

create or replace function public.count_view(p_listing uuid) returns void
language sql security definer set search_path = '' as $$
  update public.listings set views = views + 1
  where id = p_listing and status = 'active' and review = 'ok' and owner_id is distinct from (select auth.uid())
$$;

create or replace function public.listing_queue(p_listing uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.rings where listing_id = p_listing and status = 'ringing'
$$;

create or replace function private.on_favorite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then update public.listings set saves = saves + 1 where id = new.listing_id;
  else update public.listings set saves = greatest(saves - 1, 0) where id = old.listing_id; end if;
  return null;
end $$;
create trigger vhod_on_favorite after insert or delete on public.favorites for each row execute function private.on_favorite();

create or replace function public.price_check(p_city text, p_kind text, p_area integer, p_district text default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with near as (
    select l.price::numeric / l.area as m2 from public.listings l
    where l.city = p_city and l.kind = p_kind and l.status = 'active' and l.review = 'ok' and (p_district is null or l.district = p_district)
  ), s as (select count(*) as n, percentile_cont(0.25) within group (order by m2) as lo, percentile_cont(0.5) within group (order by m2) as mid, percentile_cont(0.75) within group (order by m2) as hi from near)
  select case
    when s.n >= 5 then jsonb_build_object('basis', 'listings', 'n', s.n, 'low', round((s.lo * p_area)::numeric), 'mid', round((s.mid * p_area)::numeric), 'high', round((s.hi * p_area)::numeric))
    when r.city is not null then jsonb_build_object('basis', 'city', 'low', round(r.eur_m2 * p_area * 0.85), 'mid', round(r.eur_m2 * p_area), 'high', round(r.eur_m2 * p_area * 1.2), 'source', r.source, 'as_of', r.as_of, 'eur_m2', r.eur_m2)
  end
  from s left join public.city_rates r on r.city = p_city
$$;

-- ───────────────────────── домоуправител ─────────────────────────
create or replace function private.need_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin if not private.is_admin() then raise exception 'not_admin' using errcode = 'P0001'; end if; end $$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_admin();
  return jsonb_build_object(
    'people', (select count(*) from public.profiles),
    'people_week', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'live', (select count(*) from public.listings where status = 'active' and review = 'ok' and confirmed_at > now() - interval '21 days'),
    'hold', (select count(*) from public.listings where status = 'active' and review = 'hold'),
    'rented', (select count(*) from public.listings where status = 'rented'),
    'rings_week', (select count(*) from public.rings where created_at > now() - interval '7 days'),
    'opened_week', (select count(*) from public.rings where created_at > now() - interval '7 days' and status = 'open'),
    'reports', (select count(*) from public.reports where status = 'new'),
    'proofs', (select count(*) from public.proofs where status = 'new'));
end $$;

create or replace function public.admin_review(p_listing uuid, p_review text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  perform private.need_admin();
  update public.listings set review = p_review, flags = case when p_review = 'ok' then '{}' else flags end where id = p_listing returning owner_id into v_owner;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  update public.reports set status = 'done' where listing_id = p_listing and status = 'new';
  if p_review <> 'hold' then perform private.notify(v_owner, case when p_review = 'ok' then 'review_ok' else 'review_no' end, p_listing); end if;
end $$;

create or replace function public.admin_decide_proof(p_proof uuid, p_ok boolean, p_note text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare p public.proofs;
begin
  perform private.need_admin();
  select * into p from public.proofs where id = p_proof and status = 'new' for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  update public.proofs set status = case when p_ok then 'ok' else 'no' end, note = left(p_note, 300), decided_at = now(), path = null where id = p_proof;
  if p_ok then update public.profiles set owner_checked_at = now() where id = p.owner_id; end if;
  perform private.notify(p.owner_id, case when p_ok then 'proof_ok' else 'proof_no' end, p.listing_id, null, p_note);
  return p.path; -- клиентът трие файла веднага
end $$;

create or replace function public.admin_ban(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_admin();
  if exists (select 1 from public.admins where user_id = p_user) then raise exception 'is_admin' using errcode = 'P0001'; end if;
  update public.profiles set banned_at = case when p_on then now() end where id = p_user;
  if p_on then update public.listings set review = 'blocked' where owner_id = p_user and status in ('active','paused'); end if;
end $$;

create or replace function public.admin_close_report(p_report uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin perform private.need_admin(); update public.reports set status = 'done' where id = p_report; end $$;

-- ───────────────────────── право на забравяне ─────────────────────────
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  delete from auth.users where id = v;
end $$;

-- ───────────────────────── почасово метене ─────────────────────────
create or replace function private.sweep() returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in update public.rings set status = 'expired', last_at = now() where status = 'ringing' and created_at < now() - interval '72 hours' returning id, tenant_id, listing_id loop
    perform private.notify(r.tenant_id, 'ring_expired', r.listing_id, r.id);
  end loop;
  for r in select l.id, l.owner_id from public.listings l where l.status = 'active' and l.confirmed_at < now() - interval '14 days'
    and not exists (select 1 from public.notices n where n.listing_id = l.id and n.kind = 'still_free' and n.created_at > now() - interval '6 days') loop
    perform private.notify(r.owner_id, 'still_free', r.id);
  end loop;
  for r in update public.listings set status = 'paused', updated_at = now() where status = 'active' and confirmed_at < now() - interval '21 days' returning id, owner_id loop
    perform private.notify(r.owner_id, 'slept', r.id);
  end loop;
  for r in select s.id, s.listing_id, s.starts_at, g.id as ring, g.owner_id, g.tenant_id from public.slots s join public.rings g on g.id = s.ring_id
    where s.starts_at between now() + interval '2 hours' and now() + interval '3 hours' loop
    perform private.notify(r.owner_id, 'viewing_soon', r.listing_id, r.ring, to_char(r.starts_at at time zone 'Europe/Sofia', 'HH24:MI'));
    perform private.notify(r.tenant_id, 'viewing_soon', r.listing_id, r.ring, to_char(r.starts_at at time zone 'Europe/Sofia', 'HH24:MI'));
  end loop;
end $$;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('vhod-b-sweep', '7 * * * *', 'select private.sweep()');

-- честна обява не може да се промени тихомълком: проверката минава и при редакция
create or replace function private.on_listing_edit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if new.status = 'active' then
    if private.has_phone(new.title) or private.has_phone(new.about) then raise exception 'phone_in_text' using errcode = 'P0001'; end if;
    if new.review = 'ok' and (private.smells_of_broker(new.title) or private.smells_of_broker(new.about)) then
      new.review := 'hold'; new.flags := array_append(new.flags, 'broker_words');
    end if;
  end if;
  return new;
end $$;
create trigger vhod_on_listing_edit before update of kind, city, district, title, about, area, price, deposit, fee, perks on public.listings
for each row execute function private.on_listing_edit();

create or replace function private.on_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.listings l where l.id = new.listing_id and l.status = 'active' and l.review = 'ok')
     and 'photo_twin' = any (private.inspect(new.listing_id)) then
    update public.listings set review = 'hold', flags = array_append(flags, 'photo_twin') where id = new.listing_id;
  end if;
  return null;
end $$;
create trigger vhod_on_photo after insert on public.listing_photos for each row execute function private.on_photo();

-- ───────────────────────── права ─────────────────────────
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.is_banned(uuid), private.new_code() to anon, authenticated;

grant select (id, name, patch, owner_checked_at, rings_got, rings_answered, answer_minutes, created_at) on public.profiles to anon, authenticated;
grant update (name, patch) on public.profiles to authenticated;
grant select, insert, update, delete on public.cards to authenticated;
grant select on public.admins to authenticated;
grant select on public.listings to anon, authenticated;
grant insert (kind, city, district, title, about, area, floor, floors, build, price, deposit, fee, bills_summer, bills_winter, heating, furnished, perks, pets, smoking, students, registration, max_people, min_months, free_from) on public.listings to authenticated;
grant update (kind, city, district, title, about, area, floor, floors, build, price, deposit, fee, bills_summer, bills_winter, heating, furnished, perks, pets, smoking, students, registration, max_people, min_months, free_from) on public.listings to authenticated;
grant delete on public.listings to authenticated;
grant select (id, listing_id, path, pos, w, h, created_at) on public.listing_photos to anon, authenticated;
grant insert (listing_id, path, pos, w, h, dhash), update (pos), delete on public.listing_photos to authenticated;
grant select, insert, update on public.listing_places to authenticated;
grant select on public.rings to authenticated;
grant select on public.messages to authenticated;
grant insert (ring_id, body) on public.messages to authenticated;
grant select (id, listing_id, starts_at, minutes, taken) on public.slots to anon, authenticated;
grant insert (listing_id, starts_at, minutes), delete on public.slots to authenticated;
grant select, delete on public.favorites to authenticated;
grant insert (listing_id) on public.favorites to authenticated;
grant select, delete on public.searches to authenticated;
grant insert (label, query), update (label, query, seen_at) on public.searches to authenticated;
grant select on public.notices to authenticated;
grant update (read_at) on public.notices to authenticated;
grant select on public.reports to authenticated;
grant select on public.proofs to authenticated;
grant insert (listing_id, path) on public.proofs to authenticated;
grant select on public.city_rates, public.site to anon, authenticated;
grant update (examples, operator, operator_id, operator_address, operator_email, updated_at) on public.site to authenticated;

grant execute on function public.count_view(uuid), public.listing_queue(uuid), public.price_check(text, text, integer, text) to anon, authenticated;
grant execute on function public.publish_listing(uuid), public.set_listing_status(uuid, text), public.confirm_listing(uuid), public.ring_listing(uuid, text), public.answer_ring(uuid, boolean, text), public.leave_ring(uuid), public.ring_contact(uuid), public.mark_read(uuid), public.book_slot(uuid), public.cancel_slot(uuid), public.my_viewings(), public.report_listing(uuid, text, text), public.delete_me(), public.admin_overview(), public.admin_review(uuid, text), public.admin_decide_proof(uuid, boolean, text), public.admin_ban(uuid, boolean), public.admin_close_report(uuid) to authenticated;

-- ───────────────────────── кой кой ред вижда ─────────────────────────
alter table private.admin_emails enable row level security;

create policy "лице: собственик на жива обява" on public.profiles for select to anon using (
  exists (select 1 from public.listings l where l.owner_id = profiles.id));
create policy "лице: аз и хората от домофона" on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or exists (select 1 from public.listings l where l.owner_id = profiles.id)
  or exists (select 1 from public.rings r where (select auth.uid()) in (r.owner_id, r.tenant_id) and profiles.id in (r.owner_id, r.tenant_id))
  or (select private.is_admin()));
create policy "лице: сменям си името" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "визитка: само моята" on public.cards for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "домоуправител: дали съм аз" on public.admins for select to authenticated using (user_id = (select auth.uid()));

create policy "обява: живите ги виждат всички" on public.listings for select to anon using (
  status = 'active' and review = 'ok' and confirmed_at > now() - interval '21 days' and not private.is_banned(owner_id));
create policy "обява: живите и моите" on public.listings for select to authenticated using (
  (status = 'active' and review = 'ok' and confirmed_at > now() - interval '21 days' and not private.is_banned(owner_id))
  or owner_id = (select auth.uid())
  or exists (select 1 from public.rings r where r.listing_id = listings.id and r.tenant_id = (select auth.uid()))
  or (select private.is_admin()));
create policy "обява: пускам своя" on public.listings for insert to authenticated with check (owner_id = (select auth.uid()) and status = 'draft' and not private.is_banned((select auth.uid())));
create policy "обява: редя своята" on public.listings for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "обява: трия своята" on public.listings for delete to authenticated using (owner_id = (select auth.uid()));

create policy "снимки: с обявата" on public.listing_photos for select to anon, authenticated using (exists (select 1 from public.listings l where l.id = listing_id));
create policy "снимки: качвам към своята" on public.listing_photos for insert to authenticated with check (
  owner_id = (select auth.uid()) and path like (select auth.uid())::text || '/%' and exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid())));
create policy "снимки: редя своите" on public.listing_photos for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "снимки: трия своите" on public.listing_photos for delete to authenticated using (owner_id = (select auth.uid()));

create policy "адрес: собственикът и поканените" on public.listing_places for select to authenticated using (
  exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid()))
  or exists (select 1 from public.rings r where r.listing_id = listing_places.listing_id and r.tenant_id = (select auth.uid()) and r.status = 'open'));
create policy "адрес: пише собственикът" on public.listing_places for insert to authenticated with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid())));
create policy "адрес: редактира собственикът" on public.listing_places for update to authenticated using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid()))) with check (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid())));

create policy "звънене: двете страни" on public.rings for select to authenticated using ((select auth.uid()) in (tenant_id, owner_id));
create policy "съобщения: двете страни" on public.messages for select to authenticated using (exists (select 1 from public.rings r where r.id = ring_id and (select auth.uid()) in (r.tenant_id, r.owner_id)));
create policy "съобщения: пиша, ако е отворено" on public.messages for insert to authenticated with check (
  sender_id = (select auth.uid()) and not private.is_banned((select auth.uid()))
  and exists (select 1 from public.rings r where r.id = ring_id and r.status = 'open' and (select auth.uid()) in (r.tenant_id, r.owner_id)));

create policy "часове: с обявата" on public.slots for select to anon, authenticated using (exists (select 1 from public.listings l where l.id = listing_id));
create policy "часове: слага собственикът" on public.slots for insert to authenticated with check (starts_at > now() and exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid())));
create policy "часове: маха собственикът" on public.slots for delete to authenticated using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = (select auth.uid())));

create policy "любими: моите" on public.favorites for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "търсения: моите" on public.searches for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "известия: моите" on public.notices for select to authenticated using (user_id = (select auth.uid()));
create policy "известия: чета моите" on public.notices for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "сигнали: моите или домоуправител" on public.reports for select to authenticated using (reporter_id = (select auth.uid()) or (select private.is_admin()));
create policy "документ: моят или домоуправител" on public.proofs for select to authenticated using (owner_id = (select auth.uid()) or (select private.is_admin()));
create policy "документ: пращам своя" on public.proofs for insert to authenticated with check (owner_id = (select auth.uid()) and path like (select auth.uid())::text || '/%');
create policy "числа за градовете" on public.city_rates for select to anon, authenticated using (true);
create policy "сайтът" on public.site for select to anon, authenticated using (true);
create policy "сайтът: пише домоуправителят" on public.site for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- ───────────────────────── файлове ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('photos', 'photos', true, 6291456, array['image/jpeg','image/webp','image/png']),
  ('proofs', 'proofs', false, 8388608, array['image/jpeg','image/webp','image/png','application/pdf'])
on conflict (id) do nothing;

create policy "photos: качвам в моята папка" on storage.objects for insert to authenticated with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: трия от моята папка" on storage.objects for delete to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: виждам моята папка" on storage.objects for select to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "proofs: качвам моя документ" on storage.objects for insert to authenticated with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "proofs: вижда домоуправителят" on storage.objects for select to authenticated using (bucket_id = 'proofs' and ((select private.is_admin()) or (storage.foldername(name))[1] = (select auth.uid())::text));
create policy "proofs: трием след проверка" on storage.objects for delete to authenticated using (bucket_id = 'proofs' and ((select private.is_admin()) or (storage.foldername(name))[1] = (select auth.uid())::text));

-- ───────────────────────── на живо ─────────────────────────
alter publication supabase_realtime add table public.messages, public.rings, public.notices;
