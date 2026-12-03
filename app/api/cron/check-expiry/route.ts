import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { dohvatiZamijenjene } from '@/lib/dokumenti-server'
import { ocistiStarePrijave } from '@/lib/prijave-web-server'


function formatDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-')
  return `${d}.${m}.${y}.`
}

function daysUntil(dateStr: string) {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const due = new Date(dateStr); due.setHours(0, 0, 0, 0)
  return Math.ceil((due.getTime() - today.getTime()) / 86400000)
}

export async function GET(request: Request) {
  // Verify this is called by Vercel Cron (header) or manual test (query param)
  const authHeader = request.headers.get('authorization')
  const { searchParams } = new URL(request.url)
  const querySecret = searchParams.get('secret')
  const secret = process.env.CRON_SECRET
  if (authHeader !== `Bearer ${secret}` && querySecret !== secret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Prijave s weba starije od 12 mjeseci (izjava o privatnosti) - ne smije zaustaviti dnevni pregled.
  await ocistiStarePrijave().catch(e => console.error('Brisanje starih prijava nije uspjelo:', e))

  const today = new Date()
  const in30 = new Date()
  in30.setDate(today.getDate() + 30)
  const in7 = new Date()
  in7.setDate(today.getDate() + 7)
  const todayStr = today.toISOString().split('T')[0]
  const in30Str = in30.toISOString().split('T')[0]
  const in7Str = in7.toISOString().split('T')[0]

  const supabase = createAdminClient()
  const [{ data: sviDocs, error }, { data: obaveze }, zamijenjeni] = await Promise.all([
    supabase
      .from('documents')
      .select('id, naziv, datum_isteka, employees(ime, prezime)')
      .lte('datum_isteka', in30Str)
      .gte('datum_isteka', todayStr)
      .order('datum_isteka', { ascending: true }),
    supabase
      .from('obaveze')
      .select('id, naziv, rok, employees(ime, prezime)')
      .lte('rok', in7Str)
      .gte('rok', todayStr)
      .order('rok', { ascending: true }),
    dohvatiZamijenjene(supabase),
  ])
  const docs = (sviDocs || []).filter(d => !zamijenjeni.has(d.id))

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if ((!docs || docs.length === 0) && (!obaveze || obaveze.length === 0)) {
    return NextResponse.json({ sent: false, reason: 'Nothing to report' })
  }

  const docRows = (docs || []).map((d: any) => {
    const emp = d.employees
    const days = daysUntil(d.datum_isteka)
    const urgency = days <= 7 ? '#DC2626' : days <= 14 ? '#CA8A04' : '#16A34A'
    return `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #F1F5F9;font-size:14px;color:#1E293B;">
          ${emp ? `${emp.ime} ${emp.prezime}` : '—'}
        </td>
        <td style="padding:10px 14px;border-bottom:1px solid #F1F5F9;font-size:14px;color:#475569;">
          ${d.naziv || 'Dokument'}
        </td>
        <td style="padding:10px 14px;border-bottom:1px solid #F1F5F9;font-size:14px;">
          <span style="color:${urgency};font-weight:600;">${formatDate(d.datum_isteka)}</span>
        </td>
        <td style="padding:10px 14px;border-bottom:1px solid #F1F5F9;font-size:14px;color:${urgency};font-weight:600;">
          ${days === 0 ? 'Danas!' : days === 1 ? 'Sutra' : `Za ${days} dana`}
        </td>
      </tr>`
  }).join('')

  const obavezeRows = (obaveze || []).map((o: any) => {
    const emp = o.employees
    const days = daysUntil(o.rok)
    const urgency = days <= 2 ? '#DC2626' : days <= 5 ? '#CA8A04' : '#475569'
    return `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #F1F5F9;font-size:14px;color:#1E293B;">
          ${emp ? `${emp.ime} ${emp.prezime}` : '—'}
        </td>
        <td style="padding:10px 14px;border-bottom:1px solid #F1F5F9;font-size:14px;color:#475569;">
          ${o.naziv || 'Obaveza'}
        </td>
        <td style="padding:10px 14px;border-bottom:1px solid #F1F5F9;font-size:14px;">
          <span style="color:${urgency};font-weight:600;">${formatDate(o.rok)}</span>
        </td>
        <td style="padding:10px 14px;border-bottom:1px solid #F1F5F9;font-size:14px;color:${urgency};font-weight:600;">
          ${days === 0 ? 'Danas!' : days === 1 ? 'Sutra' : `Za ${days} dana`}
        </td>
      </tr>`
  }).join('')

  const docsSection = docs && docs.length > 0 ? `
    <div style="padding:20px 24px 8px;">
      <p style="margin:0 0 12px;font-size:14px;color:#475569;">
        Sljedeći dokumenti ističu za <strong>30 dana ili manje</strong>:
      </p>
      <table style="width:100%;border-collapse:collapse;background:white;">
        <thead>
          <tr style="background:#F8FAFC;">
            <th style="padding:10px 14px;text-align:left;font-size:12px;color:#94A3B8;font-weight:600;border-bottom:2px solid #E2E8F0;">RADNIK</th>
            <th style="padding:10px 14px;text-align:left;font-size:12px;color:#94A3B8;font-weight:600;border-bottom:2px solid #E2E8F0;">DOKUMENT</th>
            <th style="padding:10px 14px;text-align:left;font-size:12px;color:#94A3B8;font-weight:600;border-bottom:2px solid #E2E8F0;">ISTJEČE</th>
            <th style="padding:10px 14px;text-align:left;font-size:12px;color:#94A3B8;font-weight:600;border-bottom:2px solid #E2E8F0;">ZA</th>
          </tr>
        </thead>
        <tbody>${docRows}</tbody>
      </table>
    </div>` : ''

  const obavezeSection = obaveze && obaveze.length > 0 ? `
    <div style="padding:20px 24px 8px;border-top:2px solid #F1F5F9;">
      <p style="margin:0 0 12px;font-size:14px;color:#475569;">
        Obaveze s rokom u sljedećih <strong>7 dana</strong>:
      </p>
      <table style="width:100%;border-collapse:collapse;background:white;">
        <thead>
          <tr style="background:#F8FAFC;">
            <th style="padding:10px 14px;text-align:left;font-size:12px;color:#94A3B8;font-weight:600;border-bottom:2px solid #E2E8F0;">RADNIK</th>
            <th style="padding:10px 14px;text-align:left;font-size:12px;color:#94A3B8;font-weight:600;border-bottom:2px solid #E2E8F0;">OBAVEZA</th>
            <th style="padding:10px 14px;text-align:left;font-size:12px;color:#94A3B8;font-weight:600;border-bottom:2px solid #E2E8F0;">ROK</th>
            <th style="padding:10px 14px;text-align:left;font-size:12px;color:#94A3B8;font-weight:600;border-bottom:2px solid #E2E8F0;">ZA</th>
          </tr>
        </thead>
        <tbody>${obavezeRows}</tbody>
      </table>
    </div>` : ''

  const totalItems = (docs?.length || 0) + (obaveze?.length || 0)

  const html = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#F8FAFC;padding:24px;">
      <div style="background:white;border-radius:12px;overflow:hidden;border:1px solid #E2E8F0;">
        <div style="background:#2563EB;padding:20px 24px;">
          <h1 style="margin:0;color:white;font-size:18px;font-weight:600;">Kvantus Admin: Dnevni pregled</h1>
          <p style="margin:4px 0 0;color:#BFDBFE;font-size:13px;">
            ${new Date().toLocaleDateString('hr-HR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        ${docsSection}
        ${obavezeSection}
        <div style="padding:16px 24px 20px;">
          <a href="https://kvantus.vercel.app/dashboard"
            style="display:inline-block;background:#2563EB;color:white;text-decoration:none;padding:10px 20px;border-radius:8px;font-size:13px;font-weight:600;">
            Otvori Kvantus Admin →
          </a>
        </div>
      </div>
      <p style="text-align:center;font-size:11px;color:#94A3B8;margin-top:16px;">Automatska obavijest</p>
    </div>`

  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Kvantus Admin <onboarding@resend.dev>',
      to: ['info@kvantus.com'],
      subject: `Kvantus Admin — dnevni pregled (${totalItems} stavki)`,
      html,
    }),
  })

  return NextResponse.json({ sent: true, docs: docs?.length || 0, obaveze: obaveze?.length || 0 })
}
