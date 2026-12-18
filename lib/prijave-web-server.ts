import { createAdminClient } from './supabase-server'
import { STATUSI_PRIJAVE, SORTIRANJE, filteriIzParams, kljucOsobe, trenutnoU, type Filteri, type OdgovorPopisa, type Sort, type WebPrijava } from './prijave-web'

export const BUCKET_CV = 'prijave-cv'

// Pomak Europe/Zagreb za zadani dan (+01:00 zimi, +02:00 ljeti).
function pomakZagreb(dan: string) {
  try {
    const dio = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Zagreb', timeZoneName: 'shortOffset' })
      .formatToParts(new Date(dan + 'T12:00:00Z')).find(p => p.type === 'timeZoneName')?.value || 'GMT+1'
    const m = /GMT([+-])(\d{1,2})/.exec(dio)
    return m ? `${m[1]}${m[2].padStart(2, '0')}:00` : '+01:00'
  } catch { return '+01:00' }
}
function sljedeciDan(dan: string) {
  const d = new Date(dan + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** Primjenjuje filtre na Supabase upit (select ili count). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function primijeniFiltere<Q extends { [k: string]: any }>(upit: Q, f: Filteri, bezStatusa = false): Q {
  let q = upit
  if (!bezStatusa && f.status) q = q.eq('status', f.status)
  if (f.posao.length) q = q.in('posao', f.posao)
  if (f.drz.length) q = q.in('drzavljanstvo', f.drz)
  if (f.isk.length) q = q.in('iskustvo', f.isk)
  if (f.zem.length) {
    // zemlja boravka; stare prijave bez zemlje s "Sada u Hrvatskoj: Da" računaju se kao Hrvatska
    const navodnici = f.zem.map(z => `"${z.replace(/["\\]/g, '')}"`).join(',')
    const uvjeti = [`zemlja.in.(${navodnici})`]
    if (f.zem.includes('Hrvatska')) uvjeti.push('and(zemlja.is.null,u_hrvatskoj.eq.Da)')
    q = q.or(uvjeti.join(','))
  }
  if (f.put) q = q.eq('putovnica', f.put === 'da' ? 'Da' : 'Ne')
  if (f.cv === 'da') q = q.not('cv_putanja', 'is', null)
  if (f.cv === 'ne') q = q.is('cv_putanja', null)
  if (f.od) q = q.gte('created_at', `${f.od}T00:00:00${pomakZagreb(f.od)}`)
  if (f.do) { const s = sljedeciDan(f.do); q = q.lt('created_at', `${s}T00:00:00${pomakZagreb(s)}`) }
  const s = f.q.replace(/[,()*%\\:"']/g, ' ').replace(/\s+/g, ' ').trim()
  if (s) {
    const dijelovi = ['ime', 'email', 'napomena', 'drzavljanstvo', 'zemlja', 'posao'].map(k => `${k}.ilike.*${s}*`)
    const cifre = s.replace(/\D/g, '').replace(/^00/, '')
    if (cifre.length >= 3) {
      dijelovi.push(`telefon_cifre.ilike.*${cifre}*`)
      if (/^0[1-9]/.test(cifre)) dijelovi.push(`telefon_cifre.ilike.*${cifre.slice(1)}*`)
    }
    q = q.or(dijelovi.join(','))
  }
  return q
}

export function citajSortiranje(p: URLSearchParams): { sort: Sort; uzlazno: boolean } {
  const s = p.get('sort') as Sort
  return { sort: SORTIRANJE.includes(s) ? s : 'created_at', uzlazno: p.get('smjer') === 'asc' }
}

type Laki = Pick<WebPrijava, 'id' | 'ime' | 'telefon_norm' | 'email' | 'drzavljanstvo' | 'posao' | 'status' | 'created_at' | 'zemlja' | 'u_hrvatskoj'> & { iskustvo_red: number | null }
const LAKI = 'id, ime, telefon_norm, email, drzavljanstvo, posao, iskustvo_red, status, created_at, zemlja, u_hrvatskoj'

/** Popis: jedan red po osobi (ponovljene prijave istog telefona / e-maila spojene), s filtrima, sortiranjem i stranicama. */
export async function dohvatiPopis(p: URLSearchParams): Promise<OdgovorPopisa> {
  const supabase = createAdminClient()
  const f = filteriIzParams(p)
  const { sort, uzlazno } = citajSortiranje(p)
  const vel = Math.min(Math.max(parseInt(p.get('vel') || '50', 10) || 50, 10), 100)
  const str = Math.max(parseInt(p.get('str') || '1', 10) || 1, 1)

  // Sve prijave koje odgovaraju filtrima (bez statusa i države boravka) — samo stupci potrebni za spajanje i sortiranje
  const laki: Laki[] = []
  const opcijeP = supabase.rpc('web_prijave_opcije').then(r => r.data)
  for (let od = 0; od < 20000; od += 1000) {
    const { data, error } = await primijeniFiltere(supabase.from('web_prijave').select(LAKI), { ...f, zem: [] }, true)
      .order('created_at', { ascending: false }).range(od, od + 999)
    if (error) throw new Error(error.message)
    laki.push(...((data || []) as unknown as Laki[]))
    if ((data || []).length < 1000) break
  }

  // opcije za filtar "Trenutno u" (uz ostale filtre)
  const zemljeN = new Map<string, number>()
  for (const r of laki) { const z = trenutnoU(r); if (z) zemljeN.set(z, (zemljeN.get(z) || 0) + 1) }
  const zemlje = [...zemljeN].map(([v, n]) => ({ v, n })).sort((a, b) => b.n - a.n || a.v.localeCompare(b.v, 'hr'))

  const poZemlji = f.zem.length ? laki.filter(r => f.zem.includes(trenutnoU(r) || '')) : laki
  const osobe = (l: Laki[]) => new Set(l.map(kljucOsobe)).size
  const brojevi: Record<string, number> = { sve: osobe(poZemlji) }
  for (const st of STATUSI_PRIJAVE) brojevi[st] = osobe(poZemlji.filter(r => r.status === st))

  // jedna (najnovija) prijava po osobi
  const prve = new Map<string, Laki>()
  for (const r of f.status ? poZemlji.filter(x => x.status === f.status) : poZemlji) {
    const k = kljucOsobe(r)
    if (!prve.has(k)) prve.set(k, r)
  }
  const tekstualno = sort === 'ime' || sort === 'drzavljanstvo' || sort === 'posao' || sort === 'status'
  const grupe = [...prve.values()].sort((a, b) => {
    if (sort !== 'created_at') {
      const va = a[sort as keyof Laki], vb = b[sort as keyof Laki]
      if (va != null || vb != null) {
        if (va == null) return 1
        if (vb == null) return -1
        const c = tekstualno ? String(va).localeCompare(String(vb), 'hr') : Number(va) - Number(vb)
        if (c) return uzlazno ? c : -c
      }
      return a.created_at < b.created_at ? 1 : -1
    }
    const c = a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0
    return uzlazno ? c : -c
  })
  const naStranici = grupe.slice((str - 1) * vel, str * vel)

  // puni redovi za stranicu + sve prijave tih osoba (i one koje ne odgovaraju filtrima)
  const ids = naStranici.map(r => r.id)
  const telefoni = [...new Set(naStranici.map(r => r.telefon_norm).filter(Boolean) as string[])]
  const emailovi = [...new Set(naStranici.filter(r => !r.telefon_norm && r.email).map(r => r.email!))]
  const [puni, poTelefonu, poEmailu, opcije] = await Promise.all([
    ids.length ? supabase.from('web_prijave').select('*').in('id', ids) : Promise.resolve({ data: [], error: null }),
    telefoni.length ? supabase.from('web_prijave').select('id, telefon_norm, email').in('telefon_norm', telefoni).limit(5000) : Promise.resolve({ data: [] }),
    emailovi.length ? supabase.from('web_prijave').select('id, telefon_norm, email').in('email', emailovi).limit(5000) : Promise.resolve({ data: [] }),
    opcijeP,
  ])
  if (puni.error) throw new Error(puni.error.message)
  const poId = new Map(((puni.data || []) as WebPrijava[]).map(r => [r.id, r]))
  const redovi = ids.map(id => poId.get(id)).filter(Boolean) as WebPrijava[]

  const svi = new Map<string, string[]>()
  for (const r of [...(poTelefonu.data || []), ...(poEmailu.data || [])] as Pick<WebPrijava, 'id' | 'telefon_norm' | 'email'>[]) {
    const k = kljucOsobe(r)
    const l = svi.get(k) || []
    if (!l.includes(r.id)) l.push(r.id)
    svi.set(k, l)
  }
  const clanovi: Record<string, string[]> = {}
  const ponavljanja: Record<string, number> = {}
  for (const r of naStranici) {
    const l = svi.get(kljucOsobe(r)) || [r.id]
    if (!l.includes(r.id)) l.push(r.id)
    clanovi[r.id] = l
    if (l.length > 1) ponavljanja[r.id] = l.length
  }

  const o = (opcije || {}) as Partial<OdgovorPopisa['opcije']>
  return {
    redovi,
    ukupno: grupe.length,
    brojevi,
    ponavljanja,
    clanovi,
    opcije: { poslovi: o.poslovi || [], drzave: o.drzave || [], dodijeljeni: o.dodijeljeni || [], zemlje },
  }
}

/** Briše prijave i njihove životopise. */
export async function obrisiPrijave(ids: string[]) {
  const supabase = createAdminClient()
  let obrisano = 0
  for (let i = 0; i < ids.length; i += 200) {
    const dio = ids.slice(i, i + 200)
    const { data } = await supabase.from('web_prijave').select('cv_putanja').in('id', dio)
    const cv = (data || []).map(r => r.cv_putanja).filter(Boolean) as string[]
    if (cv.length) await supabase.storage.from(BUCKET_CV).remove(cv)
    const { error, count } = await supabase.from('web_prijave').delete({ count: 'exact' }).in('id', dio)
    if (error) throw new Error(error.message)
    obrisano += count || 0
  }
  return obrisano
}

/** Briše prijave s weba starije od 12 mjeseci (sa životopisima). Poziva se svaki dan iz cron rute check-expiry. */
export async function ocistiStarePrijave() {
  const granica = new Date()
  granica.setMonth(granica.getMonth() - 12)
  const supabase = createAdminClient()
  let ukupno = 0
  for (let i = 0; i < 20; i++) {
    const { data, error } = await supabase.from('web_prijave').select('id').lt('created_at', granica.toISOString()).limit(500)
    if (error) throw new Error(error.message)
    if (!data?.length) break
    ukupno += await obrisiPrijave(data.map(r => r.id))
    if (data.length < 500) break
  }
  return { obrisano: ukupno, starije_od: granica.toISOString() }
}
