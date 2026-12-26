-- Автопилот: сайтът решава сам, а домоуправителят вижда всичко, сменя правилата и може да върне всяко решение.
-- Пуска се на ръка: Supabase, SQL Editor, постави всичко, Run. Второ пускане не пречи.

-- ───────────────────────── правилата, които се менят от пулта ─────────────────────────
create table if not exists private.rules (
  id boolean primary key default true check (id),
  auto boolean not null default true,
  open_publish boolean not null default true,
  open_ring boolean not null default true,
  -- в началото сме широко скроени: съмнителната обява свети, а домоуправителят получава писмо. С ask първо питаме собственика.
  ask boolean not null default false,
  alert boolean not null default true,
  max_live smallint not null default 3 check (max_live between 1 and 100),
  max_year smallint not null default 5 check (max_year between 1 and 500),
  top_live smallint not null default 30 check (top_live between 1 and 1000),
  top_year smallint not null default 60 check (top_year between 1 and 5000),
  stop_reports smallint not null default 3 check (stop_reports between 1 and 100),
  stop_votes smallint not null default 2 check (stop_votes between 1 and 100),
  cheap numeric(3,2) not null default 0.40 check (cheap between 0 and 0.9),
  mail text not null default 'week' check (mail in ('now', 'week', 'never')),
  updated_at timestamptz not null default now()
);
comment on table private.rules is 'auto: обявите се решават сами. max_live и max_year: колко обяви наведнъж и колко жилища за година минават без въпрос. top_live и top_year: над тях се чака двама наематели да потвърдят собственика. stop_reports: сигнали за спиране, stop_votes: колко души да кажат „брокер“, cheap: дял от средната цена за града.';
insert into private.rules default values on conflict do nothing;

-- за отделен човек важи друго, ако домоуправителят е решил така
create table if not exists private.person_rules (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  max_live smallint check (max_live between 0 and 500),
  max_year smallint check (max_year between 0 and 2000),
  second_chance_at timestamptz
);

create table if not exists private.blocklist (
  kind text not null check (kind in ('phone', 'phone_hash', 'word')),
  value text not null check (char_length(value) between 2 and 80),
  note text check (char_length(note) <= 200),
  until timestamptz,
  created_at timestamptz not null default now(),
  primary key (kind, value)
);

-- Каквото домоуправителят е погледнал и е казал „наред е“, автоматът не го вдига пак.
-- by_owner: собственикът е отговорил „да, мое е“ и повече не го питаме за тази обява.
create table if not exists private.cleared (
  listing_id uuid not null references public.listings (id) on delete cascade,
  flag text not null,
  by_owner boolean not null default false,
  at timestamptz not null default now(),
  primary key (listing_id, flag)
);

-- дневникът: кой какво е решил. auto: програмата, иначе домоуправителят.
create table if not exists private.log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  auto boolean not null default true,
  by_id uuid references public.profiles (id) on delete set null,
  what text not null,
  user_id uuid references public.profiles (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete set null,
  code text,
  note text,
  undone_at timestamptz
);
create index if not exists log_user on private.log (user_id, id desc);
create index if not exists log_listing on private.log (listing_id, id desc);
alter table private.rules enable row level security;
alter table private.person_rules enable row level security;
alter table private.blocklist enable row level security;
alter table private.cleared enable row level security;
alter table private.log enable row level security;

-- ───────────────────────── кой те посрещна ─────────────────────────
-- След огледа питаме наемателя: собственикът ли беше. А собственикът казва, ако му звъни брокер.
create table if not exists public.votes (
  ring_id uuid not null references public.rings (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  about_id uuid not null references public.profiles (id) on delete cascade,
  says text not null check (says in ('owner', 'broker', 'nobody')),
  created_at timestamptz not null default now(),
  primary key (ring_id, voter_id),
  check (voter_id <> about_id)
);
create index if not exists votes_about on public.votes (about_id, says);
create index if not exists votes_voter on public.votes (voter_id);
alter table public.votes enable row level security;
revoke all on public.votes from anon, authenticated;
grant select on public.votes to authenticated;
do $$ begin
  create policy "глас: само моят" on public.votes for select to authenticated using (voter_id = (select auth.uid()));
exception when duplicate_object then null; end $$;

alter table public.profiles add column if not exists met_owner integer not null default 0;
comment on column public.profiles.met_owner is 'Колко различни наематели са се срещнали с него и са казали, че е собственикът.';
grant select (met_owner) on public.profiles to anon, authenticated;

alter table public.site add column if not exists notice text check (char_length(notice) <= 200);
alter table public.site add column if not exists proofs boolean not null default false;
comment on column public.site.notice is 'Съобщение най-горе на сайта. Празно: няма.';
comment on column public.site.proofs is 'Приемаме ли документи за собственост. Иска човек, който да ги гледа.';
grant update (notice, proofs) on public.site to authenticated;

-- ───────────────────────── ключове за сравняване ─────────────────────────
create or replace function private.phone_key(p text) returns text
language sql immutable set search_path = '' as $$
  -- 0888 123 456 и +359 888 123 456 са един номер
  select case when char_length(d) >= 8 then right(d, 9) end from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x
$$;

create or replace function private.addr_key(p text) returns text
language sql immutable set search_path = '' as $$
  -- само адрес с поне две числа, иначе съседите от един блок ще излязат едно жилище
  select case when (select count(*) from regexp_matches(k, '\d+', 'g')) >= 2 then k end
  from (select btrim(regexp_replace(regexp_replace(lower(coalesce(p, '')), '\m(ул|улица|бул|булевард|жк|ж|к|кв|квартал|бл|блок|вх|вход|ет|етаж|ап|апартамент|номер|no|гр|град|пл|площад)\M\.?', ' ', 'g'), '[^а-яa-z0-9]+', ' ', 'g')) as k) s
$$;

create or replace function private.text_key(p text) returns text
language sql immutable set search_path = '' as $$
  select case when char_length(k) >= 100 then left(k, 200) end from (select regexp_replace(lower(coalesce(p, '')), '[^[:alnum:]]+', '', 'g') as k) s
$$;
create index if not exists cards_phone_key on public.cards (private.phone_key(phone)) where phone is not null;
create index if not exists listing_places_addr on public.listing_places (private.addr_key(address)) where address is not null;
create index if not exists listings_text_key on public.listings (private.text_key(about)) where published_at is not null;

-- Телефон, имейл, линк или профил в чат: в обявата не се пишат, виждат се след отваряне на вратата
create or replace function private.has_phone(p text) returns boolean
language sql immutable set search_path = '' as $$
  select t ~ '(\+|00)?\s?(359|0)[\s\-./()]{0,2}8[\s\-./()]{0,2}[789]([\s\-./()]{0,2}\d){7}'
    or t ~ '(^|[^\d])8[789]\d([\s\-./]?\d){6}($|[^\d])'
    or t ~ '\mтел(ефон)?\M\s*[.:№-]*\s*\+?\d[\d\s\-/.]{5,}'
    or t ~ '(https?://|www\.|\m[a-z0-9-]+\.(bg|com|net|org|eu|info|biz|me|io|ru|link|site|online|shop|app|xyz|top|club|page)\M)'
    or t ~ '[a-z0-9._%+-]+\s?(@|\(a\)|\[at\])\s?[a-z0-9-]+\.[a-z]{2,}' or t ~ '(^|\s)@[a-z0-9_.]{4,}'
  from (select lower(coalesce(p, '')) as t) x
$$;

-- Не връщаме обявата заради телефон в текста, а го махаме сами: „Звънете на 0888 123 456“ става „Звънете на домофона“
create or replace function private.no_contacts(p text) returns text
language plpgsql immutable set search_path = '' as $$
declare t text := p;
  tel constant text := '((тел(ефон)?|gsm|джи\s?ес\s?ем|моб(илен)?|viber|вайбър|whats\s?app)\M\s*[.:№-]*\s*)?';
begin
  if p is null or not private.has_phone(p) then return p; end if;
  t := regexp_replace(t, '[a-z0-9._%+-]+\s?(@|\(a\)|\[at\])\s?[a-z0-9-]+(\.[a-z]{2,})+', 'на домофона', 'gi');
  t := regexp_replace(t, '(\m(на|в|от|виж|вижте|и)\s+)?(https?://\S*[^\s.,;:!?]|www\.\S*[^\s.,;:!?]|\m[a-z0-9-]+(\.[a-z0-9-]+)*\.(bg|com|net|org|eu|info|biz|me|io|ru|link|site|online|shop|app|xyz|top|club|page)\M(/\S*[^\s.,;:!?])?)', '', 'gi');
  t := regexp_replace(t, '(^|\s)@[a-z0-9_.]{4,}', '\1на домофона', 'gi');
  t := regexp_replace(t, tel || '((\+|00)\s?)?(359|0)[\s\-./()]{0,2}8[\s\-./()]{0,2}[789]([\s\-./()]{0,2}\d){7}', 'на домофона', 'gi');
  t := regexp_replace(t, tel || '(?<!\d)8[789]\d([\s\-./]?\d){6}(?!\d)', 'на домофона', 'gi');
  t := regexp_replace(t, '\mтел(ефон)?\M\s*[.:№-]*\s*\+?\d[\d\s\-/.]{4,}\d', 'на домофона', 'gi');
  t := regexp_replace(t, '\m(на|в|до)\s+(?=на домофона)', '', 'gi');
  t := regexp_replace(t, 'на домофона(\s*(,|/|;|или|и)?\s*на домофона)+', 'на домофона', 'gi');
  t := regexp_replace(regexp_replace(t, '[ \t]{2,}', ' ', 'g'), '\s+([.,;:!?])', '\1', 'g');
  t := btrim(regexp_replace(t, '(^|[.!?]\s+)на домофона', '\1На домофона', 'g'), E' \t\r\n,;:-');
  -- остане ли само „на домофона“, няма какво да се пази
  return case when lower(t) in ('', 'на домофона') then null else t end;
end $$;

-- Отпечатък вместо самия номер или адрес. Тайната стои само тук и без нея отпечатъкът не говори нищо.
create table if not exists private.salt (id boolean primary key default true check (id), value text not null default gen_random_uuid()::text || gen_random_uuid()::text);
insert into private.salt default values on conflict do nothing;
alter table private.salt enable row level security;
create or replace function private.print(p text) returns text
language sql stable security definer set search_path = '' as $$ select encode(sha256(convert_to((select value from private.salt limit 1) || ':' || p, 'UTF8')), 'hex') $$;

-- два профила с един телефон са един човек
create or replace function private.same_people(p_user uuid) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select array_agg(distinct x.id) from (
    select p_user as id
    union all
    select b.user_id from public.cards a join public.cards b on private.phone_key(b.phone) = private.phone_key(a.phone)
    where a.user_id = p_user and private.phone_key(a.phone) is not null
  ) x
$$;

create or replace function private.phone_blocked(p_key text, p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_key is not null and (
    exists (select 1 from private.blocklist b where (b.until is null or b.until > now())
      and ((b.kind = 'phone' and private.phone_key(b.value) = p_key) or (b.kind = 'phone_hash' and b.value = private.print(p_key))))
    or exists (select 1 from public.cards c join public.profiles p on p.id = c.user_id where p.banned_at is not null and p.id <> p_owner and private.phone_key(c.phone) = p_key))
$$;

-- ───────────────────────── думите на посредника ─────────────────────────
create or replace function private.plain(p text) returns text
language sql immutable set search_path = '' as $$
  -- „к о м и с и о н“ и „к.о.м.и.с.и.о.н“ се събират обратно в дума
  select regexp_replace(lower(coalesce(p, '')), '(?<=\m\w)[\s.\-_*]+(?=\w\M)', '', 'g')
$$;

-- „Без посредник“, „агенции да не звънят“, „не съм брокер“ са честни изрази и се махат преди всяка проверка.
-- Отрицанието важи, докато няма препинателен знак: „Без мебели, комисион един наем“ не е честен израз.
create or replace function private.no_denials(p text) returns text
language plpgsql immutable set search_path = '' as $$
declare t text;
  k constant text := '(посредни[[:alpha:]]*|комисион[[:alpha:]]*|агенци[[:alpha:]]*|агентск[[:alpha:]]*(\s+(възнаграждени|комисион|такс)[[:alpha:]]*)?|брокер[[:alpha:]]*|такс[аи]\s+(за\s+)?оглед[[:alpha:]]*|имотн[аи]\s+къщ[аи])';
  l constant text := '(posredni[a-z]*|komis+ion[a-z]*|agenci[a-z]*|broker[a-z]*)';
begin
  t := regexp_replace(p, 'агенци[[:alpha:]]*\s+(за приходите|по вписванията|по заетостта|[„"“]?пътна)', ' ', 'g');
  t := regexp_replace(t, '\m(без|няма[[:alpha:]]*|нямам[[:alpha:]]*|нито|никакв[[:alpha:]]*|нула|0\s*(%|€|лв\.?|евро)?|избягва[[:alpha:]]*|вместо|освен|стига|омръзна[[:alpha:]]*|писна[[:alpha:]]*|спест[[:alpha:]]*|против|срещу|край'
    || '|не\s+(съм|сме|е|са|се|си|ми|ме|ви|работ[[:alpha:]]*|жела[[:alpha:]]*|ползв[[:alpha:]]*|иска[[:alpha:]]*|търс[[:alpha:]]*|дава[[:alpha:]]*|прием[[:alpha:]]*|плащ[[:alpha:]]*|дълж[[:alpha:]]*|взим[[:alpha:]]*|наем[[:alpha:]]*|използв[[:alpha:]]*|минава[[:alpha:]]*|представлява[[:alpha:]]*))'
    || '\s+([[:alpha:]]+\s+){0,3}' || k || '((\s*,\s*|\s+)((и|или|нито|на|от|за|без)\s+)*(никакв[[:alpha:]]*\s+)?' || k || ')*', ' ', 'g');
  t := regexp_replace(t, k || '((\s*,\s*|\s+)((и|или|нито)\s+)?' || k || ')*\s*[,:–-]?\s*((много\s+)?моля\s*,?\s*)?((да|и)\s+)?\m(не|няма|нула|0)\M', ' ', 'g');
  t := regexp_replace(t, '\m(bez|nyama|njama|niama|ne\s+(sam|sum|sme|rabot[a-z]*|iskam|tarsya|se))\s+([a-z]+\s+){0,3}' || l || '((\s*,\s*|\s+)((i|ili|bez)\s+)*' || l || ')*', ' ', 'g');
  return regexp_replace(t, l || '((\s*,\s*|\s+)((i|ili)\s+)?' || l || ')*\s*,?\s*(da\s+)?\mne\M', ' ', 'g');
end $$;

-- Поискан комисион или платен оглед. Това не минава, който и да го иска.
create or replace function private.fee_bit(p text) returns text
language plpgsql immutable set search_path = '' as $$
declare v text; m text;
begin
  -- втория път латинските букви, които приличат на български, се четат като български
  foreach v in array array[private.plain(p), translate(private.plain(p), 'aeopcxykmtbh', 'аеорсхукмтвн')] loop
    m := substring(private.no_denials(v) from '(комисион[[:alpha:]]*\s*[-–:]?\s*((от|в\s+размер\s+на|е|по)\s+)?(\d+([.,]\d+)?\s*(%|€|лв|евро)|\d+\s+наем[а]?|(един|половин)(\s+месечен)?(\s+наем)?|месечен(\s+наем)?|договаряне|споразумение)|(\d+\s*%|(един|половин|месечен)(\s+месечен)?\s+наем)\s+комисион[[:alpha:]]*'
      || '|(с|плюс|\+)\s*комисион[[:alpha:]]*|комисион[[:alpha:]]*\s+(се\s+(плаща|заплаща|дължи)|е\s+за\s+сметка)|такс[аи]\s+(за\s+)?оглед[[:alpha:]]*|огледът?\s+(е\s+платен|се\s+заплаща)|платен\s+оглед'
      || '|такса\s+(при|за)\s+(подписван|настаняван|сключван|услуг)[[:alpha:]]*|komis+ion[a-z]*\s*[-:]?\s*(\d+|edin|polovin|po\s+dogovar))');
    if m is not null then return left(btrim(m), 60); end if;
  end loop;
  return null;
end $$;

-- Дума като от агенция. Сама по себе си не доказва нищо: честен собственик може да я напише, още повече с изкуствен интелект.
-- Затова не спира обявата, а само питаме „Жилището твое ли е?“. Стилът на текста не се гледа.
create or replace function private.broker_bit(p text) returns text
language plpgsql immutable set search_path = '' as $$
declare v text; m text;
begin
  foreach v in array array[private.plain(p), translate(private.plain(p), 'aeopcxykmtbh', 'аеорсхукмтвн')] loop
    m := substring(private.no_denials(v) from '((комисион|агенци|агентск|брокер|посредни)[[:alpha:]]*|имотн[аи]\s+къщ[аи]|(фирма|кантора|компания|дружество|консултант[[:alpha:]]*|агент[[:alpha:]]*)\s+(по\s+|на\s+|за\s+)?(недвиж|имот)[[:alpha:]]*|представляваме\s+собственик'
      || '|\mреф(\.|еренц[[:alpha:]]*|ерент[[:alpha:]]*)?\s*(номер|№|no\M|#)|(код|номер)\s+(на\s+)?(имота?|офертата)\M|оферта\s*(№|номер|no\M|#|\d{3,})|\mid\s*[:№#]?\s*\d{4,}'
      || '|наш(ия|ият|ите|ата|и)?\s+(офис|консултант|клиент|агент)[[:alpha:]]*|ексклузивн[[:alpha:]]+\s+(прав|предста|договор)[[:alpha:]]*'
      || '|съдействие\s+(за|при)\s+(кредит|сделк)[[:alpha:]]*|други(те)?\s+(наши\s+)?(оферти|имоти)\M|за\s+(мой|мои|наш|наши|свой|свои)\s+клиент[[:alpha:]]*'
      || '|komis+ion[a-z]*|agenci[jyq][a-z]*|agent\s+po|\mbroker[a-z]*|posredni[ck][a-z]*)');
    if m is not null then return left(btrim(m), 60); end if;
  end loop;
  return null;
end $$;

create or replace function private.smells_of_broker(p text) returns boolean
language sql immutable set search_path = '' as $$ select private.fee_bit(p) is not null or private.broker_bit(p) is not null $$;

create or replace function private.smells_of_agency(p text) returns boolean
language sql immutable set search_path = '' as $$
  -- Тимотей и Тимоти са хора, „ТопИмоти“ не е
  select private.plain(p) ~ '(\mимот|(?<!\mт)имоти\M|недвиж|агенц|брокер|посредни|пропърт|истейт|риълт|риелт|консулт|\mimot|(?<!\mt)imoti\M|estate|propert|realt|broker|agenc|nedvi[zj]|\m(еоод|оод|ад|ltd|llc|eood|ood|inc)\M)'
    or translate(private.plain(p), 'aeopcxykmtbh', 'аеорсхукмтвн') ~ '(\mимот|недвиж|агенц|брокер|посредни)'
$$;

-- Брокер, който звъни на собственици: „имам клиент за вашия имот“. Човек, който работи в рекламна агенция, не е брокер,
-- затова тук хващаме само ясните случаи. За останалите собственикът има копче „Брокер е“.
create or replace function private.rings_like_broker(p text) returns boolean
language sql immutable set search_path = '' as $$
  select regexp_replace(private.plain(p), '(не\s+(съм|сме|е|са|работя|работим)|без|нито)\s+([[:alpha:]]+\s+){0,3}(брокер|агенци|посредни|консултант|агент)[[:alpha:]]*', ' ', 'g')
    ~ ('((имам|имаме|търся|търсим|водя|водим|доведа|доведем)\s+([[:alpha:]]+\s+){0,3}клиент[[:alpha:]]*\s+([[:alpha:]]+\s+){0,2}(за\s+(ваш|имот|жилищ|апартамент|квартир|обява|наем|този|тази|това)|ко(й|я|и)то|търс)'
    || '|за\s+(мой|мои|мое|наш|наши|свой|свои|един|едни|сериозен|сериозни)\s+([[:alpha:]]+\s+)?клиент|вод(я|им)\s+(ви\s+)?([[:alpha:]]+\s+)?клиент'
    || '|\m(съм|сме|като)\s+(?!([[:alpha:]]+\s+)?(застрахов|кредит|митнич|финанс|борсов))([[:alpha:]]+\s+){0,2}(брокер|посредник)'
    || '|(агент|консултант|специалист)[[:alpha:]]*\s+(по\s+|на\s+|за\s+)?(недвиж|имот)|нашата\s+(агенция|комисион)|моята\s+комисион|агенция\s+(за\s+)?(недвиж|имот)'
    || '|\m(звън|обажд|пиш)[[:alpha:]]*\s+((ви|ти|се)\s+){0,2}от\s+агенци|(намеря|намерим|намираме|осигурим|осигуряваме)\s+(ви\s+)?([[:alpha:]]+\s+)?наемател)')
$$;

-- „Преведи капаро и ти пращам ключовете по куриер“ е измама, каквато и да е цената
create or replace function private.scam_bit(p text) returns text
language sql immutable set search_path = '' as $$
  select left(btrim(substring(
    regexp_replace(private.plain(p), '(\m(без|не|няма|нямам|никакв[[:alpha:]]*)\s+([[:alpha:]]+\s+){0,3}(капаро|депозит|аванс|предплащане|пари|превод|плащане|такса)[[:alpha:]]*(\s+преди\s+оглед[[:alpha:]]*)?|(капаро|депозит|аванс|пари|такса)[[:alpha:]]*\s+преди\s+оглед[[:alpha:]]*\s+не\M)', ' ', 'g')
    from '((капаро|депозит|аванс|предплащане|пари|превод|плащане|резервация)[[:alpha:]]*\s+([[:alpha:]]+\s+){0,3}(преди|за)\s+оглед[[:alpha:]]*'
      || '|\m(преведи|преведете|изпрати|изпратете|прати|пратете)\s+([[:alpha:]]+\s+){0,3}(капаро|депозит|аванс)[[:alpha:]]*\M(?![\s,]+(при|след|до|на)\M)'
      || '|ключ[[:alpha:]]*\s+([[:alpha:]]+\s+){0,5}(по|чрез|с)\s+(куриер|еконт|спиди|поща)[[:alpha:]]*'
      || '|(пращам|изпращам|пратя|изпратя|получаваш|получавате)\s+([[:alpha:]]+\s+){0,3}(по|чрез|с)\s+(куриер|еконт|спиди|поща)[[:alpha:]]*'
      || '|western\s*union|уестърн\s*юниън|moneygram)')), 80)
$$;

-- office@topimoti.bg не е пощата на собственик
create or replace function private.smells_of_agency_mail(p text) returns boolean
language sql immutable set search_path = '' as $$
  select lower(coalesce(p, '')) ~ '(\mimot|(?<!\mt)imoti([^a-z]|$)|nedvi[zj]|broker|agenci|real-?estate|propert(y|ies)|\mestate)'
$$;

create or replace function private.bad_word(p text) returns text
language sql stable security definer set search_path = '' as $$
  select b.value from private.blocklist b where b.kind = 'word' and (b.until is null or b.until > now()) and position(lower(b.value) in private.plain(p)) > 0 limit 1
$$;

-- ───────────────────────── бабите съдят ─────────────────────────
-- Съмнителното. Само по себе си не доказва нищо: обявата свети, а домоуправителят получава писмо (private.doubt).
-- Включи ли „Първо питай“, собственикът отговаря веднъж „Жилището твое ли е?“ и пак свети.
create or replace function private.asks(f text[]) returns text[]
language sql immutable set search_path = '' as $$ select coalesce(array_agg(x), '{}') from unnest(f) x where x in ('broker_words', 'agency_name', 'agency_mail', 'many_flats') $$;

-- Връща какво не е наред и защо. Три вида: сигурното спира (private.stops), за съмнителното питаме веднъж (private.asks), останалото само се вижда.
-- p_new: снимките и броят жилища се гледат при качване и пускане, а не при всяка обиколка.
create or replace function private.judge(p_listing uuid, p_new boolean default true) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  l public.listings; r private.rules; p public.profiles; x private.person_rules; j jsonb := '{}'; v_us uuid[]; v_bit text; v_rate numeric; v_key text; v_addr text; v_flat text; v_n int; v_live int; v_sure boolean;
begin
  select * into l from public.listings where id = p_listing;
  if not found then return j; end if;
  select * into r from private.rules limit 1;
  select * into p from public.profiles where id = l.owner_id;
  select * into x from private.person_rules where user_id = l.owner_id;
  v_us := private.same_people(l.owner_id);

  v_bit := coalesce(private.fee_bit(l.title), private.fee_bit(l.about));
  if v_bit is not null then j := j || jsonb_build_object('fee_words', v_bit);
  else
    v_bit := coalesce(private.broker_bit(l.title), private.broker_bit(l.about));
    if v_bit is not null then j := j || jsonb_build_object('broker_words', v_bit); end if;
  end if;
  v_bit := private.bad_word(concat_ws(' ', l.title, l.about));
  if v_bit is not null then j := j || jsonb_build_object('bad_word', v_bit); end if;
  v_bit := coalesce(private.scam_bit(l.title), private.scam_bit(l.about));
  if v_bit is not null then j := j || jsonb_build_object('scam_words', v_bit); end if;
  if private.smells_of_hate(l.title) or private.smells_of_hate(l.about) then j := j || '{"hate_words": ""}'; end if;
  if private.smells_of_agency(p.name) then j := j || jsonb_build_object('agency_name', p.name); end if;
  if exists (select 1 from auth.users u where u.id = l.owner_id and private.smells_of_agency_mail(u.email)) then j := j || '{"agency_mail": ""}'; end if;

  select private.phone_key(c.phone) into v_key from public.cards c where c.user_id = l.owner_id;
  if private.phone_blocked(v_key, l.owner_id) then j := j || '{"banned_phone": ""}'; end if;

  if p_new and exists (
    select 1 from public.listing_photos a
    join public.listing_photos b on b.owner_id <> all (v_us) and b.dhash is not null and b.created_at < a.created_at
    join public.listings lb on lb.id = b.listing_id and lb.review <> 'blocked'
    where a.listing_id = p_listing and a.dhash is not null
      and bit_count(a.dhash::bit(64)) between 10 and 54
      and bit_count((a.dhash # b.dhash)::bit(64)) <= 5
  ) then j := j || '{"photo_twin": ""}'; end if;

  if private.text_key(l.about) is not null and exists (
    select 1 from public.listings o where private.text_key(o.about) = private.text_key(l.about) and o.published_at is not null
      and o.id <> l.id and o.owner_id <> all (v_us) and o.review <> 'blocked' and o.published_at < coalesce(l.published_at, now())
  ) then j := j || '{"copy_text": ""}'; end if;

  -- Колко светят сега и колко различни жилища има за последната година, с всички профили на същия телефон.
  -- Първо само питаме. Над горната граница чакаме двама наематели да кажат, че са го срещнали и е собственикът.
  select private.addr_key(a.address) into v_addr from public.listing_places a where a.listing_id = l.id;
  if p_new then
    v_flat := coalesce(v_addr, concat_ws('/', l.city, l.district, l.kind, l.area, l.floor));
    select count(distinct f.flat) into v_n from (
      select coalesce(private.addr_key(a.address), concat_ws('/', o.city, o.district, o.kind, o.area, o.floor)) as flat
      from public.listings o left join public.listing_places a on a.listing_id = o.id
      where o.owner_id = any (v_us) and o.id <> l.id and o.published_at > now() - interval '1 year') f
    where f.flat <> v_flat;
    select count(*) into v_live from public.listings o where o.owner_id = any (v_us) and o.status = 'active' and o.id <> l.id;
    v_sure := p.owner_checked_at is not null or p.met_owner >= 2;
    if v_live >= coalesce(x.max_live, case when v_sure then 100000 else r.top_live end) or v_n >= coalesce(x.max_year, case when v_sure then 100000 else r.top_year end) then
      j := j || jsonb_build_object('too_many_flats', greatest(v_live, v_n)::text);
    elsif not v_sure and ((x.max_live is null and v_live >= r.max_live) or (x.max_year is null and v_n >= r.max_year)) then
      j := j || jsonb_build_object('many_flats', greatest(v_live, v_n)::text);
    end if;
  end if;

  -- надолу са предупреждения, които хората виждат в самата обява
  if v_addr is not null and exists (
    select 1 from public.listing_places a join public.listings o on o.id = a.listing_id
    where private.addr_key(a.address) = v_addr and o.city = l.city and o.id <> l.id and o.owner_id <> all (v_us) and o.status = 'active' and o.review = 'ok'
  ) then j := j || '{"same_address": ""}'; end if;
  select c.eur_m2 into v_rate from public.city_rates c where c.city = l.city;
  if v_rate is not null and l.kind <> 'room' and l.price::numeric / l.area < v_rate * r.cheap then j := j || jsonb_build_object('too_cheap', round(v_rate * l.area)::text); end if;
  -- върнал я е собственикът, а човек още не я е погледнал: един месец наемателите виждат, че е имало сигнали
  if exists (select 1 from private.log g where g.what = 'second_chance' and g.at > now() - interval '30 days' and (g.listing_id = l.id or (g.listing_id is null and g.user_id = l.owner_id))) then j := j || '{"reported": ""}'; end if;

  -- „мое е“ важи за въпроса, а не за чуждите снимки и поискания комисион
  return j - coalesce((select array_agg(c.flag) from private.cleared c where c.listing_id = p_listing and (not c.by_owner or c.flag = any (private.asks(array[c.flag])))), '{}');
end $$;

create or replace function private.inspect(p_listing uuid) returns text[]
language sql stable security definer set search_path = '' as $$ select coalesce(array_agg(k), '{}') from jsonb_object_keys(private.judge(p_listing)) k $$;

create or replace function private.ask_first() returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce((select r.ask from private.rules r limit 1), false) $$;

-- Сигурното: собственикът го поправя и обявата светва. Повторена снимка сама по себе си носи само предупреждение,
-- но заедно с необичайно ниска цена е почеркът на измамата и не минава.
create or replace function private.stops(f text[]) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(x), '{}') from unnest(f) x
  where x not in ('too_cheap', 'same_address', 'copy_text', 'reported') and not x = any (private.asks(array[x]))
    and (x <> 'photo_twin' or 'too_cheap' = any (f) or private.ask_first())
$$;

-- човекът е погледнал и е казал „наред е“. Предупрежденията за цена и адрес остават, защото пазят наемателя.
create or replace function private.clear_flags(p_listing uuid) returns void
language sql security definer set search_path = '' as $$
  insert into private.cleared (listing_id, flag)
  select p_listing, k from unnest(private.inspect(p_listing)) k
  where k not in ('too_cheap', 'same_address', 'copy_text') or not (select auto from private.rules limit 1)
  on conflict (listing_id, flag) do update set by_owner = false, at = now()
$$;

create or replace function private.write_log(p_what text, p_user uuid, p_listing uuid default null, p_note text default null, p_auto boolean default true) returns void
language sql security definer set search_path = '' as $$
  insert into private.log (auto, by_id, what, user_id, listing_id, note)
  select p_auto, case when not p_auto then auth.uid() end, p_what, p_user, p_listing, left(p_note, 600)
  -- десет натискания на „Публикувай“ с една и съща грешка са един ред в дневника
  where p_what not in ('refused', 'ring_refused') or not exists (select 1 from private.log g where g.undone_at is null and g.what = p_what and g.user_id is not distinct from p_user and g.listing_id is not distinct from p_listing and g.note is not distinct from left(p_note, 600) and g.auto = p_auto and g.at > now() - interval '1 hour')
$$;

-- ───────────────────────── съмнението: обявата свети, а домоуправителят получава писмо ─────────────────────────
create or replace function private.alert(p_kind text, p_listing uuid, p_body text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notices (user_id, kind, listing_id, body)
  select a.user_id, p_kind, p_listing, left(p_body, 300) from public.admins a where (select r.alert from private.rules r limit 1)
$$;

-- p_why: каквото е намерила проверката. Една и съща причина за една и съща обява идва само веднъж,
-- а името, имейлът и броят обяви са за човека и не се повтарят за всяка негова обява.
create or replace function private.doubt(p_listing uuid, p_why jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.listings; j jsonb; v_note text; g private.log;
begin
  select * into l from public.listings where id = p_listing;
  if not found or exists (select 1 from public.admins a where a.user_id = l.owner_id) then return; end if;
  j := p_why;
  -- първо е поискал комисион или пари преди оглед, а после е махнал думата
  select * into g from private.log x where x.listing_id = p_listing and x.auto and x.undone_at is null and x.what in ('refused', 'paused') and x.note ~ '(fee|scam)_words' order by x.id desc limit 1;
  if found then j := j || jsonb_build_object('before', coalesce(substring(g.note from '(?:fee|scam)_words: ([^,]+)'), '')); end if;
  select string_agg(e.key || case when e.value <> '' then ': ' || e.value else '' end, ', ' order by e.key = 'too_cheap', e.key) into v_note from jsonb_each_text(j) e
  where e.key in ('broker_words', 'agency_name', 'agency_mail', 'many_flats', 'photo_twin', 'copy_text', 'same_address', 'too_cheap', 'before', 'met_broker')
    and not exists (select 1 from private.log x where x.what = 'doubt' and x.note ~ ('(^|, )' || e.key || '(:|,|$)')
      and (x.listing_id = p_listing or (e.key in ('agency_name', 'agency_mail', 'many_flats') and x.user_id = l.owner_id and x.at > now() - interval '30 days')))
    -- казал ли е домоуправителят „наред е“ за този човек, не го питаме пак
    and not exists (select 1 from private.cleared c join public.listings o on o.id = c.listing_id where c.flag = e.key and not c.by_owner
      and (c.listing_id = p_listing or (e.key in ('agency_name', 'agency_mail', 'many_flats') and o.owner_id = l.owner_id)));
  if v_note is null then return; end if;
  perform private.write_log('doubt', l.owner_id, p_listing, v_note);
  perform private.alert('doubt', p_listing, v_note);
end $$;

-- ───────────────────────── пускане: веднага, или веднага с какво да се поправи ─────────────────────────
drop function if exists public.publish_listing(uuid);
create or replace function public.publish_listing(p_id uuid, p_mine boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); l public.listings; r private.rules; j jsonb; f text[]; s text[]; q text[]; v_review text; v_us uuid[]; v_addr text; v_clean boolean := false;
begin
  select * into r from private.rules limit 1;
  if not r.open_publish and not private.is_admin() then raise exception 'closed' using errcode = 'P0001'; end if;
  select * into l from public.listings where id = p_id and owner_id = v_me for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if l.review = 'blocked' then raise exception 'blocked' using errcode = 'P0001'; end if;
  if (select count(*) from public.listing_photos x where x.listing_id = p_id) < 3 then raise exception 'need_photos' using errcode = 'P0001'; end if;
  -- телефонът излиза от текста сам, вместо да връщаме човека
  if private.has_phone(l.title) or private.has_phone(l.about) then
    update public.listings set title = left(private.no_contacts(title), 70), about = private.no_contacts(about) where id = p_id returning * into l;
    if private.has_phone(l.title) or private.has_phone(l.about) then raise exception 'phone_in_text' using errcode = 'P0001'; end if;
    v_clean := true;
  end if;
  v_us := private.same_people(v_me);

  j := private.judge(p_id);
  select coalesce(array_agg(k), '{}') into f from jsonb_object_keys(j) k;
  s := private.stops(f); q := private.asks(f);
  if r.auto and cardinality(s) > 0 then
    -- не светва, но никой не чака човек: собственикът вижда какво да поправи и пуска пак
    update public.listings set status = case when status = 'active' then 'paused' else status end, review = 'ok', flags = s, updated_at = now() where id = p_id;
    perform private.write_log('refused', v_me, p_id, (select string_agg(e.key || case when e.value <> '' then ': ' || e.value else '' end, ', ') from jsonb_each_text(j) e where e.key = any (s)));
    return jsonb_build_object('status', 'draft', 'review', 'fix', 'flags', to_jsonb(s), 'why', j, 'code', l.code, 'cleaned', v_clean);
  end if;
  if r.auto and cardinality(q) > 0 then
    if r.ask and not p_mine then
      update public.listings set flags = q where id = p_id and status <> 'active';
      return jsonb_build_object('status', l.status, 'review', 'ask', 'flags', to_jsonb(q), 'why', j, 'code', l.code, 'cleaned', v_clean);
    end if;
    if p_mine then
      insert into private.cleared (listing_id, flag, by_owner) select p_id, k, true from unnest(q) k on conflict do nothing;
      perform private.write_log('sworn', v_me, p_id, (select string_agg(e.key || case when e.value <> '' then ': ' || e.value else '' end, ', ') from jsonb_each_text(j) e where e.key = any (q)));
    end if;
    -- в самата обява не пишем, че ни съмнява: това го вижда само домоуправителят
    select coalesce(array_agg(k), '{}') into f from unnest(f) k where not k = any (q);
  end if;
  v_review := case when not r.auto and cardinality(f) > 0 then 'hold' else 'ok' end;
  update public.listings set status = 'active', review = v_review, flags = f, confirmed_at = now(), updated_at = now(), published_at = coalesce(published_at, now()) where id = p_id;
  update public.notices set read_at = now() where user_id = v_me and listing_id = p_id and kind = 'held' and read_at is null;
  if 'same_address' = any (f) then
    select private.addr_key(a.address) into v_addr from public.listing_places a where a.listing_id = p_id;
    update public.listings o set flags = array_append(o.flags, 'same_address') from public.listing_places a
    where a.listing_id = o.id and private.addr_key(a.address) = v_addr and o.city = l.city and o.id <> p_id and o.status = 'active' and o.review = 'ok' and not ('same_address' = any (o.flags));
  end if;
  if r.auto then perform private.doubt(p_id, j); end if;
  return jsonb_build_object('status', 'active', 'review', v_review, 'flags', to_jsonb(f), 'why', j, 'code', l.code, 'cleaned', v_clean);
end $$;

create or replace function private.on_listing_edit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r private.rules; f text; v_rate numeric; v_text boolean := new.title is distinct from old.title or new.about is distinct from old.about; v_what text;
begin
  new.updated_at := now();
  -- поправи ли я домоуправителят, собственикът научава и какво е пипнато
  if auth.uid() is distinct from new.owner_id and private.is_admin() then
    select string_agg(n.key, ', ' order by n.key) into v_what from jsonb_each(to_jsonb(new)) n join jsonb_each(to_jsonb(old)) o on o.key = n.key
    where n.value is distinct from o.value and n.key in ('kind','city','district','title','about','area','floor','floors','build','price','deposit','fee','bills_summer','bills_winter','heating','furnished','perks','pets','smoking','students','registration','max_people','min_months','free_from','energy_class','energy_kwh');
    if v_what is not null then
      perform private.write_log('edited', new.owner_id, new.id, v_what, false);
      perform private.notify(new.owner_id, 'edited', new.id, null, v_what);
    end if;
    return new;
  end if;
  -- каквото човек е разрешил за стария текст, не важи за новия. Отговорът „мое е“ остава.
  if v_text then delete from private.cleared c where c.listing_id = new.id and not c.by_owner and c.flag in ('fee_words', 'broker_words', 'scam_words', 'hate_words', 'bad_word', 'copy_text'); end if;
  if new.status = 'active' then
    if v_text and (private.has_phone(new.title) or private.has_phone(new.about)) then
      new.title := left(private.no_contacts(new.title), 70); new.about := private.no_contacts(new.about);
      if private.has_phone(new.title) or private.has_phone(new.about) then raise exception 'phone_in_text' using errcode = 'P0001'; end if;
    end if;
    select * into r from private.rules limit 1;
    if new.review = 'ok' and v_text then
      -- сигурното гаси веднага. Съмнителната дума я намира обиколката.
      f := case when private.scam_bit(new.title) is not null or private.scam_bit(new.about) is not null then 'scam_words'
                when private.fee_bit(new.title) is not null or private.fee_bit(new.about) is not null then 'fee_words'
                when private.bad_word(concat_ws(' ', new.title, new.about)) is not null then 'bad_word'
                when private.smells_of_hate(new.title) or private.smells_of_hate(new.about) then 'hate_words'
                when not r.auto and (private.smells_of_broker(new.title) or private.smells_of_broker(new.about)) then 'broker_words' end;
      if f is not null and r.auto then
        new.status := 'paused'; new.flags := array[f];
        perform private.notify(new.owner_id, 'held', new.id, null, f);
        perform private.write_log('paused', new.owner_id, new.id, f);
      elsif f is not null then
        new.review := 'hold'; new.flags := array_append(new.flags, f);
      end if;
    end if;
    if r.auto and new.status = 'active' and (new.price <> old.price or new.area <> old.area or new.city <> old.city) then
      select c.eur_m2 into v_rate from public.city_rates c where c.city = new.city;
      new.flags := array_remove(new.flags, 'too_cheap');
      if v_rate is not null and new.kind <> 'room' and new.price::numeric / new.area < v_rate * r.cheap then new.flags := array_append(new.flags, 'too_cheap'); end if;
    end if;
  end if;
  return new;
end $$;

create or replace function private.on_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; j jsonb;
begin
  select l.owner_id into v_owner from public.listings l where l.id = new.listing_id and l.status = 'active' and l.review = 'ok';
  if v_owner is null then return null; end if;
  j := private.judge(new.listing_id);
  if not j ? 'photo_twin' then return null; end if;
  if (select auto from private.rules limit 1) and not 'photo_twin' = any (private.stops(array(select jsonb_object_keys(j)))) then
    update public.listings set flags = array(select distinct unnest(flags || 'photo_twin'::text)) where id = new.listing_id;
    perform private.doubt(new.listing_id, j);
  elsif (select auto from private.rules limit 1) then
    update public.listings set status = 'paused', flags = array['photo_twin'] where id = new.listing_id;
    perform private.notify(v_owner, 'held', new.listing_id, null, 'photo_twin');
    perform private.write_log('paused', v_owner, new.listing_id, 'photo_twin');
  else
    update public.listings set review = 'hold', flags = array_append(flags, 'photo_twin') where id = new.listing_id;
  end if;
  return null;
end $$;

-- ───────────────────────── сигналите се броят сами ─────────────────────────
create or replace function private.auto_ban(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.admins where user_id = p_user) then return; end if;
  update public.profiles set banned_at = now(), ban_note = left(p_reason, 600) where id = p_user and banned_at is null;
  if not found then return; end if;
  update public.listings set review = 'blocked', review_note = left(p_reason, 600) where owner_id = p_user and status in ('active', 'paused') and review <> 'blocked';
  perform private.write_log('banned', p_user, null, p_reason);
  perform private.notify(p_user, 'banned', null, null, p_reason);
  perform private.alert('doubt_man', null, (select p.id || ';' || p.name || ';banned: ' || p_reason from public.profiles p where p.id = p_user));
end $$;

create or replace function private.auto_stop(p_listing uuid, p_code text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; r record;
begin
  update public.listings set review = 'blocked', review_note = left(p_reason, 600), flags = array(select distinct unnest(flags || 'reported'::text)) where id = p_listing and review = 'ok' returning owner_id into v_owner;
  if v_owner is null then return; end if;
  for r in update public.reports set status = 'done' where listing_id = p_listing and status = 'new' returning reporter_id loop perform private.notify(r.reporter_id, 'report_yes', p_listing); end loop;
  insert into private.log (what, user_id, listing_id, code, note) values ('stopped', v_owner, p_listing, p_code, left(p_reason, 600));
  perform private.notify(v_owner, 'review_no', p_listing, null, p_reason);
  -- домоуправителят научава, че е спряна, а не и че е съмнителна
  delete from public.notices n using public.admins a where n.user_id = a.user_id and n.listing_id = p_listing and n.kind in ('doubt', 'report') and n.mailed_at is null;
  perform private.alert('auto_stop', p_listing, p_reason);
  -- изтрита и пусната наново обява не помага: втората спряна спира и профила
  if (select count(*) from private.log g where g.user_id = any (private.same_people(v_owner)) and g.what = 'stopped' and g.auto and g.undone_at is null and g.at > now() - interval '1 year') >= 2 then
    perform private.auto_ban(v_owner, 'Две твои обяви са спрени заради сигнали от различни хора.');
  end if;
end $$;

create or replace function private.weigh_reports(p_listing uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_n int; v_why text; v_text text; r private.rules; l public.listings; q record;
begin
  select * into l from public.listings where id = p_listing;
  if not found or l.status <> 'active' or l.review <> 'ok' then return; end if;
  select * into r from private.rules limit 1;
  -- Двама с един телефон са един глас. Пресен профил тежи след два дни, освен ако собственикът му е отворил.
  -- Който за месец вече е спомогнал да паднат три обяви, не брои: иначе трима зложелатели угасят целия сайт.
  select count(distinct coalesce(private.phone_key(c.phone), x.reporter_id::text)), mode() within group (order by x.reason) into v_n, v_why
  from public.reports x join public.profiles p on p.id = x.reporter_id left join public.cards c on c.user_id = x.reporter_id
  where x.listing_id = p_listing and x.status = 'new' and p.banned_at is null
    and (p.created_at < now() - interval '2 days' or exists (select 1 from public.rings g where g.listing_id = p_listing and g.tenant_id = x.reporter_id and g.answered_at is not null and g.status in ('open', 'closed')))
    and (select count(distinct y.listing_id) from public.reports y join private.log g on g.listing_id = y.listing_id and g.auto and g.what in ('stopped', 'paused') and g.at >= y.created_at and g.at > now() - interval '30 days'
      where y.reporter_id = x.reporter_id and y.listing_id <> p_listing and y.status = 'done') < 3;
  if v_n < r.stop_reports then return; end if;
  if not r.auto then
    update public.listings set review = 'hold', flags = array(select distinct unnest(flags || 'reported'::text)) where id = p_listing;
  elsif v_why in ('rented', 'price') then
    -- отдадена или с друга цена: заспива, а собственикът я поправя и я буди сам
    update public.listings set status = 'paused', flags = array['said_' || v_why] where id = p_listing;
    for q in update public.reports set status = 'done' where listing_id = p_listing and status = 'new' returning reporter_id loop perform private.notify(q.reporter_id, 'report_yes', p_listing); end loop;
    perform private.notify(l.owner_id, 'held', p_listing, null, 'said_' || v_why);
    perform private.write_log('paused', l.owner_id, p_listing, 'said_' || v_why);
  else
    v_text := v_n || ' различни хора сигнализираха. Най-честата причина: ' || case v_why when 'broker' then 'обявата е от посредник.' when 'fake' then 'жилището не е истинско.' when 'scam' then 'искат се пари преди оглед.' else 'обявата не спазва правилата.' end;
    perform private.auto_stop(p_listing, v_why, v_text);
    -- иска ли пари преди оглед за едно жилище, и другите му угасват
    if v_why = 'scam' then
      for q in select o.id from public.listings o where o.owner_id = any (private.same_people(l.owner_id)) and o.id <> p_listing and o.status = 'active' and o.review = 'ok' loop perform private.auto_stop(q.id, 'scam', v_text); end loop;
    end if;
  end if;
end $$;

create or replace function public.report_listing(p_listing uuid, p_reason text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); v_owner uuid;
begin
  select owner_id into v_owner from public.listings where id = p_listing;
  if not found or v_owner = v_me then raise exception 'not_found' using errcode = 'P0001'; end if;
  if (select count(*) from public.reports x where x.reporter_id = v_me and x.created_at > now() - interval '1 day') >= 10 then raise exception 'rate' using errcode = 'P0001'; end if;
  -- Един и същи човек не може да гаси една и съща обява всеки ден: думата му пак тежи след месец или ако междувременно са му поискали пари
  insert into public.reports as r (listing_id, reporter_id, reason, note) values (p_listing, v_me, p_reason, nullif(btrim(left(p_note, 500)), ''))
  on conflict (listing_id, reporter_id) do update set reason = excluded.reason, note = excluded.note, status = 'new', created_at = now()
    where r.status = 'new' or r.created_at < now() - interval '30 days' or (excluded.reason = 'scam' and r.reason <> 'scam');
  if not found then raise exception 'already_reported' using errcode = 'P0001'; end if;
  perform private.weigh_reports(p_listing);
end $$;

-- ───────────────────────── гласовете за брокер ─────────────────────────
create or replace function private.weigh_votes(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_since timestamptz; v_us uuid[] := private.same_people(p_user); v_bad int; v_good int; r private.rules;
begin
  select * into r from private.rules limit 1;
  v_since := greatest(now() - interval '1 year', coalesce((select x.second_chance_at from private.person_rules x where x.user_id = p_user), '-infinity'));
  select count(distinct t.who) filter (where t.says = 'broker'), count(distinct t.who) filter (where t.says = 'owner' and t.about_id = p_user) into v_bad, v_good from (
    select v.says, v.about_id, coalesce(private.phone_key(c.phone), v.voter_id::text) as who
    from public.votes v join public.profiles p on p.id = v.voter_id left join public.cards c on c.user_id = v.voter_id
    where v.about_id = any (v_us) and v.voter_id <> all (v_us) and p.banned_at is null and v.created_at > v_since
      -- който за месец вече е свалил трима, не брои
      and (v.says <> 'broker' or (select count(distinct w.about_id) from public.votes w join private.log g on g.user_id = w.about_id and g.auto and g.what = 'banned' and g.at >= w.created_at and g.at > now() - interval '30 days' where w.voter_id = v.voter_id and w.says = 'broker' and w.about_id <> all (v_us)) < 3)
      -- похвала брои само от човек, който наистина търси: не е от вчера и е звънял и другаде
      and (v.says <> 'owner' or (p.created_at < v.created_at - interval '3 days' and (select count(distinct g.owner_id) from public.rings g where g.tenant_id = v.voter_id) >= 2))) t;
  update public.profiles set met_owner = v_good where id = p_user and met_owner <> v_good;
  if r.auto and v_bad >= r.stop_votes and v_bad >= v_good then
    perform private.auto_ban(p_user, v_bad || ' души, с които имаш разговор в сайта, казаха, че работиш като посредник. Тук се срещат само собственици и наематели.');
  end if;
end $$;

create or replace function public.vote(p_ring uuid, p_says text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); r public.rings; v_about uuid;
begin
  select * into r from public.rings where id = p_ring and v_me in (tenant_id, owner_id) for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if v_me = r.tenant_id then
    if p_says not in ('owner', 'broker', 'nobody') then raise exception 'bad_vote' using errcode = 'P0001'; end if;
    if r.answered_at is null or r.status not in ('open', 'closed') then raise exception 'not_open' using errcode = 'P0001'; end if;
    v_about := r.owner_id;
  else
    if p_says <> 'broker' then raise exception 'bad_vote' using errcode = 'P0001'; end if;
    v_about := r.tenant_id;
  end if;
  insert into public.votes (ring_id, voter_id, about_id, says) values (p_ring, v_me, v_about, p_says)
  on conflict (ring_id, voter_id) do update set says = excluded.says, created_at = now();
  if p_says = 'broker' and v_me = r.tenant_id then
    perform private.doubt(r.listing_id, '{"met_broker": ""}');
  elsif p_says = 'broker' and not exists (select 1 from private.log g where g.what = 'doubt' and g.user_id = v_about and g.note = 'rang_broker' and g.at > now() - interval '30 days') then
    perform private.write_log('doubt', v_about, r.listing_id, 'rang_broker');
    perform private.alert('doubt_man', null, (select p.id || ';' || p.name || ';rang_broker' from public.profiles p where p.id = v_about));
  end if;
  update public.notices set read_at = now() where user_id = v_me and ring_id = p_ring and kind = 'how_was' and read_at is null;
  if v_me = r.owner_id then
    -- на брокер не се отваря: звънецът му се прибира веднага
    update public.slots set ring_id = null where ring_id = p_ring and starts_at > now();
    update public.rings set status = case when status = 'open' then 'closed' else 'declined' end, answered_at = coalesce(answered_at, now()), last_at = now() where id = p_ring and status in ('ringing', 'open', 'expired');
    if r.status = 'ringing' then perform private.notify(r.tenant_id, 'declined', r.listing_id, p_ring); end if;
  end if;
  perform private.weigh_votes(v_about);
end $$;

-- ───────────────────────── втори шанс, без да чака човек ─────────────────────────
create or replace function public.second_chance(p_listing uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); p public.profiles; l public.listings; g private.log;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select * into p from public.profiles where id = v_me for update;
  if p_listing is null then
    if p.banned_at is null then raise exception 'not_found' using errcode = 'P0001'; end if;
    select * into g from private.log x where x.user_id = v_me and x.what = 'banned' order by x.id desc limit 1;
    -- каквото е решил човек, го връща човек
    if g.id is null or not g.auto then raise exception 'ask_human' using errcode = 'P0001'; end if;
    if exists (select 1 from private.person_rules x where x.user_id = v_me and x.second_chance_at is not null) then raise exception 'no_chance' using errcode = 'P0001'; end if;
    insert into private.person_rules (user_id, second_chance_at) values (v_me, now()) on conflict (user_id) do update set second_chance_at = now();
    update public.profiles set banned_at = null, ban_note = null where id = v_me;
    update public.listings set review = 'ok', review_note = null, flags = '{}' where owner_id = v_me and review = 'blocked' and review_note = p.ban_note;
    update private.log set undone_at = now() where id = g.id;
    perform private.write_log('second_chance', v_me, null, p.ban_note);
    update public.listings set flags = private.inspect(id) where owner_id = v_me and status = 'active' and review = 'ok';
  else
    if p.banned_at is not null then raise exception 'banned' using errcode = 'P0001'; end if;
    select * into l from public.listings where id = p_listing and owner_id = v_me and review = 'blocked' for update;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    select * into g from private.log x where x.listing_id = p_listing and x.what = 'stopped' order by x.id desc limit 1;
    -- трима казват, че искат пари преди оглед: такава обява я връща само човек
    if g.id is null or not g.auto or g.code = 'scam' then raise exception 'ask_human' using errcode = 'P0001'; end if;
    if exists (select 1 from private.log x where x.listing_id = p_listing and x.what = 'second_chance') then raise exception 'no_chance' using errcode = 'P0001'; end if;
    update public.listings set review = 'ok', review_note = null, flags = '{}', confirmed_at = now() where id = p_listing;
    update private.log set undone_at = now() where id = g.id;
    perform private.write_log('second_chance', v_me, p_listing, l.review_note);
    update public.listings set flags = private.inspect(p_listing) where id = p_listing;
  end if;
end $$;

-- може ли сам да си върне обявата или профила
create or replace function public.can_retry(p_listing uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_listing is null then
      exists (select 1 from public.profiles p where p.id = auth.uid() and p.banned_at is not null)
      and coalesce((select x.auto from private.log x where x.user_id = auth.uid() and x.what = 'banned' order by x.id desc limit 1), false)
      and not exists (select 1 from private.person_rules x where x.user_id = auth.uid() and x.second_chance_at is not null)
    else
      exists (select 1 from public.listings l where l.id = p_listing and l.owner_id = auth.uid() and l.review = 'blocked')
      and coalesce((select x.auto and x.code is distinct from 'scam' from private.log x where x.listing_id = p_listing and x.what = 'stopped' order by x.id desc limit 1), false)
      and not exists (select 1 from private.log x where x.listing_id = p_listing and x.what = 'second_chance')
    end
$$;

-- Спреният вижда защо е спрян и може ли да се върне сам. null: не е спрян.
create or replace function public.my_ban() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('at', p.banned_at, 'note', p.ban_note, 'retry', public.can_retry()) from public.profiles p where p.id = auth.uid() and p.banned_at is not null
$$;

-- спрян профил не се връща с нов: пазим само отпечатък от телефона, една година
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
declare v uuid := auth.uid(); v_key text;
begin
  if v is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if exists (select 1 from public.profiles p where p.id = v and p.banned_at is not null) then
    select private.phone_key(c.phone) into v_key from public.cards c where c.user_id = v;
    if v_key is not null then
      insert into private.blocklist (kind, value, note, until) values ('phone_hash', private.print(v_key), 'изтрит спрян профил', now() + interval '1 year')
      on conflict (kind, value) do update set until = excluded.until;
    end if;
  end if;
  delete from auth.users where id = v;
end $$;

-- ───────────────────────── звънецът не пуска брокери ─────────────────────────
create or replace function public.ring_listing(p_listing uuid, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.me(); l public.listings; c public.cards; v_id uuid; v_name text;
begin
  if not (select open_ring from private.rules limit 1) then raise exception 'closed' using errcode = 'P0001'; end if;
  select * into l from public.listings where id = p_listing and status = 'active' and review = 'ok' and confirmed_at > now() - interval '21 days';
  if not found or private.is_banned(l.owner_id) then raise exception 'not_available' using errcode = 'P0001'; end if;
  if l.owner_id = v_me then raise exception 'own_listing' using errcode = 'P0001'; end if;
  select * into c from public.cards where user_id = v_me;
  if not found or c.work is null or c.people is null then raise exception 'need_card' using errcode = 'P0001'; end if;
  if private.phone_blocked(private.phone_key(c.phone), v_me) then raise exception 'banned_phone' using errcode = 'P0001'; end if;
  select name into v_name from public.profiles where id = v_me;
  if private.rings_like_broker(p_note) or private.rings_like_broker(c.about) or private.smells_of_agency(v_name) then
    perform private.write_log('ring_refused', v_me, p_listing, left(coalesce(nullif(btrim(p_note), ''), c.about, v_name), 200));
    -- отказът се записва в дневника, затова се връща като отговор, а не като грешка
    return null;
  end if;
  if exists (select 1 from public.rings where listing_id = p_listing and tenant_id = v_me) then raise exception 'already_rang' using errcode = 'P0001'; end if;
  if (select count(*) from public.rings where tenant_id = v_me and created_at > now() - interval '24 hours') >= 20 then raise exception 'too_many_rings' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_listing::text, 0));
  if (select count(*) from public.rings where listing_id = p_listing and status = 'ringing') >= 10 then raise exception 'queue_full' using errcode = 'P0001'; end if;
  insert into public.rings (listing_id, tenant_id, owner_id, note, card)
  values (p_listing, v_me, l.owner_id, nullif(btrim(left(p_note, 500)), ''),
    jsonb_strip_nulls(jsonb_build_object('work', c.work, 'people', c.people, 'pets', c.pets, 'smoker', c.smoker, 'move_in', c.move_in, 'stay_months', c.stay_months, 'about', c.about)))
  returning id into v_id;
  update public.profiles set rings_got = rings_got + 1 where id = l.owner_id;
  perform private.notify(l.owner_id, 'ring', p_listing, v_id, v_name);
  return v_id;
end $$;

-- ───────────────────────── обиколката, на всеки час ─────────────────────────
create or replace function private.is_day() returns boolean
language sql stable set search_path = '' as $$ select extract(hour from now() at time zone 'Europe/Sofia') between 9 and 20 $$;

create or replace function private.patrol() returns void
language plpgsql security definer set search_path = '' as $$
declare r record; j jsonb; f text[]; s text[]; v_ask boolean := private.ask_first();
begin
  -- след огледа питаме кой го е посрещнал. Писмото идва през деня: след вечерен оглед, чак на сутринта.
  insert into public.notices (user_id, kind, listing_id, ring_id)
  select distinct on (g.id) g.tenant_id, 'how_was', s.listing_id, g.id from public.slots s join public.rings g on g.id = s.ring_id
  where s.starts_at between now() - interval '2 days' and now() - interval '3 hours' and g.status in ('open', 'closed')
    and private.is_day()
    and not exists (select 1 from public.votes v where v.ring_id = g.id and v.voter_id = g.tenant_id)
    and not exists (select 1 from public.notices n where n.ring_id = g.id and n.kind = 'how_was');
  if not (select auto from private.rules limit 1) then return; end if;
  for r in select distinct x.listing_id from public.reports x where x.status = 'new' loop perform private.weigh_reports(r.listing_id); end loop;
  -- каквото е станало ясно след пускането: сменено име, спрян телефон, нова дума в текста
  for r in select l.id, l.owner_id, l.flags from public.listings l where l.status = 'active' and l.review = 'ok' loop
    j := private.judge(r.id, false);
    select coalesce(array_agg(k order by k), '{}') into f from jsonb_object_keys(j) k;
    s := private.stops(f) || case when v_ask then private.asks(f) else '{}' end;
    if cardinality(s) > 0 then
      update public.listings set status = 'paused', flags = s where id = r.id;
      perform private.notify(r.owner_id, 'held', r.id, null, array_to_string(s, ','));
      perform private.write_log('paused', r.owner_id, r.id, array_to_string(s, ', '));
    else
      -- снимките не ги сравняваме всеки час, затова предупреждението за тях остава, докато домоуправителят не каже друго
      select coalesce(array_agg(distinct k order by k), '{}') into s from (
        select k from unnest(f) k where not k = any (private.asks(array[k]))
        union all select 'photo_twin' where 'photo_twin' = any (r.flags) and not exists (select 1 from private.cleared c where c.listing_id = r.id and c.flag = 'photo_twin' and not c.by_owner)) x;
      if s <> (select coalesce(array_agg(k order by k), '{}') from unnest(r.flags) k) then update public.listings set flags = s where id = r.id; end if;
      perform private.doubt(r.id, j);
    end if;
  end loop;
end $$;
select cron.schedule('vhod-b-obikolka', '37 * * * *', 'select private.patrol()');

-- ───────────────────────── писмата до домоуправителя ─────────────────────────
-- Веднага стигат съмненията за злоупотреба, писмата, за които законът дава срок (незаконно съдържание и лични данни),
-- и вестта от Портиера, че сайтът е счупен. Останалото стои в пулта и в седмичния отчет.
create or replace function private.on_admin_work() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_now boolean := (select mail = 'now' from private.rules limit 1);
begin
  if tg_table_name = 'letters' then
    -- Портиерът пише всяка сутрин, докато нещо е счупено: в кутията стои само последното му писмо
    if new.email = 'domofon@kvartiribezposrednik.com' then update public.letters set done_at = now() where email = new.email and topic = new.topic and done_at is null and id <> new.id; end if;
    if v_now or new.topic in ('illegal', 'data') or new.email = 'domofon@kvartiribezposrednik.com' then perform private.tell_admins('letter', null, coalesce(new.name || ': ', '') || new.body); end if;
  elsif tg_table_name = 'reports' then
    -- „вече е отдадена“ и „цената е друга“ не са злоупотреба, те се броят сами
    if v_now or (new.reason not in ('rented', 'price') and (select r.alert from private.rules r limit 1)) then perform private.tell_admins('report', new.listing_id, new.reason || coalesce(': ' || new.note, '')); end if;
  elsif v_now and tg_table_name = 'proofs' then perform private.tell_admins('proof', new.listing_id, null);
  end if;
  return null;
end $$;

create or replace function public.write_letter(p_topic text, p_name text, p_email text, p_body text, p_page text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_heads jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}');
  -- cf-connecting-ip идва от самата мрежа и не се подправя. x-forwarded-for е само за местна проба.
  v_ip text := coalesce(v_heads ->> 'cf-connecting-ip', split_part(v_heads ->> 'x-forwarded-for', ',', 1), '');
  v_who text := private.print(v_ip || current_date::text);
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

create or replace function private.digest(p_force boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v jsonb; w timestamptz := now() - interval '7 days';
begin
  if not p_force and (select mail <> 'week' from private.rules limit 1) then return; end if;
  v := jsonb_build_object(
    'people', (select count(*) from public.profiles where created_at > w), 'all', (select count(*) from public.profiles),
    'new', (select count(*) from public.listings where published_at > w), 'live', (select count(*) from public.listings where status = 'active' and review = 'ok' and confirmed_at > now() - interval '21 days'),
    'rings', (select count(*) from public.rings where created_at > w), 'open', (select count(*) from public.rings where answered_at > w and status in ('open', 'closed')),
    'seen', (select count(*) from public.slots where ring_id is not null and starts_at between w and now()), 'rented', (select count(*) from public.listings where status = 'rented' and updated_at > w),
    'refused', (select count(distinct listing_id) from private.log where what = 'refused' and at > w), 'stopped', (select count(*) from private.log where what in ('stopped', 'paused') and auto and at > w),
    'banned', (select count(*) from private.log where what = 'banned' and auto and at > w), 'letters', (select count(*) from public.letters where done_at is null));
  -- в тиха седмица не досаждаме
  if not p_force and (select sum(e.value::int) from jsonb_each_text(v - 'all' - 'live') e) = 0 then return; end if;
  insert into public.notices (user_id, kind, body) select a.user_id, 'digest', v::text from public.admins a;
end $$;
select cron.schedule('vhod-b-otchet', '10 6 * * 1', 'select private.digest()');

create or replace function private.mail_due(n public.notices) returns boolean
language sql stable security definer set search_path = '' as $$
  select n.mailed_at is null and n.read_at is null and n.mail_tries < 3 and n.kind <> 'left'
    -- който е на сайта, вижда известието веднага и писмо не му трябва: затова изчакваме малко
    and n.created_at > now() - interval '12 hours' and n.created_at <= now() - case n.kind when 'message' then interval '3 minutes' when 'held' then interval '15 minutes' else interval '20 seconds' end
    -- докато човекът поправя обявата си, не го гоним с писмо. Поправил ли я е, писмото отпада.
    and (n.kind <> 'held' or exists (select 1 from public.listings l where l.id = n.listing_id and l.flags <> '{}' and (l.status in ('paused', 'draft') or l.review = 'hold')))
    -- решенията за твоя обява или профил стигат винаги, останалото може да се спре
    and (n.kind in ('held', 'review_no', 'removed', 'banned', 'unbanned', 'digest', 'doubt', 'doubt_man', 'auto_stop', 'report', 'letter', 'proof', 'hold') or not exists (select 1 from public.quiet q where q.user_id = n.user_id and q.what in ('all', n.kind)))
    -- думите, с които са ти отворили, пътуват в самото „Отвориха ти“
    and not (n.kind = 'message' and exists (select 1 from public.notices o where o.ring_id = n.ring_id and o.user_id = n.user_id and o.kind = 'opened' and o.created_at = n.created_at))
    -- нова квартира: първата веднага, следващите най-много веднъж на час, всички в едно писмо
    and not (n.kind = 'match' and exists (select 1 from public.notices m where m.user_id = n.user_id and m.kind = 'match' and m.mailed_at > now() - interval '1 hour'))
$$;

-- Ключът от писмото: един домоуправител, една обява, трийсет дни. Отваря само решението за нея, без вход в пулта.
create or replace function private.desk_sign(p text) returns text
language sql stable security definer set search_path = '' as $$ select p || '.' || left(encode(sha256(convert_to('desk.' || p || '.' || k.key, 'UTF8')), 'hex'), 40) from private.mail_key k limit 1 $$;
create or replace function private.desk_token(p_admin uuid, p_listing uuid) returns text
language sql stable security definer set search_path = '' as $$ select private.desk_sign(p_admin || '.' || p_listing || '.' || to_char(now() + interval '30 days', 'YYYYMMDD')) $$;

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
    -- звънецът е пред новите квартири и пред съмненията, ако местата не стигат
    order by n.kind in ('match', 'doubt', 'report'), n.id limit private.mail_room() for update of n skip locked
  ), taken as (
    update public.notices n set mailed_at = now(), mail_tries = n.mail_tries + 1 from due where n.id = due.id
    returning n.id, n.user_id, n.kind, n.listing_id, n.ring_id, n.body, n.created_at
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id, 'to', u.email, 'kind', t.kind, 'body', t.body, 'ring', t.ring_id, 'who', w.name,
      'key', case when t.kind in ('doubt', 'auto_stop', 'report') and t.listing_id is not null then private.desk_token(t.user_id, t.listing_id) end,
      'stop', case when t.kind not in ('held', 'review_no', 'removed', 'banned', 'unbanned', 'digest', 'doubt', 'doubt_man', 'auto_stop', 'report', 'letter', 'proof', 'hold') then private.stop_token(t.user_id, case when t.kind = 'match' then 'match' else 'all' end) end,
      -- законът иска да кажем дали решението е взела програма
      'auto', case t.kind when 'banned' then (select g.auto from private.log g where g.user_id = t.user_id and g.what = 'banned' order by g.id desc limit 1)
        when 'review_no' then (select g.auto from private.log g where g.listing_id = t.listing_id and g.what = 'stopped' order by g.id desc limit 1) end,
      'note', case t.kind when 'ring' then r.note when 'doubt' then left(l.about, 400)
        when 'opened' then (select left(m.body, 600) from public.messages m where m.ring_id = t.ring_id and m.sender_id = r.owner_id and m.created_at = t.created_at limit 1)
        when 'message' then (select left(string_agg(m.body, E'\n' order by m.created_at), 600) from public.messages m where m.ring_id = t.ring_id and m.sender_id <> t.user_id and m.read_at is null) end,
      'card', case when t.kind = 'ring' then r.card end,
      'home', case when l.id is not null then jsonb_build_object('code', l.code, 'kind', l.kind, 'city', l.city, 'district', l.district, 'price', l.price, 'area', l.area) end
    ) order by t.id), '[]'::jsonb) into v
  from taken t
  join auth.users u on u.id = t.user_id and u.email_confirmed_at is not null
  join public.profiles p on p.id = t.user_id and (p.banned_at is null or t.kind = 'banned')
  left join public.rings r on r.id = t.ring_id
  left join public.listings l on l.id = t.listing_id
  left join public.profiles w on w.id = case when t.kind in ('doubt', 'auto_stop', 'report') then l.owner_id when r.owner_id = t.user_id then r.tenant_id else r.owner_id end;
  return a || v;
end $$;

-- ───────────────────────── супер админът ─────────────────────────
-- Който си е включил втора стъпка при вход, влиза в пулта само с нея.
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
    and (coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2' or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified'))
$$;

do $$ begin create policy "обява: редактира домоуправителят" on public.listings for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin())); exception when duplicate_object then null; end $$;
do $$ begin create policy "обява: трие домоуправителят" on public.listings for delete to authenticated using ((select private.is_admin())); exception when duplicate_object then null; end $$;
do $$ begin create policy "адрес: домоуправителят" on public.listing_places for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin())); exception when duplicate_object then null; end $$;
do $$ begin create policy "снимки: качва домоуправителят" on public.listing_photos for insert to authenticated with check ((select private.is_admin())); exception when duplicate_object then null; end $$;
do $$ begin create policy "снимки: реди домоуправителят" on public.listing_photos for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin())); exception when duplicate_object then null; end $$;
do $$ begin create policy "снимки: трие домоуправителят" on public.listing_photos for delete to authenticated using ((select private.is_admin())); exception when duplicate_object then null; end $$;
do $$ begin create policy "часове: реди домоуправителят" on public.slots for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin())); exception when duplicate_object then null; end $$;
do $$ begin create policy "photos: домоуправителят вижда" on storage.objects for select to authenticated using (bucket_id = 'photos' and (select private.is_admin())); exception when duplicate_object then null; end $$;
do $$ begin create policy "photos: домоуправителят трие" on storage.objects for delete to authenticated using (bucket_id = 'photos' and (select private.is_admin())); exception when duplicate_object then null; end $$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare w timestamptz := now() - interval '7 days';
begin
  perform private.need_admin();
  return jsonb_build_object(
    'people', (select count(*) from public.profiles),
    'people_week', (select count(*) from public.profiles where created_at > w),
    'live', (select count(*) from public.listings where status = 'active' and review = 'ok' and confirmed_at > now() - interval '21 days'),
    'live_week', (select count(*) from public.listings where published_at > w),
    'hold', (select count(*) from public.listings where status = 'active' and review = 'hold'),
    'rented', (select count(*) from public.listings where status = 'rented'),
    'rings_week', (select count(*) from public.rings where created_at > w),
    'opened_week', (select count(*) from public.rings where created_at > w and status = 'open'),
    'seen_week', (select count(*) from public.slots where ring_id is not null and starts_at between w and now()),
    'reports', (select count(*) from public.reports where status = 'new'),
    'proofs', (select count(*) from public.proofs where status = 'new'),
    'letters', (select count(*) from public.letters where done_at is null),
    'refused_week', (select count(distinct listing_id) from private.log where what = 'refused' and at > w),
    'stopped_week', (select count(*) from private.log where auto and what in ('stopped', 'paused', 'banned') and at > w),
    'banned', (select count(*) from public.profiles where banned_at is not null),
    'days', (select jsonb_agg(jsonb_build_object('d', d::date,
        'people', (select count(*) from public.profiles p where p.created_at >= d and p.created_at < d + interval '1 day'),
        'listings', (select count(*) from public.listings l where l.published_at >= d and l.published_at < d + interval '1 day'),
        'rings', (select count(*) from public.rings g where g.created_at >= d and g.created_at < d + interval '1 day')) order by d)
      from generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') d));
end $$;

create or replace function private.person_row(p public.profiles) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'patch', p.patch, 'email', u.email, 'confirmed', u.email_confirmed_at is not null, 'phone', c.phone, 'work', c.work, 'created_at', p.created_at, 'seen_at', u.last_sign_in_at,
    'banned_at', p.banned_at, 'ban_note', p.ban_note, 'checked', p.owner_checked_at is not null, 'met_owner', p.met_owner,
    'broker_votes', (select count(*) from public.votes v where v.about_id = p.id and v.says = 'broker'),
    'live', (select count(*) from public.listings l where l.owner_id = p.id and l.status = 'active' and l.review = 'ok'), 'listings', (select count(*) from public.listings l where l.owner_id = p.id),
    'rings', (select count(*) from public.rings g where g.tenant_id = p.id), 'twins', cardinality(private.same_people(p.id)) - 1,
    'admin', exists (select 1 from public.admins a where a.user_id = p.id), 'max_live', x.max_live, 'max_year', x.max_year)
  from auth.users u left join public.cards c on c.user_id = u.id left join private.person_rules x on x.user_id = u.id where u.id = p.id
$$;

create or replace function public.admin_people(p_q text default '', p_what text default 'all', p_limit integer default 30, p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q text := lower(btrim(coalesce(p_q, ''))); v_phone text := private.phone_key(p_q); v jsonb; v_n int;
begin
  perform private.need_admin();
  with hit as (
    select p.id, p.created_at from public.profiles p join auth.users u on u.id = p.id left join public.cards c on c.user_id = p.id
    where (q = '' or position(q in lower(p.name)) > 0 or position(q in lower(u.email)) > 0 or (v_phone is not null and private.phone_key(c.phone) = v_phone)
        or exists (select 1 from public.listings l where l.owner_id = p.id and lower(l.code) = q))
      and case p_what when 'owners' then exists (select 1 from public.listings l where l.owner_id = p.id and l.published_at is not null)
        when 'tenants' then exists (select 1 from public.rings g where g.tenant_id = p.id)
        when 'banned' then p.banned_at is not null
        when 'brokers' then exists (select 1 from public.votes v where v.about_id = p.id and v.says = 'broker') or cardinality(private.same_people(p.id)) > 1
        when 'admins' then exists (select 1 from public.admins a where a.user_id = p.id)
        else true end
  ), part as (select id, created_at from hit order by created_at desc, id limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0))
  select (select count(*) from hit), coalesce((select jsonb_agg(private.person_row(p) order by t.created_at desc, t.id) from part t join public.profiles p on p.id = t.id), '[]'::jsonb) into v_n, v;
  return jsonb_build_object('total', v_n, 'rows', v);
end $$;

create or replace function private.log_row(g private.log) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', g.id, 'at', g.at, 'auto', g.auto, 'by', b.name, 'what', g.what, 'user_id', g.user_id, 'user', u.name, 'listing_id', g.listing_id, 'note', g.note, 'undone_at', g.undone_at,
    'home', case when l.id is not null then jsonb_build_object('code', l.code, 'kind', l.kind, 'city', l.city, 'district', l.district, 'price', l.price, 'status', l.status, 'review', l.review) end)
  from (select 1) one left join public.profiles b on b.id = g.by_id left join public.profiles u on u.id = g.user_id left join public.listings l on l.id = g.listing_id
$$;

create or replace function public.admin_person(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p public.profiles;
begin
  perform private.need_admin();
  select * into p from public.profiles where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  return private.person_row(p) || jsonb_build_object(
    'twins_list', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'banned', t.banned_at is not null)), '[]'::jsonb) from public.profiles t where t.id = any (private.same_people(p_id)) and t.id <> p_id),
    'votes', (select coalesce(jsonb_agg(jsonb_build_object('says', v.says, 'at', v.created_at, 'by', w.name, 'as_owner', g.owner_id = v.voter_id) order by v.created_at desc), '[]'::jsonb) from public.votes v join public.profiles w on w.id = v.voter_id join public.rings g on g.id = v.ring_id where v.about_id = p_id),
    'log', (select coalesce(jsonb_agg(private.log_row(g) order by g.id desc), '[]'::jsonb) from (select * from private.log x where x.user_id = p_id order by x.id desc limit 40) g));
end $$;

create or replace function public.admin_set_person(p_id uuid, p_set jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  perform private.need_admin();
  select * into p from public.profiles where id = p_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if p_set ? 'name' then update public.profiles set name = btrim(p_set ->> 'name') where id = p_id; end if;
  if p_set ? 'checked' then
    update public.profiles set owner_checked_at = case when (p_set ->> 'checked')::boolean then coalesce(owner_checked_at, now()) end where id = p_id;
    if (p_set ->> 'checked')::boolean and p.owner_checked_at is null then perform private.notify(p_id, 'proof_ok'); end if;
  end if;
  if p_set ? 'max_live' or p_set ? 'max_year' then
    insert into private.person_rules (user_id) values (p_id) on conflict do nothing;
    update private.person_rules set max_live = case when p_set ? 'max_live' then (p_set ->> 'max_live')::smallint else max_live end, max_year = case when p_set ? 'max_year' then (p_set ->> 'max_year')::smallint else max_year end where user_id = p_id;
  end if;
  if p_set ? 'admin' then
    -- втори домоуправител прави и маха само основателят, а себе си никой не маха
    if not exists (select 1 from auth.users u join private.admin_emails e on lower(e.email) = lower(u.email) where u.id = auth.uid()) then raise exception 'not_founder' using errcode = 'P0001'; end if;
    if p_id = auth.uid() then raise exception 'is_admin' using errcode = 'P0001'; end if;
    if (p_set ->> 'admin')::boolean then insert into public.admins (user_id) values (p_id) on conflict do nothing; else delete from public.admins where user_id = p_id; end if;
  end if;
  perform private.write_log('person', p_id, null, (select string_agg(e.key || ': ' || coalesce(e.value, 'по правилото'), ', ') from jsonb_each_text(p_set) e), false);
exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then raise exception 'bad_rule' using errcode = 'P0001';
end $$;

create or replace function public.admin_delete_person(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_admin();
  if exists (select 1 from public.admins where user_id = p_id) then raise exception 'is_admin' using errcode = 'P0001'; end if;
  perform private.write_log('person_deleted', null, null, (select name from public.profiles where id = p_id), false);
  delete from auth.users where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
end $$;

-- решението на човека: каквото е пуснал той, автоматът не го спира за същото
create or replace function public.admin_review(p_listing uuid, p_review text, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_was text; v_reason text := nullif(btrim(left(p_reason, 600)), ''); r record;
begin
  perform private.need_admin();
  select l.review into v_was from public.listings l where l.id = p_listing;
  if p_review = 'blocked' then v_reason := coalesce(v_reason, 'Обявата не отговаря на правилата.'); end if;
  if p_review = 'ok' and exists (select 1 from public.listings l where l.id = p_listing and private.is_banned(l.owner_id)) then raise exception 'owner_banned' using errcode = 'P0001'; end if;
  if p_review = 'ok' then
    perform private.clear_flags(p_listing);
    update private.log set undone_at = now() where listing_id = p_listing and auto and undone_at is null and what in ('stopped', 'paused', 'refused');
  end if;
  update public.listings set review = p_review, flags = case when p_review = 'ok' then private.inspect(p_listing) else flags end, review_note = case when p_review = 'blocked' then v_reason end
  where id = p_listing returning owner_id into v_owner;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  perform private.write_log(case p_review when 'blocked' then 'stopped' when 'ok' then 'let' else 'held' end, v_owner, p_listing, v_reason, false);
  -- който е подал сигнал, научава какво сме решили
  for r in update public.reports set status = 'done' where listing_id = p_listing and status = 'new' returning reporter_id loop
    if p_review <> 'hold' then perform private.notify(r.reporter_id, case when p_review = 'blocked' then 'report_yes' else 'report_no' end, p_listing); end if;
  end loop;
  -- светела ли е през цялото време, няма какво да му казваме
  if p_review <> 'hold' and not (p_review = 'ok' and v_was = 'ok') then perform private.notify(v_owner, case when p_review = 'ok' then 'review_ok' else 'review_no' end, p_listing, null, v_reason); end if;
end $$;

-- Съмнителната обява на един екран: каква е, чия е, защо пишем и какво може да се направи.
-- look само показва, stop я спира, ok казва, че е наред, или я връща.
create or replace function private.decide(p_listing uuid, p_do text, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.listings;
begin
  select * into l from public.listings where id = p_listing for update;
  if not found then return '{"gone": true}'; end if;
  if p_do = 'stop' then perform public.admin_review(p_listing, 'blocked', p_reason);
  elsif p_do = 'ok' and (l.status <> 'active' or l.review = 'blocked') then perform public.admin_status(p_listing, 'active');
  elsif p_do = 'ok' then perform public.admin_review(p_listing, 'ok'); end if;
  select * into l from public.listings where id = p_listing;
  return jsonb_build_object('id', l.id, 'code', l.code, 'kind', l.kind, 'city', l.city, 'district', l.district, 'price', l.price, 'area', l.area, 'title', l.title, 'about', l.about, 'status', l.status, 'review', l.review, 'review_note', l.review_note,
    'owner', (select jsonb_build_object('id', p.id, 'name', p.name, 'created_at', p.created_at, 'met_owner', p.met_owner, 'banned', p.banned_at is not null) from public.profiles p where p.id = l.owner_id),
    'homes', (select count(*) from public.listings o where o.owner_id = l.owner_id and o.published_at is not null),
    'photos', (select coalesce(jsonb_agg(x.path order by x.pos), '[]'::jsonb) from public.listing_photos x where x.listing_id = l.id),
    'why', (select coalesce(jsonb_agg(jsonb_build_object('what', g.what, 'note', g.note, 'at', g.at) order by g.id desc), '[]'::jsonb) from (select * from private.log x where x.listing_id = l.id and x.auto and x.what in ('doubt', 'stopped', 'paused') order by x.id desc limit 6) g),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('reason', x.reason, 'note', x.note) order by x.created_at desc), '[]'::jsonb) from public.reports x where x.listing_id = l.id and x.status = 'new'));
end $$;

create or replace function public.admin_case(p_listing uuid, p_do text default 'look', p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$ begin perform private.need_admin(); return private.decide(p_listing, p_do, p_reason); end $$;

-- същото от самото писмо, без вход: ключът е за един домоуправител и за една обява и важи трийсет дни
create or replace function public.by_letter(p_key text, p_do text default 'look', p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text; v_admin uuid; j jsonb; v_claims text := current_setting('request.jwt.claims', true);
begin
  if p_key is null or p_key !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.\d{8}\.[0-9a-f]{40}$' then raise exception 'old_link' using errcode = 'P0001'; end if;
  v := left(p_key, -41);
  if private.desk_sign(v) is distinct from p_key or to_char(now(), 'YYYYMMDD') > split_part(v, '.', 3) then raise exception 'old_link' using errcode = 'P0001'; end if;
  v_admin := split_part(v, '.', 1)::uuid;
  if not exists (select 1 from public.admins a where a.user_id = v_admin) then raise exception 'old_link' using errcode = 'P0001'; end if;
  -- само докато трае това решение, действаме от името на домоуправителя, до когото е писмото
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  j := private.decide(split_part(v, '.', 2)::uuid, p_do, p_reason);
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  return j;
end $$;

-- светни, приспи, отбележи като отдадена. Работи за всяка обява.
create or replace function public.admin_status(p_listing uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.listings; r record;
begin
  perform private.need_admin();
  if p_status not in ('active', 'paused', 'rented', 'draft') then raise exception 'bad_status' using errcode = 'P0001'; end if;
  select * into l from public.listings where id = p_listing for update;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if p_status = 'active' then
    if private.is_banned(l.owner_id) then raise exception 'owner_banned' using errcode = 'P0001'; end if;
    perform private.clear_flags(p_listing);
    update public.listings set status = 'active', review = 'ok', review_note = null, flags = private.inspect(p_listing), confirmed_at = now(), updated_at = now(), published_at = coalesce(published_at, now()) where id = p_listing;
    update private.log set undone_at = now() where listing_id = p_listing and auto and undone_at is null and what in ('stopped', 'paused', 'refused');
    if l.owner_id <> auth.uid() and not (l.status = 'active' and l.review = 'ok') then perform private.notify(l.owner_id, 'review_ok', p_listing); end if;
  else
    update public.listings set status = p_status, updated_at = now() where id = p_listing;
    if l.owner_id <> auth.uid() and l.status <> p_status then perform private.notify(l.owner_id, 'edited', p_listing, null, p_status); end if;
    if p_status = 'rented' then
      for r in update public.rings set status = 'closed', last_at = now() where listing_id = p_listing and status = 'ringing' returning id, tenant_id loop perform private.notify(r.tenant_id, 'rented', p_listing, r.id); end loop;
    end if;
  end if;
  perform private.write_log('status', l.owner_id, p_listing, p_status, false);
end $$;

create or replace function public.admin_delete_listing(p_listing uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.listings; v_reason text := coalesce(nullif(btrim(left(p_reason, 400)), ''), 'Обявата не отговаря на правилата.');
begin
  perform private.need_admin();
  select * into l from public.listings where id = p_listing;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  perform private.write_log('listing_deleted', l.owner_id, null, concat_ws(', ', l.code, l.district, l.city, l.price || ' €') || '. ' || v_reason, false);
  delete from public.listings where id = p_listing;
  perform private.notify(l.owner_id, 'removed', null, null, concat_ws(', ', l.code, l.district, l.city) || '. ' || v_reason);
end $$;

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
    perform private.write_log('banned', p_user, null, v_reason, false);
    perform private.notify(p_user, 'banned', null, null, v_reason);
  elsif p.banned_at is not null then
    update public.profiles set banned_at = null, ban_note = null where id = p_user;
    -- връщат се обявите, спрени заедно с профила. Спрените поотделно чакат свое решение.
    update public.listings set review = 'ok', review_note = null, flags = '{}' where owner_id = p_user and review = 'blocked' and review_note = p.ban_note;
    -- старите гласове вече не тежат
    insert into private.person_rules (user_id, second_chance_at) values (p_user, now()) on conflict (user_id) do update set second_chance_at = now();
    update private.log set undone_at = now() where user_id = p_user and what = 'banned' and undone_at is null;
    perform private.write_log('unbanned', p_user, null, p.ban_note, false);
    perform private.notify(p_user, 'unbanned');
  end if;
end $$;

create or replace function public.admin_log(p_before bigint default null, p_what text default 'all', p_limit integer default 40) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_admin();
  return (select coalesce(jsonb_agg(private.log_row(g) order by g.id desc), '[]'::jsonb) from (
    select * from private.log x where (p_before is null or x.id < p_before)
      and case p_what when 'auto' then x.auto when 'mine' then not x.auto when 'stops' then x.what in ('stopped', 'paused', 'banned') when 'asked' then x.what in ('doubt', 'sworn') when 'refused' then x.what in ('refused', 'ring_refused') else true end
    order by x.id desc limit least(greatest(p_limit, 1), 100)) g);
end $$;

-- „Върни“ до всеки ред в дневника
create or replace function public.admin_undo(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare g private.log;
begin
  perform private.need_admin();
  select * into g from private.log where id = p_id and undone_at is null;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  if g.what = 'banned' then perform public.admin_ban(g.user_id, false);
  elsif g.what in ('stopped', 'paused', 'refused') and g.listing_id is not null then perform public.admin_status(g.listing_id, 'active');
  else raise exception 'not_found' using errcode = 'P0001'; end if;
  update private.log set undone_at = now() where id = p_id;
end $$;

create or replace function public.admin_rules() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.need_admin();
  return (select to_jsonb(r) - 'id' from private.rules r limit 1) || jsonb_build_object('per_day', (select k.per_day from private.mail_key k limit 1),
    'blocklist', (select coalesce(jsonb_agg(jsonb_build_object('kind', b.kind, 'value', b.value, 'note', b.note, 'created_at', b.created_at) order by b.created_at desc), '[]'::jsonb) from private.blocklist b where b.kind <> 'phone_hash' and (b.until is null or b.until > now())));
end $$;

create or replace function public.admin_save_rules(p_set jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_admin();
  update private.rules r set auto = n.auto, ask = n.ask, alert = n.alert, open_publish = n.open_publish, open_ring = n.open_ring, max_live = n.max_live, max_year = n.max_year, top_live = n.top_live, top_year = n.top_year, stop_reports = n.stop_reports, stop_votes = n.stop_votes, cheap = n.cheap, mail = n.mail, updated_at = now()
  from (select (jsonb_populate_record(x, p_set - 'id' - 'updated_at')).* from private.rules x) n;
  if p_set ? 'per_day' then update private.mail_key set per_day = least(greatest((p_set ->> 'per_day')::int, 0), 1000000); end if;
  perform private.write_log('rules', auth.uid(), null, (select string_agg(e.key || ': ' || e.value, ', ') from jsonb_each_text(p_set) e), false);
exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then raise exception 'bad_rule' using errcode = 'P0001';
end $$;

create or replace function public.admin_block(p_kind text, p_value text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v text := lower(btrim(coalesce(p_value, '')));
begin
  perform private.need_admin();
  if p_kind not in ('phone', 'word') or (p_kind = 'phone' and private.phone_key(v) is null) or (p_kind = 'word' and char_length(v) < 3) then raise exception 'bad_rule' using errcode = 'P0001'; end if;
  insert into private.blocklist (kind, value, note) values (p_kind, v, nullif(btrim(left(p_note, 200)), '')) on conflict (kind, value) do update set note = excluded.note, until = null;
  perform private.write_log('block', auth.uid(), null, v, false);
  perform private.patrol();
end $$;

create or replace function public.admin_unblock(p_kind text, p_value text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_admin();
  delete from private.blocklist where kind = p_kind and value = p_value;
  perform private.write_log('unblock', auth.uid(), null, p_value, false);
end $$;

create or replace function public.admin_digest() returns void
language plpgsql security definer set search_path = '' as $$ begin perform private.need_admin(); perform private.digest(true); end $$;

-- ───────────────────────── колко пазим ─────────────────────────
create or replace function private.tidy() returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- приключил разговор, с визитката и съобщенията в него
  delete from public.rings where status in ('declined','cancelled','expired','closed') and last_at < now() - interval '1 year';
  delete from public.notices where created_at < now() - interval '1 year';
  delete from public.reports where status = 'done' and created_at < now() - interval '1 year';
  delete from public.letters where done_at < now() - interval '1 year';
  delete from private.letter_log where at < now() - interval '2 days';
  delete from private.log where at < now() - interval '1 year';
  delete from private.blocklist where until < now();
  if to_regclass('cron.job_run_details') is not null then execute 'delete from cron.job_run_details where end_time < now() - interval ''7 days'''; end if;
end $$;

-- ───────────────────────── права ─────────────────────────
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' loop execute format('revoke execute on function %s from public, anon, authenticated', f); end loop;
end $$;
grant execute on function private.is_admin(), private.is_banned(uuid), private.new_code() to anon, authenticated;
-- по тези ключове има индекси, а индексът се пише от името на човека, който записва
grant execute on function private.phone_key(text), private.addr_key(text), private.text_key(text) to authenticated;
revoke execute on function public.by_letter(text, text, text) from public;
revoke execute on function public.admin_case(uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_case(uuid, text, text) to authenticated;
grant execute on function public.by_letter(text, text, text) to anon, authenticated;
revoke execute on function public.publish_listing(uuid, boolean), public.vote(uuid, text), public.second_chance(uuid), public.can_retry(uuid), public.my_ban(), public.admin_people(text, text, integer, integer), public.admin_person(uuid), public.admin_set_person(uuid, jsonb), public.admin_delete_person(uuid),
  public.admin_status(uuid, text), public.admin_delete_listing(uuid, text), public.admin_log(bigint, text, integer), public.admin_undo(bigint), public.admin_rules(), public.admin_save_rules(jsonb), public.admin_block(text, text, text), public.admin_unblock(text, text), public.admin_digest() from public, anon, authenticated;
grant execute on function public.publish_listing(uuid, boolean), public.vote(uuid, text), public.second_chance(uuid), public.can_retry(uuid), public.my_ban(), public.admin_people(text, text, integer, integer), public.admin_person(uuid), public.admin_set_person(uuid, jsonb), public.admin_delete_person(uuid),
  public.admin_status(uuid, text), public.admin_delete_listing(uuid, text), public.admin_log(bigint, text, integer), public.admin_undo(bigint), public.admin_rules(), public.admin_save_rules(jsonb), public.admin_block(text, text, text), public.admin_unblock(text, text), public.admin_digest() to authenticated;

-- каквото е чакало човек досега, се решава веднага
do $$ declare r record; begin
  for r in select l.id, l.owner_id from public.listings l where l.status = 'active' and l.review = 'hold' loop
    update public.listings set review = 'ok' where id = r.id;
  end loop;
  perform private.patrol();
end $$;
