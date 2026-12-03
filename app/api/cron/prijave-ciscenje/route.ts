import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { obrisiPrijave } from '@/lib/prijave-web-server'

// Svaki dan (vercel.json): briše prijave s weba starije od 12 mjeseci, zajedno sa životopisima,
// kako piše u izjavi o privatnosti na kvantus.com.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const auth = request.headers.get('authorization')
  const querySecret = new URL(request.url).searchParams.get('secret')
  if (!secret || (auth !== `Bearer ${secret}` && querySecret !== secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const granica = new Date()
  granica.setMonth(granica.getMonth() - 12)
  const supabase = createAdminClient()
  let ukupno = 0
  for (let i = 0; i < 20; i++) {
    const { data, error } = await supabase.from('web_prijave').select('id').lt('created_at', granica.toISOString()).limit(500)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!data?.length) break
    ukupno += await obrisiPrijave(data.map(r => r.id))
    if (data.length < 500) break
  }
  return NextResponse.json({ ok: true, obrisano: ukupno, starije_od: granica.toISOString() })
}
