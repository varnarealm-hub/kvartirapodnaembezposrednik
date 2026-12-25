-- Вести по имейл: каквото се случи на домофона, стига и до пощата.
-- Пуска се на ръка: Supabase, SQL Editor, постави всичко, Run. Второ пускане не пречи.

create extension if not exists pg_net with schema extensions;

-- ───────────────────────── кой не иска писма ─────────────────────────
create table if not exists public.quiet (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  what text not null default 'all' check (what in ('all', 'match')),
  created_at timestamptz not null default now(),
  primary key (user_id, what)
);
comment on table public.quiet is 'Кой какво е спрял. all: всички вести по имейл, match: само новите квартири. Писмата за вход и парола идват винаги.';
alter table public.quiet enable row level security;
revoke all on public.quiet from anon, authenticated;
grant select, insert (user_id, what), delete on public.quiet to authenticated;
do $$ begin
  create policy "без писма: моето" on public.quiet for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
exception when duplicate_object then null; end $$;

-- ───────────────────────── какво вече е тръгнало ─────────────────────────
alter table public.notices add column if not exists mailed_at timestamptz;
alter table public.notices add column if not exists mail_tries smallint not null default 0;
create index if not exists notices_unmailed on public.notices (created_at) where mailed_at is null and read_at is null;
create index if not exists notices_mailed on public.notices (mailed_at) where mailed_at is not null;

-- ───────────────────────── домоуправителят научава веднага ─────────────────────────
create or replace function private.tell_admins(p_kind text, p_listing uuid, p_body text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notices (user_id, kind, listing_id, body)
  select a.user_id, p_kind, p_listing, left(p_body, 300) from public.admins a
  -- за една обява стига едно непрочетено известие от вид
  where p_listing is null or not exists (select 1 from public.notices n where n.user_id = a.user_id and n.kind = p_kind and n.listing_id = p_listing and n.read_at is null)
$$;

create or replace function private.on_admin_work() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'letters' then perform private.tell_admins('letter', null, new.name || ': ' || new.body);
  elsif tg_table_name = 'proofs' then perform private.tell_admins('proof', new.listing_id, null);
  elsif tg_table_name = 'reports' then perform private.tell_admins('report', new.listing_id, new.note);
  end if;
  return null;
end $$;
create or replace trigger vhod_on_letter after insert on public.letters for each row execute function private.on_admin_work();
create or replace trigger vhod_on_proof after insert on public.proofs for each row execute function private.on_admin_work();
create or replace trigger vhod_on_report after insert on public.reports for each row execute function private.on_admin_work();

-- ───────────────────────── светна нов прозорец ─────────────────────────
-- Същите правила като в src/lib/match.ts. Търсенето го пише човекът, затова нищо в него не се приема на доверие.
create or replace function private.fits(l public.listings, q jsonb) returns boolean
language plpgsql stable set search_path = '' as $$
declare k text;
begin
  if q ->> 'city' is not null then if l.city <> q ->> 'city' then return false; end if;
  elsif q ->> 'near' is not null then return false; end if;
  if jsonb_typeof(q -> 'districts') = 'array' and jsonb_array_length(q -> 'districts') > 0 and not (q -> 'districts') ? l.district then return false; end if;
  if jsonb_typeof(q -> 'kinds') = 'array' and jsonb_array_length(q -> 'kinds') > 0 and not (q -> 'kinds') ? l.kind then return false; end if;
  if jsonb_typeof(q -> 'min') = 'number' and l.price < (q ->> 'min')::numeric then return false; end if;
  if jsonb_typeof(q -> 'max') = 'number' and (q ->> 'max')::numeric > 0 and l.price > (q ->> 'max')::numeric then return false; end if;
  if jsonb_typeof(q -> 'area') = 'number' and l.area < (q ->> 'area')::numeric then return false; end if;
  if jsonb_typeof(q -> 'people') = 'number' and l.max_people < (q ->> 'people')::numeric then return false; end if;
  if q -> 'pets' = 'true'::jsonb and l.pets = 'no' then return false; end if;
  if q -> 'students' = 'true'::jsonb and not l.students then return false; end if;
  if q -> 'registration' = 'true'::jsonb and not l.registration then return false; end if;
  if q ->> 'furnished' is not null and l.furnished <> q ->> 'furnished' and not (q ->> 'furnished' = 'full' and l.furnished = 'part') then return false; end if;
  if jsonb_typeof(q -> 'perks') = 'array' then
    for k in select jsonb_array_elements_text(q -> 'perks') loop if not k = any (l.perks) then return false; end if; end loop;
  end if;
  if q ->> 'freeBy' ~ '^\d{4}-\d{2}-\d{2}$' and to_char(l.free_from, 'YYYY-MM-DD') > q ->> 'freeBy' then return false; end if;
  return true;
exception when others then return false;
end $$;

create or replace function private.on_listing_shown() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'active' then return null; end if;
  if new.review = 'hold' and (tg_op = 'INSERT' or old.status <> 'active' or old.review <> 'hold') then
    perform private.tell_admins('hold', new.id, null);
  elsif new.review = 'ok' and (tg_op = 'INSERT' or old.status <> 'active' or old.review <> 'ok') then
    insert into public.notices (user_id, kind, listing_id, body)
    select distinct on (s.user_id) s.user_id, 'match', new.id, s.label from public.searches s
    where s.user_id <> new.owner_id and private.fits(new, s.query)
      and not exists (select 1 from public.notices n where n.user_id = s.user_id and n.listing_id = new.id and n.kind = 'match')
    order by s.user_id, s.created_at;
  end if;
  return null;
end $$;
create or replace trigger vhod_on_listing_shown after insert or update of status, review on public.listings for each row execute function private.on_listing_shown();

-- ───────────────────────── пощальонът ─────────────────────────
-- Ключът се ражда тук и не излиза в таблото. Функцията pisma го получава с всяко повикване и го връща за проверка.
-- per_day: безплатният Resend праща 100 писма на ден. Вестите взимат най-много 60, за да остане за регистрациите.
-- С платен план: update private.mail_key set per_day = 100000;
create table if not exists private.mail_key (key text primary key, per_day integer not null default 60);
alter table private.mail_key enable row level security;
insert into private.mail_key (key) select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') where not exists (select 1 from private.mail_key);

-- „Спри тези писма“ работи с едно натискане, без вход. Подписът е само за този човек и само за този вид писма.
create or replace function private.stop_token(p_user uuid, p_what text) returns text
language sql stable security definer set search_path = '' as $$
  select p_user || '.' || p_what || '.' || left(encode(sha256(convert_to(p_user || '.' || p_what || '.' || k.key, 'UTF8')), 'hex'), 32) from private.mail_key k limit 1
$$;

create or replace function public.mail_stop(p_token text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_what text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(all|match)\.[0-9a-f]{32}$' then raise exception 'not_found' using errcode = 'P0001'; end if;
  v_user := split_part(p_token, '.', 1)::uuid; v_what := split_part(p_token, '.', 2);
  if private.stop_token(v_user, v_what) is distinct from p_token then raise exception 'not_found' using errcode = 'P0001'; end if;
  insert into public.quiet (user_id, what) select p.id, v_what from public.profiles p where p.id = v_user on conflict do nothing;
  return v_what;
end $$;

create or replace function private.mail_due(n public.notices) returns boolean
language sql stable security definer set search_path = '' as $$
  select n.mailed_at is null and n.read_at is null and n.mail_tries < 3 and n.kind <> 'left'
    -- който е на сайта, вижда известието веднага и писмо не му трябва: затова изчакваме малко
    and n.created_at > now() - interval '12 hours' and n.created_at <= now() - case when n.kind = 'message' then interval '3 minutes' else interval '20 seconds' end
    and not exists (select 1 from public.quiet q where q.user_id = n.user_id and q.what in ('all', n.kind))
    -- думите, с които са ти отворили, пътуват в самото „Отвориха ти“
    and not (n.kind = 'message' and exists (select 1 from public.notices o where o.ring_id = n.ring_id and o.user_id = n.user_id and o.kind = 'opened' and o.created_at = n.created_at))
    -- нова квартира: първата веднага, следващите най-много веднъж на час, всички в едно писмо
    and not (n.kind = 'match' and exists (select 1 from public.notices m where m.user_id = n.user_id and m.kind = 'match' and m.mailed_at > now() - interval '1 hour'))
$$;

create or replace function private.mail_room() returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, least(40, k.per_day - (select count(*) from public.notices n where n.mailed_at > now() - interval '24 hours')))::int from private.mail_key k limit 1
$$;

create or replace function public.mail_batch(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  if not exists (select 1 from private.mail_key k where k.key = p_key) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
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
      'stop', private.stop_token(t.user_id, case when t.kind = 'match' then 'match' else 'all' end),
      'note', case t.kind when 'ring' then r.note
        when 'opened' then (select left(m.body, 600) from public.messages m where m.ring_id = t.ring_id and m.sender_id = r.owner_id and m.created_at = t.created_at limit 1)
        when 'message' then (select left(string_agg(m.body, E'\n' order by m.created_at), 600) from public.messages m where m.ring_id = t.ring_id and m.sender_id <> t.user_id and m.read_at is null) end,
      'card', case when t.kind = 'ring' then r.card end,
      'home', case when l.id is not null then jsonb_build_object('code', l.code, 'kind', l.kind, 'city', l.city, 'district', l.district, 'price', l.price, 'area', l.area) end
    ) order by t.id), '[]'::jsonb) into v
  from taken t
  join auth.users u on u.id = t.user_id and u.email_confirmed_at is not null
  join public.profiles p on p.id = t.user_id and p.banned_at is null
  left join public.rings r on r.id = t.ring_id
  left join public.profiles w on w.id = case when r.owner_id = t.user_id then r.tenant_id else r.owner_id end
  left join public.listings l on l.id = t.listing_id;
  return v;
end $$;

-- писмото не е тръгнало: пробваме пак след минута, най-много три пъти
create or replace function public.mail_back(p_key text, p_ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.mail_key k where k.key = p_key) then raise exception 'not_allowed' using errcode = 'P0001'; end if;
  update public.notices set mailed_at = null where id = any (p_ids) and mail_tries < 3;
end $$;
revoke execute on function public.mail_batch(text), public.mail_back(text, bigint[]), public.mail_stop(text) from public, anon, authenticated;
grant execute on function public.mail_batch(text), public.mail_back(text, bigint[]) to anon;
grant execute on function public.mail_stop(text) to anon, authenticated;

create or replace function private.mail_ping() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.mail_room() > 0 and exists (select 1 from public.notices n where n.mailed_at is null and n.read_at is null and n.created_at > now() - interval '12 hours' and private.mail_due(n)) then
    perform net.http_post(
      url := 'https://jtfhuuovgjiilfwnpixn.supabase.co/functions/v1/pisma', body := '{}'::jsonb,
      headers := jsonb_build_object('content-type', 'application/json', 'x-vhod', (select k.key from private.mail_key k limit 1)),
      timeout_milliseconds := 20000);
  end if;
end $$;
revoke execute on function private.tell_admins(text, uuid, text), private.on_admin_work(), private.fits(public.listings, jsonb), private.on_listing_shown(),
  private.stop_token(uuid, text), private.mail_due(public.notices), private.mail_room(), private.mail_ping() from public, anon, authenticated;
select cron.schedule('vhod-b-pisma', '* * * * *', 'select private.mail_ping()');
