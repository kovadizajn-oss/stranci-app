'use client'

import { useEffect, useMemo, useState } from 'react'
import { STATUSI_PRIJAVE, STATUS_BOJE, type WebPrijava } from '@/lib/prijave-web'

function datum(s: string) {
  const d = new Date(s)
  return d.toLocaleDateString('hr-HR', { day: 'numeric', month: 'numeric', year: 'numeric' }) + ' ' +
    d.toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' })
}

function waLink(tel: string) {
  const broj = tel.replace(/[^0-9]/g, '').replace(/^00/, '')
  return broj ? `https://wa.me/${broj}` : null
}

const sel = 'px-3 py-2.5 rounded-lg border text-sm bg-white'
const selStyle = { borderColor: '#E2E8F0', color: '#1E293B' }

export default function PrijavePage() {
  const [prijave, setPrijave] = useState<WebPrijava[]>([])
  const [loading, setLoading] = useState(true)
  const [greska, setGreska] = useState('')
  const [search, setSearch] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [fPosao, setFPosao] = useState('')
  const [fHr, setFHr] = useState('')
  const [fDrz, setFDrz] = useState('')
  const [otvorena, setOtvorena] = useState<string | null>(null)
  const [napomene, setNapomene] = useState<Record<string, string>>({})
  const [spremam, setSpremam] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/prijave-web')
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => { setPrijave(Array.isArray(d) ? d : []); setLoading(false) })
      .catch(() => { setGreska('Prijave nije moguće učitati.'); setLoading(false) })
  }, [])

  const poslovi = useMemo(() => [...new Set(prijave.map(p => p.posao).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'hr')), [prijave])

  const drzave = useMemo(() => [...new Set(prijave.map(p => p.drzavljanstvo).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'hr')), [prijave])

  const q = search.toLowerCase().trim()
  const filtrirane = prijave.filter(p =>
    (!q || [p.ime, p.telefon, p.email, p.drzavljanstvo, p.zemlja, p.posao, p.napomena].some(v => (v || '').toLowerCase().includes(q))) &&
    (!fStatus || p.status === fStatus) &&
    (!fPosao || p.posao === fPosao) &&
    (!fDrz || p.drzavljanstvo === fDrz) &&
    (!fHr || (fHr === 'da' ? /^(da|yes)$/i.test(p.u_hrvatskoj || '') : !/^(da|yes)$/i.test(p.u_hrvatskoj || '')))
  )
  const noveBroj = prijave.filter(p => p.status === 'Nova').length

  async function spremi(id: string, promjena: { status?: string; napomena?: string }) {
    setSpremam(id)
    const res = await fetch(`/api/prijave-web/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(promjena),
    })
    setSpremam(null)
    if (!res.ok) { alert('Spremanje nije uspjelo.'); return }
    const nova = await res.json()
    setPrijave(prev => prev.map(p => p.id === id ? nova : p))
  }

  return (
    <div className="p-4 md:p-8 max-w-5xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ color: '#0F172A', letterSpacing: '-0.3px' }}>
          Prijave s weba {noveBroj > 0 && <span className="ml-2 align-middle text-xs font-semibold px-2 py-1 rounded-full" style={{ background: '#EEF2FF', color: '#4338CA' }}>{noveBroj} novih</span>}
        </h1>
        <p className="text-sm mt-1" style={{ color: '#64748B' }}>
          Radnici koji su se prijavili preko obrasca na kvantus.com (HR i EN). Svaka prijava stiže i e-mailom na info@kvantus.com.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-2 mb-4">
        <input className="flex-1 px-4 py-2.5 rounded-lg border text-sm" style={{ ...selStyle, background: 'white' }}
          placeholder="Pretraži ime, telefon, državu..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className={sel} style={selStyle} value={fStatus} onChange={e => setFStatus(e.target.value)}>
          <option value="">Svi statusi</option>
          {STATUSI_PRIJAVE.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className={sel} style={selStyle} value={fPosao} onChange={e => setFPosao(e.target.value)}>
          <option value="">Svi poslovi</option>
          {poslovi.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className={sel} style={selStyle} value={fDrz} onChange={e => setFDrz(e.target.value)}>
          <option value="">Sva državljanstva</option>
          {drzave.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className={sel} style={selStyle} value={fHr} onChange={e => setFHr(e.target.value)}>
          <option value="">U Hrvatskoj: svi</option>
          <option value="da">Već u Hrvatskoj</option>
          <option value="ne">Nisu u Hrvatskoj</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl overflow-hidden" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)', border: '1px solid rgba(0,0,0,0.05)' }}>
        {loading ? (
          <div className="p-8 text-center text-sm" style={{ color: '#94A3B8' }}>Učitavanje...</div>
        ) : greska ? (
          <div className="p-8 text-center text-sm" style={{ color: '#DC2626' }}>{greska}</div>
        ) : prijave.length === 0 ? (
          <div className="p-8 text-center text-sm" style={{ color: '#94A3B8' }}>Još nema prijava s weba.</div>
        ) : filtrirane.length === 0 ? (
          <div className="p-8 text-center text-sm" style={{ color: '#94A3B8' }}>Nema prijava koje odgovaraju filtrima.</div>
        ) : filtrirane.map((p, i) => {
          const boja = STATUS_BOJE[p.status] || STATUS_BOJE['Nova']
          const otv = otvorena === p.id
          const wa = p.telefon ? waLink(p.telefon) : null
          return (
            <div key={p.id} style={{ borderBottom: i < filtrirane.length - 1 ? '1px solid #F1F5F9' : 'none' }}>
              <button onClick={() => setOtvorena(otv ? null : p.id)} className="row-link w-full text-left flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate" style={{ color: '#1E293B' }}>{p.ime}</p>
                  <p className="text-xs mt-0.5 truncate" style={{ color: '#64748B' }}>
                    {[p.posao, p.drzavljanstvo || p.zemlja, /^(da|yes)$/i.test(p.u_hrvatskoj || '') ? 'već u Hrvatskoj' : null, datum(p.created_at)].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {p.cv_putanja && <span className="hidden md:inline text-xs" style={{ color: '#64748B' }}>📎 CV</span>}
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0" style={{ color: boja.color, background: boja.bg }}>{p.status}</span>
                <span className="text-sm flex-shrink-0" style={{ color: '#CBD5E1' }}>{otv ? '▴' : '▾'}</span>
              </button>
              {otv && (
                <div className="px-5 pb-5 grid md:grid-cols-2 gap-5" style={{ background: '#F8FAFC' }}>
                  <dl className="text-sm grid grid-cols-[130px_1fr] gap-x-3 gap-y-1.5 pt-4" style={{ color: '#1E293B' }}>
                    <dt style={{ color: '#64748B' }}>Telefon</dt>
                    <dd>{p.telefon || '—'} {wa && <a href={wa} target="_blank" rel="noopener" className="ml-2 text-xs font-medium" style={{ color: '#16A34A' }}>WhatsApp →</a>}</dd>
                    <dt style={{ color: '#64748B' }}>E-mail</dt><dd>{p.email ? <a href={`mailto:${p.email}`} style={{ color: '#2563EB' }}>{p.email}</a> : '—'}</dd>
                    <dt style={{ color: '#64748B' }}>Državljanstvo</dt><dd>{p.drzavljanstvo || '—'}</dd>
                    <dt style={{ color: '#64748B' }}>Zemlja boravka</dt><dd>{p.zemlja || '—'}</dd>
                    <dt style={{ color: '#64748B' }}>Posao</dt><dd>{p.posao || '—'}</dd>
                    <dt style={{ color: '#64748B' }}>Iskustvo</dt><dd>{p.iskustvo || '—'}</dd>
                    <dt style={{ color: '#64748B' }}>Važeća putovnica</dt><dd>{p.putovnica || '—'}</dd>
                    <dt style={{ color: '#64748B' }}>Sada u Hrvatskoj</dt><dd>{p.u_hrvatskoj || '—'}</dd>
                    <dt style={{ color: '#64748B' }}>Poslano</dt><dd>{datum(p.created_at)} · obrazac {(p.jezik || 'hr').toUpperCase()}</dd>
                    <dt style={{ color: '#64748B' }}>Životopis</dt>
                    <dd>{p.cv_putanja ? (<>
                      <a href={`/api/prijave-web/${p.id}/cv`} target="_blank" rel="noopener" className="font-medium" style={{ color: '#2563EB' }}>Otvori {p.cv_naziv || 'životopis'}</a>
                      <a href={`/api/prijave-web/${p.id}/cv?preuzmi=1`} className="ml-3 text-xs" style={{ color: '#64748B' }}>Preuzmi</a>
                    </>) : 'nije priložen'}</dd>
                  </dl>
                  <div className="pt-4 flex flex-col gap-3">
                    <label className="text-xs font-medium" style={{ color: '#64748B' }}>Status
                      <select className={`${sel} w-full mt-1`} style={selStyle} value={p.status} disabled={spremam === p.id}
                        onChange={e => spremi(p.id, { status: e.target.value })}>
                        {STATUSI_PRIJAVE.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </label>
                    <label className="text-xs font-medium" style={{ color: '#64748B' }}>Napomena
                      <textarea className="w-full mt-1 px-3 py-2 rounded-lg border text-sm" rows={3} style={{ ...selStyle, background: 'white' }}
                        value={napomene[p.id] ?? p.napomena ?? ''} onChange={e => setNapomene(n => ({ ...n, [p.id]: e.target.value }))} />
                    </label>
                    <button className="btn-primary self-start px-4 py-2 rounded-lg text-sm font-medium text-white" style={{ background: '#2563EB' }}
                      disabled={spremam === p.id || (napomene[p.id] ?? p.napomena ?? '') === (p.napomena ?? '')}
                      onClick={() => spremi(p.id, { napomena: napomene[p.id] ?? '' })}>
                      {spremam === p.id ? 'Spremam...' : 'Spremi napomenu'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
