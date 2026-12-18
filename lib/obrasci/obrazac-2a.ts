import type { Crtanje, Obrazac } from './tipovi'
import { danas, datum, imeRadnika, izBaze, poslodavacPolja, poslodavacPrefill, prezimeRadnika, rucno, spoji } from './pomocne'
import { drzavaHr } from '../drzave'
import { policijskaUprava } from './policijske-uprave'

// Obrazac 2a — Zahtjev za izdavanje dozvole za boravak i rad (MUP, verzija travanj 2026.).
// PDF iz Worda, A4 595 x 842 pt, 3 stranice. Koordinate u točkama od vrha stranice.

/** Lijevi i desni rub teksta u stupcu vrijednosti (točke 12.–29.) */
const VX = 299, VD = 548

const BRACNO: { value: string; label: string; x: number; y: number }[] = [
  { value: 'neozenjen', label: 'Neoženjen / neudana', x: 79.6, y: 437.1 },
  { value: 'ozenjen', label: 'Oženjen / udana', x: 174.7, y: 437.1 },
  { value: 'izvanbracna', label: 'Izvanbračna zajednica', x: 263, y: 437.1 },
  { value: 'udovac', label: 'Udovac / udovica', x: 374.8, y: 437.1 },
  { value: 'razveden', label: 'Rastavljen(a)', x: 79.6, y: 468.2 },
  { value: 'zivotno_partnerstvo', label: 'Životno partnerstvo', x: 142.9, y: 468.2 },
  { value: 'neformalno_partnerstvo', label: 'Neformalno životno partnerstvo', x: 232.4, y: 468.2 },
  { value: 'ostalo', label: 'Ostalo', x: 370.9, y: 468.2 },
]

/** Ćelije desnog stupca na 1. stranici: [ključ, top, bottom] */
const DESNO1: [string, number, number][] = [
  ['putovnica', 483.4, 493.9], ['putovnica_izdana', 494.3, 504.7], ['putovnica_vrijedi', 505.1, 515.5],
  ['putovnica_izdao', 516, 536.7], ['email', 537.2, 563], ['mobitel', 563, 588.9], ['adresa_hr', 589.4, 610.1],
  ['adresa_inozemstvo', 610.6, 631.4], ['oib', 631.9, 652.5], ['naobrazba', 653, 673.8], ['radno_mjesto', 674.3, 684.6],
  ['poslodavac_naziv', 685.1, 695.5], ['poslodavac_adresa', 696, 716.7], ['poslodavac_oib', 717.2, 727.5],
  ['poslodavac_email', 728, 743.5], ['poslodavac_telefon', 743.5, 759.1],
]
const DESNO2: [string, number, number][] = [['sredstva', 57.8, 79.1], ['osiguranje', 79.1, 100.3], ['vojni_rok', 100.3, 111.1]]

/** Tekst u ćeliji: uske ćelije (jedan red) pišu se na osnovnu liniju, ostale se centriraju; svuda 9 pt */
function celija(kljuc: string, stranica: number, x: number, desno: number, top: number, bottom: number): Crtanje {
  return bottom - top < 12
    ? { tip: 'tekst', stranica, x, desno, linija: bottom - 2.6, kljuc, velicina: 9 }
    : { tip: 'tekst', stranica, x, desno, top, bottom, kljuc, velicina: 9 }
}

export const OBRAZAC_2A: Obrazac = {
  id: 'obrazac-2a',
  format: 'pdf',
  naziv: 'Zahtjev za izdavanje dozvole za boravak i rad (Obrazac 2a)',
  opis: 'Zahtjev za prvo izdavanje ili produljenje dozvole za boravak i rad — nova verzija MUP-a (travanj 2026.).',
  predlozak: '/obrasci/obrazac-2a.pdf',
  nazivDokumenta: 'Zahtjev za dozvolu za boravak i rad (2a)',

  polja: [
    { key: 'vrsta', label: 'Vrsta zahtjeva', sekcija: 'Ostalo', vrsta: 'izbor', opcije: [{ value: 'prvo', label: 'Prvo izdavanje' }, { value: 'produljenje', label: 'Produljenje' }] },
    { key: 'tijelo', label: 'Naziv tijela kojemu se zahtjev podnosi', sekcija: 'Ostalo', siroko: true, placeholder: 'npr. Policijska uprava zagrebačka' },
    { key: 'prezime', label: '1. Prezime', sekcija: 'Radnik' },
    { key: 'bivse_prezime', label: '2. Bivše / rođeno prezime', sekcija: 'Radnik', placeholder: 'samo ako se razlikuje' },
    { key: 'ime', label: '3. Ime', sekcija: 'Radnik' },
    { key: 'ime_oca', label: '4. Ime oca', sekcija: 'Radnik' },
    { key: 'drzava_oca', label: 'Država rođenja oca', sekcija: 'Radnik' },
    { key: 'ime_majke', label: '5. Ime majke', sekcija: 'Radnik' },
    { key: 'drzava_majke', label: 'Država rođenja majke', sekcija: 'Radnik' },
    { key: 'datum_rodjenja', label: '6. Datum rođenja', sekcija: 'Radnik' },
    { key: 'mjesto_rodjenja', label: '7. Mjesto rođenja', sekcija: 'Radnik' },
    { key: 'drzava_rodjenja', label: '8. Država rođenja', sekcija: 'Radnik' },
    { key: 'drzavljanstvo', label: '9. Državljanstvo', sekcija: 'Radnik' },
    { key: 'spol', label: '10. Spol', sekcija: 'Radnik', vrsta: 'izbor', opcije: [{ value: 'M', label: 'Muško' }, { value: 'Ž', label: 'Žensko' }] },
    { key: 'bracno_stanje', label: '11. Bračno stanje', sekcija: 'Radnik', vrsta: 'izbor', opcije: BRACNO.map(b => ({ value: b.value, label: b.label })) },
    { key: 'putovnica', label: '12. Broj putovnice', sekcija: 'Radnik' },
    { key: 'putovnica_izdana', label: '13. Datum izdavanja putovnice', sekcija: 'Radnik' },
    { key: 'putovnica_vrijedi', label: '14. Putovnica vrijedi do', sekcija: 'Radnik' },
    { key: 'putovnica_izdao', label: '15. Tijelo koje je izdalo putovnicu', sekcija: 'Radnik' },
    { key: 'email', label: '16. E-mail radnika', sekcija: 'Radnik' },
    { key: 'mobitel', label: '16. Mobitel radnika', sekcija: 'Radnik' },
    { key: 'adresa_hr', label: '17. Adresa u Hrvatskoj', sekcija: 'Radnik', siroko: true },
    { key: 'adresa_inozemstvo', label: '18. Adresa u inozemstvu', sekcija: 'Radnik', siroko: true },
    { key: 'oib', label: '19. OIB', sekcija: 'Radnik' },
    { key: 'naobrazba', label: '20. Stupanj naobrazbe i zanimanje', sekcija: 'Radnik' },
    { key: 'radno_mjesto', label: '21. Naziv radnog mjesta', sekcija: 'Radnik' },
    ...poslodavacPolja(['naziv', 'adresa', 'oib', 'email', 'telefon']),
    { key: 'pruzatelj', label: '26. Pružatelj usluga u ime inozemnog poslodavca', sekcija: 'Ostalo', vrsta: 'izbor', opcije: [{ value: 'da', label: 'Da' }, { value: 'ne', label: 'Ne' }] },
    { key: 'sredstva', label: '27. Sredstva za uzdržavanje', sekcija: 'Ostalo' },
    { key: 'osiguranje', label: '28. Zdravstveno osiguranje', sekcija: 'Ostalo' },
    { key: 'vojni_rok', label: '29. Služenje vojnog roka', sekcija: 'Ostalo', placeholder: 'ostaje prazno' },
    { key: 'mjesto_potpisa', label: 'Mjesto (U ...)', sekcija: 'Ostalo' },
    { key: 'datum_potpisa', label: 'Datum', sekcija: 'Ostalo' },
  ],

  popuni(izvor) {
    const r = izvor.radnik
    const put = izvor.putovnica
    const drzavaRod = drzavaHr(r.drzava_rodjenja) || ''
    const adresaHr = izvor.smjestaj?.adresa || r.adresa_smjestaja
    return {
      vrsta: { value: izvor.boravisna ? 'produljenje' : 'prvo' },
      tijelo: izBaze(policijskaUprava(adresaHr), 'policijska uprava (mjesto smještaja nije prepoznato)'),
      prezime: izBaze(prezimeRadnika(izvor), 'prezime'),
      bivse_prezime: { value: r.bivse_prezime || '' },
      ime: izBaze(imeRadnika(izvor), 'ime'),
      ime_oca: izBaze(r.ime_oca, 'ime oca (Uredi radnika)'),
      drzava_oca: { value: drzavaRod },
      ime_majke: izBaze(r.ime_majke, 'ime majke (Uredi radnika)'),
      drzava_majke: { value: drzavaRod },
      datum_rodjenja: izBaze(datum(r.datum_rodjenja), 'datum rođenja'),
      mjesto_rodjenja: izBaze(r.mjesto_rodjenja, 'mjesto rođenja'),
      drzava_rodjenja: izBaze(drzavaRod, 'država rođenja'),
      drzavljanstvo: izBaze(drzavaHr(r.drzavljanstvo), 'državljanstvo'),
      spol: izBaze(r.spol, 'spol (Uredi radnika ili iz putovnice)'),
      bracno_stanje: izBaze(r.bracno_stanje, 'bračno stanje (Uredi radnika)'),
      putovnica: izBaze(put?.broj_dokumenta, 'broj putovnice'),
      putovnica_izdana: izBaze(datum(put?.datum_izdavanja), 'datum izdavanja putovnice'),
      putovnica_vrijedi: izBaze(datum(put?.datum_isteka), 'datum isteka putovnice'),
      putovnica_izdao: izBaze(put?.mjesto_izdavanja, 'tko je izdao putovnicu'),
      email: { value: r.email || '' },
      mobitel: izBaze(r.telefon, 'mobitel'),
      adresa_hr: izBaze(adresaHr, 'adresa smještaja'),
      adresa_inozemstvo: izBaze(r.adresa_domovina, 'adresa u matičnoj zemlji (Uredi radnika)'),
      oib: { value: r.oib || '' },
      naobrazba: izBaze(spoji(r.strucna_sprema, r.radno_mjesto), 'stručna sprema / zanimanje'),
      radno_mjesto: izBaze(r.radno_mjesto, 'radno mjesto'),
      ...poslodavacPrefill(izvor, ['naziv', 'adresa', 'oib', 'email', 'telefon']),
      pruzatelj: { value: 'ne' },
      sredstva: { value: 'Plaća' },
      osiguranje: { value: 'Obvezno zdravstveno osiguranje (HZZO)' },
      vojni_rok: { value: '' },
      mjesto_potpisa: rucno('Zagreb'),
      datum_potpisa: { value: danas() },
    }
  },

  crtanje: [
    { tip: 'tekst', stranica: 0, x: 72, desno: 300, linija: 106, kljuc: 'tijelo', velicina: 10 },
    { tip: 'oznaka', stil: 'x', stranica: 0, kljuc: 'vrsta', opcije: { prvo: [{ x: 73.9, y: 203.9 }], produljenje: [{ x: 195.2, y: 203.9 }] } },
    celija('prezime', 0, 179, 548, 232, 242.4),
    celija('bivse_prezime', 0, 179, 548, 242.9, 284.3),
    celija('ime', 0, 179, 548, 284.8, 295.1),
    celija('ime_oca', 0, 179, 293, 295.6, 316),
    celija('drzava_oca', 0, 179, 293, 316, 337),
    celija('ime_majke', 0, 415, 548, 295.6, 316),
    celija('drzava_majke', 0, 415, 548, 316, 337),
    { tip: 'tekst', stranica: 0, x: 77, desno: 173, linija: 386.5, kljuc: 'datum_rodjenja', velicina: 9 },
    celija('mjesto_rodjenja', 0, 179, 293, 352, 386),
    celija('drzava_rodjenja', 0, 299, 409, 352, 386),
    { tip: 'tekst', stranica: 0, x: 415, desno: 548, linija: 357, kljuc: 'drzavljanstvo', velicina: 9 },
    { tip: 'oznaka', stil: 'x', stranica: 0, kljuc: 'spol', opcije: { 'M': [{ x: 79.6, y: 405.8 }], 'Ž': [{ x: 79.6, y: 416.1 }] } },
    { tip: 'oznaka', stil: 'x', stranica: 0, kljuc: 'bracno_stanje', opcije: Object.fromEntries(BRACNO.map(b => [b.value, [{ x: b.x, y: b.y }]])) },
    ...DESNO1.map(([kljuc, top, bottom]) => celija(kljuc, 0, VX, VD, top, bottom)),
    { tip: 'oznaka', stil: 'x', stranica: 0, kljuc: 'pruzatelj', opcije: { da: [{ x: 304.7, y: 765.7 }], ne: [{ x: 304.7, y: 776 }] } },
    ...DESNO2.map(([kljuc, top, bottom]) => celija(kljuc, 1, VX, VD, top, bottom)),
    { tip: 'tekst', stranica: 1, x: 86, desno: 226, linija: 507, kljuc: 'mjesto_potpisa', velicina: 10 },
    { tip: 'tekst', stranica: 1, x: 260, desno: 455, linija: 507, kljuc: 'datum_potpisa', velicina: 10 },
  ],
}
