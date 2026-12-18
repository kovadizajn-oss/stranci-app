import { NOVA_POLJA_RADNIKA, dodatnaPolja, nedostajuStupci } from '@/lib/radnik-dodatno'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireSession()
  if (unauth) return unauth

  const { id } = await params
  const supabase = createAdminClient()

  const [{ data: emp }, { data: docs }, { data: vacs }, { data: sick }, { data: smj }, { data: povijest }] = await Promise.all([
    supabase.from('employees').select('*').eq('id', id).single(),
    supabase.from('documents').select('*').eq('employee_id', id),
    supabase.from('vacations').select('*').eq('employee_id', id).order('datum_od', { ascending: false }),
    supabase.from('sick_leaves').select('*').eq('employee_id', id).order('datum_od', { ascending: false }),
    supabase.from('accommodation_residents').select('id, datum_od, datum_do, ugovor_url, accommodations(id, naziv)')
      .eq('employee_id', id).order('datum_od', { ascending: false }),
    supabase.from('employee_assignments').select('*').eq('employee_id', id)
      .order('datum_do', { ascending: false, nullsFirst: false }),
  ])
  const danas = new Date().toISOString().slice(0, 10)
  const smjestaj = (smj || []).find(r => !r.datum_do || r.datum_do >= danas) || null

  if (!emp) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json({ employee: emp, documents: docs || [], vacations: vacs || [], sick_leaves: sick || [], smjestaj, povijest: povijest || [] })
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireSession()
  if (unauth) return unauth

  const { id } = await params
  const supabase = createAdminClient()
  const body = await request.json()

  const promjena = {
    ime: body.ime,
    prezime: body.prezime,
    drzava_rodjenja: body.drzava_rodjenja || null,
    datum_rodjenja: body.datum_rodjenja || null,
    ...('mjesto_rodjenja' in body ? { mjesto_rodjenja: body.mjesto_rodjenja || null } : {}),
    oib: body.oib || null,
    status_zaposlenika: body.status_zaposlenika,
    email: body.email || null,
    telefon: body.telefon || null,
    adresa_smjestaja: body.adresa_smjestaja || null,
    ime_oca: body.ime_oca || null,
    ...('adresa_domovina' in body ? { adresa_domovina: body.adresa_domovina || null } : {}),
    ...('strucna_sprema' in body ? { strucna_sprema: body.strucna_sprema || null } : {}),
    ...('drzavljanstvo' in body ? { drzavljanstvo: body.drzavljanstvo || null } : {}),
    iban: body.iban || null,
    company_id: body.company_id || null,
    poslodavac: body.poslodavac || null,
    radno_mjesto: body.radno_mjesto || null,
    ...('vrsta_zaposlenja' in body ? {
      vrsta_zaposlenja: body.vrsta_zaposlenja || null,
      ustupanje_od: body.ustupanje_od || null,
      ustupanje_do: body.ustupanje_do || null,
    } : {}),
    ...dodatnaPolja(body),
  }
  let { error } = await supabase.from('employees').update(promjena).eq('id', id)
  // Ako novi stupci (spol, ime majke...) još nisu dodani u bazu, spremi bez njih
  if (error && nedostajuStupci(error.message)) {
    const bez: Record<string, unknown> = { ...promjena }
    for (const k of NOVA_POLJA_RADNIKA) delete bez[k]
    ;({ error } = await supabase.from('employees').update(bez).eq('id', id))
  }

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireSession()
  if (unauth) return unauth

  const { id } = await params
  const supabase = createAdminClient()

  const { error } = await supabase.from('employees').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
