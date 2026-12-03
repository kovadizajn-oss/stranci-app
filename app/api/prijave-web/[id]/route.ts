import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'
import { STATUSI_PRIJAVE } from '@/lib/prijave-web'
import { obrisiPrijave } from '@/lib/prijave-web-server'

// GET: jedna prijava + ostale prijave iste osobe (isti broj telefona ili e-mail)
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireSession()
  if (unauth) return unauth
  const { id } = await params
  const supabase = createAdminClient()
  const { data, error } = await supabase.from('web_prijave').select('*').eq('id', id).single()
  if (error || !data) return NextResponse.json({ error: 'Prijava nije pronađena.' }, { status: 404 })
  const uvjeti: string[] = []
  if (data.telefon_norm) uvjeti.push(`telefon_norm.eq.${data.telefon_norm}`)
  if (data.email && !/[,()"]/.test(data.email)) uvjeti.push(`email.eq.${data.email}`)
  let ostale: unknown[] = []
  if (uvjeti.length) {
    const r = await supabase.from('web_prijave').select('id, ime, posao, status, created_at')
      .or(uvjeti.join(',')).neq('id', id).order('created_at', { ascending: false }).limit(20)
    ostale = r.data || []
  }
  return NextResponse.json({ prijava: data, ostale })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireSession()
  if (unauth) return unauth
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const promjena: Record<string, string | null> = {}
  if (typeof body.status === 'string') {
    if (!STATUSI_PRIJAVE.includes(body.status)) return NextResponse.json({ error: 'Nepoznat status.' }, { status: 400 })
    promjena.status = body.status
  }
  if (typeof body.napomena === 'string') promjena.napomena = body.napomena.slice(0, 5000) || null
  if (typeof body.dodijeljeno === 'string') promjena.dodijeljeno = body.dodijeljeno.trim().slice(0, 60) || null
  if (!Object.keys(promjena).length) return NextResponse.json({ error: 'Nema promjena.' }, { status: 400 })
  const supabase = createAdminClient()
  const { data, error } = await supabase.from('web_prijave').update(promjena).eq('id', id).select('*').single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireSession()
  if (unauth) return unauth
  const { id } = await params
  try {
    await obrisiPrijave([id])
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Brisanje nije uspjelo.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
