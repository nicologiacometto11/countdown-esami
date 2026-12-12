-- Countdown Esami — notifiche sul telefono
-- Esegui DOPO aver creato la funzione "notifiche" (Edge Functions) e le sue chiavi:
-- appena questo file è eseguito, nell'app compare il tasto "Attiva".
-- Incolla tutto in Supabase → SQL Editor → Run. Si può rieseguire senza danni.

create table if not exists push_subscriptions (
  endpoint text primary key,
  member_id uuid not null references members(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table if not exists notifications_sent (
  key text primary key,
  sent_at timestamptz not null default now()
);

-- Chiuse alla chiave pubblica: le leggono solo le funzioni qui sotto e il server
alter table push_subscriptions enable row level security;
alter table notifications_sent enable row level security;
revoke all on push_subscriptions, notifications_sent from anon, authenticated;

-- L'app la usa per sapere se questo file è stato eseguito
create or replace function push_ready() returns boolean language sql as $$ select true $$;

create or replace function save_push(p_member uuid, p_endpoint text, p_p256dh text, p_auth text)
returns void language sql security definer set search_path = public as $$
  insert into push_subscriptions (endpoint, member_id, p256dh, auth)
  values (p_endpoint, p_member, p_p256dh, p_auth)
  on conflict (endpoint) do update set member_id = p_member, p256dh = p_p256dh, auth = p_auth
$$;

create or replace function delete_push(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint
$$;

grant execute on function push_ready(), save_push(uuid, text, text, text), delete_push(text) to anon, authenticated;

-- Quando è stato segnato "superato". Resta vuoto per gli esami inseriti già dati.
alter table exams add column if not exists passed_at timestamptz;

create or replace function set_passed_at() returns trigger language plpgsql as $$
begin
  if new.done and not old.done then
    new.passed_at := now();
  elsif not new.done then
    new.passed_at := null;
  end if;
  return new;
end $$;

drop trigger if exists exams_passed_at on exams;
create trigger exams_passed_at before update on exams for each row execute function set_passed_at();

-- CRON
-- Ogni 5 minuti Supabase chiama la funzione che spedisce le notifiche
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('countdown-notifiche', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://vtehouanghtossdglecu.supabase.co/functions/v1/notifiche',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  )
$$);
