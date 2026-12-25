-- Chạy một lần trong SQL Editor của dự án Supabase riêng cho LUMEN.
begin;
create table if not exists public.lumen_lists (
  name text primary key check (name in ('guests','wishes')),
  records jsonb not null default '[]'::jsonb check (jsonb_typeof(records) = 'array'),
  revision integer not null default 0
);
alter table public.lumen_lists enable row level security;
revoke all on public.lumen_lists from public, anon, authenticated;
grant select, update on public.lumen_lists to service_role;
insert into public.lumen_lists (name) values ('guests'), ('wishes')
  on conflict (name) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lumen-wishes','lumen-wishes',false,540000,array['image/jpeg'])
on conflict (id) do nothing;
do $$
begin
  if exists(select 1 from storage.buckets where id='lumen-wishes' and public) then
    raise exception 'Bucket lumen-wishes phải ở chế độ riêng tư';
  end if;
end $$;
commit;
