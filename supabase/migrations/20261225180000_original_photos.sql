-- Честният не страда от крадеца. За чужда се брои само по-късно качената снимка,
-- а снимките от вече спрени обяви не пречат на никого.
create or replace function private.inspect(p_listing uuid) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare l public.listings; f text[] := '{}'; v_rate numeric;
begin
  select * into l from public.listings where id = p_listing;
  if private.smells_of_broker(l.title) or private.smells_of_broker(l.about) then f := array_append(f, 'broker_words'); end if;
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
