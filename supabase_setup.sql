-- KARAKTER Chantier : installation de la synchronisation (à coller une seule fois
-- dans Supabase > SQL Editor > New query, puis "Run").

-- 1. Table unique des éléments synchronisés (projets, plans, observations, remarques)
create table if not exists public.items (
  id          text primary key,          -- "store:identifiant"
  store       text not null,             -- projects | plans | obs
  project_id  text,
  mod         bigint not null,           -- horodatage de la dernière modification (appareil)
  deleted     boolean not null default false,
  data        jsonb,
  updated_at  timestamptz not null default now()
);
create index if not exists items_updated_idx on public.items (updated_at);

create or replace function public.items_touch() returns trigger language plpgsql as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
drop trigger if exists items_touch on public.items;
create trigger items_touch before insert or update on public.items
for each row execute function public.items_touch();

-- 2. Sécurité : seuls les utilisateurs connectés (le compte KARAKTER) lisent et écrivent
alter table public.items enable row level security;
drop policy if exists "items_auth" on public.items;
create policy "items_auth" on public.items for all to authenticated using (true) with check (true);

-- 3. Espace privé pour les plans et les photos
insert into storage.buckets (id, name, public) values ('files', 'files', false)
on conflict (id) do nothing;
drop policy if exists "files_read"   on storage.objects;
drop policy if exists "files_write"  on storage.objects;
drop policy if exists "files_update" on storage.objects;
drop policy if exists "files_delete" on storage.objects;
create policy "files_read"   on storage.objects for select to authenticated using (bucket_id = 'files');
create policy "files_write"  on storage.objects for insert to authenticated with check (bucket_id = 'files');
create policy "files_update" on storage.objects for update to authenticated using (bucket_id = 'files');
create policy "files_delete" on storage.objects for delete to authenticated using (bucket_id = 'files');

-- 4. Petite fonction appelée par l'appli pour garder le projet actif (évite la mise en pause)
create or replace function public.ping() returns text language sql security invoker as $$ select 'ok' $$;
