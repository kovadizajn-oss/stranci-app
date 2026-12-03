import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'
import { STATUSI_PRIJAVE } from '@/lib/prijave-web'
import { obrisiPrijave } from '@/lib/prijave-web-server'

// Skupne radnje nad označenim prijavama: promjena statusa, dodjela, brisanje.
export async function POST(request: Request) {
  const unauth = await requireSession()
  if (unauth) return unauth
  const body = await request.json().catch(() => ({}))
  const ids: string[] = Array.isArray(body.ids) ? body.ids.filter((x: unknown) => typeof x === 'string').slice(0, 1000) : []
  if (!ids.length) return NextResponse.json({ error: 'Ništa nije označeno.' }, { status: 400 })
  const supabase = createAdminClient()

  if (body.akcija === 'status') {
    if (!STATUSI_PRIJAVE.includes(body.vrijednost)) return NextResponse.json({ error: 'Nepoznat status.' }, { status: 400 })
    const { error, count } = await supabase.from('web_prijave').update({ status: body.vrijednost }, { count: 'exact' }).in('id', ids)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true, broj: count })
  }
  if (body.akcija === 'dodijeli') {
    const v = typeof body.vrijednost === 'string' ? body.vrijednost.trim().slice(0, 60) : ''
    const { error, count } = await supabase.from('web_prijave').update({ dodijeljeno: v || null }, { count: 'exact' }).in('id', ids)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true, broj: count })
  }
  if (body.akcija === 'obrisi') {
    try {
      return NextResponse.json({ ok: true, broj: await obrisiPrijave(ids) })
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : 'Brisanje nije uspjelo.' }, { status: 500 })
    }
  }
  return NextResponse.json({ error: 'Nepoznata radnja.' }, { status: 400 })
}
