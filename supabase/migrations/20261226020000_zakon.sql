-- Каквото законите искат от сайта: кой стои зад него, сигнал без профил, причина при всяко спиране, енергиен сертификат, срокове за триене.
-- Пуска се на ръка: Supabase, SQL Editor, постави всичко, Run. Второ пускане не пречи.

-- ───────────────────────── кой стои зад сайта (ЗЕТ, чл. 4) ─────────────────────────
alter table public.site add column if not exists operator_phone text check (char_length(operator_phone) <= 40);
alter table public.site add column if not exists operator_vat text check (char_length(operator_vat) <= 20);
grant update (operator_phone, operator_vat) on public.site to authenticated;

-- ───────────────────────── енергиен сертификат (ЗЕЕ, чл. 34 и чл. 41) ─────────────────────────
alter table public.listings add column if not exists energy_class text check (energy_class in ('A+','A','B','C','D','E','F','G'));
alter table public.listings add column if not exists energy_kwh smallint check (energy_kwh between 1 and 2000);
grant insert (energy_class, energy_kwh), update (energy_class, energy_kwh) on public.listings to authenticated;
comment on column public.listings.energy_kwh is 'Специфичен годишен разход на първична енергия, kWh/м². Пише се, ако сградата има сертификат.';

-- ───────────────────────── отказ заради произход и вяра ─────────────────────────
create or replace function private.smells_of_hate(p text) returns boolean
language sql immutable set search_path = '' as $$
  select lower(coalesce(p, '')) ~ ('(\m(само|единствено|предпочитам|предпочитаме|търся|търсим)\M\s+(\S+\s+){0,2}?(българи\M|българка|българче|българск\S+\s+(семейств|граждан)|християн)'
    || '|\m(не|без|освен|никакви)\M(?!\s+(проблем|пречи))\s+(\S+\s+){0,2}?(роми\M|ромите|ромски|циган|турци|араби|африкан|чернокож|чужденц|мюсюлман|еврей|евреи|гейове|бежанц|украинц|руснац|инвалид))')
$$;

create or replace function private.inspect(p_listing uuid) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare l public.listings; f text[] := '{}'; v_rate numeric;
begin
  select * into l from public.listings where id = p_listing;
  if private.smells_of_broker(l.title) or private.smells_of_broker(l.about) then f := array_append(f, 'broker_words'); end if;
  if private.smells_of_hate(l.title) or private.smells_of_hate(l.about) then f := array_append(f, 'hate_words'); end if;
  if exists (
    select 1 from public.listing_photos a
    join public.listing_photos b on b.owner_id <> a.owner_id and b.dhash is not null and b.created_at < a.created_at
    join public.listings lb on lb.id = b.listing_id and lb.review <> 'blocked'
    where a.listing_id = p_listing and a.dhash is not null
      and bit_count(a.dhash::bit(64)) between 10 and 54
      and bit_count((a.dhash # b.dhash)::bit(64)) <= 5
  ) then f := array_append(f, 'photo_twin'); end if;
  select r.eur_m2 into v_rate from public.city_rates r where r.city = l.city;
  if v_rate is not null and l.kind <> 'room' and l.price::numeric / l.area < v_rate * 0.4 then f := array_append(f, 'too_cheap'); end if;
  return f;
end $$;

create or replace function private.on_listing_edit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if new.status = 'active' then
    if private.has_phone(new.title) or private.has_phone(new.about) then raise exception 'phone_in_text' using errcode = 'P0001'; end if;
    if new.review = 'ok' and (private.smells_of_broker(new.title) or private.smells_of_broker(new.about)) then
      new.review := 'hold'; new.flags := array_append(new.flags, 'broker_words');
    elsif new.review = 'ok' and (private.smells_of_hate(new.title) or private.smells_of_hate(new.about)) then
      new.review := 'hold'; new.flags := array_append(new.flags, 'hate_words');
    end if;
  end if;
  return new;
end $$;

-- ───────────────────────── причина при всяко спиране (Регламент 2022/2065, чл. 17) ─────────────────────────
alter table public.listings add column if not exists review_note text check (char_length(review_note) <= 600);
-- причината стига цяла, а не до 300 знака
create or replace function private.notify(p_user uuid, p_kind text, p_listing uuid default null, p_ring uuid default null, p_body text default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notices (user_id, kind, listing_id, ring_id, body) values (p_user, p_kind, p_listing, p_ring, left(p_body, 600))
$$;

-- скрие ли се обява, собственикът научава защо, а домоуправителят отива да я види
create or replace function private.on_listing_shown() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'active' then return null; end if;
  if new.review = 'hold' and (tg_op = 'INSERT' or old.status <> 'active' or old.review <> 'hold') then
    perform private.tell_admins('hold', new.id, null);
    perform private.notify(new.owner_id, 'held', new.id, null, array_to_string(new.flags, ','));
  elsif new.review = 'ok' and (tg_op = 'INSERT' or old.status <> 'active' or old.review <> 'ok') then
    insert into public.notices (user_id, kind, listing_id, body)
    select distinct on (s.user_id) s.user_id, 'match', new.id, s.label from public.searches s
    where s.user_id <> new.owner_id and private.fits(new, s.query)
      and not exists (select 1 from public.notices n where n.user_id = s.user_id and n.listing_id = new.id and n.kind = 'match')
    order by s.user_id, s.created_at;
  end if;
  return null;
end $$;

-- редакцията сменя review отвътре, затова гледаме самата промяна, а не кои полета са подадени
create or replace trigger vhod_on_listing_shown after insert on public.listings for each row execute function private.on_listing_shown();
create or replace trigger vhod_on_listing_changed after update on public.listings for each row
when (old.status is distinct from new.status or old.review is distinct from new.review) execute function private.on_listing_shown();

drop function if exists public.admin_review(uuid, text);
create or replace function public.admin_review(p_listing uuid, p_review text, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_reason text := nullif(btrim(left(p_reason, 600)), ''); r record;
begin
  perform private.need_admin();
  if p_review = 'blocked' then v_reason := coalesce(v_reason, 'Обявата не отговаря на правилата.'); end if;
  if p_review = 'ok' and exists (select 1 from public.listings l where l.id = p_listing and private.is_banned(l.owner_id)) then raise exception 'owner_banned' using errcode = 'P0001'; end if;
  update public.listings set review = p_review, flags = case when p_review = 'ok' then '{}' else flags end, review_note = case when p_review = 'blocked' then v_reason end
  where id = p_listing returning owner_id into v_owner;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  -- който е подал сигнал, научава какво сме решили
  for r in update public.reports set status = 'done' where listing_id = p_listing and status = 'new' returning reporter_id loop
    if p_review <> 'hold' then perform private.notify(r.reporter_id, case when p_review = 'blocked' then 'report_yes' else 'report_no' end, p_listing); end if;
  end loop;
  if p_review <> 'hold' then perform private.notify(v_owner, case when p_review = 'ok' then 'review_ok' else 'review_no' end, p_listing, null, v_reason); end if;
end $$;

create or replace function public.admin_close_report(p_report uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  perform private.need_admin();
  update public.reports set status = 'done' where id = p_report and status = 'new' returning * into r;
  if found then perform private.notify(r.reporter_id, 'report_no', r.listing_id); end if;
end $$;

-- причината стои при профила: така после знаем кои обяви са спрени заедно с него
alter table public.profiles add column if not exists ban_note text check (char_length(ban_note) <= 600);

drop function if exists public.admin_ban(uuid, boolean);
create or replace function public.admin_ban(p_user uuid, p_on boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_reason text := coalesce(nullif(btrim(left(p_reason, 600)), ''), 'Профилът не спазва правилата.'); p public.profiles;
begin
  perform private.need_admin();
  if exists (select 1 from public.admins where user_id = p_user) then raise exception 'is_admin' using errcode = 'P0001'; end if;
  select * into p from public.profiles where id = p_user for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if p_on then
    update public.profiles set banned_at = now(), ban_note = v_reason where id = p_user;
    update public.listings set review = 'blocked', review_note = v_reason where owner_id = p_user and status in ('active','paused') and review <> 'blocked';
    perform private.notify(p_user, 'banned', null, null, v_reason);
  elsif p.banned_at is not null then
    update public.profiles set banned_at = null, ban_note = null where id = p_user;
    -- връщат се обявите, спрени заедно с профила. Спрените поотделно чакат свое решение.
    update public.listings set review = 'ok', review_note = null, flags = '{}' where owner_id = p_user and review = 'blocked' and review_note = p.ban_note;
    perform private.notify(p_user, 'unbanned');
  end if;
end $$;

create or replace function public.admin_banned() returns table (id uuid, name text, banned_at timestamptz, note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_admin();
  return query select p.id, p.name, p.banned_at, p.ban_note from public.profiles p where p.banned_at is not null order by p.banned_at desc limit 100;
end $$;
revoke execute on function public.admin_review(uuid, text, text), public.admin_ban(uuid, boolean, text), public.admin_banned() from public, anon, authenticated;
grant execute on function public.admin_review(uuid, text, text), public.admin_ban(uuid, boolean, text), public.admin_banned() to authenticated;

-- ───────────────────────── сигнал без профил (Регламент 2022/2065, чл. 16) ─────────────────────────
alter table public.letters drop constraint if exists letters_topic_check;
alter table public.letters add constraint letters_topic_check check (topic in ('question','listing','broker','illegal','mistake','data','press','other'));
-- само сигнал за насилие над дете може да дойде без име и имейл
alter table public.letters alter column name drop not null;
alter table public.letters alter column email drop not null;
alter table public.letters add column if not exists acked_at timestamptz;
alter table public.letters add column if not exists ack_tries smallint not null default 0;

create or replace function public.write_letter(p_topic text, p_name text, p_email text, p_body text, p_page text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_heads jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}');
  -- cf-connecting-ip идва от самата мрежа и не се подправя. x-forwarded-for е само за местна проба.
  v_ip text := coalesce(v_heads ->> 'cf-connecting-ip', split_part(v_heads ->> 'x-forwarded-for', ',', 1), '');
  v_who text := md5(v_ip || current_date::text);
  v_name text := nullif(btrim(p_name), ''); v_email text := nullif(lower(btrim(p_email)), '');
begin
  if p_topic <> 'illegal' and (v_name is null or v_email is null) then raise exception 'bad_letter' using errcode = 'P0001'; end if;
  delete from private.letter_log where at < now() - interval '2 days';
  if (select count(*) from private.letter_log where who = v_who and at > now() - interval '1 day') >= 5
    or (select count(*) from private.letter_log where at > now() - interval '1 day') >= 300 then
    raise exception 'rate' using errcode = 'P0001';
  end if;
  insert into private.letter_log (who) values (v_who);
  insert into public.letters (topic, name, email, body, page, user_id)
  values (p_topic, v_name, v_email, btrim(p_body), nullif(left(btrim(p_page), 200), ''), (select p.id from public.profiles p where p.id = auth.uid()));
exception when check_violation then raise exception 'bad_letter' using errcode = 'P0001';
end $$;

create or replace function private.on_admin_work() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'letters' then perform private.tell_admins('letter', null, coalesce(new.name || ': ', '') || new.body);
  elsif tg_table_name = 'proofs' then perform private.tell_admins('proof', new.listing_id, null);
  elsif tg_table_name = 'reports' then perform private.tell_admins('report', new.listing_id, new.note);
  end if;
  return null;
end $$;

-- ───────────────────────── пощальонът: и потвържденията, и решенията ─────────────────────────
create or replace function private.mail_due(n public.notices) returns boolean
language sql stable security definer set search_path = '' as $$
  select n.mailed_at is null and n.read_at is null and n.mail_tries < 3 and n.kind <> 'left'
    -- който е на сайта, вижда известието веднага и писмо не му трябва: затова изчакваме малко
    and n.created_at > now() - interval '12 hours' and n.created_at <= now() - case when n.kind = 'message' then interval '3 minutes' else interval '20 seconds' end
    -- решенията за твоя обява или профил стигат винаги, останалото може да се спре
    and (n.kind in ('held', 'review_no', 'banned', 'unbanned') or not exists (select 1 from public.quiet q where q.user_id = n.user_id and q.what in ('all', n.kind)))
    -- думите, с които са ти отворили, пътуват в самото „Отвориха ти“
    and not (n.kind = 'message' and exists (select 1 from public.notices o where o.ring_id = n.ring_id and o.user_id = n.user_id and o.kind = 'opened' and o.created_at = n.created_at))
    -- нова квартира: първата веднага, следващите най-много веднъж на час, всички в едно писмо
    and not (n.kind = 'match' and exists (select 1 from public.notices m where m.user_id = n.user_id and m.kind = 'match' and m.mailed_at > now() - interval '1 hour'))
$$;

-- „Получихме сигнала ти“: тръгва само за сигнали и най-много две на ден до един имейл
create or replace function private.ack_due(l public.letters) returns boolean
language sql stable security definer set search_path = '' as $$
  select l.acked_at is null and l.ack_tries < 3 and l.email is not null and l.topic in ('illegal', 'broker') and l.created_at > now() - interval '12 hours'
    and (select count(*) from public.letters x where x.email = l.email and x.acked_at > now() - interval '1 day') < 2
$$;

create or replace function private.mail_room() returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, least(40, k.per_day - (select count(*) from public.notices n where n.mailed_at > now() - interval '24 hours')
    - (select count(*) from public.letters l where l.acked_at > now() - interval '24 hours')))::int from private.mail_key k limit 1
$$;

create or replace function public.mail_batch(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb; a jsonb;
begin
  if not exists (select 1 from private.mail_key k where k.key = p_key) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  with due as (
    select l.id from public.letters l where l.acked_at is null and l.created_at > now() - interval '12 hours' and private.ack_due(l)
    order by l.created_at limit least(5, private.mail_room()) for update of l skip locked
  ), taken as (
    update public.letters l set acked_at = now(), ack_tries = l.ack_tries + 1 from due where l.id = due.id returning l.id, l.email, l.page, l.created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', 0, 'letter', t.id, 'to', t.email, 'kind', 'ack', 'body', t.page) order by t.created_at), '[]'::jsonb) into a from taken t;
  with due as (
    select n.id from public.notices n
    where n.mailed_at is null and n.read_at is null and n.created_at > now() - interval '12 hours' and private.mail_due(n)
    -- звънецът е пред новите квартири, ако местата не стигат
    order by n.kind = 'match', n.id limit private.mail_room() for update of n skip locked
  ), taken as (
    update public.notices n set mailed_at = now(), mail_tries = n.mail_tries + 1 from due where n.id = due.id
    returning n.id, n.user_id, n.kind, n.listing_id, n.ring_id, n.body, n.created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id, 'to', u.email, 'kind', t.kind, 'body', t.body, 'ring', t.ring_id, 'who', w.name,
      'stop', case when t.kind not in ('held', 'review_no', 'banned', 'unbanned') then private.stop_token(t.user_id, case when t.kind = 'match' then 'match' else 'all' end) end,
      'note', case t.kind when 'ring' then r.note
        when 'opened' then (select left(m.body, 600) from public.messages m where m.ring_id = t.ring_id and m.sender_id = r.owner_id and m.created_at = t.created_at limit 1)
        when 'message' then (select left(string_agg(m.body, E'\n' order by m.created_at), 600) from public.messages m where m.ring_id = t.ring_id and m.sender_id <> t.user_id and m.read_at is null) end,
      'card', case when t.kind = 'ring' then r.card end,
      'home', case when l.id is not null then jsonb_build_object('code', l.code, 'kind', l.kind, 'city', l.city, 'district', l.district, 'price', l.price, 'area', l.area) end
    ) order by t.id), '[]'::jsonb) into v
  from taken t
  join auth.users u on u.id = t.user_id and u.email_confirmed_at is not null
  join public.profiles p on p.id = t.user_id and (p.banned_at is null or t.kind = 'banned')
  left join public.rings r on r.id = t.ring_id
  left join public.profiles w on w.id = case when r.owner_id = t.user_id then r.tenant_id else r.owner_id end
  left join public.listings l on l.id = t.listing_id;
  return a || v;
end $$;

drop function if exists public.mail_back(text, bigint[]);
create or replace function public.mail_back(p_key text, p_ids bigint[], p_letters uuid[] default '{}') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.mail_key k where k.key = p_key) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  update public.notices set mailed_at = null where id = any (p_ids) and mail_tries < 3;
  update public.letters set acked_at = null where id = any (p_letters) and ack_tries < 3;
end $$;
revoke execute on function public.mail_batch(text), public.mail_back(text, bigint[], uuid[]) from public, anon, authenticated;
grant execute on function public.mail_batch(text), public.mail_back(text, bigint[], uuid[]) to anon;

create or replace function private.mail_ping() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.mail_room() > 0 and (
    exists (select 1 from public.notices n where n.mailed_at is null and n.read_at is null and n.created_at > now() - interval '12 hours' and private.mail_due(n))
    or exists (select 1 from public.letters l where l.acked_at is null and l.created_at > now() - interval '12 hours' and private.ack_due(l))) then
    perform net.http_post(
      url := 'https://jtfhuuovgjiilfwnpixn.supabase.co/functions/v1/pisma', body := '{}'::jsonb,
      headers := jsonb_build_object('content-type', 'application/json', 'x-vhod', (select k.key from private.mail_key k limit 1)),
      timeout_milliseconds := 20000);
  end if;
end $$;

-- ───────────────────────── не пазим повече, отколкото трябва (Регламент 2016/679, чл. 5) ─────────────────────────
create or replace function private.tidy() returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- приключил разговор, с визитката и съобщенията в него
  delete from public.rings where status in ('declined','cancelled','expired','closed') and last_at < now() - interval '1 year';
  delete from public.notices where created_at < now() - interval '1 year';
  delete from public.reports where status = 'done' and created_at < now() - interval '1 year';
  delete from public.letters where done_at < now() - interval '1 year';
  delete from private.letter_log where at < now() - interval '2 days';
  if to_regclass('cron.job_run_details') is not null then execute 'delete from cron.job_run_details where end_time < now() - interval ''7 days'''; end if;
end $$;
revoke execute on function private.smells_of_hate(text), private.ack_due(public.letters), private.tidy() from public, anon, authenticated;
select cron.schedule('vhod-b-tidy', '23 3 * * *', 'select private.tidy()');
