-- Countdown Esami — massimo 18 ore di studio al giorno anche nel database (facoltativo)
-- Incolla tutto in Supabase → SQL Editor → Run. Si può rieseguire.
-- Attenzione: i valori già salvati sopra le 18 ore vengono ridotti a 18 ore.

update study_logs set minutes = 1080 where minutes > 1080;

alter table study_logs drop constraint if exists study_logs_minutes_max;
alter table study_logs add constraint study_logs_minutes_max check (minutes between 0 and 1080);
