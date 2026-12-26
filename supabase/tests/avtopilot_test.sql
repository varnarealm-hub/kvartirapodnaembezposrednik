-- Тестове на автопилота: обявите се решават сами, брокерите се хващат сами, а супер админът може всичко, освен да чете чужди разговори.
-- Локално: psql -v ON_ERROR_STOP=1 -f supabase/tests/avtopilot_test.sql
begin;
create schema t;
grant usage on schema t to anon, authenticated;
create table t.log (n int generated always as identity, name text);
grant select, insert on t.log to anon, authenticated;
create function t.ok(p boolean, p_name text) returns void language plpgsql as $$
begin if p is not true then raise exception 'ПАДНА: %', p_name; end if; insert into t.log(name) values (p_name); end $$;
create function t.throws(p_sql text, p_like text, p_name text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then
    if sqlerrm not like '%' || p_like || '%' then raise exception 'ПАДНА: % (грешка: %)', p_name, sqlerrm; end if;
    insert into t.log(name) values (p_name); return;
  end;
  raise exception 'ПАДНА: % (мина без грешка)', p_name;
end $$;
create function t.act_as(p uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  if p is null then perform set_config('request.jwt.claims', '{"role":"anon"}', true); perform set_config('role', 'anon', true);
  else perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated', 'aal', p_aal)::text, true); perform set_config('role', 'authenticated', true); end if;
end $$;
create function t.root() returns void language sql as $$ select set_config('role', 'postgres', true); $$;
create function t.u(i int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid $$;
-- прави обява с три чисти снимки и я връща
create function t.flat(p_kvartal text, p_about text default null, p_price int default 480, p_addr text default null, p_area int default 58) returns uuid language plpgsql as $$
declare v uuid; begin
  insert into public.listings (kind, city, district, about, area, price) values ('two', 'Варна', p_kvartal, p_about, p_area, p_price) returning id into v;
  insert into public.listing_photos (listing_id, path, pos) select v, auth.uid() || '/' || v || i || '.webp', i from generate_series(1, 3) i;
  if p_addr is not null then insert into public.listing_places (listing_id, address) values (v, p_addr); end if;
  return v;
end $$;
grant execute on all functions in schema t to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at)
select t.u(i), 'test' || i || '@example.test', jsonb_build_object('name', 'Човек ' || i), now() from generate_series(1, 30) i;
update public.profiles set created_at = now() - interval '10 days';
\set maria 't.u(1)'
\set ivan  't.u(2)'
\set zlo   't.u(3)'
\set shef  't.u(4)'
insert into private.admin_emails values ('test4@example.test') on conflict do nothing;
insert into public.admins values (:shef);
select t.ok((select auto and alert and not ask from private.rules), 'по начало сайтът решава сам, при съмнение не пита, а пише на домоуправителя');
-- дотук и надолу: строгият ред, „Първо питай“. Свободният, който е по начало, е накрая.
update private.rules set ask = true;
-- пробите не зависят от часа, в който се пускат
create or replace function private.is_day() returns boolean language sql stable as $$ select true $$;

-- ───── думите ─────
select t.ok(private.broker_bit(x) is null, 'честно: ' || x) from unnest(array[
  'Светъл, с тераса. Без посредник и без комисион, агенции да не звънят.', 'Брокери и агенции моля да не се обаждат.', 'Не съм брокер, квартирата е на баба ми.', 'Без агенция, направо от мен.',
  'Bez posrednik i bez komision.', 'Ne sam broker.', 'Има рефлектор и номер на звънеца.', 'На 5 минути от спирка № 3 и от Имотния регистър.', 'Нашият апартамент е на третия етаж, а ние сме отдолу.',
  'Квартирата е 3 м от парка, с ключ за вход Б.', 'Наш съсед гледа котка.', 'Търся спокойни хора за дълго.', 'Не се плаща комисиона.', 'Комисион няма.', 'Няма комисион, няма посредник.', 'Не искам обаждания от агенции.',
  'Без посредници, комисиони и агенции.', 'Агенциите да не ме търсят.', 'Моля, брокери да не ми звънят!', 'Не работя с агенции за имоти.', 'Комисионна не се дължи.', 'Омръзна ми от агенции, затова давам направо.', 'Спестявате комисиона.', '0 лв. комисион', 'Комисион: 0',
  'В непосредствена близост до метрото.', 'До Агенция по вписванията.', 'Brokeri da ne zvanyat.', 'Без такса за оглед.', 'Данъкът за имота е за моя сметка.', 'Имам и други наематели в блока.']) x;
-- обяви от честни собственици, писани с изкуствен интелект: минават без нито един въпрос
select t.ok(coalesce(private.fee_bit(x), private.broker_bit(x), private.scam_bit(x)) is null and not private.smells_of_hate(x) and not private.has_phone(x), 'с изкуствен интелект: ' || left(x, 60)) from unnest(array[
  'Предлагаме Ви просторен и слънчев двустаен апартамент в сърцето на квартал Чайка! Имотът разполага с модерно обзавеждане, напълно оборудвана кухня и тераса с прекрасна гледка.',
  'Уникална възможност! Луксозен апартамент под наем на отлична локация, в непосредствена близост до спирки, магазини и училища. Не пропускайте шанса да живеете в този прекрасен дом!',
  'Представяме Ви стилен тристаен апартамент, предлаган директно от собственика, без комисиона и без посредници. Идеален избор за семейство или млади професионалисти.',
  'Отдава се под наем напълно обзаведен апартамент с комуникативно местоположение. Наемателят заплаща консумативите и месечна такса за поддръжка на входа. Изисква се депозит в размер на един месечен наем.',
  'Ексклузивна оферта: дизайнерски апартамент с първокласни материали и внимание към всеки детайл. Подходящ за взискателни наематели.',
  'Имотът се намира в престижен район с развита инфраструктура. Предимства: южно изложение, асансьор, паркомясто. За повече информация и уговаряне на оглед, моля, свържете се с мен.',
  'Търсите ли перфектния дом? Този очарователен едностаен апартамент съчетава комфорт, функционалност и страхотна цена! Собственикът търси дългосрочен и коректен наемател.',
  'Апартаментът е професионално почистен и готов за нанасяне. Гарантираме спокойствие и сигурност. Договорът се сключва за минимален срок от една година, като депозитът се връща при напускане.',
  'Като собственик на имота, предлагам прозрачни условия: фиксиран наем, без скрити такси и без агентски възнаграждения. Огледи се правят по предварителна уговорка.',
  'Инвестирайте в своето удобство! Нашият апартамент е обновен през 2025 г. и разполага с всичко необходимо. Предлагаме гъвкави условия и бърз отговор на Вашите въпроси.',
  'Благодарение на отличната си локация имотът предлага лесен достъп до центъра. Няма агентска комисиона, комуникацията е изцяло със собственика.',
  'Описание на имота: двустаен апартамент, 58 кв. м, етаж 3 от 8. Условия: наем 510 евро, депозит 510 евро. Без посредничество на агенции за недвижими имоти.',
  'Не се начислява агентско възнаграждение. Не представлявам агенция, а отдавам собственото си жилище.',
  'Нашият екип от двама души, аз и съпругата ми, поддържа жилището с любов. Офертата е валидна за дългосрочен наем.',
  'Луксозен имот от висок клас. Оферта за хора, които ценят качеството. Преведете депозита, след като подпишем договора.']) x;
select t.ok(private.fee_bit(x) is null, 'не иска комисион: ' || x) from unnest(array['Без посредник и без комисион.', 'Комисион няма.', 'Не се плаща комисиона.', '0 лв. комисион', 'Без такса за оглед.', 'Месечна такса за входа 12 лв.', 'Агенция Мечта предлага двустаен.']) x;
select t.ok(private.fee_bit(x) is not null, 'иска комисион: ' || x) from unnest(array['Комисион 50% от наема', 'К о м и с и о н един наем', 'Kомиcион половин наем', 'Komision edin naem', 'Без мебели. Комисион 50%.', 'Без мебели, комисион един наем.', 'Наем 500 € плюс комисион', 'Комисион по договаряне', 'Комисионна: един месечен наем', 'Комисионната е за сметка на наемателя', 'Такса оглед 20 лв.', 'Огледът се заплаща', 'Еднократна такса при подписване']) x;
select t.ok(private.fee_bit(x) is null and private.broker_bit(x) is not null, 'само питаме: ' || x) from unnest(array[
  'Агенция предлага просторен двустаен', 'Реф. № 4512', 'Код на имота 88120', 'Нашият офис е в центъра', 'Наши клиенти търсят и други жилища', 'Ексклузивни права', 'Съдействие при кредит', 'Оферта 10234 от Варна', 'Квартира за наш клиент', 'Попитайте за други оферти',
  'Не се пуши, агенция Мечта.', 'Посредническо възнаграждение', 'Агентско възнаграждение', 'Фирма за недвижими имоти', 'ID: 45678', 'Агент по имоти Иван']) x;
select t.ok(private.fee_bit('Просторен, комисион един месечен наем') = 'комисион един месечен наем' and private.broker_bit('Агенция Мечта предлага') = 'агенция', 'казва коя дума пречи');
select t.ok(private.scam_bit(x) is null, 'честно за парите: ' || x) from unnest(array['Депозит един наем при подписване.', 'Без капаро преди оглед.', 'Не искам пари преди оглед.', 'Пари преди оглед не искам.', 'Преведете депозита при подписване на договора.', 'Наемът се превежда до пето число.', 'Ключовете ги давам на ръка.', 'Депозит за щети един наем.', 'Пощата е на ъгъла.', null]) x;
select t.ok(private.scam_bit(x) is not null, 'измама: ' || x) from unnest(array['В чужбина съм. Преведи капаро и ти пращам ключовете.', 'Ключовете ги изпращам по куриер.', 'Ключовете ще получите по Еконт.', 'Капаро преди огледа, за да го запазя.', 'Депозит за оглед 50 €.', 'Изпратете аванс и е ваш.', 'Плащане с Western Union.']) x;
select t.ok(not private.has_phone(x), 'без контакт: ' || x) from unnest(array['Свободна от 05.01.2027, наем 480 €.', 'Свободна от 05-01-2027 г.', 'До спирка 8, 14 и 31. На 5.5 км от центъра.', 'Етаж 4 от 8, 58 кв.м., бл. 12.', 'Има телевизор и бърз интернет.', 'Телефон не пиша тук.', 'Работно време 8:30 до 17:30', null]) x;
select t.ok(private.has_phone(x), 'контакт в текста: ' || x) from unnest(array['Звънете 0888 123 456', '+359 88 812 3456', '0 8 8 8 1 2 3 4 5 6', '888 123 456 след шест', 'тел. 052 612 345', 'Телефон: 02/9811234', 'Виж www.moiatakvartira.bg', 'https://t.me/ivan', 'Повече на topimoti.bg', 'Пишете на ivan@abv.bg', 'instagram @ivan_naem']) x;
select t.ok(private.no_contacts(a) is not distinct from b, 'маха се сам: ' || a) from (values
  ('Звънете на 0888 123 456 след 18 ч.', 'Звънете на домофона след 18 ч.'), ('За контакт: тел. 0888123456, Иван', 'За контакт: на домофона, Иван'), ('Светъл, с тераса.', 'Светъл, с тераса.'), ('Пишете на ivan@abv.bg или на +359 88 812 3456.', 'Пишете на домофона.'),
  ('Повече снимки на www.moiatakvartira.bg/snimki.', 'Повече снимки.'), ('Viber: 0899-111-222', null), ('Тих вход. Телефон: 02/981 1234. Има асансьор.', 'Тих вход. На домофона. Има асансьор.'), ('Виж https://t.me/ivan и ела', 'и ела'), (null, null)) x (a, b);
select t.ok(not private.has_phone(private.no_contacts(x)), 'не остава контакт: ' || x) from unnest(array['Звънете 0888 123 456', '+359 88 812 3456', '0 8 8 8 1 2 3 4 5 6', '888 123 456 след шест', 'тел. 052 612 345', 'Телефон: 02/9811234', 'Виж www.moiatakvartira.bg', 'https://t.me/ivan', 'Повече на topimoti.bg', 'Пишете на ivan@abv.bg', 'instagram @ivan_naem', '0888/123/456 и 0899 111 222']) x;
select t.ok(not private.smells_of_agency_mail(x), 'поща на човек: ' || x) from unnest(array['timotey@example.test', 'timoti@example.test', 'maria.ivanova@example.test', 'varnarealm@example.test', 'simona@example.test']) x;
select t.ok(private.smells_of_agency_mail(x), 'поща на агенция: ' || x) from unnest(array['office@topimoti.bg', 'imoti.varna@gmail.com', 'topimoti123@abv.bg', 'ivan@bestproperties.bg', 'broker.ivan@abv.bg', 'office@varna-estate.com', 'nedvijimi@abv.bg']) x;
select t.ok(not private.smells_of_agency(x), 'име на човек: ' || x) from unnest(array['Мария', 'Димо', 'Консуела', 'Иван К.', 'Рада', 'Адриан', 'Стоян', 'Тимотей', 'Тимоти', 'Timothy', 'Timoti', 'Симона', 'Радка']) x;
select t.ok(private.smells_of_agency(x), 'име на фирма: ' || x) from unnest(array['Топ Имоти', 'ТопИмоти', 'Имоти Варна', 'Imoti Varna', 'TopImoti', 'Varna Estate', 'Брокер Иван', 'Дом ЕООД', 'Best Properties', 'Aгенция Мечта']) x;
select t.ok(private.phone_key('0888 123 456') = private.phone_key('+359 888 123 456') and private.phone_key('0888') is null, 'един телефон, писан по два начина');
select t.ok(private.addr_key('ул. „Шипка“ 12, вх. Б, ап. 17') = private.addr_key('Шипка 12 вход б апартамент 17') and private.addr_key('ул. Шипка 12') is null, 'един адрес, писан по два начина. Без номер на апартамента не сравняваме.');
select t.ok(private.rings_like_broker(x), 'брокер на звънеца: ' || x) from unnest(array['Здравейте, имам сериозни клиенти за вашия имот.', 'Работя като консултант недвижими имоти', 'Обаждам се от агенция Мечта', 'Нашата агенция ще ви намери наемател', 'Търся апартамент за мой клиент.', 'Аз съм брокер и мога да помогна.', 'Ще ви намерим наемател за седмица.', 'Мога да водя клиенти на оглед.']) x;
select t.ok(not private.rings_like_broker(x), 'наемател на звънеца: ' || x) from unnest(array['Здравейте, двама сме, без домашни любимци.', 'Вие ли сте собственикът или е от агенция?', 'Не съм брокер, търся за мен и жена ми.', 'Работя като учител, тиха съм.', 'Работя като консултант в банка.', 'Аз съм счетоводител в рекламна агенция.', 'Маникюристка съм, имам клиенти до седем.', 'Аз съм застрахователен брокер.', 'Плаща ли се комисион?', 'Ако не намерите друг наемател, пишете ми.', null]) x;

-- ───── обявата се решава сама ─────
select t.act_as(:maria);
insert into public.cards (user_id, phone) values (:maria, '0888 555 001');
select t.flat('Чайка', 'Светъл апартамент на тиха улица, без посредник.', 510, 'ул. Шипка 12, вх. Б, ап. 17') as l1 \gset
select public.publish_listing(:'l1') as p \gset
select t.ok(:'p'::jsonb @> '{"status":"active","review":"ok"}', 'честната обява светва веднага');
select t.root(); select t.ok(not exists (select 1 from public.notices where user_id = :shef), 'домоуправителят не е занимаван');

select t.act_as(:zlo); insert into public.cards (user_id, phone, work, people) values (:zlo, '0899 000 111', 'Консултант', 1);
select t.flat('Левски', 'Просторен апартамент, комисион един наем.') as z1 \gset
select public.publish_listing(:'z1') as p \gset
select t.ok(:'p'::jsonb @> '{"status":"draft","review":"fix","flags":["fee_words"]}' and :'p'::jsonb -> 'why' ->> 'fee_words' = 'комисион един наем', 'поискан комисион не светва и човекът научава веднага защо');
select t.ok((select status = 'draft' and flags = array['fee_words'] from public.listings where id = :'z1'), 'обявата му остава чернова');
select t.act_as(null); select t.ok((select count(*) from public.listings) = 1, 'отвън се вижда само честната');
select t.root(); select t.ok(exists (select 1 from private.log where what = 'refused' and auto and listing_id = :'z1' and note like 'fee_words: комисион%'), 'отказът стои в дневника');
select t.act_as(:zlo); select t.ok(public.publish_listing(:'z1', true) ->> 'review' = 'fix', '„мое е“ не помага, ако се иска комисион');
-- дума като от агенция: един въпрос и едно натискане
update public.listings set about = 'Агенция Мечта предлага просторен апартамент.' where id = :'z1'; select public.publish_listing(:'z1') as p \gset
select t.ok(:'p'::jsonb @> '{"review":"ask","flags":["broker_words"],"why":{"broker_words":"агенция"}}' and (select status = 'draft' from public.listings where id = :'z1'), 'за съмнителна дума само пита');
select t.ok(public.publish_listing(:'z1', true) @> '{"status":"active","review":"ok","flags":[]}', 'отговори ли „мое е“, светва веднага');
select t.ok(public.publish_listing(:'z1') @> '{"review":"ok"}', 'и повече не го пита'); select t.root(); select t.ok(exists (select 1 from private.log where what = 'sworn' and user_id = :zlo and note = 'broker_words: агенция'), 'а домоуправителят вижда, че е отговорил');
select private.patrol(); select t.ok((select status from public.listings where id = :'z1') = 'active', 'и обиколката не го закача');
select t.act_as(:zlo); update public.listings set about = 'Просторен апартамент, комисион 50%.' where id = :'z1'; select t.ok((select status = 'paused' and flags = array['fee_words'] from public.listings where id = :'z1'), 'добави ли после комисион, угасва');
update public.listings set about = 'Просторен апартамент.' where id = :'z1'; update public.profiles set name = 'Топ Имоти' where id = :zlo;
select t.ok(public.publish_listing(:'z1') @> '{"review":"ask","flags":["agency_name"],"why":{"agency_name":"Топ Имоти"}}', 'за име на фирма също само пита'); update public.profiles set name = 'Злати' where id = :zlo;
update public.listings set about = 'Преведи капаро и ключовете ти ги пращам по куриер.' where id = :'z1'; select t.ok(public.publish_listing(:'z1') -> 'why' ->> 'scam_words' = 'преведи капаро', 'пари преди оглед не минават');
update public.listings set about = 'Просторен апартамент. Звънете на 0899 000 111.' where id = :'z1'; select public.publish_listing(:'z1') as p \gset
select t.ok(:'p'::jsonb @> '{"review":"ok","cleaned":true}' and (select about from public.listings where id = :'z1') = 'Просторен апартамент. Звънете на домофона.', 'телефонът се маха сам и обявата светва');
update public.listings set about = 'Просторен. Пишете на zlati@abv.bg' where id = :'z1'; select t.ok((select status = 'active' and about = 'Просторен. Пишете на домофона' from public.listings where id = :'z1'), 'и при редакция на жива обява');
select t.root(); update auth.users set email = 'zlati@topimoti.bg' where id = :zlo; select private.patrol(); select t.ok((select status = 'paused' and flags = array['agency_mail'] from public.listings where id = :'z1') and exists (select 1 from public.notices where kind = 'held' and user_id = :zlo and body = 'agency_mail'), 'смени ли имейла си с този на агенция, обиколката пита');
select t.act_as(:zlo); select t.ok(public.publish_listing(:'z1', true) @> '{"review":"ok"}', 'и пак стига един отговор'); select t.root(); update auth.users set email = 'test3@example.test' where id = :zlo; delete from public.notices;

-- жива обява, развалена с редакция
select t.act_as(:maria); update public.listings set about = 'Наемът е 510 €, комисион половин наем.' where id = :'l1';
select t.ok((select status = 'paused' and review = 'ok' and flags = array['fee_words'] from public.listings where id = :'l1'), 'развалена с редакция, угасва');
select t.ok((select body from public.notices where kind = 'held') = 'fee_words', 'и собственикът научава');
select t.root(); update public.notices set created_at = now() - interval '5 minutes' where kind = 'held'; select key as k from private.mail_key \gset
select t.act_as(null); select t.ok(jsonb_array_length(public.mail_batch(:'k')) = 0, 'докато поправя, не го гоним с писмо');
select t.act_as(:maria); update public.listings set about = 'Светъл апартамент на тиха улица, без посредник.' where id = :'l1'; select public.publish_listing(:'l1');
select t.root(); update public.notices set created_at = now() - interval '1 hour', read_at = null where kind = 'held';
select t.act_as(null); select t.ok(jsonb_array_length(public.mail_batch(:'k')) = 0, 'поправил ли я е, писмо няма');
select t.act_as(:maria); update public.listings set price = 100 where id = :'l1';
select t.ok((select status = 'active' and flags = array['too_cheap'] from public.listings where id = :'l1'), 'съмнително ниска цена не спира обявата, а се вижда до нея');
update public.listings set price = 510 where id = :'l1'; select t.ok((select flags = '{}' from public.listings where id = :'l1'), 'върне ли цената, предупреждението отпада');

-- чужди снимки и преписан текст
select t.root(); update public.listing_photos set dhash = 1234567890123456789 where listing_id = :'l1' and pos = 1; update public.listing_photos set created_at = now() - interval '2 days' where listing_id = :'l1';
update public.listings set about = 'Живяхме тук шест години. Сутрин слънцето влиза в кухнята, а съседите са тихи и поливат мушкатата на стълбището всяка събота.', published_at = now() - interval '2 days' where id = :'l1';
select t.act_as(:zlo);
select t.flat('Бриз', 'Живяхме тук шест години! Сутрин слънцето влиза в кухнята, а съседите са тихи и поливат мушкатата на стълбището всяка събота...') as z2 \gset
insert into public.listing_photos (listing_id, path, pos, dhash) values (:'z2', :zlo || '/kradena.webp', 4, 1234567890123456788);
select public.publish_listing(:'z2') as p \gset
select t.ok(:'p'::jsonb @> '{"review":"fix","flags":["photo_twin"]}', 'чужда снимка не светва');
delete from public.listing_photos where path like '%kradena.webp'; select t.ok(public.publish_listing(:'z2') @> '{"review":"ok","flags":["copy_text"]}', 'преписан текст сам по себе си не спира, а само се вижда');
select t.act_as(:maria); select t.ok(public.publish_listing(:'l1') @> '{"review":"ok"}', 'а този, от когото са взети, не страда');
select t.act_as(:zlo); delete from public.listings where id = :'z2';

-- ───── един човек с два профила ─────
select t.act_as(t.u(5)); insert into public.cards (user_id, phone) values (t.u(5), '+359 899 000 111');
select t.ok(public.publish_listing(t.flat('Чайка', null, 480 + i, 'Морска 1' || i || ' ап. ' || i)) @> '{"review":"ok"}', 'жилище ' || i || ' от втория профил') from generate_series(1, 2) i;
select t.flat('Бриз') as m4 \gset
select t.ok(public.publish_listing(:'m4') @> '{"review":"ask","flags":["many_flats"],"why":{"many_flats":"3"}}', 'четвъртата наведнъж: питаме чии са, и вторият профил на същия телефон се брои'); select t.ok(public.publish_listing(:'m4', true) @> '{"review":"ok"}', 'с едно натискане светва и тя');
select t.root(); select private.patrol(); select t.ok((select count(*) from public.listings where owner_id = t.u(5) and status = 'active') = 3, 'а обиколката не закача предишните');
update public.listings set status = 'rented' where owner_id in (t.u(5), :zlo);
select t.act_as(t.u(5)); select public.publish_listing(t.flat('Младост', null, 480, 'Лимонена ' || i || ' ап. 2')) from generate_series(1, 2) i;
select t.root(); update public.listings set status = 'rented' where owner_id = t.u(5) and status = 'active'; select t.act_as(t.u(5));
select t.ok(public.publish_listing(t.flat('Виница', null, 480, 'Черешова 3 ап. 9')) @> '{"review":"ask","flags":["many_flats"]}', 'и шестото за година, макар предишните да са отдадени');
select t.root(); update private.rules set top_live = 3, top_year = 5; select t.act_as(t.u(5)); select t.ok(public.publish_listing((select id from public.listings where district = 'Виница'), true) @> '{"review":"fix","flags":["too_many_flats"]}', 'над горната граница едно „мое е“ не стига');
select t.root(); update public.profiles set met_owner = 2 where id = t.u(5); select t.act_as(t.u(5)); select t.ok(public.publish_listing((select id from public.listings where district = 'Виница')) @> '{"review":"ok"}', 'но двама наематели, които са го срещнали, вдигат границата сами');
select t.root(); update public.profiles set met_owner = 0 where id = t.u(5); update public.listings set status = 'draft' where district = 'Виница'; insert into private.person_rules (user_id, max_year) values (t.u(5), 50); select t.act_as(t.u(5));
select t.ok(public.publish_listing((select id from public.listings where district = 'Виница')) @> '{"review":"ok"}', 'и домоуправителят може да я вдигне за един човек'); select t.root(); update private.rules set top_live = 10, top_year = 15;

-- едно жилище от двама души
select t.act_as(t.u(6)); insert into public.cards (user_id, phone) values (t.u(6), '0877 222 333');
select t.flat('Чайка', null, 505, 'Шипка 12, вход Б, апартамент 17') as l6 \gset
select t.ok(public.publish_listing(:'l6') @> '{"review":"ok","flags":["same_address"]}', 'същият адрес от друг човек светва с предупреждение');
select t.root(); select t.ok((select flags from public.listings where id = :'l1') = array['same_address'], 'и до първата обява се вижда');
delete from public.listings where id = :'l6'; select private.patrol(); select t.ok((select flags from public.listings where id = :'l1') = '{}', 'махнат ли едната, предупреждението отпада');

-- ───── сигналите ─────
select t.root(); update public.profiles set created_at = now() - interval '1 hour' where id = t.u(7); delete from public.notices;
select t.act_as(t.u(7)); select public.report_listing(:'l1', 'broker'); select t.act_as(t.u(8)); select public.report_listing(:'l1', 'broker'); select t.act_as(t.u(9)); select public.report_listing(:'l1', 'fake');
select t.root(); select t.ok((select review from public.listings where id = :'l1') = 'ok', 'профил от преди час още не тежи');
select t.act_as(t.u(10)); select public.report_listing(:'l1', 'broker');
select t.root(); select t.ok((select review = 'blocked' and review_note = '3 различни хора сигнализираха. Най-честата причина: обявата е от посредник.' from public.listings where id = :'l1'), 'трима стигат, без домоуправител');
select t.ok((select count(*) from public.notices where kind = 'report_yes') = 4 and exists (select 1 from public.notices where kind = 'review_no' and user_id = :maria), 'всички научават');
update public.notices set created_at = now() - interval '1 minute';
select t.act_as(null); select t.ok(public.mail_batch(:'k') @> '[{"kind":"review_no","auto":true}]', 'писмото казва, че е решила програма');
select t.act_as(:maria); select t.ok(public.can_retry(:'l1'), 'собственикът има втори шанс'); select public.second_chance(:'l1');
select t.ok((select review = 'ok' and status = 'active' and flags = array['reported'] from public.listings where id = :'l1') and not public.can_retry(:'l1'), 'връща я сам, веднъж, и до нея пише, че е имало сигнали');
select t.act_as(:ivan); select t.throws(format('select public.second_chance(%L)', :'l1'), 'not_found', 'чужда обява не се връща');
select public.report_listing(:'l1', 'rented') from (select t.act_as(t.u(i)) from generate_series(11, 11) i) x; select t.act_as(t.u(12)); select public.report_listing(:'l1', 'rented'); select t.act_as(t.u(13)); select public.report_listing(:'l1', 'rented');
select t.root(); select t.ok((select status = 'paused' and review = 'ok' and flags = array['said_rented'] from public.listings where id = :'l1'), 'кажат ли, че е отдадена, само заспива');
select t.act_as(:maria); select t.ok(public.publish_listing(:'l1') @> '{"review":"ok"}', 'и собственикът я буди сам');
select t.root(); update private.log set at = now() - interval '1 day' where what = 'second_chance'; update public.reports set created_at = now() - interval '2 days' where reporter_id = t.u(8);
select t.act_as(t.u(12)); select t.throws(format('select public.report_listing(%L, ''rented'')', :'l1'), 'already_reported', 'същият човек не може да я гаси всеки ден');
select t.act_as(t.u(8)); select t.throws(format('select public.report_listing(%L, ''broker'')', :'l1'), 'already_reported', 'върната ли е от собственика, същите хора не я гасят пак'); select public.report_listing(:'l1', 'scam'); select t.root(); select t.ok((select status from public.reports where listing_id = :'l1' and reporter_id = t.u(8)) = 'new', 'освен ако междувременно са им поискали пари');
select t.ok(private.judge(:'l1') ? 'reported' or (select at from private.log where what = 'second_chance' limit 1) < now() - interval '30 days', 'върнатата от собственика носи предупреждение, докато не я види човек');
delete from public.reports; insert into public.reports (listing_id, reporter_id, reason) select :'l1', t.u(i), 'scam' from generate_series(21, 23) i; delete from private.log where what = 'second_chance'; select private.patrol();
select t.ok((select review = 'blocked' and review_note like '%пари преди оглед%' from public.listings where id = :'l1'), 'трима казват „искат пари преди оглед“: спира');
select t.act_as(:maria); select t.ok(not public.can_retry(:'l1'), 'и автоматично връщане няма'); select t.throws(format('select public.second_chance(%L)', :'l1'), 'ask_human', 'връща я само човек');
select t.act_as(:shef); select public.admin_review(:'l1', 'ok'); select t.root(); select t.ok((select review from public.listings where id = :'l1') = 'ok', 'домоуправителят я връща');

-- ───── да не може да се злоупотреби със сигналите ─────
select t.root(); delete from public.notices; delete from public.reports; delete from private.log;
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) select t.u(i), 'test' || i || '@example.test', jsonb_build_object('name', 'Човек ' || i), now() from generate_series(31, 45) i; update public.profiles set created_at = now() - interval '10 days' where id in (select t.u(i) from generate_series(31, 45) i);
create temp table ceh as select i, null::uuid as id from generate_series(31, 36) i; grant all on ceh to authenticated;
do $$ declare q record; v uuid; begin for q in select * from ceh loop perform t.act_as(t.u(q.i)); v := t.flat('Младост', null, 480 + q.i, 'Улица ' || q.i || ' ап. 4'); perform public.publish_listing(v); update ceh set id = v where i = q.i; end loop; perform t.root(); end $$;
-- трима зложелатели тръгват да гасят всичко
do $$ declare q record; w int; begin for q in select * from ceh order by i loop for w in 41..43 loop perform t.act_as(t.u(w)); perform public.report_listing(q.id, 'broker'); end loop; end loop; perform t.root(); end $$;
select t.ok((select count(*) from ceh c join public.listings l on l.id = c.id where l.review = 'blocked') = 3 and (select count(*) from ceh c join public.listings l on l.id = c.id where l.review = 'ok' and l.status = 'active') = 3, 'трима свалят най-много три обяви за месец, не целия сайт');
select t.act_as(t.u(44)); select public.report_listing(id, 'broker') from ceh limit 3; select t.root(); insert into public.reports (listing_id, reporter_id, reason) select l.id, t.u(44), 'other' from public.listings l where l.id not in (select listing_id from public.reports where reporter_id = t.u(44)) limit 7;
select t.act_as(t.u(44)); select t.throws(format('select public.report_listing(%L, ''broker'')', (select id from public.listings where id not in (select listing_id from public.reports) and status = 'active' limit 1)), 'rate', 'повече от десет сигнала на ден не се приемат');
-- изтрива спряната и пуска наново: втората спряна спира и профила
select t.root(); delete from public.reports; select id as c1 from ceh where i = 31 \gset
select t.act_as(t.u(31)); delete from public.listings where id = :'c1'; select t.flat('Бриз', null, 505, 'Улица 99 ап. 1') as c2 \gset
select public.publish_listing(:'c2'); select t.root(); insert into public.reports (listing_id, reporter_id, reason) select :'c2', t.u(i), 'fake' from generate_series(37, 39) i; select private.weigh_reports(:'c2');
select t.ok((select banned_at is not null and ban_note like 'Две твои обяви%' from public.profiles where id = t.u(31)), 'изтрита и пусната наново обява не помага: втората спряна спира профила');
-- иска пари преди оглед: угасват и другите му обяви
select t.act_as(t.u(40)); insert into public.cards (user_id, phone) values (t.u(40), '0878 400 400'); select t.flat('Чайка', null, 500, 'Морска 1 ап. 1') as s1, t.flat('Бриз', null, 500, 'Морска 2 ап. 2') as s2 \gset
select public.publish_listing(:'s1'), public.publish_listing(:'s2'); select t.root(); insert into public.reports (listing_id, reporter_id, reason) select :'s1', t.u(i), 'scam' from generate_series(37, 39) i; select private.weigh_reports(:'s1');
select t.ok((select count(*) from public.listings where owner_id = t.u(40) and review = 'blocked') = 2 and (select banned_at is not null from public.profiles where id = t.u(40)), 'измамникът угасва наведнъж, с всичките си обяви');
delete from public.listings where id in (select id from ceh union all select :'c2' union all select :'s1' union all select :'s2');

-- ───── кой те посрещна ─────
select t.root(); delete from public.notices; delete from public.reports; delete from private.log;
create temp table hora as select i, t.u(i) as id from generate_series(14, 17) i; grant select on hora to authenticated;
insert into public.cards (user_id, phone, work, people) select id, '0876 000 0' || i, 'Тест', 1 from hora;
do $$ declare i int; v uuid; l uuid := (select id from public.listings where owner_id = t.u(1)); begin
  for i in 14..17 loop perform t.act_as(t.u(i)); v := public.ring_listing(l, 'Здравейте!'); perform t.act_as(t.u(1)); perform public.answer_ring(v, i < 17); perform t.root(); end loop; end $$;
select t.act_as(t.u(14)); select id as r14 from public.rings \gset
select t.throws(format('select public.vote(%L, ''измислица'')', :'r14'), 'bad_vote', 'гласува се само с готовите отговори');
select t.act_as(t.u(17)); select id as r17 from public.rings \gset
select t.throws(format('select public.vote(%L, ''broker'')', :'r17'), 'not_open', 'който не е пуснат, не съди');
select t.act_as(:ivan); select t.throws(format('select public.vote(%L, ''broker'')', :'r14'), 'not_found', 'чужд разговор не се оценява');
select t.root(); insert into public.slots (listing_id, starts_at, ring_id) values (:'l1', now() - interval '4 hours', :'r14'); select private.patrol(); select private.patrol();
select t.ok((select count(*) from public.notices where kind = 'how_was' and user_id = t.u(14)) = 1, 'след огледа питаме веднъж');
delete from public.notices where kind = 'how_was'; create or replace function private.is_day() returns boolean language sql stable as $$ select false $$; select private.patrol(); select t.ok(not exists (select 1 from public.notices where kind = 'how_was'), 'нощем не питаме'); create or replace function private.is_day() returns boolean language sql stable as $$ select true $$; select private.patrol(); select t.ok(exists (select 1 from public.notices where kind = 'how_was'), 'питаме на сутринта');
select t.act_as(t.u(14)); select public.vote(:'r14', 'owner');
select t.root(); select t.ok((select met_owner from public.profiles where id = :maria) = 0, 'похвала от човек, който е звънял само тук, не брои');
select t.ok(not exists (select 1 from public.notices where kind = 'how_was' and read_at is null), 'отговори ли, въпросът се прибира');
insert into public.rings (listing_id, tenant_id, owner_id, status) select (select id from public.listings where owner_id = :zlo limit 1), t.u(14), :zlo, 'open';
select t.act_as(t.u(14)); select public.vote(:'r14', 'owner'); select t.root(); select t.ok((select met_owner from public.profiles where id = :maria) = 1, 'а от човек, който наистина търси, брои');
select t.act_as(null); select t.ok((select met_owner from public.profiles where id = :maria) = 1, 'и се вижда от всички');

-- двама казват „брокер“
select t.root(); update public.listings set status = 'active', confirmed_at = now() where owner_id = :zlo;
insert into public.rings (listing_id, tenant_id, owner_id, status, answered_at) select (select id from public.listings where owner_id = :zlo limit 1), t.u(i), :zlo, 'open', now() from generate_series(15, 16) i;
update public.rings set answered_at = now() where owner_id = :zlo;
update public.cards set phone = '0876 111 111' where user_id in (t.u(15), t.u(16));
select t.act_as(t.u(15)); select public.vote((select id from public.rings where owner_id = :zlo), 'broker'); select t.act_as(t.u(16)); select public.vote((select id from public.rings where owner_id = :zlo), 'broker');
select t.root(); select t.ok((select banned_at is null from public.profiles where id = :zlo), 'двама с един телефон са един глас');
select t.act_as(t.u(14)); select public.vote((select id from public.rings where owner_id = :zlo), 'broker');
select t.root(); select t.ok((select banned_at is not null and ban_note like '2 души%' from public.profiles where id = :zlo) and not exists (select 1 from public.listings where owner_id = :zlo and status = 'active' and review = 'ok'), 'двама различни спират профила и обявите му');
select t.act_as(t.u(5)); select t.ok(public.publish_listing((select id from public.listings where district = 'Виница')) -> 'flags' ? 'banned_phone', 'другият профил на същия телефон също не светва');
-- един посредник с два профила: по един глас за всеки стигат
select t.root(); insert into public.cards (user_id, phone) values (t.u(28), '0879 282 929'), (t.u(29), '0879282929'); insert into public.listings (owner_id, kind, city, district, area, price, status) values (t.u(28), 'two', 'Варна', 'Чайка', 60, 500, 'paused'), (t.u(29), 'two', 'Варна', 'Чайка', 61, 500, 'paused');
insert into public.rings (listing_id, tenant_id, owner_id, status, answered_at) select l.id, t.u(case l.owner_id when t.u(28) then 21 else 22 end), l.owner_id, 'open', now() from public.listings l where l.owner_id in (t.u(28), t.u(29));
select t.act_as(t.u(21)); select public.vote((select id from public.rings where owner_id = t.u(28)), 'broker'); select t.act_as(t.u(22)); select public.vote((select id from public.rings where owner_id = t.u(29)), 'broker');
select t.root(); select t.ok((select banned_at is not null from public.profiles where id = t.u(29)), 'гласовете за двата профила на един телефон се събират');
select t.act_as(:maria); select t.ok(public.my_ban() is null, 'който не е спрян, няма какво да чете');
select t.act_as(:zlo); select t.ok(public.my_ban() @> '{"retry":true}' and public.my_ban() ->> 'note' like '2 души%', 'спреният вижда защо'); select t.ok(public.can_retry(), 'спреният от автомата има втори шанс'); select public.second_chance();
select t.root(); select t.ok((select banned_at is null from public.profiles where id = :zlo) and exists (select 1 from public.listings where owner_id = :zlo and review = 'ok' and status = 'active'), 'връща се сам, с обявите');
select private.weigh_votes(:zlo); select t.ok((select banned_at is null from public.profiles where id = :zlo), 'старите гласове вече не тежат');
update public.votes set created_at = now() + interval '1 second' where about_id = :zlo; select private.weigh_votes(:zlo);
select t.act_as(:zlo); select t.ok(not public.can_retry(), 'втори път няма автоматично връщане'); select t.throws('select public.second_chance()', 'no_chance', 'и през задната врата');
select public.delete_me(); select t.root();
select t.ok(private.phone_blocked('899000111', t.u(20)) and not exists (select 1 from private.blocklist where value like '%899000111%'), 'изтрие ли профила си, телефонът остава само като отпечатък');

-- брокер звъни на собственик
select t.act_as(t.u(18)); insert into public.cards (user_id, phone, work, people) values (t.u(18), '0876 777 888', 'Консултант', 1);
select t.ok(public.ring_listing(:'l1', 'Имам сериозен клиент за вашия имот') is null and not exists (select 1 from public.rings where tenant_id = t.u(18)), '„имам клиент“ не стига до собственика');
select public.ring_listing(:'l1', 'Интересува ме квартирата') as r18 \gset
select t.act_as(:maria); select t.throws(format('select public.vote(%L, ''owner'')', :'r18'), 'bad_vote', 'собственикът казва само „брокер“'); select public.vote(:'r18', 'broker');
select t.ok((select status from public.rings where id = :'r18') = 'declined', 'и звънецът му се прибира'); select t.root(); select t.ok(exists (select 1 from public.notices where kind = 'declined' and user_id = t.u(18)), 'а той научава, че не са му отворили');

-- ───── обиколката ─────
select t.act_as(t.u(6)); select t.flat('Изгрев') as l7 \gset
select public.publish_listing(:'l7'); update public.profiles set name = 'Мечта Имоти' where id = t.u(6);
select t.root(); select private.patrol(); select t.ok((select status = 'paused' and flags = array['agency_name'] from public.listings where id = :'l7'), 'сменено име се хваща до час и се пита');
select t.act_as(:shef); select public.admin_status(:'l7', 'active'); select t.root(); select private.patrol();
select t.ok((select status from public.listings where id = :'l7') = 'active', 'каквото домоуправителят е пуснал, автоматът не го гони пак');

-- ───── супер админът ─────
select t.act_as(:ivan);
select t.throws(x, 'not_admin', 'само за домоуправителя: ' || x) from unnest(array['select public.admin_people()', 'select public.admin_person(t.u(1))', 'select public.admin_set_person(t.u(2), ''{"checked":true}'')', 'select public.admin_delete_person(t.u(1))',
  'select public.admin_status(gen_random_uuid(), ''active'')', 'select public.admin_delete_listing(gen_random_uuid())', 'select public.admin_log()', 'select public.admin_undo(1)', 'select public.admin_rules()', 'select public.admin_save_rules(''{"auto":false}'')',
  'select public.admin_block(''word'',''наем'')', 'select public.admin_unblock(''word'',''наем'')', 'select public.admin_digest()']) x;
update public.listings set price = 1 + price where id = :'l1'; select t.root(); select t.ok((select price from public.listings where id = :'l1') = 510, 'чужда обява не се редактира');
select t.act_as(null); select t.throws('select public.admin_people()', 'permission denied', 'отвън пултът не съществува'); select t.throws('select * from private.rules', 'permission denied', 'и правилата не се четат'); select t.throws('select * from public.votes', 'permission denied', 'и гласовете');
select t.act_as(t.u(14)); select t.ok((select count(*) from public.votes) = (select count(*) from public.votes where voter_id = t.u(14)), 'човек вижда само своя глас');
select t.act_as(:shef);
select t.ok((public.admin_people('TEST1@') ->> 'total')::int = 1 and public.admin_people('test1@') -> 'rows' -> 0 ->> 'phone' = '0888 555 001', 'намира човек по имейл');
select t.ok(public.admin_people('+359888555001') -> 'rows' -> 0 ->> 'email' = 'test1@example.test', 'и по телефон');
select t.ok(public.admin_people((select code from public.listings where id = :'l1')) -> 'rows' -> 0 ->> 'email' = 'test1@example.test', 'и по номер на обява');
select t.ok((public.admin_people('', 'brokers') ->> 'total')::int >= 1 and (public.admin_people('', 'all', 5, 0) -> 'rows') is not null and jsonb_array_length(public.admin_people('', 'all', 5, 5) -> 'rows') = 5, 'филтри и страници');
select t.ok(jsonb_array_length(public.admin_person(t.u(18)) -> 'votes') = 1 and public.admin_person(:maria) ->> 'met_owner' = '1', 'досието на човек');
select public.admin_set_person(:maria, '{"checked":true,"max_live":7}'); select t.ok(public.admin_person(:maria) @> '{"checked":true,"max_live":7}', 'сменя правилата за един човек');
select public.admin_set_person(t.u(19), '{"admin":true}'); select t.throws('select public.admin_set_person(t.u(4), ''{"admin":false}'')', 'is_admin', 'себе си не се маха');
select t.act_as(t.u(19)); select t.throws('select public.admin_set_person(t.u(20), ''{"admin":true}'')', 'not_founder', 'нови домоуправители прави само основателят'); select t.throws('select public.admin_ban(t.u(4), true)', 'is_admin', 'и основателят не се гони');
select t.act_as(:shef); select public.admin_set_person(t.u(19), '{"admin":false}');
update public.listings set price = 520, title = 'Поправено от домоуправителя' where id = :'l1'; select t.ok((select price from public.listings where id = :'l1') = 520, 'редактира всяка обява');
select t.ok(public.admin_log(null, 'mine') -> 0 @> '{"what":"edited","note":"price, title"}', 'и остава следа какво е пипнато'); select t.root(); select t.ok(exists (select 1 from public.notices where kind = 'edited' and user_id = :maria), 'а собственикът научава'); select t.act_as(:shef);
select t.ok((select count(*) from public.messages) = 0 and (select count(*) from public.rings) = 0, 'но чужди разговори не чете');
select public.admin_save_rules('{"max_live":4,"stop_votes":3,"mail":"never","per_day":80}'); select t.ok(public.admin_rules() @> '{"max_live":4,"stop_votes":3,"mail":"never","per_day":80,"auto":true}', 'сменя правилата на сайта');
select t.throws('select public.admin_save_rules(''{"max_live":0}'')', 'bad_rule', 'безсмислено правило не минава'); select t.throws('select public.admin_save_rules(''{"mail":"понякога"}'')', 'bad_rule', 'и непознато');
select public.admin_block('word', 'Морска Мечта', 'агенция'); select t.throws('select public.admin_block(''phone'', ''12'')', 'bad_rule', 'половин телефон не се забранява');
select t.act_as(:maria); update public.listings set about = 'Обаждайте се в морска мечта.' where id = :'l1'; select t.ok((select status from public.listings where id = :'l1') = 'paused', 'забранена от него дума гаси обявата');
select t.act_as(:shef); select t.ok(public.admin_log() -> 0 @> '{"what":"paused","auto":true}', 'дневникът показва решението'); select public.admin_undo((public.admin_log() -> 0 ->> 'id')::bigint);
select t.root(); select t.ok(exists (select 1 from public.notices where kind = 'review_ok' and user_id = :maria), 'собственикът научава, че пак свети'); select t.act_as(:shef);
select t.ok((select status = 'active' and review = 'ok' from public.listings where id = :'l1') and exists (select 1 from jsonb_array_elements(public.admin_log()) x where x ->> 'what' = 'paused' and x ->> 'undone_at' is not null), '„Върни“ я светва пак');
select public.admin_unblock('word', 'морска мечта'); select t.ok(public.admin_rules() -> 'blocklist' = '[]', 'забраната се маха');
select public.admin_block('phone', '0888 555 001'); select t.ok((select flags from public.listings where id = :'l1') = array['banned_phone'], 'забранен телефон гаси веднага'); select public.admin_unblock('phone', '0888 555 001');
select public.admin_ban(t.u(6), true, 'Агенция е.'); select t.act_as(t.u(6)); select t.ok(not public.can_retry(), 'решеното от човек не се връща само'); select t.throws('select public.second_chance()', 'ask_human', 'за него се пише');
select t.act_as(:shef); select public.admin_undo((select (x ->> 'id')::bigint from jsonb_array_elements(public.admin_log()) x where x ->> 'what' = 'banned' and not (x ->> 'auto')::boolean limit 1));
select t.root(); select t.ok((select banned_at is null from public.profiles where id = t.u(6)), 'и спрян профил се връща с едно копче');
select t.act_as(:shef); select public.admin_delete_listing(:'l7', 'Снимките са чужди.'); select t.root(); select t.ok((select body like '%Снимките са чужди.' from public.notices where kind = 'removed' and user_id = t.u(6)), 'изтрита от домоуправителя обява идва с причина'); select t.act_as(:shef); select public.admin_delete_person(t.u(20)); select t.throws('select public.admin_delete_person(t.u(4))', 'is_admin', 'себе си не трие');
select t.root(); select t.ok(not exists (select 1 from public.listings where id = :'l7') and not exists (select 1 from auth.users where id = t.u(20)), 'трие обява и човек');
select t.act_as(:shef); select t.ok(jsonb_array_length(public.admin_overview() -> 'days') = 30 and (public.admin_overview() ->> 'live')::int >= 0, 'таблото брои');

-- втора стъпка при вход
select t.root(); insert into auth.mfa_factors (user_id, status) values (:shef, 'verified');
select t.act_as(:shef); select t.throws('select public.admin_people()', 'not_admin', 'само с парола пултът вече не се отваря');
select t.act_as(:shef, 'aal2'); select t.ok((public.admin_people() ->> 'total')::int > 5, 'с втората стъпка се отваря'); select t.root(); delete from auth.mfa_factors;

-- ───── писмата до домоуправителя ─────
select t.root(); delete from public.notices; update private.rules set mail = 'week';
select t.act_as(null); select set_config('request.headers', '{"cf-connecting-ip":"203.0.113.7"}', true);
select public.write_letter('question', 'Деница', 'deni@example.test', 'Мога ли да пусна стая под наем?'); select t.root(); select t.ok(not exists (select 1 from public.notices), 'обикновен въпрос чака в пулта');
select t.act_as(null); select public.write_letter('data', 'Деница', 'deni@example.test', 'Искам копие от данните си, моля.'); select t.root(); select t.ok((select count(*) from public.notices where kind = 'letter' and user_id = :shef) = 1, 'писмо със срок по закон стига веднага');
select t.act_as(null); select public.write_letter('mistake', 'Портиерът', 'domofon@kvartiribezposrednik.com', 'Счупена страница ' || i, '/') from generate_series(1, 2) i; select t.root(); select t.ok((select count(*) from public.notices where kind = 'letter' and body like 'Портиерът%') = 2 and (select count(*) from public.letters where name = 'Портиерът' and done_at is null) = 1, 'счупен сайт стига веднага, а в кутията стои само последното'); update public.letters set done_at = now() where name = 'Портиерът';
select private.digest(); select t.ok((select body::jsonb @> '{"letters":2}' and (body::jsonb ->> 'refused')::int > 0 from public.notices where kind = 'digest'), 'седмичният отчет събира всичко');
update private.rules set mail = 'never'; delete from public.notices; select private.digest(); select t.ok(not exists (select 1 from public.notices), 'спре ли го, не идва');
select t.act_as(:shef); select public.admin_digest(); select t.ok((select count(*) from public.notices where kind = 'digest') = 1, 'но може да го поиска веднага');

-- ───── свободният ред, както е по начало: обявата свети, а домоуправителят получава писмо ─────
select t.root(); update private.rules set ask = false, mail = 'week', stop_votes = 2, max_live = 3; delete from public.notices; delete from private.log; delete from private.cleared; delete from public.votes; delete from public.reports;
create function t.mail(p_kind text) returns setof public.notices language sql security definer as $$ select * from public.notices where kind = p_kind and user_id = t.u(4) order by id $$; grant execute on function t.mail(text) to anon, authenticated;
select t.act_as(t.u(21)); select t.flat('Бриз', 'Агенция Мечта предлага светъл апартамент.', 470) as s1 \gset
select public.publish_listing(:'s1') as p \gset
select t.ok(:'p'::jsonb @> '{"status":"active","review":"ok","flags":[]}', 'дума като „агенция“: светва веднага и без въпрос'); select t.ok((select flags = '{}' from public.listings where id = :'s1'), 'а в самата обява не пише, че ни съмнява');
select t.root(); select t.ok((select count(*) from t.mail('doubt')) = 1 and (select body = 'broker_words: агенция' and listing_id = :'s1' from t.mail('doubt')), 'домоуправителят получава една вест, с причината');
select private.patrol(); select private.patrol(); select t.act_as(t.u(21)); select public.publish_listing(:'s1'); select t.root(); select t.ok((select count(*) from t.mail('doubt')) = 1 and (select status = 'active' from public.listings where id = :'s1'), 'за същото не пишем втори път и обиколката не я гаси');
-- честната обява не дава повод за писмо
select t.act_as(t.u(22)); select t.flat('Чайка', 'Предлагаме Ви просторен апартамент, без посредници и без комисион.', 520) as s2 \gset
select t.ok(public.publish_listing(:'s2') @> '{"review":"ok","flags":[]}', 'честната свети'); select t.root(); select t.ok((select count(*) from t.mail('doubt')) = 1, 'и за нея никой не получава писмо');
-- поискал е комисион, махнал е думата: свети, но се знае
select t.act_as(t.u(23)); select t.flat('Левски', 'Просторен. Комисион 50%.', 500) as s3 \gset
select t.ok(public.publish_listing(:'s3') @> '{"review":"fix","flags":["fee_words"]}', 'комисион не минава и при свободния ред'); update public.listings set about = 'Просторен.' where id = :'s3'; select t.ok(public.publish_listing(:'s3') @> '{"review":"ok"}', 'махне ли го, свети');
select t.root(); select t.ok(exists (select 1 from t.mail('doubt') where listing_id = :'s3' and body = 'before: комисион 50%'), 'но домоуправителят научава какво е искал първо');
-- чужда снимка: сама е предупреждение, с ниска цена не минава
update public.listing_photos set dhash = 1234567890123456788, created_at = now() - interval '3 days' where id = (select id from public.listing_photos where listing_id = :'s2' order by pos limit 1);
select t.act_as(t.u(24)); select t.flat('Виница', 'Тих и светъл.', 460) as s4 \gset
insert into public.listing_photos (listing_id, path, pos, dhash) values (:'s4', t.u(24) || '/chuzhda.webp', 3, 1234567890123456788);
select t.ok(public.publish_listing(:'s4') @> '{"review":"ok","flags":["photo_twin"]}', 'повторена снимка: свети с предупреждение'); select t.root(); select private.patrol();
select t.ok((select status = 'active' and flags = array['photo_twin'] from public.listings where id = :'s4') and exists (select 1 from t.mail('doubt') where listing_id = :'s4' and body = 'photo_twin'), 'предупреждението остава и след обиколката, а домоуправителят има писмо');
select t.act_as(t.u(24)); update public.listings set price = 60 where id = :'s4'; select t.ok(public.publish_listing(:'s4') @> '{"review":"fix"}' and public.publish_listing(:'s4') -> 'flags' @> '["photo_twin"]', 'чужда снимка и цена за стръв: това вече не минава');
update public.listings set price = 460 where id = :'s4'; select public.publish_listing(:'s4');
-- снимка, добавена към жива обява
select t.act_as(t.u(25)); select t.flat('Галата', 'Тих.', 450) as s5 \gset
select public.publish_listing(:'s5'); insert into public.listing_photos (listing_id, path, pos, dhash) values (:'s5', t.u(25) || '/chuzhda.webp', 3, 1234567890123456788); select t.root();
select t.ok((select status = 'active' and flags = array['photo_twin'] from public.listings where id = :'s5') and exists (select 1 from t.mail('doubt') where listing_id = :'s5'), 'и добавената по-късно само се отбелязва');
-- много жилища: едно писмо за човека, а не за всяка обява
select t.act_as(t.u(26)); select public.publish_listing(t.flat('Младост', null, 480, 'Дъбова ' || i || ' ап. 3')) from generate_series(1, 6) i;
select t.root(); select t.ok((select count(*) from public.listings where owner_id = t.u(26) and status = 'active') = 6 and (select count(*) from t.mail('doubt') n join public.listings l on l.id = n.listing_id where l.owner_id = t.u(26)) = 1, 'шест жилища светят, а писмото е едно');
-- сигнал и глас
select t.act_as(:ivan); select public.report_listing(:'s2', 'rented'); select t.root(); select t.ok((select count(*) from t.mail('report')) = 0, '„вече е отдадена“ не е злоупотреба');
select t.act_as(:maria); select public.report_listing(:'s1', 'broker', 'Вдигна ми агенция.'); select t.root(); select t.ok((select body from t.mail('report')) = 'broker: Вдигна ми агенция.', 'първият сигнал за брокер стига веднага');
insert into public.cards (user_id, work, people) values (t.u(27), 'Учител', 1) on conflict do nothing; insert into public.rings (listing_id, tenant_id, owner_id, status, answered_at) values (:'s2', t.u(27), t.u(22), 'open', now()) returning id as sr \gset
select t.act_as(t.u(27)); select public.vote(:'sr', 'broker'); select t.root(); select t.ok(exists (select 1 from t.mail('doubt') where listing_id = :'s2' and body = 'met_broker'), 'наемател каже ли „брокер“, домоуправителят знае още същата минута');
select t.act_as(t.u(22)); select public.vote(:'sr', 'broker'); select t.root(); select t.ok((select body = t.u(27) || ';Човек 27;rang_broker' from t.mail('doubt_man')), 'и когато собственик каже, че му звъни брокер');
-- програмата спре ли нещо, пише се само това
insert into public.reports (listing_id, reporter_id, reason) values (:'s1', t.u(28), 'broker'), (:'s1', t.u(10), 'broker'); select private.patrol();
select t.ok((select review = 'blocked' from public.listings where id = :'s1') and exists (select 1 from t.mail('auto_stop') where listing_id = :'s1') and not exists (select 1 from public.notices where user_id = :shef and listing_id = :'s1' and kind in ('doubt', 'report')), 'трима: спряна е и писмото е едно, че е спряна');
-- решението от самото писмо
select private.desk_token(:shef, :'s4') as k4 \gset
select private.desk_token(:shef, :'s1') as k1 \gset
select t.act_as(null); select public.by_letter(:'k4') as v \gset
select t.ok(:'v'::jsonb @> '{"district":"Виница","status":"active","review":"ok","homes":1}' and :'v'::jsonb -> 'why' @> '[{"what":"doubt","note":"photo_twin"}]' and jsonb_array_length(:'v'::jsonb -> 'photos') = 4, 'ключът от писмото показва обявата и защо, без вход');
select t.ok(public.by_letter(:'k4', 'stop', 'Снимките са чужди.') @> '{"review":"blocked","review_note":"Снимките са чужди."}', 'с едно натискане я спира'); select t.ok((select count(*) from public.listings where id = :'s4') = 0, 'и никой вече не я вижда');
select t.root(); select t.ok(exists (select 1 from public.notices where kind = 'review_no' and user_id = t.u(24) and body = 'Снимките са чужди.') and exists (select 1 from private.log where what = 'stopped' and not auto and by_id = :shef and listing_id = :'s4'), 'собственикът научава причината, а в дневника пише кой е решил');
select t.act_as(null); select t.ok(public.by_letter(:'k4', 'ok') @> '{"status":"active","review":"ok"}', 'и я връща'); select t.ok((select flags = '{}' from public.listings where id = :'s4'), 'наред ли е, предупреждението пада'); select t.root(); select private.patrol(); select t.ok((select flags = '{}' from public.listings where id = :'s4'), 'и не се връща');
select t.act_as(null); select t.ok(public.by_letter(:'k1', 'ok') @> '{"status":"active","review":"ok"}', 'връща и каквото е спряла програмата');
select t.act_as(:shef); select t.ok(public.admin_case(:'s4') @> '{"district":"Виница"}', 'същото се вижда и от пулта'); select t.act_as(t.u(9)); select t.throws(format('select public.admin_case(%L)', :'s4'), 'not_admin', 'но не от всеки'); select t.act_as(null);
select t.throws(format('select public.by_letter(%L)', overlay(:'k4' placing 'ffff' from 90)), 'old_link', 'подправен ключ не минава'); select t.throws('select public.by_letter(''x'')', 'old_link', 'и измислен');
select t.throws(format('select public.by_letter(%L, ''stop'')', split_part(:'k4', '.', 1) || '.' || :'s2' || '.' || split_part(:'k4', '.', 3) || '.' || split_part(:'k4', '.', 4)), 'old_link', 'ключът е само за своята обява');
select t.root(); select private.desk_sign(:shef || '.' || :'s4' || '.' || to_char(now() - interval '1 day', 'YYYYMMDD')) as old \gset
select private.desk_token(t.u(9), :'s4') as chuzhd \gset
select t.act_as(null); select t.throws(format('select public.by_letter(%L)', :'old'), 'old_link', 'след трийсет дни не важи'); select t.throws(format('select public.by_letter(%L, ''stop'')', :'chuzhd'), 'old_link', 'и важи само за домоуправител');
select t.ok(auth.uid() is null, 'след решението никой не остава домоуправител');
-- писмата за пулта: с ключ, без копче за отписване
select t.root(); update public.notices set created_at = now() - interval '1 minute' where user_id = :shef; delete from public.notices where user_id <> :shef; insert into public.quiet (user_id, what) values (:shef, 'all') on conflict do nothing;
select public.mail_batch((select key from private.mail_key)) as b \gset
select t.ok((select bool_and(x ->> 'stop' is null) and bool_or(x ->> 'kind' = 'doubt' and x ->> 'key' like t.u(4) || '%' and x ->> 'who' = 'Човек 24' and x ->> 'note' is not null) and bool_or(x ->> 'kind' = 'auto_stop') and bool_or(x ->> 'kind' = 'doubt_man') from jsonb_array_elements(:'b'::jsonb) x), 'писмата носят ключ, името и текста и идват, дори да си спрял вестите');
update private.rules set alert = false; delete from public.notices; select t.act_as(t.u(30)); select public.publish_listing(t.flat('Аспарухово', 'Агенция Мечта предлага.', 470)); select t.root(); select t.ok(not exists (select 1 from public.notices where user_id = :shef) and exists (select 1 from private.log where what = 'doubt' and user_id = t.u(30)), 'изключи ли ги, идват само в дневника');

select t.root(); select private.tidy(); select private.sweep(); select count(*) || ' проверки минаха' from t.log;
rollback;
