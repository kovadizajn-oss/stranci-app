import type { Obrazac } from './tipovi'
import { danas, datum, imePrezime, izBaze, nedostaje, rucno } from './pomocne'
import { drzavaEn, drzavaHr } from '../drzave'
import { iznosEn, iznosHr, procitajIznos, slovimaEn, slovimaHr } from './slovima'

// Ugovor o radu na određeno radi ustupanja radnika korisniku (Kvantus, dvojezično HR/EN).
// Word predložak (verzija prosinac 2026.) s oznakama {{...}} na mjestima koja su u predlošku bila u [zagradama].
// Radno vrijeme (dvije smjene) je u predlošku; mijenja se u Wordu nakon preuzimanja.

const TRAJANJE: Record<string, { hr: string; en: string }> = {
  '1': { hr: '1 (jedne) godine', en: '1 (one) year' },
  '2': { hr: '2 (dvije) godine', en: '2 (two) years' },
  '3': { hr: '3 (tri) godine', en: '3 (three) years' },
}
/** Osnovna bruto plaća koja se upisuje ako se ne promijeni */
const PLACA = '1.130,00'

/** Trajanje u godinama iz razdoblja ustupanja (1–3), ili null */
function godineIzRazdoblja(od: string | null | undefined, doD: string | null | undefined) {
  if (!od || !doD) return null
  const dana = (new Date(doD).getTime() - new Date(od).getTime()) / 86400000
  if (!(dana > 0)) return null
  return String(Math.min(3, Math.max(1, Math.round(dana / 365))))
}

/** Poslovi za viličariste točno kako su u predlošku */
const VILICAR = {
  hr: 'Vozač viličara', opisHr: ' (upravljanje viličarem, utovar, istovar, premještanje i skladištenje robe te drugi poslovi u vezi s radom u skladištu)',
  en: 'Forklift Driver', opisEn: ' (operating a forklift, loading, unloading, moving and storing goods, and other work related to warehouse operations)',
}
/** Najčešća radna mjesta na engleskom (ostalo se upisuje ručno) */
const PRIJEVOD: Record<string, string> = {
  'skladištar': 'Warehouse worker', 'skladištarka': 'Warehouse worker', 'skladišni radnik': 'Warehouse worker',
  'vozač': 'Driver', 'pomoćni radnik': 'Auxiliary worker', 'kuhar': 'Cook', 'konobar': 'Waiter',
  'zidar': 'Bricklayer', 'tesar': 'Carpenter', 'električar': 'Electrician', 'zavarivač': 'Welder',
  'čistač': 'Cleaner', 'čistačica': 'Cleaner', 'monter': 'Fitter', 'bravar': 'Locksmith', 'soboslikar': 'Painter',
}
const jeVilicar = (r: string) => /vili[cč]/i.test(r)
/** Datum iz baze (YYYY-MM-DD) ili ručno upisan → "dd.mm.yyyy." */
const hrDatum = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? datum(d) : d.trim() ? d.trim().replace(/\.?$/, '.') : '')
const enDatum = (d: string) => hrDatum(d).replace(/\.$/, '')
/** Mjesto iz adrese ("Zelena aleja 45, Vukovina" → "Vukovina") */
const mjestoIzAdrese = (a: string | null | undefined) => (a ? a.split(',').slice(1).join(',').trim() || a : '')

export const UGOVOR_O_RADU: Obrazac = {
  id: 'ugovor-o-radu',
  format: 'docx',
  naziv: 'Ugovor o radu – ustupanje (HR/EN)',
  opis: 'Dvojezični ugovor o radu na određeno radi ustupanja radnika korisniku — Kvantus Solutions kao poslodavac.',
  predlozak: '/obrasci/ugovor-o-radu.docx',
  nazivDokumenta: 'Ugovor o radu',

  polja: [
    { key: 'korisnik_naziv', label: 'Korisnik (naziv tvrtke)', sekcija: 'Korisnik' },
    { key: 'korisnik_sjediste', label: 'Sjedište korisnika', sekcija: 'Korisnik' },
    { key: 'korisnik_oib', label: 'OIB korisnika', sekcija: 'Korisnik' },
    { key: 'lokacija', label: 'Lokacija rada', sekcija: 'Korisnik', placeholder: 'npr. Vukovina, Velika Gorica' },
    { key: 'ime_prezime', label: 'Ime i prezime (kao u putovnici)', sekcija: 'Radnik' },
    { key: 'oib', label: 'OIB', sekcija: 'Radnik' },
    { key: 'adresa', label: 'Adresa', sekcija: 'Radnik', siroko: true, placeholder: 'npr. House 12, Road 5, Mirpur, Dhaka 1216, Bangladesh' },
    { key: 'datum_rodjenja', label: 'Datum rođenja', sekcija: 'Radnik' },
    { key: 'putovnica', label: 'Broj putovnice', sekcija: 'Radnik' },
    { key: 'drzavljanstvo', label: 'Državljanstvo (hrvatski)', sekcija: 'Radnik' },
    { key: 'drzavljanstvo_en', label: 'Državljanstvo (engleski)', sekcija: 'Radnik' },
    { key: 'poslovi', label: 'Poslovi (hrvatski)', sekcija: 'Ostalo' },
    { key: 'poslovi_en', label: 'Poslovi (engleski)', sekcija: 'Ostalo' },
    { key: 'poslovi_opis', label: 'Opis poslova (hrvatski, u zagradi)', sekcija: 'Ostalo', vrsta: 'dugi' },
    { key: 'poslovi_opis_en', label: 'Opis poslova (engleski, u zagradi)', sekcija: 'Ostalo', vrsta: 'dugi' },
    { key: 'placa', label: 'Osnovna bruto plaća (EUR)', sekcija: 'Ostalo', placeholder: 'npr. 1.130,00 — slovima se upiše samo' },
    {
      key: 'trajanje', label: 'Trajanje ugovora', sekcija: 'Ostalo', vrsta: 'izbor',
      opcije: [{ value: '1', label: '1 godina' }, { value: '2', label: '2 godine' }, { value: '3', label: '3 godine' }],
    },
    { key: 'datum_sklapanja', label: 'Datum sklapanja', sekcija: 'Ostalo' },
    { key: 'pocetak', label: 'Očekivani početak rada', sekcija: 'Ostalo' },
  ],

  popuni(izvor) {
    const r = izvor.radnik
    // Kvantus sam nije korisnik: radnik bez tvrtke klijenta ostaje prazan (odabire se u obrascu)
    const t = izvor.tvrtka && !/kvantus/i.test(izvor.tvrtka.naziv || '') ? izvor.tvrtka : null
    const opisTvrtke = 'radnik nije ustupljen nijednoj tvrtki: odaberi tvrtku gore ili upiši ručno'
    const radno = r.radno_mjesto || ''
    const vilicar = jeVilicar(radno)
    const en = vilicar ? VILICAR.en : PRIJEVOD[radno.split('/')[0].trim().toLowerCase()] || ''
    return {
      korisnik_naziv: izBaze(t?.naziv, opisTvrtke),
      korisnik_sjediste: izBaze(t?.adresa, 'sjedište tvrtke (upiši ga i u Tvrtke da se ubuduće popuni samo)'),
      korisnik_oib: izBaze(t?.oib, 'OIB tvrtke (upiši ga i u Tvrtke da se ubuduće popuni samo)'),
      lokacija: izBaze(mjestoIzAdrese(t?.adresa), 'lokacija rada'),
      ime_prezime: { value: imePrezime(izvor), nedostaje: nedostaje(!r.prezime && 'prezime') },
      oib: izBaze(r.oib, 'OIB'),
      adresa: izBaze(r.adresa_domovina, 'adresa u matičnoj zemlji (Uredi radnika → Dodatne informacije)'),
      datum_rodjenja: izBaze(datum(r.datum_rodjenja), 'datum rođenja'),
      putovnica: izBaze(izvor.putovnica?.broj_dokumenta, 'broj putovnice'),
      drzavljanstvo: izBaze(drzavaHr(r.drzavljanstvo), 'državljanstvo'),
      drzavljanstvo_en: izBaze(drzavaEn(r.drzavljanstvo), 'državljanstvo na engleskom'),
      poslovi: izBaze(vilicar ? VILICAR.hr : radno, 'radno mjesto'),
      poslovi_en: izBaze(en, 'prijevod na engleski'),
      poslovi_opis: { value: vilicar ? VILICAR.opisHr.trim() : '' },
      poslovi_opis_en: { value: vilicar ? VILICAR.opisEn.trim() : '' },
      placa: { value: PLACA },
      trajanje: { value: godineIzRazdoblja(izvor.ustupanje?.od, izvor.ustupanje?.do) || '3' },
      datum_sklapanja: { value: danas() },
      pocetak: izvor.ustupanje?.od || r.zaposlen_od ? { value: datum(izvor.ustupanje?.od || r.zaposlen_od) } : rucno(),
    }
  },

  zamjene: v => {
    const iznos = procitajIznos(v.placa || '')
    const zagrada = (s: string) => (s.trim() ? ` ${/^\(.*\)$/.test(s.trim()) ? s.trim() : `(${s.trim()})`}` : '')
    return {
      IME_PREZIME: v.ime_prezime || '',
      ADRESA: v.adresa || '',
      DATUM_RODJENJA: hrDatum(v.datum_rodjenja || ''),
      DATUM_RODJENJA_EN: enDatum(v.datum_rodjenja || ''),
      DRZAVLJANSTVO: v.drzavljanstvo || '',
      DRZAVLJANSTVO_EN: v.drzavljanstvo_en || '',
      PUTOVNICA: v.putovnica || '',
      OIB: v.oib || '',
      DATUM_SKLAPANJA: hrDatum(v.datum_sklapanja || ''),
      DATUM_SKLAPANJA_EN: enDatum(v.datum_sklapanja || ''),
      POCETAK: hrDatum(v.pocetak || '') || '____________',
      POCETAK_EN: enDatum(v.pocetak || '') || '____________',
      POSLOVI: v.poslovi || '',
      POSLOVI_EN: v.poslovi_en || '',
      POSLOVI_OPIS: zagrada(v.poslovi_opis || ''),
      POSLOVI_OPIS_EN: zagrada(v.poslovi_opis_en || ''),
      KORISNIK_NAZIV: v.korisnik_naziv || '',
      KORISNIK_SJEDISTE: v.korisnik_sjediste || '',
      KORISNIK_OIB: v.korisnik_oib || '',
      LOKACIJA: v.lokacija || '',
      TRAJANJE_HR: (TRAJANJE[v.trajanje] || TRAJANJE['3']).hr,
      TRAJANJE_EN: (TRAJANJE[v.trajanje] || TRAJANJE['3']).en,
      PLACA: iznos ? iznosHr(iznos) : '________',
      PLACA_SLOVIMA: iznos ? slovimaHr(iznos) : '________________',
      PLACA_EN: iznos ? iznosEn(iznos) : '________',
      PLACA_EN_SLOVIMA: iznos ? slovimaEn(iznos) : '________________',
    }
  },
}
