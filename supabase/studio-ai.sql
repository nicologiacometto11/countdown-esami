-- Countdown Esami — "Studia con l'AI": quiz, flashcard e mappe
-- Incolla tutto in Supabase → SQL Editor → Run. Si può rieseguire.

do $$
declare
  exam_type text := (select format_type(atttypid, atttypmod) from pg_attribute where attrelid = 'exams'::regclass and attname = 'id');
  member_type text := (select format_type(atttypid, atttypmod) from pg_attribute where attrelid = 'members'::regclass and attname = 'id');
begin
  execute format('
    create table if not exists study_sets (
      id uuid primary key default gen_random_uuid(),
      exam_id %s not null references exams(id) on delete cascade,
      member_id %s not null references members(id) on delete cascade, -- autore
      kind text not null check (kind in (''quiz'', ''flashcards'', ''map'')),
      title text not null,
      topic text,
      content jsonb not null check (length(content::text) <= 200000),
      created_at timestamptz not null default now()
    )', exam_type, member_type);

  execute format('
    create table if not exists study_progress (
      set_id uuid not null references study_sets(id) on delete cascade,
      member_id %s not null references members(id) on delete cascade,
      best_score int,
      flashcard_state jsonb not null default ''{}'',
      primary key (set_id, member_id)
    )', member_type);
end
$$;

create index if not exists study_sets_exam_idx on study_sets(exam_id);

-- Come le altre tabelle dell'app: aperte a chi ha la chiave pubblica
alter table study_sets enable row level security;
alter table study_progress enable row level security;
drop policy if exists "open study_sets" on study_sets;
drop policy if exists "open study_progress" on study_progress;
create policy "open study_sets" on study_sets for all using (true) with check (true);
create policy "open study_progress" on study_progress for all using (true) with check (true);
grant select, insert, update, delete on study_sets, study_progress to anon, authenticated;

-- Aggiornamenti in tempo reale
do $$
begin
  alter publication supabase_realtime add table study_sets;
exception when duplicate_object then null;
end
$$;
do $$
begin
  alter publication supabase_realtime add table study_progress;
exception when duplicate_object then null;
end
$$;

notify pgrst, 'reload schema';
