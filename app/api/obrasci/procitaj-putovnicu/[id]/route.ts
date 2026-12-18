import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'
import { zamijenjeniIds } from '@/lib/dokumenti'
import { izvuciRadnika, odgovorNaGresku, pripremiBajtove } from '@/lib/claude-extract'

// Pročita radnikovu putovnicu (priloženu datoteku) i upiše ono što nedostaje:
// broj putovnice, tko ju je izdao, datume, ime i prezime kako pišu u putovnici, spol radnika.
// Zove ga "Generiraj dokument" kad putovnica nema broj ili ime iz putovnice.

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireSession()
  if (unauth) return unauth
  const { id } = await params
  const supabase = createAdminClient()

  const [{ data: docs }, { data: emp }] = await Promise.all([
    supabase.from('documents').select('*').eq('employee_id', id),
    supabase.from('employees').select('*').eq('id', id).single(),
  ])
  if (!emp) return NextResponse.json({ error: 'Radnik nije pronađen.' }, { status: 404 })
  const zamijenjeni = zamijenjeniIds(docs || [])
  const put = (docs || [])
    .filter(d => d.naziv === 'Putovnica' && !zamijenjeni.has(d.id) && d.file_url)
    .sort((a, b) => (b.datum_isteka || b.datum_izdavanja || '').localeCompare(a.datum_isteka || a.datum_izdavanja || ''))[0]
  if (!put) return NextResponse.json({ error: 'Radnik nema priloženu putovnicu.' }, { status: 404 })

  try {
    const res = await fetch(put.file_url)
    if (!res.ok) return NextResponse.json({ error: 'Datoteka putovnice se ne može otvoriti.' }, { status: 502 })
    const naziv = decodeURIComponent(new URL(put.file_url).pathname.split('/').pop() || 'putovnica')
    const r = await izvuciRadnika([pripremiBajtove(naziv, new Uint8Array(await res.arrayBuffer()))])
    const p = r.dokumenti.find(d => d.dokument_naziv === 'Putovnica') || r.dokumenti[0]

    // Upisuje se samo ono što nedostaje (ručno upisano se ne dira); ime i prezime iz putovnice uvijek
    const promjena: Record<string, string | null> = {}
    if (!put.broj_dokumenta && p?.broj_dokumenta) promjena.broj_dokumenta = p.broj_dokumenta
    if (!put.mjesto_izdavanja && p?.mjesto_izdavanja) promjena.mjesto_izdavanja = p.mjesto_izdavanja
    if (!put.datum_izdavanja && p?.datum_izdavanja) promjena.datum_izdavanja = p.datum_izdavanja
    if (!put.datum_isteka && p?.dokument_vrijedi_do) promjena.datum_isteka = p.dokument_vrijedi_do
    if (r.ime) promjena.ime_u_dokumentu = r.ime
    if (r.prezime) promjena.prezime_u_dokumentu = r.prezime
    if (Object.keys(promjena).length) {
      let { error } = await supabase.from('documents').update(promjena).eq('id', put.id)
      if (error && /u_dokumentu/.test(error.message || '')) {
        delete promjena.ime_u_dokumentu; delete promjena.prezime_u_dokumentu
        if (Object.keys(promjena).length) ({ error } = await supabase.from('documents').update(promjena).eq('id', put.id))
      }
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    }
    // Osobni podaci radnika iz putovnice — samo ako nedostaju
    const radnik: Record<string, string> = {}
    if (!emp.datum_rodjenja && r.datum_rodjenja) radnik.datum_rodjenja = r.datum_rodjenja
    if (!emp.mjesto_rodjenja && r.mjesto_rodjenja) radnik.mjesto_rodjenja = r.mjesto_rodjenja
    if (!emp.drzava_rodjenja && r.drzava_rodjenja) radnik.drzava_rodjenja = r.drzava_rodjenja
    if (!emp.ime_oca && r.ime_oca) radnik.ime_oca = r.ime_oca
    if (Object.keys(radnik).length) await supabase.from('employees').update(radnik).eq('id', id)
    if (!emp.spol && r.spol) await supabase.from('employees').update({ spol: r.spol }).eq('id', id) // bez greške ako stupca još nema

    return NextResponse.json({ ok: true, ime: r.ime, prezime: r.prezime, broj: p?.broj_dokumenta || put.broj_dokumenta || null })
  } catch (err) {
    return odgovorNaGresku(err)
  }
}
