import { NextResponse } from 'next/server'
import { ocistiStarePrijave } from '@/lib/prijave-web-server'

// Brisanje prijava s weba starijih od 12 mjeseci (izjava o privatnosti na kvantus.com).
// Automatski se pokreće svaki dan iz /api/cron/check-expiry; ova ruta služi za ručno pokretanje.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const auth = request.headers.get('authorization')
  const querySecret = new URL(request.url).searchParams.get('secret')
  if (!secret || (auth !== `Bearer ${secret}` && querySecret !== secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    return NextResponse.json({ ok: true, ...(await ocistiStarePrijave()) })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Greška' }, { status: 500 })
  }
}
