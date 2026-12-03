import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'
import { filteriIzParams, filteriUParams, type Filteri } from '@/lib/prijave-web'

// Spremljeni pogledi (kombinacije filtera) - zajednički za sve korisnike panela.

function ocisti(f: unknown): Filteri {
  const p = new URLSearchParams()
  if (f && typeof f === 'object') {
    // provuci kroz isti parser kao URL, da se spremi samo ono što je dopušteno
    const o = f as Record<string, unknown>
    for (const [k, v] of Object.entries(o)) {
      if (Array.isArray(v)) p.set(k, v.filter(x => typeof x === 'string').join('|'))
      else if (typeof v === 'string') p.set(k, v)
    }
    if (o.status === '') p.set('status', 'sve')
  }
  return filteriIzParams(filteriUParams(filteriIzParams(p)))
}

export async function GET() {
  const unauth = await requireSession()
  if (unauth) return unauth
  const supabase = createAdminClient()
  const { data, error } = await supabase.from('web_prijave_pogledi').select('id, naziv, filteri').order('naziv')
  if (error) return NextResponse.json([], { status: 200 })
  return NextResponse.json(data || [])
}

export async function POST(request: Request) {
  const unauth = await requireSession()
  if (unauth) return unauth
  const body = await request.json().catch(() => ({}))
  const naziv = typeof body.naziv === 'string' ? body.naziv.trim().slice(0, 80) : ''
  if (!naziv) return NextResponse.json({ error: 'Upišite naziv pogleda.' }, { status: 400 })
  const supabase = createAdminClient()
  const { data, error } = await supabase.from('web_prijave_pogledi').insert({ naziv, filteri: ocisti(body.filteri) }).select('id, naziv, filteri').single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(request: Request) {
  const unauth = await requireSession()
  if (unauth) return unauth
  const id = new URL(request.url).searchParams.get('id') || ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Neispravan pogled.' }, { status: 400 })
  const supabase = createAdminClient()
  const { error } = await supabase.from('web_prijave_pogledi').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
