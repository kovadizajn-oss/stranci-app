import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'
import { filteriIzParams, type WebPrijava } from '@/lib/prijave-web'
import { citajSortiranje, primijeniFiltere } from '@/lib/prijave-web-server'

// Izvoz u CSV koji Excel otvara izravno (UTF-8 s BOM-om, točka-zarez kao razdjelnik).
// ?ids=a,b,c izvozi označene; inače sve što odgovara filtrima (najviše 10 000).

const STUPCI: [keyof WebPrijava | 'datum', string][] = [
  ['datum', 'Poslano'], ['ime', 'Ime i prezime'], ['telefon', 'Telefon'], ['email', 'E-mail'],
  ['drzavljanstvo', 'Državljanstvo'], ['zemlja', 'Zemlja boravka'], ['posao', 'Posao'], ['iskustvo', 'Iskustvo'],
  ['putovnica', 'Važeća putovnica'], ['u_hrvatskoj', 'Sada u Hrvatskoj'], ['status', 'Status'], ['dodijeljeno', 'Dodijeljeno'],
  ['napomena', 'Napomena'], ['cv_naziv', 'Životopis'], ['jezik', 'Obrazac'],
]

function celija(v: unknown) {
  let s = v === null || v === undefined ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s // da Excel ništa ne izvrši kao formulu
  return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

function datum(s: string) {
  return new Date(s).toLocaleString('hr-HR', { timeZone: 'Europe/Zagreb', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export async function GET(request: Request) {
  const unauth = await requireSession()
  if (unauth) return unauth
  const p = new URL(request.url).searchParams
  const supabase = createAdminClient()
  const ids = (p.get('ids') || '').split(',').filter(x => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 1000)
  const { sort, uzlazno } = citajSortiranje(p)

  const redovi: WebPrijava[] = []
  for (let od = 0; od < 10000; od += 1000) {
    let q = ids.length
      ? supabase.from('web_prijave').select('*').in('id', ids)
      : primijeniFiltere(supabase.from('web_prijave').select('*'), filteriIzParams(p))
    q = q.order(sort, { ascending: uzlazno, nullsFirst: false }).order('created_at', { ascending: false }).range(od, od + 999)
    const { data, error } = await q
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    redovi.push(...(data as WebPrijava[]))
    if (!data || data.length < 1000) break
  }

  const linije = [STUPCI.map(s => celija(s[1])).join(';')]
  for (const r of redovi) {
    linije.push(STUPCI.map(([k]) => celija(k === 'datum' ? datum(r.created_at) : r[k])).join(';'))
  }
  const dan = new Date().toISOString().slice(0, 10)
  return new NextResponse('﻿' + linije.join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="prijave-s-weba-${dan}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
