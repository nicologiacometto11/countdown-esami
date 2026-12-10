-- Countdown Esami — schema Supabase
-- Incolla tutto in Supabase → SQL Editor → Run.

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  emoji text not null default '🙂',
  color text not null default '#7c9cff',
  created_at timestamptz not null default now()
);

create table if not exists exams (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  title text not null,
  date date not null,
  notes text,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists study_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  day date not null,
  minutes int not null default 0,
  created_at timestamptz not null default now(),
  unique (member_id, day)
);

create index if not exists exams_date_idx on exams(date);
create index if not exists study_logs_member_day_idx on study_logs(member_id, day);

-- App privata tra amici, senza login: chiunque abbia l'URL e la anon key
-- può leggere e scrivere. Va bene per un gruppo di amici, non per dati sensibili.
alter table members enable row level security;
alter table exams enable row level security;
alter table study_logs enable row level security;

drop policy if exists "open members" on members;
drop policy if exists "open exams" on exams;
drop policy if exists "open study_logs" on study_logs;

create policy "open members" on members for all using (true) with check (true);
create policy "open exams" on exams for all using (true) with check (true);
create policy "open study_logs" on study_logs for all using (true) with check (true);

-- Permessi per la chiave pubblica (anon) usata dall'app
grant select, insert, update, delete on members, exams, study_logs to anon, authenticated;

-- Aggiornamenti in tempo reale
alter publication supabase_realtime add table members, exams, study_logs;
