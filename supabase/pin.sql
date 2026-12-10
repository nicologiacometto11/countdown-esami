-- Countdown Esami — PIN a 4 cifre
-- Incolla tutto in Supabase → SQL Editor → Run (dopo schema.sql). Si può rieseguire.
--
-- Il PIN protegge l'ingresso nell'app: le altre tabelle restano aperte come prima.
-- PIN dimenticato? Cancellalo e al prossimo ingresso se ne sceglie uno nuovo:
--   delete from member_pins where member_id = (select id from members where name = 'Nome');

create extension if not exists pgcrypto with schema extensions;

create table if not exists member_pins (
  member_id uuid primary key references members(id) on delete cascade,
  pin_hash text not null,
  failed int not null default 0,
  locked_until timestamptz
);

-- Nessun accesso diretto: i PIN si usano solo tramite le due funzioni qui sotto
alter table member_pins enable row level security;
revoke all on member_pins from anon, authenticated;

create or replace function has_pin(p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.member_pins where member_id = p_member)
$$;

-- 'ok' | 'wrong' | 'locked'. Se il profilo non ha ancora un PIN, salva questo.
create or replace function enter_with_pin(p_member uuid, p_pin text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  r public.member_pins;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return 'wrong';
  end if;

  insert into public.member_pins (member_id, pin_hash)
  values (p_member, extensions.crypt(p_pin, extensions.gen_salt('bf')))
  on conflict (member_id) do nothing;
  if found then
    return 'ok';
  end if;

  select * into r from public.member_pins where member_id = p_member for update;
  if r.locked_until > now() then
    return 'locked';
  end if;

  if r.pin_hash = extensions.crypt(p_pin, r.pin_hash) then
    update public.member_pins set failed = 0, locked_until = null where member_id = p_member;
    return 'ok';
  end if;

  -- Al quinto errore di fila: bloccato per 15 minuti
  update public.member_pins
  set failed = case when r.failed >= 4 then 0 else r.failed + 1 end,
      locked_until = case when r.failed >= 4 then now() + interval '15 minutes' end
  where member_id = p_member;
  return case when r.failed >= 4 then 'locked' else 'wrong' end;
end
$$;

grant execute on function has_pin(uuid), enter_with_pin(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
