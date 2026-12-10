-- Countdown Esami — CFU e voti
-- Incolla tutto in Supabase → SQL Editor → Run (dopo schema.sql). Si può rieseguire.

alter table exams add column if not exists cfu int check (cfu between 1 and 60);
-- 18..30, 31 = 30 e lode, vuoto = non dato o senza voto (idoneità)
alter table exams add column if not exists grade int check (grade between 18 and 31);

notify pgrst, 'reload schema';
