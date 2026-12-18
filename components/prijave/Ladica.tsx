'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { STATUSI_PRIJAVE, STATUS_BOJE, trenutnoU, type WebPrijava } from '@/lib/prijave-web'
import Zastava from './Zastava'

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

/** Desna ploča s detaljima osobe: status, napomena i sve njezine prijave (jedna ispod druge) sa životopisima. */
export default function Ladica({ id, pozicija, ukupno, onZatvori, onPrethodna, onSljedeca, onOtvori, onPromjena, onObrisano, onOsvjezi }: {
  id: string
  pozicija: string                        // npr. "3 / 50"
  ukupno: number
  onZatvori: () => void
  onPrethodna: (() => void) | null
  onSljedeca: (() => void) | null
  onOtvori: (id: string) => void
  onPromjena: (p: WebPrijava) => void
  onObrisano: (id: string) => void
  /** Ponovno učitaj popis (npr. nakon brisanja jedne od više prijava iste osobe) */
  onOsvjezi: () => void
}) {
  const [p, setP] = useState<WebPrijava | null>(null)
  const [ostale, setOstale] = useState<WebPrijava[]>([])
  const [greska, setGreska] = useState('')
  const [napomena, setNapomena] = useState('')
  const [spremam, setSpremam] = useState('')
  const [pregledi, setPregledi] = useState<Record<string, boolean>>({})

  useEffect(() => {
    let ziv = true
    setGreska('')
    fetch(`/api/prijave-web/${id}`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => {
        if (!ziv) return
        setP(d.prijava); setOstale(d.ostale || [])
        setNapomena(d.prijava.napomena || '')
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

  async function spremi(promjena: Partial<Pick<WebPrijava, 'status' | 'napomena'>>, koje: string) {
    if (!p) return
    setSpremam(koje)
    // status vrijedi za osobu: mijenja se na svim njezinim prijavama
    if (promjena.status && ostale.length) {
      const res = await fetch('/api/prijave-web/skupno', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [p.id, ...ostale.map(o => o.id)], akcija: 'status', vrijednost: promjena.status }) })
      setSpremam('')
      if (!res.ok) { alert('Spremanje nije uspjelo.'); return }
      const nova = { ...p, status: promjena.status }
      setP(nova); setOstale(l => l.map(o => ({ ...o, status: promjena.status! }))); onPromjena(nova)
      return
    }
    const res = await fetch(`/api/prijave-web/${p.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(promjena) })
    setSpremam('')
    if (!res.ok) { alert('Spremanje nije uspjelo.'); return }
    const nova = await res.json()
    setP(nova); onPromjena(nova)
  }

  async function obrisi(x: WebPrijava) {
    if (!p) return
    if (!confirm(`Trajno obrisati prijavu: ${x.ime} (${datumVrijeme(x.created_at)})?\nObrisat će se i životopis. Ovo se ne može vratiti.`)) return
    setSpremam('brisanje')
    const res = await fetch(`/api/prijave-web/${x.id}`, { method: 'DELETE' })
    setSpremam('')
    if (!res.ok) { alert('Brisanje nije uspjelo.'); return }
    const preostale = [p, ...ostale].filter(o => o.id !== x.id)
    if (!preostale.length) { onObrisano(x.id); return }
    // osoba ima još prijava: ostani na njoj i osvježi popis
    if (x.id === p.id) onOtvori(preostale[0].id)
    else setOstale(l => l.filter(o => o.id !== x.id))
    onOsvjezi()
  }

  const wa = p?.telefon ? waLink(p.telefon) : null
  // sve prijave osobe, najnovija prva
  const sve = p ? [p, ...ostale].sort((a, b) => b.created_at.localeCompare(a.created_at)) : []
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
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-bold" style={{ color: '#0F172A' }}>{p.ime}</h2>
                  {sve.length > 1 && (
                    <span className="text-xs px-2 py-0.5 rounded-full font-semibold" title="Ista osoba (isti telefon ili e-mail) prijavila se više puta"
                      style={{ background: '#FEF3C7', color: '#92400E' }}>{sve.length}× prijava</span>
                  )}
                </div>
                <p className="text-sm mt-1 flex items-center gap-2 flex-wrap" style={{ color: '#64748B' }}>
                  {p.drzavljanstvo && <><Zastava drzava={p.drzavljanstvo} sirina={20} /><span>{p.drzavljanstvo}</span></>}
                  {trenutnoU(p) && <><span>· trenutno u</span><Zastava drzava={trenutnoU(p)!} sirina={20} /><span>{trenutnoU(p)}</span></>}
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {wa && <a href={wa} target="_blank" rel="noopener" className="px-3 py-2 rounded-lg text-sm font-medium text-white" style={{ background: '#16A34A' }}>WhatsApp</a>}
                  {p.telefon && <a href={`tel:${p.telefon.replace(/[^0-9+]/g, '')}`} className="px-3 py-2 rounded-lg text-sm font-medium border bg-white" style={{ borderColor: '#E2E8F0', color: '#334155' }}>Nazovi {p.telefon}</a>}
                  {p.email && <a href={`mailto:${p.email}`} className="px-3 py-2 rounded-lg text-sm font-medium border bg-white" style={{ borderColor: '#E2E8F0', color: '#334155' }}>E-mail</a>}
                </div>
              </div>

              {/* status */}
              <div className="bg-white rounded-xl p-4" style={{ border: '1px solid #E2E8F0' }}>
                <p className="text-xs font-semibold mb-2" style={{ color: '#64748B' }}>Status{sve.length > 1 ? ` (vrijedi za svih ${sve.length} prijava)` : ''}</p>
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
              </div>

              {/* kontakt */}
              <dl className="bg-white rounded-xl p-4 text-sm grid gap-x-3 gap-y-2" style={{ border: '1px solid #E2E8F0', gridTemplateColumns: '140px 1fr' }}>
                {red('Telefon', p.telefon)}
                {red('E-mail', p.email ? <a href={`mailto:${p.email}`} style={{ color: '#2563EB', wordBreak: 'break-all' }}>{p.email}</a> : null)}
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

              {/* sve prijave osobe */}
              {sve.map((x, n) => {
                const cvUrl = `/api/prijave-web/${x.id}/cv`
                const moze = x.cv_naziv ? PRIKAZ.test(x.cv_naziv) : false
                const pregled = pregledi[x.id] ?? n === 0
                const zemlja = trenutnoU(x)
                return (
                  <section key={x.id} className="bg-white rounded-xl" style={{ border: `1px solid ${sve.length > 1 && x.id === p.id ? '#BFDBFE' : '#E2E8F0'}` }}>
                    <div className="flex items-center gap-2 px-4 py-3 flex-wrap" style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <p className="text-sm font-semibold" style={{ color: '#0F172A' }}>
                        {sve.length > 1 ? `Prijava ${n + 1} od ${sve.length}` : 'Prijava'}
                      </p>
                      <span className="text-xs" style={{ color: '#64748B' }}>{datumVrijeme(x.created_at)} · obrazac {(x.jezik || 'hr').toUpperCase()}</span>
                      {x.ime !== p.ime && <span className="text-xs" style={{ color: '#92400E' }}>kao „{x.ime}”</span>}
                    </div>
                    <dl className="p-4 text-sm grid gap-x-3 gap-y-2" style={{ gridTemplateColumns: '140px 1fr' }}>
                      {red('Posao', x.posao)}
                      {red('Iskustvo', x.iskustvo)}
                      {red('Državljanstvo', x.drzavljanstvo ? <span className="inline-flex items-center gap-2"><Zastava drzava={x.drzavljanstvo} sirina={20} />{x.drzavljanstvo}</span> : null)}
                      {red('Trenutno u', zemlja ? <span className="inline-flex items-center gap-2"><Zastava drzava={zemlja} sirina={20} />{zemlja}</span> : null)}
                      {red('Važeća putovnica', x.putovnica)}
                      {x.telefon !== p.telefon && red('Telefon', x.telefon)}
                      {x.email !== p.email && red('E-mail', x.email)}
                      {x.id !== p.id && x.napomena && red('Napomena', x.napomena)}
                    </dl>
                    <div className="px-4 pb-4">
                      <div className="flex items-center gap-3 flex-wrap">
                        <p className="text-xs font-semibold" style={{ color: '#64748B' }}>Životopis</p>
                        {x.cv_putanja ? (<>
                          <span className="text-sm truncate" style={{ color: '#1E293B', maxWidth: 240 }}>{x.cv_naziv}</span>
                          <a href={cvUrl} target="_blank" rel="noopener" className="text-sm font-medium" style={{ color: '#2563EB' }}>Otvori u novoj kartici</a>
                          <a href={`${cvUrl}?preuzmi=1`} className="text-sm" style={{ color: '#64748B' }}>Preuzmi</a>
                          {moze && <button type="button" onClick={() => setPregledi(v => ({ ...v, [x.id]: !pregled }))} className="text-sm ml-auto" style={{ color: '#64748B' }}>{pregled ? 'Sakrij pregled' : 'Prikaži pregled'}</button>}
                        </>) : <span className="text-sm" style={{ color: '#94A3B8' }}>nije priložen</span>}
                      </div>
                      {x.cv_putanja && moze && pregled && (
                        <iframe src={cvUrl} title={`Životopis: ${x.ime}`} className="w-full mt-3 rounded-lg"
                          style={{ height: '70vh', border: '1px solid #E2E8F0', background: '#F1F5F9' }} />
                      )}
                      {x.cv_putanja && !moze && (
                        <p className="text-xs mt-2" style={{ color: '#94A3B8' }}>Ovu vrstu datoteke (stari Word .doc) nije moguće prikazati ovdje; preuzmite je.</p>
                      )}
                      <button type="button" onClick={() => obrisi(x)} disabled={!!spremam} className="btn-danger mt-3 text-xs px-3 py-1.5 rounded-lg"
                        style={{ color: '#DC2626', background: 'white', border: '1px solid #FECACA' }}>
                        {spremam === 'brisanje' ? 'Brišem...' : sve.length > 1 ? 'Obriši ovu prijavu' : 'Obriši prijavu'}
                      </button>
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
