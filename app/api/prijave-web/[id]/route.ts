import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'
import { STATUSI_PRIJAVE } from '@/lib/prijave-web'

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
  const supabase = createAdminClient()
  const { data } = await supabase.from('web_prijave').select('cv_putanja').eq('id', id).single()
  if (data?.cv_putanja) await supabase.storage.from('prijave-cv').remove([data.cv_putanja])
  const { error } = await supabase.from('web_prijave').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
