import type { Obrazac } from './tipovi'
import { datum, imePrezime, izBaze, nedostaje, rucno } from './pomocne'
import { drzavaHr } from '../drzave'

// Uputnica o upućivanju radnika na rad kod korisnika (čl. 49. Zakona o radu) — Kvantus kao agencija.
// Word predložak s oznakama {{...}}; korisnik se popunjava iz tvrtke kojoj je radnik ustupljen.

/** "od 01.03.2026. do 28.02.2027." iz datuma ustupanja */
function razdoblje(od: string | null | undefined, doD: string | null | undefined) {
  if (!od && !doD) return ''
  return [od ? `od ${datum(od)}` : '', doD ? `do ${datum(doD)}` : ''].filter(Boolean).join(' ')
}

export const UPUTNICA_KORISNIK: Obrazac = {
  id: 'uputnica-korisnik',
  format: 'docx',
  naziv: 'Uputnica o upućivanju radnika na rad kod korisnika',
  opis: 'Uputnica kod ustupanja radnika (čl. 49. Zakona o radu). Korisnik je tvrtka kojoj je radnik ustupljen.',
  predlozak: '/obrasci/uputnica-korisnik.docx',
  nazivDokumenta: 'Uputnica o upućivanju radnika',

  polja: [
    { key: 'korisnik_naziv', label: 'Korisnik (naziv tvrtke)', sekcija: 'Korisnik' },
    { key: 'korisnik_sjediste', label: 'Sjedište korisnika', sekcija: 'Korisnik' },
    { key: 'korisnik_oib', label: 'OIB korisnika', sekcija: 'Korisnik' },
    { key: 'ime_prezime', label: 'Ime i prezime', sekcija: 'Radnik' },
    { key: 'oib_putovnica', label: 'OIB / broj putovnice', sekcija: 'Radnik' },
    { key: 'drzavljanstvo', label: 'Državljanstvo', sekcija: 'Radnik' },
    { key: 'radno_mjesto', label: 'Naziv radnog mjesta / poslovi', sekcija: 'Ostalo', siroko: true },
    { key: 'razdoblje', label: 'Razdoblje ustupanja', sekcija: 'Ostalo', siroko: true, placeholder: 'npr. od 01.03.2026. do 28.02.2027.' },
  ],

  popuni(izvor) {
    const r = izvor.radnik
    // Kvantus sam nije korisnik: radnik bez tvrtke klijenta ostaje prazan (odabire se u obrascu)
    const t = izvor.tvrtka && !/kvantus/i.test(izvor.tvrtka.naziv || '') ? izvor.tvrtka : null
    const opisTvrtke = 'radnik nije ustupljen nijednoj tvrtki: odaberi tvrtku gore ili upiši ručno'
    const period = razdoblje(izvor.ustupanje?.od, izvor.ustupanje?.do)
    return {
      korisnik_naziv: izBaze(t?.naziv, opisTvrtke),
      korisnik_sjediste: izBaze(t?.adresa, 'sjedište tvrtke (upiši ga i u Tvrtke da se ubuduće popuni samo)'),
      korisnik_oib: izBaze(t?.oib, 'OIB tvrtke (upiši ga i u Tvrtke da se ubuduće popuni samo)'),
      ime_prezime: { value: imePrezime(izvor), nedostaje: nedostaje(!r.prezime && 'prezime') },
      oib_putovnica: izBaze(r.oib || izvor.putovnica?.broj_dokumenta, 'OIB ili broj putovnice'),
      drzavljanstvo: izBaze(drzavaHr(r.drzavljanstvo), 'državljanstvo'),
      radno_mjesto: izBaze(r.radno_mjesto, 'radno mjesto'),
      razdoblje: period ? { value: period } : rucno(),
    }
  },

  zamjene: v => ({
    IME_PREZIME: v.ime_prezime || '',
    OIB_PUTOVNICA: v.oib_putovnica || '',
    DRZAVLJANSTVO: v.drzavljanstvo || '',
    KORISNIK_NAZIV: v.korisnik_naziv || '',
    KORISNIK_SJEDISTE: v.korisnik_sjediste || '',
    KORISNIK_OIB: v.korisnik_oib || '',
    RADNO_MJESTO: v.radno_mjesto || '________________________________',
    RAZDOBLJE: v.razdoblje || '',
  }),
}
