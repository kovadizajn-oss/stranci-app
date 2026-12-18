-- Dodatni osobni podaci radnika (za Obrazac 2a i druge obrasce).
-- Pokrenuti jednom u Supabase -> SQL Editor.
alter table employees add column if not exists spol text;
alter table employees add column if not exists ime_majke text;
alter table employees add column if not exists bivse_prezime text;
alter table employees add column if not exists bracno_stanje text;

-- Ime i prezime točno kako pišu u dokumentu (putovnici) — koriste se u svim obrascima.
alter table documents add column if not exists ime_u_dokumentu text;
alter table documents add column if not exists prezime_u_dokumentu text;
