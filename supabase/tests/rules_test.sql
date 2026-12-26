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
-- Тук се проверява ръчният режим: съмнителното чака домоуправителя. Автоматичният е в avtopilot_test.sql.
update private.rules set auto = false, mail = 'now';
update public.profiles set created_at = now() - interval '10 days';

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
select public.publish_listing(:'l1'); select t.ok((select about from public.listings where id = :'l1') = 'Звъни на домофона', 'телефонът излиза от текста сам');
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
select t.ok((:'pub'::jsonb -> 'flags') ? 'fee_words' and (:'pub'::jsonb -> 'flags') ? 'photo_twin', 'хванати са думите и чуждата снимка');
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
update public.listings set about = 'Светъл. 0888555001' where id = :'l1'; select t.ok((select about from public.listings where id = :'l1') = 'Светъл. На домофона', 'телефон не се вмъква и по-късно');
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
select t.ok(exists (select 1 from private.letter_log where who = private.print('203.0.113.8' || current_date::text)), 'броим по истинския адрес, а не по подадения отвън');
select t.ok((select count(distinct who) from private.letter_log) = 2 and not exists (select 1 from private.letter_log where who like '%203.0%'), 'адресът на връзката не се пази в явен вид');
select t.ok((select count(*) from public.city_rates) = 26, 'обичайните наеми са за 26 града');

-- Вести по имейл
\set petar '''00000000-0000-4000-8000-000000000010'''
select t.root(); delete from public.notices; update public.letters set acked_at = now() - interval '2 days';
select t.act_as(:ivan);
insert into public.searches (label, query) values ('Варна, двустаен', '{"city":"Варна","kinds":["two"],"max":2000}'), ('Варна до 40', '{"city":"Варна","max":40}'), ('Наблизо', '{"near":"ТУ Варна"}');
select t.act_as(:petar);
insert into public.searches (label, query) values ('счупено', '{"city":"Варна","min":"абв","max":{"a":1},"kinds":"two","perks":[1,null],"people":"много","freeBy":"утре"}');
select t.act_as(:maria);
select public.set_listing_status(:'l1', 'paused');
select t.ok((public.publish_listing(:'l1') ->> 'review') = 'ok', 'счупено чуждо търсене не пречи да пуснеш обява');
select t.root();
select t.ok((select count(*) from public.notices where kind = 'match' and user_id = :ivan and listing_id = :'l1') = 1, 'запазеното търсене научава за новия прозорец');
select t.ok(not exists (select 1 from public.notices where kind = 'match' and user_id = :petar and body <> 'счупено'), 'чужди търсения не се смесват');
select t.act_as(:maria); select public.set_listing_status(:'l1', 'paused'); select public.publish_listing(:'l1');
select t.root();
select t.ok((select count(*) from public.notices where kind = 'match' and user_id = :ivan) = 1, 'за една обява се пише веднъж');
select t.act_as(null); select set_config('request.headers', '{"cf-connecting-ip":"203.0.113.9"}', true);
select public.write_letter('question', 'Деница', 'deni@example.test', 'Това писмо трябва да стигне до домоуправителя');
select t.root();
select t.ok((select body from public.notices where kind = 'letter' and user_id = :shef) like 'Деница: Това писмо%', 'домоуправителят научава за новото писмо');
insert into public.proofs (owner_id, listing_id, path) values (:maria, :'l1', :maria || '/doc.webp');
select t.ok(exists (select 1 from public.notices where kind = 'proof' and user_id = :shef), 'и за нов документ');
select t.act_as(null);
select t.throws($q$select public.mail_batch('налучкан')$q$, 'not_allowed', 'опашката с писма не се отваря без ключ');
select t.throws($q$select public.mail_back('налучкан', array[1])$q$, 'not_allowed', 'и връщането иска ключ');
select t.throws('select * from private.mail_key', 'permission denied', 'ключът не се чете отвън');
select t.root(); select key as k from private.mail_key \gset
select t.ok(length(:'k') = 64, 'ключът е дълъг');
select t.act_as(null);
select t.ok(jsonb_array_length(public.mail_batch(:'k')) = 0, 'първо изчакваме, защото човекът може да е на сайта');
select t.root(); update public.notices set created_at = now() - interval '1 minute';
select private.mail_ping(); select t.ok((select count(*) from net.calls where headers ->> 'x-vhod' = :'k') = 1, 'има ли чакащи, пощальонът тръгва');
select t.act_as(null); select public.mail_batch(:'k') as pisma \gset
select t.ok(:'pisma'::jsonb @> '[{"kind":"match","to":"test2@example.test","body":"Варна, двустаен","home":{"city":"Варна","district":"Чайка"}}]', 'писмото знае до кого е и за коя обява');
select t.ok(:'pisma'::jsonb @> '[{"kind":"letter","to":"test4@example.test"}]', 'и писмото до домоуправителя е вътре');
select t.ok(jsonb_array_length(public.mail_batch(:'k')) = 0, 'едно известие тръгва веднъж');
select t.root(); select private.mail_ping(); select t.ok((select count(*) from net.calls) = 1, 'без чакащи пощальонът не мърда');
select t.act_as(null); select public.mail_back(:'k', array(select (x ->> 'id')::bigint from jsonb_array_elements(:'pisma'::jsonb) x));
select t.ok(jsonb_array_length(public.mail_batch(:'k')) = jsonb_array_length(:'pisma'::jsonb), 'нетръгналото се праща пак');
select t.act_as(:ivan);
select t.throws(format('insert into public.quiet (user_id) values (%L)', :maria), 'row-level security', 'чужди вести не се спират');
insert into public.quiet (user_id) values (:ivan);
select t.root(); update public.notices set mailed_at = null, mail_tries = 0; update public.notices set read_at = now() where kind = 'proof';
select t.act_as(null); select public.mail_batch(:'k') as pisma \gset
select t.ok(not :'pisma'::jsonb @> '[{"to":"test2@example.test"}]', 'който е спрял вестите, не получава писма');
select t.ok(not :'pisma'::jsonb @> '[{"kind":"proof"}]' and :'pisma'::jsonb @> '[{"kind":"letter"}]', 'прочетеното на сайта не се праща');
select t.root(); delete from public.proofs where path like '%doc.webp';
-- „Спри тези писма“ от самото писмо, без вход
select t.root(); delete from public.quiet; update public.notices set mailed_at = null, mail_tries = 0;
select t.act_as(null); select x ->> 'stop' as spri from jsonb_array_elements(public.mail_batch(:'k')) x where x ->> 'kind' = 'match' and x ->> 'to' = 'test2@example.test' \gset
select t.ok(:'spri' like :ivan || '.match.%', 'писмото носи линк за спиране');
select t.throws(format('select public.mail_stop(%L)', replace(:'spri', 'match', 'all')), 'not_found', 'линкът за едното не спира другото');
select t.throws(format('select public.mail_stop(%L)', replace(:'spri', :ivan, :maria)), 'not_found', 'и не спира чужди писма');
select t.throws('select public.mail_stop(null)', 'not_found', 'празен линк не минава');
select t.ok(public.mail_stop(:'spri') = 'match' and public.mail_stop(:'spri') = 'match', 'спира се с едно натискане, второто не пречи');
select t.root(); select t.ok((select array_agg(user_id::text || what) from public.quiet) = array[:ivan || 'match'], 'спрени са само новите квартири, само за него');
delete from public.notices;
insert into public.notices (user_id, kind, listing_id, ring_id, body, created_at) values
  (:ivan, 'match', :'l1', null, 'Варна', now() - interval '5 minutes'), (:ivan, 'opened', :'l1', :'r1', null, now() - interval '5 minutes'), (:ivan, 'message', :'l1', :'r1', 'Заповядай!', now() - interval '5 minutes');
update public.messages set created_at = now() - interval '5 minutes' where ring_id = :'r1' and sender_id = :maria;
select t.act_as(null); select public.mail_batch(:'k') as pisma \gset
select t.ok(jsonb_array_length(:'pisma'::jsonb) = 1 and :'pisma'::jsonb @> '[{"kind":"opened","who":"Човек 1","note":"Заповядай!"}]', 'отварянето и думите към него са едно писмо, а домофонът не спира с новите квартири');
-- нови квартири най-много веднъж на час, а звънецът е пред тях
select t.root(); delete from public.quiet; delete from public.notices;
insert into public.notices (user_id, kind, listing_id, body, created_at, mailed_at, mail_tries) values (:ivan, 'match', :'l1', 'Варна', now() - interval '40 minutes', now() - interval '30 minutes', 1), (:ivan, 'match', :'l1', 'Варна', now() - interval '5 minutes', null, 0);
select t.ok(jsonb_array_length(public.mail_batch(:'k')) = 0, 'втората нова квартира изчаква часа');
update public.notices set mailed_at = now() - interval '61 minutes' where mailed_at is not null;
select t.ok(jsonb_array_length(public.mail_batch(:'k')) = 1, 'и тръгва, щом мине');
delete from public.notices; update private.mail_key set per_day = 1;
insert into public.notices (user_id, kind, listing_id, ring_id, body, created_at) values (:ivan, 'match', :'l1', null, 'Варна', now() - interval '5 minutes'), (:maria, 'ring', :'l1', :'r1', 'Иван', now() - interval '4 minutes');
select t.ok(public.mail_batch(:'k') @> '[{"kind":"ring"}]', 'ако мястото за деня е едно, взима го звънецът');
select t.ok(jsonb_array_length(public.mail_batch(:'k')) = 0, 'над дневната мярка нищо не тръгва');
delete from net.calls; select private.mail_ping(); select t.ok(not exists (select 1 from net.calls), 'и пощальонът не се разхожда напразно');
update private.mail_key set per_day = 60; delete from public.notices;

-- Законите: кой стои зад сайта, енергиен сертификат, причини, сигнали без профил
select t.act_as(:shef); update public.site set operator_phone = '052 123 456', operator_vat = 'BG123' where id;
select t.act_as(null); select t.ok((select operator_phone from public.site) = '052 123 456', 'телефонът на сайта се вижда от всички');
select t.act_as(:maria); update public.site set operator_phone = 'мой' where id; select t.root();
select t.ok((select operator_phone from public.site) = '052 123 456', 'само домоуправителят го сменя');
select t.act_as(:maria); update public.listings set energy_class = 'C', energy_kwh = 142 where id = :'l1';
select t.ok((select energy_class || energy_kwh from public.listings where id = :'l1') = 'C142', 'собственикът пише енергийния клас');
select t.throws(format('update public.listings set energy_class = ''Я'' where id = %L', :'l1'), 'energy_class', 'измислен клас не минава');

select t.root(); delete from public.quiet; delete from public.notices; delete from public.reports; update public.listings set status = 'active', review = 'ok', flags = '{}', confirmed_at = now() where id = :'l1';
select t.act_as(:maria); update public.listings set about = 'Без чужденци, моля.' where id = :'l1';
select t.ok((select review from public.listings where id = :'l1') = 'hold' and (select flags from public.listings where id = :'l1') = array['hate_words'], 'отказ заради произход чака човек');
select t.ok((select body from public.notices where kind = 'held') = 'hate_words', 'и собственикът научава защо');
update public.listings set about = null where id = :'l1'; select t.ok((public.publish_listing(:'l1') ->> 'review') = 'ok', 'поправи ли се, светва');
select t.root(); delete from public.notices;
select t.act_as(:ivan); select public.report_listing(:'l1', 'fake', 'Няма такава квартира.');
insert into public.quiet (user_id) values (:ivan);
select t.act_as(:maria); insert into public.quiet (user_id) values (:maria);
select t.act_as(:shef); select public.admin_review(:'l1', 'blocked', 'Жилището не е истинско. Адресът не съществува.');
select t.act_as(:maria);
select t.ok((select body from public.notices where kind = 'review_no') = 'Жилището не е истинско. Адресът не съществува.' and (select review_note from public.listings where id = :'l1') like 'Жилището не е%', 'спряната обява идва с причина');
select t.act_as(:ivan); select t.ok(exists (select 1 from public.notices where kind = 'report_yes' and listing_id = :'l1'), 'който е подал сигнал, научава решението');
select t.root(); update public.notices set created_at = now() - interval '1 minute';
select t.act_as(null); select public.mail_batch(:'k') as pisma \gset
select t.ok(:'pisma'::jsonb @> '[{"kind":"review_no","stop":null}]' and not :'pisma'::jsonb @> '[{"kind":"report_yes"}]', 'решение за твоя обява стига и ако си спрял вестите');
select t.act_as(:shef); select public.admin_review(:'l1', 'ok'); select t.root();
select t.ok((select review_note is null from public.listings where id = :'l1'), 'върнатата обява няма стара причина'); delete from public.notices;
select t.act_as(:ivan); select public.report_listing(:'l1', 'scam'); select t.act_as(:shef); select public.admin_close_report((select id from public.reports where status = 'new'));
select t.root(); select t.ok(exists (select 1 from public.notices where kind = 'report_no' and user_id = :ivan), 'и когато обявата остава');
delete from public.notices; select t.act_as(:shef); select public.admin_ban('00000000-0000-4000-8000-000000000012', true, 'Посредник с три профила.');
select t.root(); update public.notices set created_at = now() - interval '1 minute' where kind = 'banned';
select t.act_as(null); select t.ok(public.mail_batch(:'k') @> '[{"kind":"banned","body":"Посредник с три профила."}]', 'спреният профил получава причината по пощата');


-- има и път назад: върнатият профил светва с обявите, спрени заедно с него
select t.root(); select owner_id as zlo2 from public.listings where id = :'l2' \gset
update public.profiles set banned_at = null, ban_note = null where id = :'zlo2'; delete from public.notices;
update public.listings set status = 'active', review = 'ok', review_note = null, flags = '{}', confirmed_at = now() where id = :'l2';
insert into public.listings select (jsonb_populate_record(l, jsonb_build_object('id', '00000000-0000-4000-8000-0000000000f2', 'code', 'zz2345', 'review', 'blocked', 'review_note', 'Снимките са чужди.'))).* from public.listings l where l.id = :'l2';
select t.act_as(:shef); select public.admin_ban(:'zlo2', true, repeat('Причина ', 60));
select t.ok(exists (select 1 from public.admin_banned() b where b.id = :'zlo2' and b.note like 'Причина%'), 'спрените профили се виждат с причината');
select t.throws(format('select public.admin_review(%L, %L)', :'l2', 'ok'), 'owner_banned', 'обява на спрян профил не се пуска сама');
select t.root(); select t.ok((select char_length(body) > 450 from public.notices where kind = 'banned'), 'дългата причина стига цяла');
select t.act_as(:shef); select public.admin_ban(:'zlo2', false); select t.root();
select t.ok((select review = 'ok' and review_note is null from public.listings where id = :'l2') and (select review = 'blocked' and review_note = 'Снимките са чужди.' from public.listings where id = '00000000-0000-4000-8000-0000000000f2'), 'връща се само спряното заедно с профила');
select t.ok(exists (select 1 from public.notices where kind = 'unbanned' and user_id = :'zlo2'), 'и човекът го научава');
delete from public.notices; select t.act_as(:shef); select public.admin_ban(:'zlo2', false); select t.root(); select t.ok(not exists (select 1 from public.notices), 'незатворен профил няма какво да се връща');
select t.act_as(:maria); select t.throws('select * from public.admin_banned()', 'not_admin', 'спрените ги вижда само домоуправителят');
select t.throws('select ban_note from public.profiles', 'permission denied', 'причината за спиране не се чете от другите');
select t.root(); delete from public.listings where id = '00000000-0000-4000-8000-0000000000f2'; update public.listings set review = 'blocked' where id = :'l2';

select t.root(); delete from private.letter_log; delete from public.letters; delete from public.notices;
select t.act_as(null); select set_config('request.headers', '{"cf-connecting-ip":"198.51.100.7"}', true);
select public.write_letter('illegal', 'Деница', 'DENI@example.test', 'Снимките са от моята обява.', '/o/ABC234');
select public.write_letter('illegal', '', null, 'Сигнал за насилие над дете, без име.', '/o/ABC234');
select t.throws($q$select public.write_letter('question', '', null, 'Въпрос без имейл за отговор')$q$, 'bad_letter', 'без имейл минава само сигнал');
select public.mail_batch(:'k') as pisma \gset
select t.ok(jsonb_array_length(:'pisma'::jsonb) = 1 and :'pisma'::jsonb @> '[{"kind":"ack","to":"deni@example.test","body":"/o/ABC234"}]', 'сигналът се потвърждава по пощата, веднъж');
select t.ok(jsonb_array_length(public.mail_batch(:'k')) = 0, 'и не се повтаря');
select public.mail_back(:'k', '{}', array[(:'pisma'::jsonb -> 0 ->> 'letter')::uuid]); select t.ok(jsonb_array_length(public.mail_batch(:'k')) = 1, 'нетръгналото потвърждение се праща пак');
select public.write_letter('illegal', 'Д', 'deni@example.test', 'Второ писмо от същия човек.', '/o/1') where false; select public.write_letter('broker', 'Дени', 'deni@example.test', 'Второ писмо от същия човек.'); select public.write_letter('broker', 'Дени', 'deni@example.test', 'Трето писмо от същия човек.');
select t.ok(jsonb_array_length(public.mail_batch(:'k')) + jsonb_array_length(public.mail_batch(:'k')) <= 2, 'един имейл не може да бъде засипан');
select t.ok(not has_function_privilege('anon', 'public.admin_review(uuid, text, text)', 'execute') and not has_function_privilege('anon', 'public.admin_ban(uuid, boolean, text)', 'execute'), 'новите функции на домоуправителя не са за всеки');

select t.root(); insert into public.rings (listing_id, tenant_id, owner_id, status, last_at, card) values (:'l2', :ivan, :zlo, 'declined', now() - interval '13 months', '{"work":"Стара визитка"}');
insert into public.notices (user_id, kind, created_at) values (:ivan, 'rented', now() - interval '13 months'), (:ivan, 'rented', now());
update public.letters set done_at = now() - interval '13 months' where topic = 'broker';
select private.tidy();
select t.ok(not exists (select 1 from public.rings where last_at < now() - interval '1 year') and (select count(*) from public.notices where kind = 'rented') = 1 and not exists (select 1 from public.letters where topic = 'broker') and exists (select 1 from public.letters where topic = 'illegal'), 'старото се трие само, новото остава');
delete from public.quiet; delete from public.notices;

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
