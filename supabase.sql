-- Run this entire script in Supabase > SQL Editor.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.draw_rooms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique default encode(gen_random_bytes(6), 'hex'),
  title text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.draw_participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.draw_rooms(id) on delete cascade,
  name text not null,
  access_code_hash text not null,
  draw_number integer,
  created_at timestamptz not null default now(),
  unique(room_id, name),
  unique(room_id, draw_number)
);

alter table public.draw_rooms enable row level security;
alter table public.draw_participants enable row level security;
revoke all on public.draw_rooms from anon, authenticated;
revoke all on public.draw_participants from anon, authenticated;

create or replace function public.create_draw_room(p_title text, p_participants jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_room public.draw_rooms;
  v_item jsonb;
  v_count integer := 0;
begin
  if jsonb_typeof(p_participants) <> 'array' or jsonb_array_length(p_participants) < 2 or jsonb_array_length(p_participants) > 200 then
    raise exception 'Masukkan antara 2 hingga 200 peserta.';
  end if;
  insert into public.draw_rooms(title) values (left(coalesce(nullif(trim(p_title),''),'Undian Kumpulan'),100))
  returning * into v_room;
  for v_item in select value from jsonb_array_elements(p_participants)
  loop
    if length(trim(coalesce(v_item->>'name',''))) = 0 or length(coalesce(v_item->>'code','')) < 6 then
      raise exception 'Nama atau kod peserta tidak sah.';
    end if;
    insert into public.draw_participants(room_id,name,access_code_hash)
    values(v_room.id, trim(v_item->>'name'), extensions.crypt(v_item->>'code', extensions.gen_salt('bf')));
    v_count := v_count + 1;
  end loop;
  return jsonb_build_object('slug',v_room.slug,'title',v_room.title,'participants',v_count);
end;
$$;

create or replace function public.get_draw_results(p_slug text)
returns table(name text, draw_number integer)
language sql
security definer
set search_path = public
as $$
  select p.name, p.draw_number
  from public.draw_participants p
  join public.draw_rooms r on r.id = p.room_id
  where r.slug = p_slug
  order by p.created_at, p.name;
$$;

create or replace function public.draw_number(p_slug text, p_name text, p_code text)
returns integer
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_room public.draw_rooms;
  v_person public.draw_participants;
  v_number integer;
  v_max integer;
begin
  select * into v_room from public.draw_rooms where slug = p_slug for update;
  if not found then raise exception 'Sesi undian tidak ditemui.'; end if;

  select * into v_person
  from public.draw_participants
  where room_id = v_room.id and name = p_name
  for update;

  if not found or v_person.access_code_hash <> extensions.crypt(coalesce(p_code,''), v_person.access_code_hash) then
    raise exception 'Nama atau kod akses tidak betul.';
  end if;
  if v_person.draw_number is not null then
    raise exception 'Nama ini telah membuat cabutan.';
  end if;

  select coalesce(max(draw_number),0) into v_max
  from public.draw_participants where room_id = v_room.id;

  -- Numbers are assigned from 1..number of participants, with no repeats.
  select candidate into v_number
  from generate_series(1,(select count(*) from public.draw_participants where room_id=v_room.id)) candidate
  where not exists (
    select 1 from public.draw_participants
    where room_id=v_room.id and draw_number=candidate
  )
  order by random()
  limit 1;

  if v_number is null then raise exception 'Semua nombor telah dicabut.'; end if;
  update public.draw_participants set draw_number=v_number where id=v_person.id;
  return v_number;
end;
$$;

revoke all on function public.create_draw_room(text,jsonb) from public;
revoke all on function public.get_draw_results(text) from public;
revoke all on function public.draw_number(text,text,text) from public;
grant execute on function public.create_draw_room(text,jsonb) to anon, authenticated;
grant execute on function public.get_draw_results(text) to anon, authenticated;
grant execute on function public.draw_number(text,text,text) to anon, authenticated;
