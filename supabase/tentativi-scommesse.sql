-- Countdown Esami — voti rifiutati (storico tentativi) e scommesse sui voti
-- Incolla tutto in Supabase → SQL Editor → Run (dopo voti.sql). Si può rieseguire.

-- Tentativi rifiutati: [{"date": "2026-01-20", "grade": 22}, ...]
alter table exams add column if not exists attempts jsonb not null default '[]';

do $$
declare
  exam_type text := (select format_type(atttypid, atttypmod) from pg_attribute where attrelid = 'exams'::regclass and attname = 'id');
  member_type text := (select format_type(atttypid, atttypmod) from pg_attribute where attrelid = 'members'::regclass and attname = 'id');
begin
  execute format('
    create table if not exists bets (
      id uuid primary key default gen_random_uuid(),
      exam_id %s not null references exams(id) on delete cascade,
      member_id %s not null references members(id) on delete cascade,
      attempt int not null default 0, -- quanti tentativi rifiutati c''erano al momento
      grade int not null check (grade between 18 and 31),
      created_at timestamptz not null default now(),
      unique (exam_id, member_id, attempt)
    )', exam_type, member_type);
end
$$;

-- Come le altre tabelle dell'app: aperta a chi ha la chiave pubblica
alter table bets enable row level security;
drop policy if exists "open bets" on bets;
create policy "open bets" on bets for all using (true) with check (true);
grant select, insert, update, delete on bets to anon, authenticated;

-- Aggiornamenti in tempo reale
do $$
begin
  alter publication supabase_realtime add table bets;
exception when duplicate_object then null;
end
$$;

notify pgrst, 'reload schema';
