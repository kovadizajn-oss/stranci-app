import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'
import { normaliziraj } from '@/lib/prijave-web'
import { BUCKET_CV, dohvatiPopis } from '@/lib/prijave-web-server'

// POST: zove ga samo kvantus.com (WordPress) s tajnim kljucem u zaglavlju X-Kvantus-Key.
// GET: popis prijava za aplikaciju (treba prijava u aplikaciju) - filtri, sortiranje i stranice rade se u bazi.

const MAX_CV = 4 * 1024 * 1024
const DOPUSTENO = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png']

function kljucOk(request: Request) {
  const ocekivani = process.env.WEB_PRIJAVE_KEY || ''
  const poslani = request.headers.get('x-kvantus-key') || ''
  if (ocekivani.length < 20 || poslani.length !== ocekivani.length) return false
  return timingSafeEqual(Buffer.from(poslani), Buffer.from(ocekivani))
}

function tekst(fd: FormData, k: string, max = 2000) {
  const v = fd.get(k)
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

function sigurnoIme(n: string) {
  return n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').slice(-80) || 'zivotopis'
}

export async function POST(request: Request) {
  if (!kljucOk(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let fd: FormData
  try { fd = await request.formData() } catch { return NextResponse.json({ error: 'Neispravan zahtjev.' }, { status: 400 }) }

  const ime = tekst(fd, 'ime', 200)
  if (!ime) return NextResponse.json({ error: 'Nedostaje ime.' }, { status: 400 })
  const webId = tekst(fd, 'web_id', 100) || null

  const supabase = createAdminClient()

  if (webId) {
    const { data: postoji } = await supabase.from('web_prijave').select('id').eq('web_id', webId).maybeSingle()
    if (postoji) return NextResponse.json({ ok: true, id: postoji.id, duplikat: true })
  }

  let cvPutanja: string | null = null
  let cvNaziv: string | null = null
  const cv = fd.get('cv')
  if (cv && typeof cv !== 'string' && cv.size > 0) {
    const ext = (cv.name.split('.').pop() || '').toLowerCase()
    if (!DOPUSTENO.includes(ext) || cv.size > MAX_CV) {
      return NextResponse.json({ error: 'Životopis nije dopuštene vrste ili je prevelik.' }, { status: 400 })
    }
    const d = new Date()
    const putanja = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}-${sigurnoIme(cv.name)}`
    const { error: upErr } = await supabase.storage.from(BUCKET_CV).upload(putanja, Buffer.from(await cv.arrayBuffer()), {
      contentType: cv.type || 'application/octet-stream', upsert: false,
    })
    if (upErr) return NextResponse.json({ error: 'Spremanje životopisa nije uspjelo: ' + upErr.message }, { status: 500 })
    cvPutanja = putanja
    cvNaziv = cv.name.slice(0, 200)
  }

  const red: Record<string, string | null> = normaliziraj({
    web_id: webId,
    ime,
    telefon: tekst(fd, 'telefon', 100) || null,
    email: tekst(fd, 'email', 200) || null,
    drzavljanstvo: tekst(fd, 'drzavljanstvo', 100) || null,
    zemlja: tekst(fd, 'zemlja', 100) || null,
    posao: tekst(fd, 'posao', 100) || null,
    iskustvo: tekst(fd, 'iskustvo', 100) || null,
    putovnica: tekst(fd, 'putovnica', 50) || null,
    u_hrvatskoj: tekst(fd, 'u_hrvatskoj', 50) || null,
    jezik: tekst(fd, 'jezik', 10) || null,
    stranica: tekst(fd, 'stranica', 300) || null,
    cv_putanja: cvPutanja,
    cv_naziv: cvNaziv,
  })
  let { data, error } = await supabase.from('web_prijave').insert(red).select('id').single()
  // Ako stupac drzavljanstvo još nije dodan u bazu, spremi prijavu bez njega (ne gubimo prijave).
  if (error && /drzavljanstvo/.test(error.message || '')) {
    const { drzavljanstvo, ...bez } = red
    if (drzavljanstvo) bez.napomena = `Državljanstvo: ${drzavljanstvo}`
    ;({ data, error } = await supabase.from('web_prijave').insert(bez).select('id').single())
  }

  if (error || !data) {
    if (cvPutanja) await supabase.storage.from(BUCKET_CV).remove([cvPutanja])
    return NextResponse.json({ error: error?.message || 'Spremanje nije uspjelo.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true, id: data.id })
}

export async function GET(request: Request) {
  const unauth = await requireSession()
  if (unauth) return unauth
  try {
    return NextResponse.json(await dohvatiPopis(new URL(request.url).searchParams))
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Greška' }, { status: 500 })
  }
}
