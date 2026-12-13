/* Drop the unused `name` column from public.support_tickets.

   The support desk never asked for a name and never sent one: the form has
   only an address, a subject and a message. The column therefore stayed empty
   on every row, so it is removed and `submit_support_ticket` is replaced by a
   four-argument version that writes address, subject, message and context.

   The old five-argument function is dropped first, not overloaded, so
   PostgREST has exactly one `submit_support_ticket` to call.

   Idempotent: running it twice is safe.

   Apply with the Supabase CLI (`supabase db push`) or paste this file into the
   SQL editor.
*/

/* The old signature accepts a name, so it must go before the column does. */
drop function if exists public.submit_support_ticket(text, text, text, text, jsonb);

alter table public.support_tickets
  drop column if exists name;

create or replace function public.submit_support_ticket(
  p_email text,
  p_subject text,
  p_message text,
  p_context jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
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

  insert into public.support_tickets (email, subject, message, context)
  values (v_email, v_subject, v_message, v_context)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.submit_support_ticket(text, text, text, jsonb) from public;
grant execute on function public.submit_support_ticket(text, text, text, jsonb)
  to anon, authenticated, service_role;
