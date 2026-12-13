-- Countdown Esami — chi sta studiando adesso (timer avviato), visibile agli amici
-- Incolla tutto in Supabase → SQL Editor → Run. Si può rieseguire.

do $$
declare
  member_type text := (select format_type(atttypid, atttypmod) from pg_attribute where attrelid = 'members'::regclass and attname = 'id');
begin
  -- una riga a testa: c'è finché il timer è acceso
  execute format('
    create table if not exists studying (
      member_id %s primary key references members(id) on delete cascade,
      started_at timestamptz not null default now()
    )', member_type);
end
$$;

-- Come le altre tabelle dell'app: aperta a chi ha la chiave pubblica
alter table studying enable row level security;
drop policy if exists "open studying" on studying;
create policy "open studying" on studying for all using (true) with check (true);
grant select, insert, update, delete on studying to anon, authenticated;

-- Aggiornamenti in tempo reale
do $$
begin
  alter publication supabase_realtime add table studying;
exception when duplicate_object then null;
end
$$;

notify pgrst, 'reload schema';
