import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'

// Otvara zivotopis preko linka koji vrijedi 5 minuta (spremnik je privatan).
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireSession()
  if (unauth) return unauth
  const { id } = await params
  const supabase = createAdminClient()
  const { data } = await supabase.from('web_prijave').select('cv_putanja').eq('id', id).single()
  if (!data?.cv_putanja) return NextResponse.json({ error: 'Prijava nema životopis.' }, { status: 404 })
  const { data: link, error } = await supabase.storage.from('prijave-cv').createSignedUrl(data.cv_putanja, 300)
  if (error || !link) return NextResponse.json({ error: 'Link nije moguće napraviti.' }, { status: 500 })
  return NextResponse.redirect(link.signedUrl)
}
