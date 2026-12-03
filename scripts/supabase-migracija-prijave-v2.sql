-- Prijave s weba, verzija 2: tablica, filtri, ponovljene prijave, dodjela, spremljeni pogledi.
-- Pokrenuti jednom u Supabase -> SQL Editor. Sigurno je pokrenuti i više puta.

alter table web_prijave add column if not exists drzavljanstvo text;
alter table web_prijave add column if not exists dodijeljeno text;

-- znamenke telefona (za pretragu) i zadnjih 9 znamenki (za prepoznavanje iste osobe)
alter table web_prijave add column if not exists telefon_cifre text
  generated always as (regexp_replace(regexp_replace(coalesce(telefon, ''), '[^0-9]', '', 'g'), '^00', '')) stored;
alter table web_prijave add column if not exists telefon_norm text
  generated always as (nullif(right(regexp_replace(coalesce(telefon, ''), '[^0-9]', '', 'g'), 9), '')) stored;

-- redoslijed iskustva za sortiranje
alter table web_prijave add column if not exists iskustvo_red smallint
  generated always as (case iskustvo when 'Manje od 1 godine' then 0 when '1–2 godine' then 1 when '3–5 godina' then 2 when 'Više od 5 godina' then 3 end) stored;

create index if not exists web_prijave_status_idx on web_prijave (status, created_at desc);
create index if not exists web_prijave_telefon_norm_idx on web_prijave (telefon_norm);
create index if not exists web_prijave_posao_idx on web_prijave (posao);
create index if not exists web_prijave_drzavljanstvo_idx on web_prijave (drzavljanstvo);

-- odgovori s engleskog obrasca -> hrvatski (postojeće prijave)
update web_prijave set
  posao = case posao when 'Forklift operator' then 'Viličarist' when 'Warehouse worker' then 'Skladišni radnik' when 'Electrician' then 'Električar' when 'Construction' then 'Građevina' when 'Hospitality' then 'Ugostiteljstvo' when 'Driver' then 'Vozač' when 'Manufacturing' then 'Proizvodnja' when 'Service industries' then 'Uslužne djelatnosti' when 'Other' then 'Drugo' else posao end,
  iskustvo = case iskustvo when 'Less than 1 year' then 'Manje od 1 godine' when '1–2 years' then '1–2 godine' when '3–5 years' then '3–5 godina' when 'More than 5 years' then 'Više od 5 godina' else iskustvo end,
  putovnica = case lower(putovnica) when 'yes' then 'Da' when 'no' then 'Ne' else putovnica end,
  u_hrvatskoj = case lower(u_hrvatskoj) when 'yes' then 'Da' when 'no' then 'Ne' else u_hrvatskoj end
where jezik = 'en' or posao in ('Forklift operator', 'Warehouse worker', 'Electrician', 'Construction', 'Hospitality', 'Driver', 'Manufacturing', 'Service industries', 'Other') or lower(putovnica) in ('yes','no') or lower(u_hrvatskoj) in ('yes','no');

update web_prijave w set zemlja = m.hr
from (values ('afghanistan','Afganistan'), ('albania','Albanija'), ('andorra','Andora'), ('united arab emirates','Ujedinjeni Arapski Emirati'), ('armenia','Armenija'), ('antigua and barbuda','Antigva i Barbuda'), ('australia','Australija'), ('austria','Austrija'), ('azerbaijan','Azerbajdžan'), ('belgium','Belgija'), ('bangladesh','Bangladeš'), ('bulgaria','Bugarska'), ('bahrain','Bahrein'), ('bahamas','Bahami'), ('bosnia and herzegovina','Bosna i Hercegovina'), ('belarus','Bjelorusija'), ('bolivia','Bolivija'), ('brunei','Brunej'), ('bhutan','Butan'), ('botswana','Bocvana'), ('central african republic','Srednjoafrička Republika'), ('canada','Kanada'), ('switzerland','Švicarska'), ('chile','Čile'), ('china','Kina'), ('côte d''ivoire','Obala Bjelokosti'), ('cameroon','Kamerun'), ('dr congo','DR Kongo'), ('republic of the congo','Republika Kongo'), ('colombia','Kolumbija'), ('comoros','Komori'), ('cape verde','Zelenortska Republika'), ('costa rica','Kostarika'), ('cuba','Kuba'), ('cyprus','Cipar'), ('czechia','Češka'), ('germany','Njemačka'), ('djibouti','Džibuti'), ('dominica','Dominika'), ('denmark','Danska'), ('dominican republic','Dominikanska Republika'), ('algeria','Alžir'), ('ecuador','Ekvador'), ('egypt','Egipat'), ('eritrea','Eritreja'), ('spain','Španjolska'), ('estonia','Estonija'), ('ethiopia','Etiopija'), ('finland','Finska'), ('fiji','Fidži'), ('france','Francuska'), ('micronesia','Mikronezija'), ('united kingdom','Ujedinjeno Kraljevstvo'), ('georgia','Gruzija'), ('ghana','Gana'), ('guinea','Gvineja'), ('gambia','Gambija'), ('guinea-bissau','Gvineja Bisau'), ('equatorial guinea','Ekvatorska Gvineja'), ('greece','Grčka'), ('guatemala','Gvatemala'), ('guyana','Gvajana'), ('croatia','Hrvatska'), ('hungary','Mađarska'), ('indonesia','Indonezija'), ('india','Indija'), ('ireland','Irska'), ('iraq','Irak'), ('iceland','Island'), ('israel','Izrael'), ('italy','Italija'), ('jamaica','Jamajka'), ('kazakhstan','Kazahstan'), ('kenya','Kenija'), ('kyrgyzstan','Kirgistan'), ('cambodia','Kambodža'), ('saint kitts and nevis','Sveti Kristofor i Nevis'), ('south korea','Južna Koreja'), ('kuwait','Kuvajt'), ('lebanon','Libanon'), ('liberia','Liberija'), ('libya','Libija'), ('saint lucia','Sveta Lucija'), ('liechtenstein','Lihtenštajn'), ('sri lanka','Šri Lanka'), ('lesotho','Lesoto'), ('lithuania','Litva'), ('luxembourg','Luksemburg'), ('latvia','Latvija'), ('morocco','Maroko'), ('monaco','Monako'), ('moldova','Moldavija'), ('madagascar','Madagaskar'), ('maldives','Maldivi'), ('mexico','Meksiko'), ('marshall islands','Maršalovi Otoci'), ('north macedonia','Sjeverna Makedonija'), ('myanmar','Mjanmar'), ('montenegro','Crna Gora'), ('mongolia','Mongolija'), ('mozambique','Mozambik'), ('mauritania','Mauretanija'), ('mauritius','Mauricijus'), ('malawi','Malavi'), ('malaysia','Malezija'), ('namibia','Namibija'), ('nigeria','Nigerija'), ('nicaragua','Nikaragva'), ('netherlands','Nizozemska'), ('norway','Norveška'), ('new zealand','Novi Zeland'), ('philippines','Filipini'), ('papua new guinea','Papua Nova Gvineja'), ('poland','Poljska'), ('north korea','Sjeverna Koreja'), ('paraguay','Paragvaj'), ('palestine','Palestina'), ('qatar','Katar'), ('romania','Rumunjska'), ('russia','Rusija'), ('rwanda','Ruanda'), ('saudi arabia','Saudijska Arabija'), ('singapore','Singapur'), ('solomon islands','Salomonovi Otoci'), ('sierra leone','Sijera Leone'), ('el salvador','Salvador'), ('somalia','Somalija'), ('serbia','Srbija'), ('south sudan','Južni Sudan'), ('são tomé and príncipe','Sveti Toma i Princip'), ('suriname','Surinam'), ('slovakia','Slovačka'), ('slovenia','Slovenija'), ('sweden','Švedska'), ('eswatini','Esvatini'), ('seychelles','Sejšeli'), ('syria','Sirija'), ('chad','Čad'), ('thailand','Tajland'), ('tajikistan','Tadžikistan'), ('trinidad and tobago','Trinidad i Tobago'), ('tunisia','Tunis'), ('türkiye','Turska'), ('taiwan','Tajvan'), ('tanzania','Tanzanija'), ('ukraine','Ukrajina'), ('uruguay','Urugvaj'), ('united states','Sjedinjene Američke Države'), ('saint vincent and the grenadines','Sveti Vincent i Grenadini'), ('vietnam','Vijetnam'), ('yemen','Jemen'), ('south africa','Južnoafrička Republika'), ('zambia','Zambija'), ('zimbabwe','Zimbabve'), ('bosnia & herzegovina','Bosna i Hercegovina')) as m(en, hr)
where lower(trim(w.zemlja)) = m.en;

-- spremljeni pogledi (kombinacije filtera)
create table if not exists web_prijave_pogledi (
  id uuid primary key default gen_random_uuid(),
  naziv text not null,
  filteri jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table web_prijave_pogledi enable row level security;

-- vrijednosti za filtre (s brojem prijava)
create or replace function web_prijave_opcije() returns json
language sql stable as $$
  select json_build_object(
    'poslovi', (select coalesce(json_agg(json_build_object('v', v, 'n', n) order by v), '[]'::json)
                from (select posao v, count(*) n from web_prijave where posao is not null group by posao) a),
    'drzave', (select coalesce(json_agg(json_build_object('v', v, 'n', n) order by n desc, v), '[]'::json)
               from (select drzavljanstvo v, count(*) n from web_prijave where drzavljanstvo is not null group by drzavljanstvo) b),
    'dodijeljeni', (select coalesce(json_agg(json_build_object('v', v, 'n', n) order by v), '[]'::json)
                    from (select dodijeljeno v, count(*) n from web_prijave where dodijeljeno is not null group by dodijeljeno) c)
  )
$$;
revoke execute on function web_prijave_opcije() from public, anon, authenticated;
grant execute on function web_prijave_opcije() to service_role;
