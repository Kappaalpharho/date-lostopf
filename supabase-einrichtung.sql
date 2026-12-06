-- =====================================================================
--  Date-Lostopf – Einrichtung des Online-Speichers (Supabase)
--  ---------------------------------------------------------------------
--  So geht's: In Supabase links auf "SQL Editor" → diesen ganzen Text
--  hineinkopieren → unten rechts auf "Run" klicken. Fertig.
--  (Man kann ihn auch mehrfach ausführen, es geht nichts kaputt.)
--
--  Euren gemeinsamen Code legt ihr danach direkt auf der Webseite fest.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- Erlebte Dates
create table if not exists public.lostopf_erlebt (
  idee_id   text primary key,
  titel     text not null,
  datum     date not null default current_date,
  art       text not null default 'normal',
  bonus     text,
  erstellt  timestamptz not null default now()
);

-- Das "Schloss": gespeichert wird nur eine verschlüsselte Prüfsumme des Codes
create table if not exists public.lostopf_schloss (
  id            int primary key default 1 check (id = 1),
  code_hash     text,
  fehlversuche  int not null default 0,
  gesperrt_bis  timestamptz
);
insert into public.lostopf_schloss (id) values (1) on conflict do nothing;

-- In der App eingeworfene Ideen
create table if not exists public.lostopf_ideen (
  id            text primary key,
  titel         text not null,
  beschreibung  text,
  kosten        text,
  dauer         text,
  ort           text not null default 'egal',
  spontan       boolean not null default false,
  von           text,
  premium       boolean not null default false,
  erstellt      timestamptz not null default now()
);

-- Aus dem Topf genommene Ideen aus der Datei ideen.js
create table if not exists public.lostopf_entfernt (
  idee_id   text primary key,
  erstellt  timestamptz not null default now()
);

-- Niemand darf direkt an die Tabellen – nur über die Funktionen unten
alter table public.lostopf_erlebt   enable row level security;
alter table public.lostopf_schloss  enable row level security;
alter table public.lostopf_ideen    enable row level security;
alter table public.lostopf_entfernt enable row level security;
revoke all on public.lostopf_erlebt, public.lostopf_schloss, public.lostopf_ideen, public.lostopf_entfernt from anon, authenticated;

-- ---------------------------------------------------------------------
-- Code prüfen (intern). Nach 5 Fehlversuchen: 15 Minuten Sperre.
-- ---------------------------------------------------------------------
create or replace function public.lostopf_pruefen(p_code text)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  s public.lostopf_schloss%rowtype;
begin
  select * into s from public.lostopf_schloss where id = 1 for update;
  if s.code_hash is null then
    return 'neu';
  end if;
  if s.gesperrt_bis is not null and s.gesperrt_bis > now() then
    return 'gesperrt';
  end if;
  if s.code_hash = extensions.crypt(coalesce(p_code, ''), s.code_hash) then
    if s.fehlversuche > 0 or s.gesperrt_bis is not null then
      update public.lostopf_schloss set fehlversuche = 0, gesperrt_bis = null where id = 1;
    end if;
    return 'ok';
  end if;
  if s.fehlversuche + 1 >= 5 then
    update public.lostopf_schloss set fehlversuche = 0, gesperrt_bis = now() + interval '15 minutes' where id = 1;
  else
    update public.lostopf_schloss set fehlversuche = s.fehlversuche + 1 where id = 1;
  end if;
  return 'falsch';
end;
$$;

-- ---------------------------------------------------------------------
-- Code beim allerersten Öffnen festlegen (geht nur, solange keiner da ist)
-- ---------------------------------------------------------------------
create or replace function public.lostopf_code_festlegen(p_code text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_code is null or length(trim(p_code)) < 4 then
    return json_build_object('status', 'zu_kurz');
  end if;
  update public.lostopf_schloss
     set code_hash = extensions.crypt(trim(p_code), extensions.gen_salt('bf')),
         fehlversuche = 0, gesperrt_bis = null
   where id = 1 and code_hash is null;
  if not found then
    return json_build_object('status', 'schon_gesetzt');
  end if;
  return json_build_object('status', 'ok');
end;
$$;

-- ---------------------------------------------------------------------
-- Alles laden: erlebte Dates, eingeworfene Ideen, entfernte Ideen
-- ---------------------------------------------------------------------
create or replace function public.lostopf_laden(p_code text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  st text := public.lostopf_pruefen(p_code);
begin
  if st <> 'ok' then
    return json_build_object('status', st);
  end if;
  return json_build_object(
    'status', 'ok',
    'erlebt', coalesce((
      select json_agg(json_build_object(
               'idee_id', e.idee_id, 'titel', e.titel, 'datum', e.datum,
               'art', e.art, 'bonus', e.bonus, 'erstellt', e.erstellt)
             order by e.datum desc, e.erstellt desc)
      from public.lostopf_erlebt e), '[]'::json),
    'ideen', coalesce((
      select json_agg(json_build_object(
               'id', i.id, 'titel', i.titel, 'beschreibung', i.beschreibung,
               'kosten', i.kosten, 'dauer', i.dauer, 'ort', i.ort,
               'spontan', i.spontan, 'von', i.von, 'premium', i.premium)
             order by i.erstellt)
      from public.lostopf_ideen i), '[]'::json),
    'entfernt', coalesce((select json_agg(x.idee_id) from public.lostopf_entfernt x), '[]'::json)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Date(s) als erlebt eintragen
-- ---------------------------------------------------------------------
create or replace function public.lostopf_eintragen(p_code text, p_eintraege json)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  st text := public.lostopf_pruefen(p_code);
begin
  if st <> 'ok' then
    return json_build_object('status', st);
  end if;
  insert into public.lostopf_erlebt (idee_id, titel, datum, art, bonus)
  select left(x->>'idee_id', 200),
         left(coalesce(x->>'titel', ''), 300),
         coalesce((x->>'datum')::date, current_date),
         left(coalesce(x->>'art', 'normal'), 20),
         left(x->>'bonus', 500)
    from json_array_elements(p_eintraege) as x
   where coalesce(x->>'idee_id', '') <> ''
   limit 5
  on conflict (idee_id) do nothing;
  return json_build_object('status', 'ok');
end;
$$;

-- ---------------------------------------------------------------------
-- Ein erlebtes Date wieder in den Topf legen
-- ---------------------------------------------------------------------
create or replace function public.lostopf_zuruecklegen(p_code text, p_idee_id text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  st text := public.lostopf_pruefen(p_code);
begin
  if st <> 'ok' then
    return json_build_object('status', st);
  end if;
  delete from public.lostopf_erlebt where idee_id = p_idee_id;
  return json_build_object('status', 'ok');
end;
$$;

-- ---------------------------------------------------------------------
-- Neue Idee in den Topf werfen
-- ---------------------------------------------------------------------
create or replace function public.lostopf_idee_einwerfen(p_code text, p_idee json)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  st text := public.lostopf_pruefen(p_code);
  neue_id text;
begin
  if st <> 'ok' then
    return json_build_object('status', st);
  end if;
  if coalesce(trim(p_idee->>'titel'), '') = '' then
    return json_build_object('status', 'titel_fehlt');
  end if;
  if (select count(*) from public.lostopf_ideen) >= 1000 then
    return json_build_object('status', 'zu_viele');
  end if;
  neue_id := 'app-' || substr(md5(random()::text || clock_timestamp()::text), 1, 10);
  insert into public.lostopf_ideen (id, titel, beschreibung, kosten, dauer, ort, spontan, von, premium)
  values (neue_id,
          left(trim(p_idee->>'titel'), 120),
          left(p_idee->>'beschreibung', 600),
          left(p_idee->>'kosten', 20),
          left(p_idee->>'dauer', 60),
          left(coalesce(p_idee->>'ort', 'egal'), 20),
          coalesce((p_idee->>'spontan')::boolean, false),
          left(p_idee->>'von', 10),
          coalesce((p_idee->>'premium')::boolean, false));
  return json_build_object('status', 'ok', 'id', neue_id);
end;
$$;

-- ---------------------------------------------------------------------
-- Idee aus dem Topf nehmen (eigene löschen, Beispiel-Ideen ausblenden)
-- ---------------------------------------------------------------------
create or replace function public.lostopf_idee_entfernen(p_code text, p_idee_id text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  st text := public.lostopf_pruefen(p_code);
begin
  if st <> 'ok' then
    return json_build_object('status', st);
  end if;
  if p_idee_id like 'app-%' then
    delete from public.lostopf_ideen where id = p_idee_id;
  else
    insert into public.lostopf_entfernt (idee_id) values (left(p_idee_id, 200)) on conflict do nothing;
  end if;
  return json_build_object('status', 'ok');
end;
$$;

-- ---------------------------------------------------------------------
-- "Wecker": hält das kostenlose Projekt wach (wird automatisch aufgerufen)
-- ---------------------------------------------------------------------
create or replace function public.lostopf_ping()
returns text
language sql
security definer
set search_path = public
as $$
  select 'pong (' || count(*) || ' erlebt)' from public.lostopf_erlebt;
$$;

-- Rechte: nur die öffentlichen Funktionen dürfen von der Webseite aufgerufen werden
revoke all on function public.lostopf_pruefen(text) from public, anon, authenticated;
revoke all on function public.lostopf_code_festlegen(text) from public;
revoke all on function public.lostopf_laden(text) from public;
revoke all on function public.lostopf_eintragen(text, json) from public;
revoke all on function public.lostopf_zuruecklegen(text, text) from public;
revoke all on function public.lostopf_ping() from public;
revoke all on function public.lostopf_idee_einwerfen(text, json) from public;
revoke all on function public.lostopf_idee_entfernen(text, text) from public;
grant execute on function public.lostopf_code_festlegen(text) to anon, authenticated;
grant execute on function public.lostopf_laden(text) to anon, authenticated;
grant execute on function public.lostopf_eintragen(text, json) to anon, authenticated;
grant execute on function public.lostopf_zuruecklegen(text, text) to anon, authenticated;
grant execute on function public.lostopf_ping() to anon, authenticated;
grant execute on function public.lostopf_idee_einwerfen(text, json) to anon, authenticated;
grant execute on function public.lostopf_idee_entfernen(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Code vergessen? Diese Zeile (ohne die zwei Striche vorne) ausführen,
-- danach könnt ihr auf der Webseite einen neuen Code festlegen:
-- update public.lostopf_schloss set code_hash = null where id = 1;
-- ---------------------------------------------------------------------
