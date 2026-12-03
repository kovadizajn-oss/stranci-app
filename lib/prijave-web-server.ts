import { createAdminClient } from './supabase-server'
import { STATUSI_PRIJAVE, SORTIRANJE, filteriIzParams, type Filteri, type OdgovorPopisa, type Sort, type WebPrijava } from './prijave-web'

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
  if (f.hr) q = q.eq('u_hrvatskoj', f.hr === 'da' ? 'Da' : 'Ne')
  if (f.put) q = q.eq('putovnica', f.put === 'da' ? 'Da' : 'Ne')
  if (f.cv === 'da') q = q.not('cv_putanja', 'is', null)
  if (f.cv === 'ne') q = q.is('cv_putanja', null)
  if (f.dod === '-') q = q.is('dodijeljeno', null)
  else if (f.dod) q = q.eq('dodijeljeno', f.dod)
  if (f.od) q = q.gte('created_at', `${f.od}T00:00:00${pomakZagreb(f.od)}`)
  if (f.do) { const s = sljedeciDan(f.do); q = q.lt('created_at', `${s}T00:00:00${pomakZagreb(s)}`) }
  const s = f.q.replace(/[,()*%\\:"']/g, ' ').replace(/\s+/g, ' ').trim()
  if (s) {
    const dijelovi = ['ime', 'email', 'napomena', 'drzavljanstvo', 'zemlja', 'posao', 'dodijeljeno'].map(k => `${k}.ilike.*${s}*`)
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

/** Popis s filtrima, sortiranjem i stranicama + brojevi po statusu, ponovljene prijave i opcije za filtre. */
export async function dohvatiPopis(p: URLSearchParams): Promise<OdgovorPopisa> {
  const supabase = createAdminClient()
  const f = filteriIzParams(p)
  const { sort, uzlazno } = citajSortiranje(p)
  const vel = Math.min(Math.max(parseInt(p.get('vel') || '50', 10) || 50, 10), 100)
  const str = Math.max(parseInt(p.get('str') || '1', 10) || 1, 1)

  let upit = primijeniFiltere(supabase.from('web_prijave').select('*', { count: 'exact' }), f)
    .order(sort, { ascending: uzlazno, nullsFirst: false })
  if (sort !== 'created_at') upit = upit.order('created_at', { ascending: false })
  const glavni = upit.range((str - 1) * vel, str * vel - 1)

  const brojanja = ['sve', ...STATUSI_PRIJAVE].map(st => {
    let c = primijeniFiltere(supabase.from('web_prijave').select('id', { count: 'exact', head: true }), f, true)
    if (st !== 'sve') c = c.eq('status', st)
    return c.then(r => [st, r.count || 0] as const)
  })

  const [res, opcije, ...brojevi] = await Promise.all([
    glavni,
    supabase.rpc('web_prijave_opcije').then(r => r.data),
    ...brojanja,
  ])
  if (res.error) throw new Error(res.error.message)
  const redovi = (res.data || []) as WebPrijava[]

  const ponavljanja: Record<string, number> = {}
  const tel = [...new Set(redovi.map(r => r.telefon_norm).filter(Boolean) as string[])]
  if (tel.length) {
    const { data } = await supabase.from('web_prijave').select('telefon_norm').in('telefon_norm', tel).limit(5000)
    for (const r of data || []) ponavljanja[r.telefon_norm] = (ponavljanja[r.telefon_norm] || 0) + 1
    for (const k of Object.keys(ponavljanja)) if (ponavljanja[k] < 2) delete ponavljanja[k]
  }

  return {
    redovi,
    ukupno: res.count || 0,
    brojevi: Object.fromEntries(brojevi),
    ponavljanja,
    opcije: opcije || { poslovi: [], drzave: [], dodijeljeni: [] },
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
