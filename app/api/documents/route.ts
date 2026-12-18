import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'

export async function POST(request: Request) {
  const unauth = await requireSession()
  if (unauth) return unauth

  const supabase = createAdminClient()
  const body = await request.json()

  const red: Record<string, unknown> = {
      employee_id: body.employee_id,
      naziv: body.naziv || null,
      kategorija: body.kategorija,
      datum_izdavanja: body.datum_izdavanja || null,
      datum_isteka: body.datum_isteka || null,
      file_url: body.file_url || null,
      ...('broj_dokumenta' in body ? { broj_dokumenta: body.broj_dokumenta || null } : {}),
      ...('mjesto_izdavanja' in body ? { mjesto_izdavanja: body.mjesto_izdavanja || null } : {}),
      ...('ime_u_dokumentu' in body ? { ime_u_dokumentu: body.ime_u_dokumentu || null } : {}),
      ...('prezime_u_dokumentu' in body ? { prezime_u_dokumentu: body.prezime_u_dokumentu || null } : {}),
  }
  let { data, error } = await supabase.from('documents').insert(red).select('id').single()
  // Ako stupci za ime iz dokumenta još nisu dodani u bazu, spremi bez njih
  if (error && /u_dokumentu/.test(error.message || '')) {
    delete red.ime_u_dokumentu; delete red.prezime_u_dokumentu
    ;({ data, error } = await supabase.from('documents').insert(red).select('id').single())
  }

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
