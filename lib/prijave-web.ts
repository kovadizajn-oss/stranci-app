import { drzavaHr } from './drzave'

export const STATUSI_PRIJAVE = ['Nova', 'Kontaktirana', 'U postupku', 'Zaposlena', 'Odbijena']

export const STATUS_BOJE: Record<string, { color: string; bg: string }> = {
  'Nova':         { color: '#4338CA', bg: '#EEF2FF' },
  'Kontaktirana': { color: '#2563EB', bg: '#EFF6FF' },
  'U postupku':   { color: '#CA8A04', bg: '#FEF9C3' },
  'Zaposlena':    { color: '#16A34A', bg: '#DCFCE7' },
  'Odbijena':     { color: '#DC2626', bg: '#FEE2E2' },
}

export type WebPrijava = {
  id: string
  ime: string
  telefon: string | null
  telefon_norm: string | null
  email: string | null
  drzavljanstvo: string | null
  zemlja: string | null
  posao: string | null
  iskustvo: string | null
  putovnica: string | null
  u_hrvatskoj: string | null
  jezik: string | null
  stranica: string | null
  cv_putanja: string | null
  cv_naziv: string | null
  status: string
  napomena: string | null
  dodijeljeno: string | null
  created_at: string
}

// Odgovori s obrasca na kvantus.com (HR i EN imaju iste opcije istim redom). U bazu sve ide na hrvatskom.
export const POSLOVI = ['Viličarist', 'Skladišni radnik', 'Električar', 'Građevina', 'Ugostiteljstvo', 'Vozač', 'Proizvodnja', 'Uslužne djelatnosti', 'Drugo']
const POSLOVI_EN = ['Forklift operator', 'Warehouse worker', 'Electrician', 'Construction', 'Hospitality', 'Driver', 'Manufacturing', 'Service industries', 'Other']
export const ISKUSTVA = ['Manje od 1 godine', '1–2 godine', '3–5 godina', 'Više od 5 godina']
const ISKUSTVA_EN = ['Less than 1 year', '1–2 years', '3–5 years', 'More than 5 years']

function prevedi(v: string | null | undefined, hr: string[], en: string[]) {
  if (!v) return null
  const t = v.trim()
  const i = en.findIndex(x => x.toLowerCase() === t.toLowerCase())
  return i >= 0 ? hr[i] : t
}
function daNe(v: string | null | undefined) {
  if (!v) return null
  if (/^(da|yes)$/i.test(v.trim())) return 'Da'
  if (/^(ne|no)$/i.test(v.trim())) return 'Ne'
  return v.trim()
}

/** Prevodi odgovore s engleskog obrasca na hrvatski, da filtri i izvoz rade za obje verzije. */
export function normaliziraj<T extends Partial<WebPrijava>>(r: T): T {
  return {
    ...r,
    posao: prevedi(r.posao, POSLOVI, POSLOVI_EN),
    iskustvo: prevedi(r.iskustvo, ISKUSTVA, ISKUSTVA_EN),
    putovnica: daNe(r.putovnica),
    u_hrvatskoj: daNe(r.u_hrvatskoj),
    zemlja: drzavaHr(r.zemlja),
    drzavljanstvo: drzavaHr(r.drzavljanstvo),
  }
}

/** Država u kojoj je osoba trenutno (s obrasca); stare prijave imaju samo "Sada u Hrvatskoj: Da/Ne". */
export function trenutnoU(r: Pick<WebPrijava, 'zemlja' | 'u_hrvatskoj'>): string | null {
  return r.zemlja || (r.u_hrvatskoj === 'Da' ? 'Hrvatska' : null)
}

/** Ključ osobe za spajanje ponovljenih prijava: isti telefon, inače isti e-mail. */
export function kljucOsobe(r: Pick<WebPrijava, 'id' | 'telefon_norm' | 'email'>): string {
  return r.telefon_norm || (r.email ? 'e:' + r.email.trim().toLowerCase() : 'id:' + r.id)
}

// ---------------------------------------------------------------- filtri (dijele ih stranica i API)

export type Filteri = {
  status: string          // '' = sve
  q: string
  posao: string[]
  drz: string[]
  isk: string[]
  /** Država u kojoj su trenutno */
  zem: string[]
  put: '' | 'da' | 'ne'
  cv: '' | 'da' | 'ne'
  od: string              // YYYY-MM-DD
  do: string
}

export const PRAZNI_FILTERI: Filteri = { status: 'Nova', q: '', posao: [], drz: [], isk: [], zem: [], put: '', cv: '', od: '', do: '' }

export const SORTIRANJE = ['created_at', 'ime', 'drzavljanstvo', 'posao', 'iskustvo_red', 'status'] as const
export type Sort = typeof SORTIRANJE[number]

export function filteriUParams(f: Filteri, p = new URLSearchParams()) {
  p.set('status', f.status || 'sve')
  if (f.q) p.set('q', f.q)
  if (f.posao.length) p.set('posao', f.posao.join('|'))
  if (f.drz.length) p.set('drz', f.drz.join('|'))
  if (f.isk.length) p.set('isk', f.isk.join('|'))
  if (f.zem.length) p.set('zem', f.zem.join('|'))
  for (const k of ['put', 'cv', 'od', 'do'] as const) if (f[k]) p.set(k, f[k])
  return p
}

export function filteriIzParams(p: URLSearchParams): Filteri {
  const lista = (k: string) => (p.get(k) || '').split('|').map(s => s.trim()).filter(Boolean).slice(0, 50)
  const jedno = <T extends string>(k: string, dopusteno: readonly T[]): T | '' => {
    const v = p.get(k) || ''
    return (dopusteno as readonly string[]).includes(v) ? v as T : ''
  }
  const datum = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(p.get(k) || '') ? p.get(k)! : ''
  const st = p.get('status')
  return {
    status: st === 'sve' ? '' : st && STATUSI_PRIJAVE.includes(st) ? st : st === null ? 'Nova' : '',
    q: (p.get('q') || '').slice(0, 100),
    posao: lista('posao'), drz: lista('drz'), isk: lista('isk'),
    // stari filtar "U Hrvatskoj: Da" = trenutno u Hrvatskoj
    zem: p.get('hr') === 'da' && !lista('zem').includes('Hrvatska') ? [...lista('zem'), 'Hrvatska'] : lista('zem'),
    put: jedno('put', ['da', 'ne']), cv: jedno('cv', ['da', 'ne']),
    od: datum('od'), do: datum('do'),
  }
}

export function brojAktivnihFiltera(f: Filteri) {
  return (f.q ? 1 : 0) + (f.posao.length ? 1 : 0) + (f.drz.length ? 1 : 0) + (f.isk.length ? 1 : 0) +
    (f.zem.length ? 1 : 0) + (f.put ? 1 : 0) + (f.cv ? 1 : 0) + (f.od || f.do ? 1 : 0)
}

export type Pogled = { id: string; naziv: string; filteri: Filteri }

/** Spremljeni pogled može biti iz starije verzije (npr. s filtrom "U Hrvatskoj") — dopuni ga. */
export function popraviFiltere(x: unknown): Filteri {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Filteri> & { hr?: string }
  const f: Filteri = { ...PRAZNI_FILTERI, ...o, zem: Array.isArray(o.zem) ? o.zem : [] }
  if (o.hr === 'da' && !f.zem.includes('Hrvatska')) f.zem = [...f.zem, 'Hrvatska']
  delete (f as { hr?: string }).hr
  return f
}

export type OdgovorPopisa = {
  redovi: WebPrijava[]
  ukupno: number
  brojevi: Record<string, number>   // po statusu + 'sve', uz trenutne filtre
  /** Jedan red = jedna osoba (najnovija prijava koja odgovara filtrima). id reda -> broj svih prijava te osobe (samo ako > 1) */
  ponavljanja: Record<string, number>
  /** id reda -> id-jevi svih prijava te osobe (za skupne radnje i izvoz) */
  clanovi: Record<string, string[]>
  opcije: { poslovi: { v: string; n: number }[]; drzave: { v: string; n: number }[]; zemlje: { v: string; n: number }[]; dodijeljeni: { v: string; n: number }[] }
}
