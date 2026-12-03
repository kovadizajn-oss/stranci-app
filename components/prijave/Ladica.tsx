'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { STATUSI_PRIJAVE, STATUS_BOJE, type WebPrijava } from '@/lib/prijave-web'
import Zastava from './Zastava'

type Ostala = { id: string; ime: string; posao: string | null; status: string; created_at: string }

export function datumVrijeme(s: string) {
  const d = new Date(s)
  return d.toLocaleDateString('hr-HR', { day: 'numeric', month: 'numeric', year: 'numeric' }) + ' ' +
    d.toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' })
}

function waLink(tel: string) {
  const broj = tel.replace(/[^0-9]/g, '').replace(/^00/, '')
  return broj.length >= 8 ? `https://wa.me/${broj}` : null
}

const PRIKAZ = /\.(pdf|docx|jpe?g|png)$/i

/** Desna ploča s detaljima prijave: status, dodjela, napomena, životopis i navigacija na sljedeću. */
export default function Ladica({ id, pozicija, ukupno, imena, onZatvori, onPrethodna, onSljedeca, onOtvori, onPromjena, onObrisano }: {
  id: string
  pozicija: string                        // npr. "3 / 50"
  ukupno: number
  imena: string[]                         // dosadašnja imena za "Dodijeljeno"
  onZatvori: () => void
  onPrethodna: (() => void) | null
  onSljedeca: (() => void) | null
  onOtvori: (id: string) => void
  onPromjena: (p: WebPrijava) => void
  onObrisano: (id: string) => void
}) {
  const [p, setP] = useState<WebPrijava | null>(null)
  const [ostale, setOstale] = useState<Ostala[]>([])
  const [greska, setGreska] = useState('')
  const [napomena, setNapomena] = useState('')
  const [dodijeljeno, setDodijeljeno] = useState('')
  const [spremam, setSpremam] = useState('')
  const [pregled, setPregled] = useState(true)

  useEffect(() => {
    let ziv = true
    setGreska('')
    fetch(`/api/prijave-web/${id}`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => {
        if (!ziv) return
        setP(d.prijava); setOstale(d.ostale || [])
        setNapomena(d.prijava.napomena || ''); setDodijeljeno(d.prijava.dodijeljeno || '')
      })
      .catch(() => { if (ziv) setGreska('Prijavu nije moguće učitati.') })
    return () => { ziv = false }
  }, [id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) { if (e.key === 'Escape') t.blur(); return }
      if (e.key === 'Escape') onZatvori()
      else if ((e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'j') && onSljedeca) { e.preventDefault(); onSljedeca() }
      else if ((e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'k') && onPrethodna) { e.preventDefault(); onPrethodna() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onZatvori, onSljedeca, onPrethodna])

  async function spremi(promjena: Partial<Pick<WebPrijava, 'status' | 'napomena' | 'dodijeljeno'>>, koje: string) {
    if (!p) return
    setSpremam(koje)
    const res = await fetch(`/api/prijave-web/${p.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(promjena) })
    setSpremam('')
    if (!res.ok) { alert('Spremanje nije uspjelo.'); return }
    const nova = await res.json()
    setP(nova); onPromjena(nova)
  }

  async function obrisi() {
    if (!p) return
    if (!confirm(`Trajno obrisati prijavu: ${p.ime}?\nObrisat će se i životopis. Ovo se ne može vratiti.`)) return
    setSpremam('brisanje')
    const res = await fetch(`/api/prijave-web/${p.id}`, { method: 'DELETE' })
    setSpremam('')
    if (!res.ok) { alert('Brisanje nije uspjelo.'); return }
    onObrisano(p.id)
  }

  const wa = p?.telefon ? waLink(p.telefon) : null
  const cvUrl = p ? `/api/prijave-web/${p.id}/cv` : ''
  const moze = p?.cv_naziv ? PRIKAZ.test(p.cv_naziv) : false
  const red = (k: string, v: ReactNode) => (
    <>
      <dt style={{ color: '#64748B' }}>{k}</dt>
      <dd style={{ color: '#1E293B', minWidth: 0 }}>{v ?? '—'}</dd>
    </>
  )

  return (
    <>
      <div onClick={onZatvori} className="fixed inset-0 z-40" style={{ background: 'rgba(15,23,42,0.25)' }} />
      <aside role="dialog" aria-label="Detalji prijave" className="fixed top-0 right-0 bottom-0 z-50 flex flex-col"
        style={{ width: 'min(680px, 100vw)', background: '#F8FAFC', boxShadow: '-8px 0 32px rgba(15,23,42,0.15)' }}>
        {/* zaglavlje */}
        <div className="flex items-center gap-2 px-5" style={{ height: 60, background: 'white', borderBottom: '1px solid #E2E8F0', flexShrink: 0 }}>
          <button type="button" onClick={onPrethodna || undefined} disabled={!onPrethodna} title="Prethodna (↑)" aria-label="Prethodna"
            className="rounded-lg border text-sm" style={{ width: 34, height: 34, borderColor: '#E2E8F0', color: onPrethodna ? '#334155' : '#CBD5E1' }}>↑</button>
          <button type="button" onClick={onSljedeca || undefined} disabled={!onSljedeca} title="Sljedeća (↓)" aria-label="Sljedeća"
            className="rounded-lg border text-sm" style={{ width: 34, height: 34, borderColor: '#E2E8F0', color: onSljedeca ? '#334155' : '#CBD5E1' }}>↓</button>
          <span className="text-xs ml-1" style={{ color: '#94A3B8' }}>{pozicija} od {ukupno}</span>
          <button type="button" onClick={onZatvori} aria-label="Zatvori" title="Zatvori (Esc)"
            className="ml-auto rounded-lg text-lg" style={{ width: 34, height: 34, color: '#64748B' }}>✕</button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {greska ? <p className="p-6 text-sm" style={{ color: '#DC2626' }}>{greska}</p> : !p || p.id !== id ? (
            <p className="p-6 text-sm" style={{ color: '#94A3B8' }}>Učitavanje...</p>
          ) : (
            <div className="p-5 flex flex-col gap-4">
              {/* ime i brze radnje */}
              <div>
                <h2 className="text-xl font-bold" style={{ color: '#0F172A' }}>{p.ime}</h2>
                <p className="text-sm mt-1 flex items-center gap-2 flex-wrap" style={{ color: '#64748B' }}>
                  {p.drzavljanstvo && <><Zastava drzava={p.drzavljanstvo} sirina={20} /><span>{p.drzavljanstvo} ·</span></>}
                  <span>{p.posao || 'posao nije naveden'} · {datumVrijeme(p.created_at)}</span>
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {wa && <a href={wa} target="_blank" rel="noopener" className="px-3 py-2 rounded-lg text-sm font-medium text-white" style={{ background: '#16A34A' }}>WhatsApp</a>}
                  {p.telefon && <a href={`tel:${p.telefon.replace(/[^0-9+]/g, '')}`} className="px-3 py-2 rounded-lg text-sm font-medium border bg-white" style={{ borderColor: '#E2E8F0', color: '#334155' }}>Nazovi {p.telefon}</a>}
                  {p.email && <a href={`mailto:${p.email}`} className="px-3 py-2 rounded-lg text-sm font-medium border bg-white" style={{ borderColor: '#E2E8F0', color: '#334155' }}>E-mail</a>}
                </div>
              </div>

              {/* status */}
              <div className="bg-white rounded-xl p-4" style={{ border: '1px solid #E2E8F0' }}>
                <p className="text-xs font-semibold mb-2" style={{ color: '#64748B' }}>Status</p>
                <div className="flex flex-wrap gap-2">
                  {STATUSI_PRIJAVE.map(s => {
                    const b = STATUS_BOJE[s]; const akt = p.status === s
                    return (
                      <button key={s} type="button" disabled={!!spremam} onClick={() => !akt && spremi({ status: s }, 'status')}
                        className="text-sm px-3 py-1.5 rounded-full font-medium"
                        style={{ color: akt ? 'white' : b.color, background: akt ? b.color : b.bg, border: `1px solid ${akt ? b.color : 'transparent'}`, opacity: spremam === 'status' && !akt ? 0.6 : 1 }}>
                        {akt ? '✓ ' : ''}{s}
                      </button>
                    )
                  })}
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <label htmlFor="kv-dod" className="text-xs font-semibold" style={{ color: '#64748B', width: 90 }}>Dodijeljeno</label>
                  <input id="kv-dod" list="kv-dod-imena" value={dodijeljeno} placeholder="nitko"
                    onChange={e => setDodijeljeno(e.target.value)}
                    onBlur={() => { if (dodijeljeno.trim() !== (p.dodijeljeno || '')) spremi({ dodijeljeno: dodijeljeno.trim() }, 'dod') }}
                    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
                    className="flex-1 px-3 rounded-lg border text-sm" style={{ height: 36, borderColor: '#E2E8F0' }} />
                  <datalist id="kv-dod-imena">{imena.map(i => <option key={i} value={i} />)}</datalist>
                  {spremam === 'dod' && <span className="text-xs" style={{ color: '#94A3B8' }}>Spremam...</span>}
                </div>
              </div>

              {/* ponovljene prijave */}
              {ostale.length > 0 && (
                <div className="rounded-xl p-4" style={{ background: '#FFFBEB', border: '1px solid #FDE68A' }}>
                  <p className="text-sm font-semibold" style={{ color: '#92400E' }}>
                    Ista osoba prijavila se još {ostale.length}× (isti telefon ili e-mail)
                  </p>
                  <ul className="mt-2 flex flex-col gap-1">
                    {ostale.map(o => (
                      <li key={o.id}>
                        <button type="button" onClick={() => onOtvori(o.id)} className="text-sm text-left hover:underline" style={{ color: '#92400E' }}>
                          {datumVrijeme(o.created_at)} · {o.posao || '—'} · {o.status}{o.ime !== p.ime ? ` · kao „${o.ime}”` : ''}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* podaci */}
              <dl className="bg-white rounded-xl p-4 text-sm grid gap-x-3 gap-y-2" style={{ border: '1px solid #E2E8F0', gridTemplateColumns: '140px 1fr' }}>
                {red('Telefon', p.telefon)}
                {red('E-mail', p.email ? <a href={`mailto:${p.email}`} style={{ color: '#2563EB', wordBreak: 'break-all' }}>{p.email}</a> : null)}
                {red('Državljanstvo', p.drzavljanstvo ? <span className="inline-flex items-center gap-2"><Zastava drzava={p.drzavljanstvo} sirina={20} />{p.drzavljanstvo}</span> : null)}
                {red('Zemlja boravka', p.zemlja ? <span className="inline-flex items-center gap-2"><Zastava drzava={p.zemlja} sirina={20} />{p.zemlja}</span> : null)}
                {red('Posao', p.posao)}
                {red('Iskustvo', p.iskustvo)}
                {red('Važeća putovnica', p.putovnica)}
                {red('Sada u Hrvatskoj', p.u_hrvatskoj)}
                {red('Poslano', `${datumVrijeme(p.created_at)} · obrazac ${(p.jezik || 'hr').toUpperCase()}`)}
              </dl>

              {/* napomena */}
              <div className="bg-white rounded-xl p-4" style={{ border: '1px solid #E2E8F0' }}>
                <label htmlFor="kv-nap" className="text-xs font-semibold" style={{ color: '#64748B' }}>Napomena</label>
                <textarea id="kv-nap" rows={3} value={napomena} onChange={e => setNapomena(e.target.value)}
                  placeholder="Npr. razgovarali 3.12., zna engleski, dostupan od siječnja"
                  className="w-full mt-1 px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#E2E8F0' }} />
                <button type="button" disabled={!!spremam || napomena === (p.napomena || '')} onClick={() => spremi({ napomena }, 'nap')}
                  className="btn-primary mt-2 px-4 py-2 rounded-lg text-sm font-medium text-white"
                  style={{ background: '#2563EB', opacity: napomena === (p.napomena || '') ? 0.5 : 1 }}>
                  {spremam === 'nap' ? 'Spremam...' : 'Spremi napomenu'}
                </button>
              </div>

              {/* zivotopis */}
              <div className="bg-white rounded-xl p-4" style={{ border: '1px solid #E2E8F0' }}>
                <div className="flex items-center gap-3 flex-wrap">
                  <p className="text-xs font-semibold" style={{ color: '#64748B' }}>Životopis</p>
                  {p.cv_putanja ? (<>
                    <span className="text-sm truncate" style={{ color: '#1E293B', maxWidth: 260 }}>{p.cv_naziv}</span>
                    <a href={cvUrl} target="_blank" rel="noopener" className="text-sm font-medium" style={{ color: '#2563EB' }}>Otvori u novoj kartici</a>
                    <a href={`${cvUrl}?preuzmi=1`} className="text-sm" style={{ color: '#64748B' }}>Preuzmi</a>
                    {moze && <button type="button" onClick={() => setPregled(!pregled)} className="text-sm ml-auto" style={{ color: '#64748B' }}>{pregled ? 'Sakrij pregled' : 'Prikaži pregled'}</button>}
                  </>) : <span className="text-sm" style={{ color: '#94A3B8' }}>nije priložen</span>}
                </div>
                {p.cv_putanja && moze && pregled && (
                  <iframe key={p.id} src={cvUrl} title={`Životopis: ${p.ime}`} className="w-full mt-3 rounded-lg"
                    style={{ height: '70vh', border: '1px solid #E2E8F0', background: '#F1F5F9' }} />
                )}
                {p.cv_putanja && !moze && (
                  <p className="text-xs mt-2" style={{ color: '#94A3B8' }}>Ovu vrstu datoteke (stari Word .doc) nije moguće prikazati ovdje; preuzmite je.</p>
                )}
              </div>

              <button type="button" onClick={obrisi} disabled={!!spremam} className="btn-danger self-start text-sm px-3 py-2 rounded-lg"
                style={{ color: '#DC2626', background: 'white', border: '1px solid #FECACA' }}>
                {spremam === 'brisanje' ? 'Brišem...' : 'Obriši prijavu'}
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
