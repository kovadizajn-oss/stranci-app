import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'
import { kljucOsobe } from '@/lib/prijave-web'

// Broj novih prijava (osoba) sa statusom "Nova" - za oznaku u bočnom izborniku.
export async function GET() {
  const unauth = await requireSession()
  if (unauth) return unauth
  const supabase = createAdminClient()
  // broje se osobe (više prijava iste osobe = jedna), kao u kartici "Nove"
  const kljucevi = new Set<string>()
  for (let od = 0; od < 20000; od += 1000) {
    const { data, error } = await supabase.from('web_prijave').select('id, telefon_norm, email').eq('status', 'Nova').range(od, od + 999)
    if (error) return NextResponse.json({ nove: 0 }, { headers: { 'Cache-Control': 'no-store' } })
    for (const r of data || []) kljucevi.add(kljucOsobe(r))
    if ((data || []).length < 1000) break
  }
  return NextResponse.json({ nove: kljucevi.size }, { headers: { 'Cache-Control': 'no-store' } })
}
