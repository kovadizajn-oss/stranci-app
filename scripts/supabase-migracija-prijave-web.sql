-- Prijave radnika s kvantus.com (obrazac "Posao u Hrvatskoj" / "Jobs")
-- Pokreni jednom u Supabase: SQL Editor -> New query -> zalijepi -> Run
create table if not exists web_prijave (
  id           uuid primary key default gen_random_uuid(),
  web_id       text unique,                 -- jedinstveni broj prijave s weba (sprjecava duplikate)
  ime          text not null,
  telefon      text,
  email        text,
  zemlja       text,
  posao        text,
  iskustvo     text,
  putovnica    text,
  u_hrvatskoj  text,
  jezik        text,                        -- hr / en (na kojem je jeziku obrazac poslan)
  stranica     text,
  cv_putanja   text,                        -- putanja u privatnom spremniku 'prijave-cv'
  cv_naziv     text,
  status       text not null default 'Nova',
  napomena     text,
  created_at   timestamptz not null default now()
);
create index if not exists web_prijave_created_idx on web_prijave(created_at desc);
alter table web_prijave enable row level security;   -- bez pravila: pristup samo preko servera aplikacije

-- Privatni spremnik za zivotopise (nije javan; otvara se samo kratkotrajnim linkom iz aplikacije)
insert into storage.buckets (id, name, public)
values ('prijave-cv', 'prijave-cv', false)
on conflict (id) do nothing;
