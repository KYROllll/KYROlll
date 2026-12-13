/* Subscriber context + the site support desk.

   Two changes, applied together because they share the same public surface:

   1. `drop_subscribers` keeps one row per address (unique, lower-cased) and
      gains the store's own context: which `section` the opt-in came from
      (`FREE BEATS` / `STUDIO TOOLS`), the `item_id` / `item_title` that was
      being taken, and a small `metadata` jsonb of the flow's details. The
      `subscribe_drop_subscriber` RPC is replaced by a wider version and still
      refuses anything that is not a real opt-in.

   2. `support_tickets` stores site support submissions separately, so a
      ticket can never be mistaken for a subscriber and the drop list stays
      one clean address per row.

   Apply with the Supabase CLI (`supabase db push`) or paste this file into the
   SQL editor. It is idempotent: running it twice is safe.

   Security model
   --------------
   * RLS is on for both tables and neither is granted to `anon` /
     `authenticated`, so a browser can never read a row. Both tables carry an
     explicit deny-SELECT policy as the documented contract.
   * Writes go through SECURITY DEFINER functions with a pinned `search_path`.
     They validate and normalise every value, so a handmade request cannot
     store a non-opt-in, an unshaped address or an oversized payload.
   * The announcement script uses the service-role key, which bypasses RLS and
     is the only reader of the list. Never ship that key in the storefront.
*/

/* ---------------------------------------------------- 1. subscriber context */

alter table public.drop_subscribers
  add column if not exists section text not null default 'FREE BEATS',
  add column if not exists item_id text,
  add column if not exists item_title text,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

alter table public.drop_subscribers
  drop constraint if exists drop_subscribers_section_known;
alter table public.drop_subscribers
  add constraint drop_subscribers_section_known
  check (section in ('FREE BEATS', 'STUDIO TOOLS'));

alter table public.drop_subscribers
  drop constraint if exists drop_subscribers_metadata_object;
alter table public.drop_subscribers
  add constraint drop_subscribers_metadata_object
  check (jsonb_typeof(metadata) = 'object');

comment on column public.drop_subscribers.section is
  'The store section the opt-in came from: FREE BEATS or STUDIO TOOLS.';
comment on column public.drop_subscribers.item_id is
  'The beat id, app build key or plug-in key that was being taken.';
comment on column public.drop_subscribers.item_title is
  'The human-readable item title (beat name, MANAGER build, plug-in name).';
comment on column public.drop_subscribers.metadata is
  'Small flow context (surface, package, release, recent actions). Never an address or a signature.';

/* The old four-argument function is replaced, not overloaded: PostgREST would
   otherwise have to choose between two functions for a four-argument call. The
   new one keeps those four arguments first, so an older cached page still
   resolves. */
drop function if exists public.subscribe_drop_subscriber(text, text, boolean, boolean);

create or replace function public.subscribe_drop_subscriber(
  p_email text,
  p_source text default 'beat',
  p_opted_in boolean default true,
  p_verified boolean default false,
  p_section text default 'FREE BEATS',
  p_item_id text default null,
  p_item_title text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_source text := lower(btrim(coalesce(p_source, 'beat')));
  v_section text := upper(btrim(coalesce(p_section, 'FREE BEATS')));
  v_item_id text := nullif(left(btrim(coalesce(p_item_id, '')), 200), '');
  v_item_title text := nullif(left(btrim(coalesce(p_item_title, '')), 200), '');
  v_metadata jsonb := coalesce(p_metadata, '{}'::jsonb);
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

  if v_section not in ('FREE BEATS', 'STUDIO TOOLS') then
    v_section := case when v_source = 'beat' then 'FREE BEATS' else 'STUDIO TOOLS' end;
  end if;

  /* Context is a small object or nothing: an array, a scalar or an oversized
     blob is dropped instead of being stored, so the column can never be used
     as a free-text bin. */
  if jsonb_typeof(v_metadata) <> 'object' or octet_length(v_metadata::text) > 4000 then
    v_metadata := '{}'::jsonb;
  end if;

  insert into public.drop_subscribers
    (email, source, opted_in, verified, section, item_id, item_title, metadata)
  values
    (v_email, v_source, true, coalesce(p_verified, false),
     v_section, v_item_id, v_item_title, v_metadata)
  on conflict (email) do update
    set source = excluded.source,
        opted_in = true,
        verified = public.drop_subscribers.verified or excluded.verified,
        section = excluded.section,
        item_id = coalesce(excluded.item_id, public.drop_subscribers.item_id),
        item_title = coalesce(excluded.item_title, public.drop_subscribers.item_title),
        metadata = excluded.metadata;
end;
$$;

revoke all on function
  public.subscribe_drop_subscriber(text, text, boolean, boolean, text, text, text, jsonb)
  from public;
grant execute on function
  public.subscribe_drop_subscriber(text, text, boolean, boolean, text, text, text, jsonb)
  to anon, authenticated, service_role;

/* ------------------------------------------------------- 2. support tickets */

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text not null default '',
  subject text not null,
  message text not null,
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint support_tickets_email_normalised check (email = lower(btrim(email))),
  constraint support_tickets_email_shape
    check (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'),
  constraint support_tickets_subject_length check (char_length(subject) between 3 and 200),
  constraint support_tickets_message_length check (char_length(message) between 12 and 4000),
  constraint support_tickets_context_object check (jsonb_typeof(context) = 'object')
);

comment on table public.support_tickets is
  'Site support desk submissions. Written only through submit_support_ticket; read only by the service role. Never mixed into drop_subscribers.';

create index if not exists support_tickets_created_at_idx
  on public.support_tickets (created_at desc);

alter table public.support_tickets enable row level security;

/* No public read, no public update, no public delete, and no table-level insert
   either: the only way in is the validated RPC below. */
revoke all on table public.support_tickets from anon, authenticated;

drop policy if exists "support_tickets no public read" on public.support_tickets;
create policy "support_tickets no public read"
  on public.support_tickets
  for select
  to anon, authenticated
  using (false);

/* Validate, normalise and store one ticket. Returns the new id so a caller can
   confirm the write; an invalid ticket raises instead of being silently kept. */
create or replace function public.submit_support_ticket(
  p_email text,
  p_subject text,
  p_message text,
  p_name text default '',
  p_context jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_name text := left(btrim(coalesce(p_name, '')), 160);
  v_subject text := left(btrim(coalesce(p_subject, '')), 200);
  v_message text := left(btrim(coalesce(p_message, '')), 4000);
  v_context jsonb := coalesce(p_context, '{}'::jsonb);
  v_id uuid;
begin
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'invalid email address' using errcode = '22023';
  end if;
  if char_length(v_subject) < 3 then
    raise exception 'subject is too short' using errcode = '22023';
  end if;
  if char_length(v_message) < 12 then
    raise exception 'message is too short' using errcode = '22023';
  end if;
  if jsonb_typeof(v_context) <> 'object' or octet_length(v_context::text) > 4000 then
    v_context := '{}'::jsonb;
  end if;

  insert into public.support_tickets (email, name, subject, message, context)
  values (v_email, v_name, v_subject, v_message, v_context)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.submit_support_ticket(text, text, text, text, jsonb) from public;
grant execute on function public.submit_support_ticket(text, text, text, text, jsonb)
  to anon, authenticated, service_role;
