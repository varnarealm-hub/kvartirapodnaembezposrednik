-- Вход Б: основни таблици.
-- Правило: телефонът, точният адрес и визитката на човека НИКОГА не стоят в таблица, която друг може да чете.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- ───────────────────────── хора ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Съсед' check (char_length(btrim(name)) between 2 and 40),
  patch text not null default 'roza' check (patch in ('roza','nebe','limon','kaisia','lila','shamfastak','beton','tuhla')),
  owner_checked_at timestamptz,
  banned_at timestamptz,
  rings_got integer not null default 0,
  rings_answered integer not null default 0,
  answer_minutes integer,
  created_at timestamptz not null default now()
);
comment on table public.profiles is 'Публичното лице на човека: само малко име и цвят.';
comment on column public.profiles.owner_checked_at is 'Кога домоуправителят е видял документ за собственост.';

create table public.cards (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  phone text check (phone is null or phone ~ '^\+?[0-9][0-9 ]{5,18}$'),
  work text check (char_length(work) <= 80),
  people smallint check (people between 1 and 12),
  pets text check (char_length(pets) <= 60),
  smoker boolean,
  move_in date,
  stay_months smallint check (stay_months between 1 and 120),
  about text check (char_length(about) <= 400),
  updated_at timestamptz not null default now()
);
comment on table public.cards is '„Кой е?“: визитката, с която човек звъни. Вижда я само той.';

create table public.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ───────────────────────── обяви ─────────────────────────
create or replace function private.new_code() returns text
language sql volatile set search_path = '' as $$
  -- без О/0, I/1: кодът се чете от листче на вратата
  select string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6)
$$;

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default private.new_code(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status text not null default 'draft' check (status in ('draft','active','paused','rented')),
  review text not null default 'ok' check (review in ('ok','hold','blocked')),
  flags text[] not null default '{}',
  kind text not null check (kind in ('room','studio','two','three','four','maison','house')),
  city text not null check (char_length(city) between 2 and 40),
  district text not null check (char_length(district) between 2 and 60),
  title text check (char_length(title) <= 70),
  about text check (char_length(about) <= 2000),
  area smallint not null check (area between 6 and 600),
  floor smallint check (floor between -1 and 40),
  floors smallint check (floors between 1 and 40),
  build text check (build in ('panel','brick','epk','new','house')),
  price integer not null check (price between 30 and 20000),
  deposit integer not null default 0 check (deposit between 0 and 60000),
  fee integer not null default 0 check (fee between 0 and 1000),
  bills_summer integer check (bills_summer between 0 and 2000),
  bills_winter integer check (bills_winter between 0 and 3000),
  heating text check (heating in ('tec','ac','electric','gas','wood','none')),
  furnished text not null default 'full' check (furnished in ('full','part','none')),
  perks text[] not null default '{}' check (cardinality(perks) <= 30),
  pets text not null default 'ask' check (pets in ('yes','ask','no')),
  smoking boolean not null default false,
  students boolean not null default true,
  registration boolean not null default true,
  max_people smallint check (max_people between 1 and 12),
  min_months smallint not null default 12 check (min_months between 1 and 120),
  free_from date not null default current_date,
  views integer not null default 0,
  saves integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  confirmed_at timestamptz not null default now()
);
comment on column public.listings.confirmed_at is 'Последно „още е свободна“. След 21 дни без потвърждение обявата сама слиза.';
comment on column public.listings.registration is 'Собственикът дава ли съгласие за адресна регистрация.';
create index listings_live on public.listings (city, price) where status = 'active' and review = 'ok';
create index listings_owner on public.listings (owner_id);
create index listings_fresh on public.listings (confirmed_at desc) where status = 'active' and review = 'ok';

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  path text not null check (char_length(path) <= 200),
  pos smallint not null default 0,
  w integer,
  h integer,
  dhash bigint,
  created_at timestamptz not null default now()
);
create index listing_photos_listing on public.listing_photos (listing_id, pos);
create index listing_photos_owner on public.listing_photos (owner_id);

create table public.listing_places (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  address text check (char_length(address) <= 160),
  bell text check (char_length(bell) <= 60),
  note text check (char_length(note) <= 300)
);
comment on table public.listing_places is 'Точният адрес. Вижда го собственикът и хората, на които е отворил.';

-- ───────────────────────── домофон ─────────────────────────
create table public.rings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  tenant_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'ringing' check (status in ('ringing','open','declined','cancelled','expired','closed')),
  note text check (char_length(note) <= 500),
  card jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  last_at timestamptz not null default now(),
  unique (listing_id, tenant_id),
  check (tenant_id <> owner_id)
);
comment on column public.rings.card is 'Снимка на визитката в момента на позвъняването, без телефон.';
create index rings_owner on public.rings (owner_id, last_at desc);
create index rings_tenant on public.rings (tenant_id, last_at desc);
create index rings_waiting on public.rings (listing_id) where status = 'ringing';

create table public.messages (
  id bigint generated always as identity primary key,
  ring_id uuid not null references public.rings (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index messages_ring on public.messages (ring_id, id);
create index messages_sender on public.messages (sender_id);

create table public.slots (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  starts_at timestamptz not null,
  minutes smallint not null default 20 check (minutes between 10 and 120),
  ring_id uuid references public.rings (id) on delete set null,
  taken boolean generated always as (ring_id is not null) stored,
  created_at timestamptz not null default now(),
  unique (listing_id, starts_at)
);
create index slots_ring on public.slots (ring_id) where ring_id is not null;

create table public.favorites (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index favorites_listing on public.favorites (listing_id);

create table public.searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  query jsonb not null default '{}'::jsonb,
  seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index searches_user on public.searches (user_id);

create table public.notices (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  listing_id uuid references public.listings (id) on delete cascade,
  ring_id uuid references public.rings (id) on delete cascade,
  body text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notices_user on public.notices (user_id, id desc);
create index notices_listing on public.notices (listing_id);
create index notices_ring on public.notices (ring_id);

-- ───────────────────────── ред във входа ─────────────────────────
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('broker','fake','rented','price','scam','other')),
  note text check (char_length(note) <= 500),
  status text not null default 'new' check (status in ('new','done')),
  created_at timestamptz not null default now(),
  unique (listing_id, reporter_id)
);
create index reports_reporter on public.reports (reporter_id);

create table public.proofs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete cascade,
  path text,
  status text not null default 'new' check (status in ('new','ok','no')),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
comment on table public.proofs is 'Документ за собственост. Файлът се трие веднага след решението.';
create index proofs_owner on public.proofs (owner_id);
create index proofs_listing on public.proofs (listing_id);

create table public.city_rates (
  city text primary key,
  eur_m2 numeric(5,2) not null,
  source text not null,
  as_of date not null
);

create table public.site (
  id boolean primary key default true check (id),
  examples boolean not null default true,
  operator text,
  operator_id text,
  operator_address text,
  operator_email text,
  updated_at timestamptz not null default now()
);
insert into public.site default values;

insert into public.city_rates (city, eur_m2, source, as_of) values
  ('София', 9.6, 'alo.bg', '2026-10-23'),
  ('Варна', 8.8, 'alo.bg', '2026-10-23'),
  ('Бургас', 8.3, 'alo.bg', '2026-10-23'),
  ('Пловдив', 7.4, 'alo.bg', '2026-10-23'),
  ('Русе', 6.3, 'alo.bg', '2026-10-23');

-- RLS се включва веднага; правилата идват със следващата миграция
alter table public.profiles enable row level security;
alter table public.cards enable row level security;
alter table public.admins enable row level security;
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;
alter table public.listing_places enable row level security;
alter table public.rings enable row level security;
alter table public.messages enable row level security;
alter table public.slots enable row level security;
alter table public.favorites enable row level security;
alter table public.searches enable row level security;
alter table public.notices enable row level security;
alter table public.reports enable row level security;
alter table public.proofs enable row level security;
alter table public.city_rates enable row level security;
alter table public.site enable row level security;
