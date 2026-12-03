import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'

// Broj prijava sa statusom "Nova" - za oznaku u bočnom izborniku.
export async function GET() {
  const unauth = await requireSession()
  if (unauth) return unauth
  const supabase = createAdminClient()
  const { count, error } = await supabase.from('web_prijave').select('id', { count: 'exact', head: true }).eq('status', 'Nova')
  if (error) return NextResponse.json({ nove: 0 }, { headers: { 'Cache-Control': 'no-store' } })
  return NextResponse.json({ nove: count || 0 }, { headers: { 'Cache-Control': 'no-store' } })
}
