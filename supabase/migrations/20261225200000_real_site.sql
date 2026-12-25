-- Писма до домоуправителя и обичайни наеми за 26 града.
-- Може да се пусне и на ръка: Supabase, SQL Editor, постави всичко, Run. Второ пускане не пречи.

-- ───────────────────────── писма ─────────────────────────
create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  topic text not null check (topic in ('question','listing','broker','mistake','data','press','other')),
  name text not null check (char_length(name) between 2 and 60),
  email text not null check (char_length(email) between 5 and 120 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  body text not null check (char_length(body) between 10 and 3000),
  page text check (char_length(page) <= 200),
  user_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
comment on table public.letters is 'Писма от страницата „Контакти“. Пише се само през write_letter, чете ги само домоуправителят.';
create index if not exists letters_open on public.letters (created_at desc) where done_at is null;
create index if not exists letters_user on public.letters (user_id);
alter table public.letters enable row level security;
revoke all on public.letters from anon, authenticated;
grant select on public.letters to authenticated;
do $$ begin
  create policy "писма: чете домоуправителят" on public.letters for select to authenticated using ((select private.is_admin()));
exception when duplicate_object then null; end $$;

-- Срещу спам: отпечатък от адреса на връзката, различен за всеки ден. Трие се след две денонощия.
create table if not exists private.letter_log (who text not null, at timestamptz not null default now());
create index if not exists letter_log_at on private.letter_log (at);

create or replace function public.write_letter(p_topic text, p_name text, p_email text, p_body text, p_page text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_heads jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}');
  -- cf-connecting-ip идва от самата мрежа и не се подправя. x-forwarded-for е само за местна проба.
  v_ip text := coalesce(v_heads ->> 'cf-connecting-ip', split_part(v_heads ->> 'x-forwarded-for', ',', 1), '');
  v_who text := md5(v_ip || current_date::text);
begin
  delete from private.letter_log where at < now() - interval '2 days';
  delete from public.letters where done_at < now() - interval '1 year';
  if (select count(*) from private.letter_log where who = v_who and at > now() - interval '1 day') >= 5
    or (select count(*) from private.letter_log where at > now() - interval '1 day') >= 300 then
    raise exception 'rate' using errcode = 'P0001';
  end if;
  insert into private.letter_log (who) values (v_who);
  insert into public.letters (topic, name, email, body, page, user_id)
  values (p_topic, btrim(p_name), lower(btrim(p_email)), btrim(p_body), nullif(left(btrim(p_page), 200), ''), (select p.id from public.profiles p where p.id = auth.uid()));
exception when check_violation then raise exception 'bad_letter' using errcode = 'P0001';
end $$;

create or replace function public.admin_close_letter(p_letter uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin perform private.need_admin(); update public.letters set done_at = now() where id = p_letter and done_at is null; end $$;

revoke execute on function public.write_letter(text, text, text, text, text), public.admin_close_letter(uuid) from public, anon, authenticated;
grant execute on function public.write_letter(text, text, text, text, text) to anon, authenticated;
grant execute on function public.admin_close_letter(uuid) to authenticated;

-- ───────────────────────── обичайни наеми ─────────────────────────
-- Медиана по обявите в alo.bg, само градове с поне 20 обяви. Същите числа са и в src/data/naemi.ts.
insert into public.city_rates (city, eur_m2, source, as_of) values
  ('София', 9.5, 'alo.bg', '2026-12-25'), ('Пловдив', 7.4, 'alo.bg', '2026-12-25'), ('Варна', 8.9, 'alo.bg', '2026-12-25'), ('Бургас', 8, 'alo.bg', '2026-12-25'),
  ('Стара Загора', 5.8, 'alo.bg', '2026-12-25'), ('Велико Търново', 6, 'alo.bg', '2026-12-25'), ('Русе', 6.5, 'alo.bg', '2026-12-25'), ('Благоевград', 5.9, 'alo.bg', '2026-12-25'),
  ('Сливен', 5.3, 'alo.bg', '2026-12-25'), ('Шумен', 5.7, 'alo.bg', '2026-12-25'), ('Несебър', 6.3, 'alo.bg', '2026-12-25'), ('Хасково', 4.5, 'alo.bg', '2026-12-25'),
  ('Поморие', 6.5, 'alo.bg', '2026-12-25'), ('Кърджали', 4.3, 'alo.bg', '2026-12-25'), ('Свети Влас', 6.3, 'alo.bg', '2026-12-25'), ('Ямбол', 5.3, 'alo.bg', '2026-12-25'),
  ('Плевен', 6, 'alo.bg', '2026-12-25'), ('Банско', 7.9, 'alo.bg', '2026-12-25'), ('Добрич', 5, 'alo.bg', '2026-12-25'), ('Сандански', 6.4, 'alo.bg', '2026-12-25'),
  ('Перник', 6.1, 'alo.bg', '2026-12-25'), ('Видин', 5.2, 'alo.bg', '2026-12-25'), ('Созопол', 6.8, 'alo.bg', '2026-12-25'), ('Търговище', 5, 'alo.bg', '2026-12-25'),
  ('Пазарджик', 5.6, 'alo.bg', '2026-12-25'), ('Балчик', 6.6, 'alo.bg', '2026-12-25')
on conflict (city) do update set eur_m2 = excluded.eur_m2, source = excluded.source, as_of = excluded.as_of;
