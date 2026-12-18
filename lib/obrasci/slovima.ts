// Iznos slovima (hrvatski i engleski) za ugovore: "1.250,00" → "tisuću dvjesto pedeset" / "one thousand two hundred fifty".

const JED = ['', 'jedan', 'dva', 'tri', 'četiri', 'pet', 'šest', 'sedam', 'osam', 'devet']
const NAEST = ['deset', 'jedanaest', 'dvanaest', 'trinaest', 'četrnaest', 'petnaest', 'šesnaest', 'sedamnaest', 'osamnaest', 'devetnaest']
const DES = ['', '', 'dvadeset', 'trideset', 'četrdeset', 'pedeset', 'šezdeset', 'sedamdeset', 'osamdeset', 'devedeset']
const STO = ['', 'sto', 'dvjesto', 'tristo', 'četiristo', 'petsto', 'šesto', 'sedamsto', 'osamsto', 'devetsto']

function doTisucu(n: number, zenski = false): string {
  const s = Math.floor(n / 100), d = Math.floor((n % 100) / 10), j = n % 10
  const dijelovi = [STO[s]]
  if (d === 1) dijelovi.push(NAEST[j])
  else {
    dijelovi.push(DES[d])
    if (j) dijelovi.push(zenski && j === 1 ? 'jedna' : zenski && j === 2 ? 'dvije' : JED[j])
  }
  return dijelovi.filter(Boolean).join(' ')
}

function tisuceHr(t: number): string {
  if (t === 1) return 'tisuću'
  const zadnje = t % 10, zadnjaDva = t % 100
  const oblik = zadnjaDva >= 11 && zadnjaDva <= 14 ? 'tisuća' : zadnje >= 2 && zadnje <= 4 ? 'tisuće' : 'tisuća'
  return `${doTisucu(t, true)} ${oblik}`
}

export function brojSlovimaHr(n: number): string {
  if (n === 0) return 'nula'
  const t = Math.floor(n / 1000), ost = n % 1000
  return [t ? tisuceHr(t) : '', doTisucu(ost)].filter(Boolean).join(' ')
}

const EN1 = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const EN10 = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
function doTisucuEn(n: number): string {
  const s = Math.floor(n / 100), r = n % 100
  const d = r < 20 ? EN1[r] : [EN10[Math.floor(r / 10)], EN1[r % 10]].filter(Boolean).join('-')
  return [s ? `${EN1[s]} hundred` : '', d].filter(Boolean).join(' ')
}
export function brojSlovimaEn(n: number): string {
  if (n === 0) return 'zero'
  const t = Math.floor(n / 1000), ost = n % 1000
  return [t ? `${doTisucuEn(t)} thousand` : '', doTisucuEn(ost)].filter(Boolean).join(' ')
}

/** "1.250,50" / "1250.5" / "1250" → { euri: 1250, centi: 50 } ili null */
export function procitajIznos(v: string): { euri: number; centi: number } | null {
  let s = (v || '').replace(/[^\d.,]/g, '')
  if (!s) return null
  // Zadnji separator iza kojeg su 1–2 znamenke je decimalni
  const m = /^(.*)[.,](\d{1,2})$/.exec(s)
  let cijeli = s, dec = ''
  if (m) { cijeli = m[1]; dec = m[2] }
  cijeli = cijeli.replace(/[.,]/g, '')
  if (!/^\d+$/.test(cijeli)) return null
  const euri = parseInt(cijeli, 10)
  if (euri > 999999) return null
  return { euri, centi: dec ? parseInt(dec.padEnd(2, '0'), 10) : 0 }
}

/** Iznos u hrvatskom zapisu: 1250.5 → "1.250,50" */
export function iznosHr(e: { euri: number; centi: number }) {
  return `${e.euri.toLocaleString('de-DE')},${String(e.centi).padStart(2, '0')}`
}
/** Iznos u engleskom zapisu: "1,250.50" */
export function iznosEn(e: { euri: number; centi: number }) {
  return `${e.euri.toLocaleString('en-US')}.${String(e.centi).padStart(2, '0')}`
}
export function slovimaHr(e: { euri: number; centi: number }) {
  return brojSlovimaHr(e.euri) + (e.centi ? ` i ${e.centi}/100` : '')
}
export function slovimaEn(e: { euri: number; centi: number }) {
  return brojSlovimaEn(e.euri) + (e.centi ? ` and ${e.centi}/100` : '')
}
