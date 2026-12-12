-- Countdown Esami — copia di sicurezza ogni notte
-- Incolla tutto in Supabase → SQL Editor → Run. Si può rieseguire senza danni.
--
-- COME RIPRISTINARE (sempre dal SQL Editor):
--   1. vedi le copie:   select id, created_at from backups order by id desc;
--   2. ripristina:      select restore_backup(12);   -- 12 = l'id scelto
-- Rimette solo quello che è stato cancellato. Quello che c'è oggi non viene toccato.

create table if not exists backups (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  data jsonb not null
);

-- Dentro ci sono anche voti e PIN (cifrati): dall'app non si legge
alter table backups enable row level security;
revoke all on backups from anon, authenticated;

-- In quest'ordine: prima le persone, poi quello che dipende da loro
create or replace function backup_tables() returns text[] language sql immutable as $$
  select array['members', 'member_pins', 'exams', 'study_logs', 'bets', 'study_sets', 'study_progress']
$$;

create or replace function make_backup() returns bigint language plpgsql set search_path = public as $$
declare
  t text;
  rows jsonb;
  data jsonb := '{}';
  made bigint;
begin
  foreach t in array backup_tables() loop
    continue when to_regclass(t) is null;
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from %I x', t) into rows;
    data := data || jsonb_build_object(t, rows);
  end loop;
  insert into backups (data) values (data) returning id into made;
  delete from backups where id not in (select id from backups order by id desc limit 30);
  return made;
end $$;

-- Ritorna quante righe ha rimesso, tabella per tabella
create or replace function restore_backup(p_id bigint) returns jsonb language plpgsql set search_path = public as $$
declare
  t text;
  saved jsonb;
  n bigint;
  restored jsonb := '{}';
begin
  select data into saved from backups where id = p_id;
  if saved is null then
    raise exception 'La copia % non esiste', p_id;
  end if;
  foreach t in array backup_tables() loop
    continue when to_regclass(t) is null or not saved ? t;
    execute format('insert into %I select * from jsonb_populate_recordset(null::%I, $1) on conflict do nothing', t, t)
      using saved -> t;
    get diagnostics n = row_count;
    restored := restored || jsonb_build_object(t, n);
  end loop;
  return restored;
end $$;

revoke execute on function make_backup(), restore_backup(bigint) from public, anon, authenticated;

-- CRON
-- Ogni notte (ore 2:15 di Londra: le 3 o le 4 in Italia)
create extension if not exists pg_cron;
select cron.schedule('countdown-backup', '15 2 * * *', 'select make_backup()');

-- La prima copia subito
select make_backup() as prima_copia;
