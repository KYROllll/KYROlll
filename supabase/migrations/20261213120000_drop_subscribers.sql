/* drop_subscribers — one row per address that opted in to drop/update mail.

   This is the shared subscriber store for the storefront. The beat gate, the
   download page's cold gate and the kyrolll MANAGER / plug-in gate all write
   here through the `subscribe_drop_subscriber` RPC below, so one address is
   one row (unique, lower-cased) no matter how many times it is submitted or
   from which surface.

   Apply with the Supabase CLI (`supabase db push`) or paste this file into the
   SQL editor. It is idempotent: running it twice is safe.

   Security model
   --------------
   * RLS is on and the table is revoked from `anon` / `authenticated`, so a
     browser can never read the list. There is no public SELECT grant and the
     only SELECT policy denies, so an address can never be enumerated with the
     publishable key.
   * The browser writes through `subscribe_drop_subscriber`, a SECURITY DEFINER
     function with a pinned `search_path`. It validates and normalises the
     address, refuses anything that is not a real opt-in, and upserts on email.
   * The announcement script uses the service-role key, which bypasses RLS and
     is the only reader of the list. Never ship that key in the storefront.
*/

create table if not exists public.drop_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  source text not null default 'beat',
  opted_in boolean not null default true,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  constraint drop_subscribers_email_unique unique (email),
  constraint drop_subscribers_email_normalised check (email = lower(btrim(email))),
  constraint drop_subscribers_email_shape
    check (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'),
  constraint drop_subscribers_source_known check (source in ('beat', 'app', 'plugin'))
);

comment on table public.drop_subscribers is
  'Drop/update opt-ins from the storefront. Written only through subscribe_drop_subscriber; read only by the service role.';

create index if not exists drop_subscribers_opted_in_idx
  on public.drop_subscribers (email)
  where opted_in;

alter table public.drop_subscribers enable row level security;

/* No public read, no public update, no public delete. An insert grant is kept
   so the insert policy below is the real contract at the table level; the
   storefront itself goes through the RPC, which also handles the upsert. */
revoke all on table public.drop_subscribers from anon, authenticated;
grant insert on table public.drop_subscribers to anon;

drop policy if exists "drop_subscribers anon opt-in insert" on public.drop_subscribers;
create policy "drop_subscribers anon opt-in insert"
  on public.drop_subscribers
  for insert
  to anon
  with check (
    opted_in is true
    and email = lower(btrim(email))
  );

drop policy if exists "drop_subscribers no public read" on public.drop_subscribers;
create policy "drop_subscribers no public read"
  on public.drop_subscribers
  for select
  to anon, authenticated
  using (false);

/* Normalise, validate and upsert in one call. Only opted-in rows are written:
   an address submitted with the consent box clear is never stored. */
create or replace function public.subscribe_drop_subscriber(
  p_email text,
  p_source text default 'beat',
  p_opted_in boolean default true,
  p_verified boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_source text := lower(btrim(coalesce(p_source, 'beat')));
begin
  if coalesce(p_opted_in, true) is not true then
    return;
  end if;

  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'invalid email address' using errcode = '22023';
  end if;

  if v_source not in ('beat', 'app', 'plugin') then
    v_source := 'beat';
  end if;

  insert into public.drop_subscribers (email, source, opted_in, verified)
  values (v_email, v_source, true, coalesce(p_verified, false))
  on conflict (email) do update
    set source = excluded.source,
        opted_in = true,
        verified = public.drop_subscribers.verified or excluded.verified;
end;
$$;

revoke all on function public.subscribe_drop_subscriber(text, text, boolean, boolean) from public;
grant execute on function public.subscribe_drop_subscriber(text, text, boolean, boolean)
  to anon, authenticated, service_role;
