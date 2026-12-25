-- Тестове на правилата за достъп. Всичко е в транзакция и се връща обратно.
-- Локално: psql -v ON_ERROR_STOP=1 -f supabase/tests/rules_test.sql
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
create function t.act_as(p uuid) returns void language plpgsql as $$
begin
  if p is null then perform set_config('request.jwt.claims', '{"role":"anon"}', true); perform set_config('role', 'anon', true);
  else perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true); perform set_config('role', 'authenticated', true); end if;
end $$;
create function t.root() returns void language sql as $$ select set_config('role', 'postgres', true); $$;
grant execute on all functions in schema t to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at)
select ('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid, 'test' || i || '@example.test', jsonb_build_object('name', 'Човек ' || i), now() from generate_series(1, 20) i;
\set maria '''00000000-0000-4000-8000-000000000001'''
\set ivan  '''00000000-0000-4000-8000-000000000002'''
\set zlo   '''00000000-0000-4000-8000-000000000003'''
\set shef  '''00000000-0000-4000-8000-000000000004'''
select t.ok((select name from public.profiles where id = :maria) = 'Човек 1', 'нов потребител получава профил');
insert into public.admins values (:shef);

-- Мария прави чернова
select t.act_as(:maria);
insert into public.cards (user_id, phone) values (:maria, '0888 555 001');
insert into public.listings (kind, city, district, about, area, price) values ('two', 'Варна', 'Чайка', 'Светъл, с тераса. Без посредник и без комисион, агенции да не звънят.', 58, 480);
select id as l1 from public.listings where owner_id = :maria \gset
insert into public.listing_places (listing_id, address, bell) values (:'l1', 'ул. Примерна 12, вх. Б, ап. 17', 'Мария');
select t.throws(format('select public.publish_listing(%L)', :'l1'), 'need_photos', 'без 3 снимки не се пуска');
insert into public.listing_photos (listing_id, path, pos, dhash) values (:'l1', :maria || '/a.webp', 0, 1234567890123456789), (:'l1', :maria || '/b.webp', 1, 2234567890123456789), (:'l1', :maria || '/c.webp', 2, 3234567890123456789);
select t.throws(format('update public.listings set status = ''active'' where id = %L', :'l1'), 'permission denied', 'статусът не се сменя директно');
select t.throws(format('update public.listings set review = ''ok'' where id = %L', :'l1'), 'permission denied', 'прегледът не се сменя директно');
select t.throws(format('update public.listings set owner_id = %L where id = %L', :ivan, :'l1'), 'permission denied', 'собственикът не се сменя');
select t.act_as(null);
select t.ok((select count(*) from public.listings) = 0, 'чернова не се вижда от непознати');

select t.act_as(:maria);
update public.listings set about = 'Звъни на 0888 555 001' where id = :'l1';
select t.throws(format('select public.publish_listing(%L)', :'l1'), 'phone_in_text', 'телефон в текста се отказва');
update public.listings set about = 'Светъл, с тераса. Без посредник и без комисион, агенции да не звънят.' where id = :'l1';
select t.ok((public.publish_listing(:'l1') ->> 'review') = 'ok', 'честна обява минава веднага');

-- Непознат гледа
select t.act_as(null);
select t.ok((select count(*) from public.listings) = 1, 'жива обява се вижда от всички');
select t.ok((select count(*) from public.listing_photos where listing_id = :'l1') = 3, 'снимките се виждат с обявата');
select t.ok((select name from public.profiles where id = :maria) = 'Човек 1', 'малкото име на собственика се вижда');
select t.ok((select count(*) from public.profiles) = 1, 'другите хора не се виждат');
select t.throws('select * from public.listing_places', 'permission denied', 'точният адрес е скрит за непознати');
select t.throws('select * from public.cards', 'permission denied', 'телефоните са скрити за непознати');
select t.throws('select * from public.rings', 'permission denied', 'звъненията са скрити за непознати');
select t.throws('select dhash from public.listing_photos', 'permission denied', 'отпечатъците на снимките са скрити');
select t.throws(format('select public.ring_listing(%L)', :'l1'), 'permission denied', 'без вход не се звъни');
select t.throws('insert into public.listings (kind, city, district, area, price) values (''two'',''Варна'',''Чайка'',50,400)', 'permission denied', 'без вход не се пуска обява');

-- Иван звъни
select t.act_as(:ivan);
select t.ok((select count(*) from public.listing_places) = 0, 'адресът е скрит и за влезли');
select t.ok((select count(*) from public.cards) = 0, 'чужд телефон не се вижда');
select t.throws(format('select public.ring_listing(%L)', :'l1'), 'need_card', 'без „Кой е?“ не се звъни');
insert into public.cards (user_id, phone, work, people, about) values (:ivan, '0888 555 002', 'Лекар', 2, 'Спокойни сме.');
select public.ring_listing(:'l1', 'Здравей, Мария!') as r1 \gset
select t.throws(format('select public.ring_listing(%L)', :'l1'), 'already_rang', 'два пъти не се звъни');
select t.ok(public.ring_contact(:'r1') is null, 'преди да отворят няма телефон');
select t.throws(format('insert into public.messages (ring_id, body) values (%L, ''хей'')', :'r1'), 'row-level security', 'преди да отворят не се пише');
select t.throws(format('select public.answer_ring(%L, true)', :'r1'), 'not_found', 'наемателят не си отваря сам');
select t.throws(format('update public.rings set status = ''open'' where id = %L', :'r1'), 'permission denied', 'звъненето не се променя директно');

-- Мария вижда кой е
select t.act_as(:maria);
select t.throws(format('select public.ring_listing(%L)', :'l1'), 'own_listing', 'на себе си не се звъни');
select t.ok((select card ->> 'work' from public.rings where id = :'r1') = 'Лекар', 'собственикът вижда визитката');
select t.ok((select card ? 'phone' from public.rings where id = :'r1') is false, 'във визитката няма телефон');
select t.ok((select count(*) from public.notices where kind = 'ring') = 1, 'собственикът получава известие');
insert into public.slots (listing_id, starts_at) values (:'l1', now() + interval '2 days'), (:'l1', now() + interval '3 days');
select id as s1 from public.slots order by starts_at limit 1 \gset
select id as s2 from public.slots order by starts_at desc limit 1 \gset
select t.act_as(:ivan);
select t.throws(format('select public.book_slot(%L)', :'s1'), 'not_open', 'оглед само след отваряне');
select t.act_as(:maria);
select public.answer_ring(:'r1', true, 'Заповядай!');
select t.throws(format('select public.answer_ring(%L, false)', :'r1'), 'already_answered', 'отговорът е един');
select t.ok((select rings_got = 1 and rings_answered = 1 from public.profiles where id = :maria), 'статистиката на отговорите се брои');

-- След отваряне
select t.act_as(:ivan);
select t.ok((public.ring_contact(:'r1') ->> 'phone') = '0888 555 001', 'след отваряне телефонът се вижда');
select t.ok((public.ring_contact(:'r1') ->> 'address') like 'ул. Примерна%', 'след отваряне адресът се вижда');
insert into public.messages (ring_id, body) values (:'r1', 'Благодаря!');
select t.ok((select count(*) from public.messages) = 2, 'двете страни си пишат');
select t.throws(format('insert into public.messages (ring_id, body, sender_id) values (%L, ''фалшиво'', %L)', :'r1', :maria), 'permission denied', 'не може да се пише от чуждо име');
select public.book_slot(:'s1');
select t.ok((select count(*) from public.my_viewings()) = 1, 'огледът е записан');
select public.book_slot(:'s2');
select t.ok((select count(*) from public.my_viewings()) = 1, 'нов час освобождава стария');
select t.throws('select ring_id from public.slots', 'permission denied', 'кой е записал часа не се вижда');

-- Любопитен трети
select t.act_as(:zlo);
insert into public.cards (user_id, work, people) values (:zlo, 'Любопитен', 1);
select t.ok((select count(*) from public.messages) = 0 and (select count(*) from public.rings) = 0, 'чужд разговор не се вижда');
select t.ok(public.ring_contact(:'r1') is null, 'чужд контакт не се дава');
select t.throws(format('insert into public.messages (ring_id, body) values (%L, ''хей'')', :'r1'), 'row-level security', 'в чужд разговор не се пише');
select t.throws(format('select public.leave_ring(%L)', :'r1'), 'not_found', 'чужд разговор не се затваря');
update public.listings set price = 50 where id = :'l1';
select t.ok((select price from public.listings where id = :'l1') = 480, 'чужда обява не се променя');
delete from public.listings where id = :'l1';
select t.ok((select count(*) from public.listings where id = :'l1') = 1, 'чужда обява не се трие');
select t.throws(format('select public.publish_listing(%L)', :'l1'), 'not_found', 'чужда обява не се пуска');
select t.throws('select public.admin_overview()', 'not_admin', 'админ панелът е заключен');
select t.throws(format('select public.admin_ban(%L, true)', :maria), 'not_admin', 'само домоуправителят гони');
select t.throws(format('insert into public.admins values (%L)', :zlo), 'permission denied', 'никой не се прави сам на домоуправител');
select t.throws(format('insert into public.proofs (listing_id, path) values (%L, %L)', :'l1', :maria || '/x.pdf'), 'row-level security', 'документ само в своя папка');
select t.throws(format('insert into storage.objects (bucket_id, name) values (''photos'', %L)', :maria || '/x.webp'), 'row-level security', 'файл само в своя папка');
update public.site set operator = 'Аз съм шефът';
select t.root();
select t.ok((select operator from public.site) is null, 'данните на сайта пише само домоуправителят');

-- Брокер с чужди снимки
select t.root(); update public.listing_photos set created_at = now() - interval '2 days' where owner_id = :maria;
select t.act_as(:zlo);
insert into public.listings (kind, city, district, about, area, price) values ('two', 'Варна', 'Левски', 'Топ оферта, комисион един наем.', 60, 500) returning id as l2 \gset
insert into public.listing_photos (listing_id, path, pos, dhash) values (:'l2', :zlo || '/a.webp', 0, 1234567890123456788), (:'l2', :zlo || '/b.webp', 1, 77), (:'l2', :zlo || '/c.webp', 2, 78);
select public.publish_listing(:'l2') as pub \gset
select t.ok((:'pub'::jsonb ->> 'review') = 'hold', 'посредник отива на преглед');
select t.ok((:'pub'::jsonb -> 'flags') ? 'broker_words' and (:'pub'::jsonb -> 'flags') ? 'photo_twin', 'хванати са думите и чуждата снимка');
select t.act_as(:maria);
select t.ok((public.publish_listing(:'l1') ->> 'review') = 'ok', 'честният не страда, когато му откраднат снимката');
select t.act_as(:zlo);
insert into public.listings (kind, city, district, area, price) values ('three', 'София', 'Лозенец', 90, 200) returning id as l3 \gset
insert into public.listing_photos (listing_id, path, pos) select :'l3', :zlo || '/' || i || '.webp', i from generate_series(1, 3) i;
select t.ok((public.publish_listing(:'l3') -> 'flags') ? 'too_cheap', 'цена за стръв отива на преглед');
select t.act_as(:ivan);
select t.ok((select count(*) from public.listings where owner_id = :zlo) = 0, 'обява на преглед не се вижда');

-- Опашката: най-много 10 чакащи
select t.root();
insert into public.cards (user_id, work, people) select id, 'Тест', 1 from public.profiles where name in ('Човек 5','Човек 6','Човек 7','Човек 8','Човек 9','Човек 10','Човек 11','Човек 12','Човек 13','Човек 14','Човек 15');
do $$ declare i int; l uuid := (select id from public.listings where price = 480); begin
  for i in 5..14 loop perform t.act_as(('00000000-0000-4000-8000-0000000000' || lpad(i::text, 2, '0'))::uuid); perform public.ring_listing(l); end loop; perform t.root(); end $$;
select t.act_as('00000000-0000-4000-8000-000000000015');
select t.throws(format('select public.ring_listing(%L)', :'l1'), 'queue_full', 'единайсети не чака на опашката');
select t.ok(public.listing_queue(:'l1') = 10, 'опашката се вижда като число');

-- Трима съседи сигнализират
select t.act_as('00000000-0000-4000-8000-000000000005'); select public.report_listing(:'l1', 'broker');
select public.report_listing(:'l1', 'fake');
select t.act_as('00000000-0000-4000-8000-000000000006'); select public.report_listing(:'l1', 'broker');
select t.ok((select review from public.listings where id = :'l1') = 'ok', 'двама не стигат');
select t.act_as('00000000-0000-4000-8000-000000000007'); select public.report_listing(:'l1', 'broker', 'Обади се агенция.');
select t.root();
select t.ok((select review from public.listings where id = :'l1') = 'hold', 'трима съседи скриват обявата');

-- Домоуправителят решава
select t.act_as(:shef);
select t.ok((public.admin_overview() ->> 'hold')::int = 3, 'домоуправителят вижда чакащите');
select public.admin_review(:'l1', 'ok');
select t.ok((select count(*) from public.reports where status = 'new') = 0, 'сигналите се затварят с решението');
select t.throws(format('select public.admin_ban(%L, true)', :shef), 'is_admin', 'домоуправител не се гони');
select public.admin_ban(:zlo, true);
select t.act_as(:zlo);
select t.throws(format('select public.ring_listing(%L)', :'l1'), 'banned', 'изгонен не звъни');
select t.act_as(:maria);
insert into public.proofs (listing_id, path) values (:'l1', :maria || '/akt.pdf');
select t.act_as(:shef);
select id as pr from public.proofs \gset
select t.ok(public.admin_decide_proof(:'pr', true) = :maria || '/akt.pdf', 'след решение файлът се връща за триене');
select t.ok((select path from public.proofs where id = :'pr') is null, 'пътят до документа е изтрит');
select t.ok((select owner_checked_at is not null from public.profiles where id = :maria), 'собственикът е проверен');

-- Отдадена: чакащите научават
select t.act_as(:maria);
select public.set_listing_status(:'l1', 'rented');
select t.act_as('00000000-0000-4000-8000-000000000008');
select t.ok((select count(*) from public.notices where kind = 'rented') = 1, 'чакащите научават, че е отдадена');
select t.act_as(null);
select t.ok((select count(*) from public.listings) = 0, 'отдадената слиза от сайта');

-- Почасовото метене
select t.root();
update public.listings set status = 'active', confirmed_at = now() - interval '22 days' where id = :'l1';
select t.act_as(null); select t.ok((select count(*) from public.listings) = 0, 'непотвърдена 21 дни не се показва'); select t.root();
update public.rings set status = 'ringing', created_at = now() - interval '80 hours' where tenant_id = '00000000-0000-4000-8000-000000000009';
select private.sweep();
select t.ok((select status from public.listings where id = :'l1') = 'paused', 'забравената обява заспива');
select t.ok((select status from public.rings where tenant_id = '00000000-0000-4000-8000-000000000009') = 'expired', 'след 72 часа звъненето изтича');

-- Редакция на жива обява
select t.root(); update public.listings set status = 'active', review = 'ok', flags = '{}', confirmed_at = now() where id = :'l1';
select t.act_as(:maria);
select t.throws(format('update public.listings set about = ''0888555001'' where id = %L', :'l1'), 'phone_in_text', 'телефон не се вмъква и по-късно');
update public.listings set price = 470 where id = :'l1';
select t.ok((select review from public.listings where id = :'l1') = 'ok', 'смяна на цената не спира обявата');
update public.listings set about = 'Агенция предлага, комисион 50%' where id = :'l1';
select t.ok((select review from public.listings where id = :'l1') = 'hold', 'посредник, влязъл с редакция, се хваща');
select t.root(); update public.listings set review = 'ok', flags = '{}', about = null where id = :'l1';
update public.listings set review = 'hold' where id = :'l2';
insert into public.listing_photos (listing_id, owner_id, path, dhash, created_at) values (:'l2', :zlo, 'z/9.webp', 8234567890123456789, now() - interval '1 day');
select t.act_as(:maria);
insert into public.listing_photos (listing_id, path, pos, dhash) values (:'l1', :maria || '/d.webp', 3, 8234567890123456788);
select t.ok((select review from public.listings where id = :'l1') = 'hold', 'чужда снимка, качена по-късно, се хваща');
select t.root(); update public.listings set review = 'blocked' where id = :'l2'; select t.act_as(:maria);
select t.ok((public.publish_listing(:'l1') ->> 'review') = 'ok', 'снимка от спряна обява не пречи');

-- Писма до домоуправителя
select t.act_as(null); select set_config('request.headers', '{"x-forwarded-for":"203.0.113.7, 10.0.0.1"}', true);
select public.write_letter('question', 'Деница', 'Deni@Example.test', 'Мога ли да пусна стая, ако съм наемател?', '/faq');
select t.throws('select count(*) from public.letters', 'permission denied', 'непознат не чете писмата');
select t.throws('insert into public.letters (topic, name, email, body) values (''question'', ''Аз съм'', ''a@b.test'', ''Пиша направо в таблицата'')', 'permission denied', 'писмо не се пише направо в таблицата');
select t.throws($q$select public.write_letter('question', 'Деница', 'не е имейл', 'Това е достатъчно дълъг текст')$q$, 'bad_letter', 'писмо без истински имейл се отказва');
select t.throws($q$select public.write_letter('reklama', 'Деница', 'deni@example.test', 'Това е достатъчно дълъг текст')$q$, 'bad_letter', 'непозната тема се отказва');
select t.throws($q$select public.write_letter('question', 'Деница', 'deni@example.test', 'късо')$q$, 'bad_letter', 'празно писмо се отказва');
select public.write_letter('other', 'Деница', 'deni@example.test', 'Писмо номер ' || i || ' за проверка') from generate_series(2, 5) i;
select t.throws($q$select public.write_letter('other', 'Деница', 'deni@example.test', 'Шестото за деня е прекалено')$q$, 'rate', 'шесто писмо за деня се отказва');
select set_config('request.headers', '{"x-forwarded-for":"198.51.100.4", "cf-connecting-ip":"203.0.113.8"}', true);
select public.write_letter('broker', 'Друг човек', 'drug@example.test', 'От друга връзка писмото минава', null);
select t.act_as(:ivan);
select t.ok((select count(*) from public.letters) = 0, 'обикновен потребител не вижда писмата');
select t.throws('select public.admin_close_letter(gen_random_uuid())', 'not_admin', 'само домоуправителят прибира писма');
select t.act_as(:shef);
select t.ok((select count(*) from public.letters where done_at is null) = 6, 'домоуправителят чете писмата');
select t.ok((select email from public.letters where topic = 'question') = 'deni@example.test', 'имейлът се пази чист');
select public.admin_close_letter((select id from public.letters where topic = 'broker'));
select t.ok((select count(*) from public.letters where done_at is null) = 5, 'отговореното писмо се прибира');
select t.root();
select t.ok(exists (select 1 from private.letter_log where who = md5('203.0.113.8' || current_date::text)), 'броим по истинския адрес, а не по подадения отвън');
select t.ok((select count(distinct who) from private.letter_log) = 2 and not exists (select 1 from private.letter_log where who like '%203.0%'), 'адресът на връзката не се пази в явен вид');
select t.ok((select count(*) from public.city_rates) = 26, 'обичайните наеми са за 26 града');

-- Право на забравяне
select t.act_as(:maria); select public.delete_me(); select t.root();
select t.ok(not exists (select 1 from public.profiles where id = :maria) and not exists (select 1 from public.listings where id = :'l1') and not exists (select 1 from public.messages), 'изтриването маха всичко');

-- Изразите
select t.ok(not private.smells_of_broker('Без посредник, без комисион'), 'честно: без посредник');
select t.ok(not private.smells_of_broker('Агенции и брокери, моля не звънете'), 'честно: агенции да не звънят');
select t.ok(not private.smells_of_broker('Не съм агенция, давам си апартамента'), 'честно: не съм агенция');
select t.ok(private.smells_of_broker('Комисионна 50% от наема'), 'посредник: комисионна');
select t.ok(private.smells_of_broker('Агенция Мечта предлага'), 'посредник: агенция предлага');
select t.ok(private.smells_of_broker('Огледът се заплаща'), 'посредник: платен оглед');
select t.ok(private.has_phone('тел 0888-555-123') and private.has_phone('+359 88 855 5123') and not private.has_phone('Етаж 8, 57 м², година 1987'), 'телефоните се разпознават');

select count(*) || ' проверки минаха' as резултат from t.log;
rollback;
