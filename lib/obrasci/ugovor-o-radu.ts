import type { Obrazac } from './tipovi'
import { danas, datum, imePrezime, izBaze, nedostaje, rucno } from './pomocne'
import { drzavaEn, drzavaHr } from '../drzave'
import { iznosEn, iznosHr, procitajIznos, slovimaEn, slovimaHr } from './slovima'

// Ugovor o radu na određeno radi ustupanja radnika korisniku (Kvantus, dvojezično HR/EN).
// Word predložak (verzija prosinac 2026.) s oznakama {{...}} na mjestima koja su u predlošku bila u [zagradama].
// Radno vrijeme (dvije smjene) je u predlošku; mijenja se u Wordu nakon preuzimanja.

// Trajanje do 3 godine, po mjesecima (npr. 1 godina i 1 mjesec).
const BROJ_HR = ['', 'jedan', 'dva', 'tri', 'četiri', 'pet', 'šest', 'sedam', 'osam', 'devet', 'deset', 'jedanaest']
const BROJ_EN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven']
const MAX_MJESECI = 36

/** "1 (jedne) godine i 1 (jednog) mjeseca" / "1 (one) year and 1 (one) month" */
export function trajanjeTekst(ukupnoMjeseci: number) {
  const n = Math.min(MAX_MJESECI, Math.max(1, Math.round(ukupnoMjeseci) || MAX_MJESECI))
  const g = Math.floor(n / 12), m = n % 12
  const hr: string[] = [], en: string[] = []
  if (g) {
    hr.push(g === 1 ? '1 (jedne) godine' : g === 2 ? '2 (dvije) godine' : '3 (tri) godine')
    en.push(`${g} (${BROJ_EN[g]}) year${g > 1 ? 's' : ''}`)
  }
  if (m) {
    hr.push(m === 1 ? '1 (jednog) mjeseca' : `${m} (${BROJ_HR[m]}) ${m <= 4 ? 'mjeseca' : 'mjeseci'}`)
    en.push(`${m} (${BROJ_EN[m]}) month${m > 1 ? 's' : ''}`)
  }
  return { hr: hr.join(' i '), en: en.join(' and ') }
}

/** Osnovna bruto plaća koja se upisuje ako se ne promijeni */
const PLACA = '1.130,00'

/** Trajanje u mjesecima iz razdoblja ustupanja (1–36), ili null */
function mjeseciIzRazdoblja(od: string | null | undefined, doD: string | null | undefined) {
  if (!od || !doD) return null
  const a = new Date(od), b = new Date(doD)
  if (isNaN(a.getTime()) || isNaN(b.getTime()) || b <= a) return null
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
  if (b.getDate() - a.getDate() >= 15) m += 1 // npr. 1.1.–31.1. = 1 mjesec
  else if (b.getDate() - a.getDate() <= -15) m -= 1
  return Math.min(MAX_MJESECI, Math.max(1, m))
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
      key: 'trajanje_godine', label: 'Trajanje ugovora — godine (najviše 3 godine ukupno)', sekcija: 'Ostalo', vrsta: 'izbor',
      opcije: ['0', '1', '2', '3'].map(g => ({ value: g, label: g === '1' ? '1 godina' : `${g} godine` })),
    },
    {
      key: 'trajanje_mjeseci', label: 'Trajanje ugovora — mjeseci', sekcija: 'Ostalo', vrsta: 'izbor',
      opcije: Array.from({ length: 12 }, (_, m) => ({ value: String(m), label: m === 1 ? '1 mjesec' : m >= 2 && m <= 4 ? `${m} mjeseca` : `${m} mjeseci` })),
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
      ...(() => {
        const n = mjeseciIzRazdoblja(izvor.ustupanje?.od, izvor.ustupanje?.do) || MAX_MJESECI
        return { trajanje_godine: { value: String(Math.floor(n / 12)) }, trajanje_mjeseci: { value: String(n % 12) } }
      })(),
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
      TRAJANJE_HR: trajanjeTekst(Number(v.trajanje_godine || 0) * 12 + Number(v.trajanje_mjeseci || 0)).hr,
      TRAJANJE_EN: trajanjeTekst(Number(v.trajanje_godine || 0) * 12 + Number(v.trajanje_mjeseci || 0)).en,
      PLACA: iznos ? iznosHr(iznos) : '________',
      PLACA_SLOVIMA: iznos ? slovimaHr(iznos) : '________________',
      PLACA_EN: iznos ? iznosEn(iznos) : '________',
      PLACA_EN_SLOVIMA: iznos ? slovimaEn(iznos) : '________________',
    }
  },
}
