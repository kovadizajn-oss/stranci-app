'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import FilterDropdown from '@/components/FilterDropdown'
import { DatumFilter, MultiFilter } from '@/components/prijave/MultiFilter'
import Ladica from '@/components/prijave/Ladica'
import Zastava from '@/components/prijave/Zastava'
import {
  ISKUSTVA, POSLOVI, PRAZNI_FILTERI, STATUSI_PRIJAVE, STATUS_BOJE, SORTIRANJE,
  brojAktivnihFiltera, filteriIzParams, filteriUParams,
  type Filteri, type OdgovorPopisa, type Pogled, type Sort, type WebPrijava,
} from '@/lib/prijave-web'

const TABOVI: [string, string][] = [
  ['Nova', 'Nove'], ['Kontaktirana', 'Kontaktirane'], ['U postupku', 'U postupku'],
  ['Zaposlena', 'Zaposlene'], ['Odbijena', 'Odbijene'], ['', 'Sve'],
]
const DA_NE = [{ value: 'da', label: 'Da' }, { value: 'ne', label: 'Ne' }]
const KRATKO_ISKUSTVO: Record<string, string> = { 'Manje od 1 godine': '< 1 god.', '1–2 godine': '1–2 god.', '3–5 godina': '3–5 god.', 'Više od 5 godina': '5+ god.' }

function kratkiDatum(s: string) {
  const d = new Date(s)
  const danas = new Date(); danas.setHours(0, 0, 0, 0)
  const dan = new Date(d); dan.setHours(0, 0, 0, 0)
  const razlika = Math.round((danas.getTime() - dan.getTime()) / 86400000)
  const vr = d.toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' })
  if (razlika === 0) return `danas ${vr}`
  if (razlika === 1) return `jučer ${vr}`
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear() !== danas.getFullYear() ? ` ${d.getFullYear()}.` : ''} ${vr}`
}

function Pill({ s }: { s: string }) {
  const b = STATUS_BOJE[s] || STATUS_BOJE['Nova']
  return <span className="text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap" style={{ color: b.color, background: b.bg }}>{s}</span>
}

const th = 'text-left px-3 py-3 text-xs font-semibold whitespace-nowrap'
const kartica = { boxShadow: '0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)', border: '1px solid rgba(0,0,0,0.05)' }

export default function PrijavePage() {
  const [spreman, setSpreman] = useState(false)
  const [f, setF] = useState<Filteri>(PRAZNI_FILTERI)
  const [trazi, setTrazi] = useState('')
  const [sort, setSort] = useState<Sort>('created_at')
  const [uzlazno, setUzlazno] = useState(false)
  const [str, setStr] = useState(1)
  const [vel, setVel] = useState(50)
  const [podaci, setPodaci] = useState<OdgovorPopisa | null>(null)
  const [ucitavanje, setUcitavanje] = useState(true)
  const [greska, setGreska] = useState('')
  const [osvjezi, setOsvjezi] = useState(0)
  const [odabrani, setOdabrani] = useState<Set<string>>(new Set())
  const [otvoren, setOtvoren] = useState<string | null>(null)
  const [otvoriNakon, setOtvoriNakon] = useState<'prvi' | 'zadnji' | null>(null)
  const [pogledi, setPogledi] = useState<Pogled[]>([])
  const [pogledOtvoren, setPogledOtvoren] = useState(false)
  const [skupnoMeni, setSkupnoMeni] = useState<'' | 'status' | 'dodijeli'>('')
  const [skupnoIme, setSkupnoIme] = useState('')
  const [radim, setRadim] = useState(false)
  const [filtriMob, setFiltriMob] = useState(false)
  const pogledRef = useRef<HTMLDivElement>(null)

  // stanje iz adrese (da osvježavanje stranice i povratak zadrže filtre)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const pocetni = filteriIzParams(p)
    setF(pocetni); setTrazi(pocetni.q)
    const s = p.get('sort') as Sort
    if (SORTIRANJE.includes(s)) setSort(s)
    setUzlazno(p.get('smjer') === 'asc')
    setStr(Math.max(parseInt(p.get('str') || '1', 10) || 1, 1))
    const v = parseInt(p.get('vel') || '50', 10)
    if ([25, 50, 100].includes(v)) setVel(v)
    setSpreman(true)
    fetch('/api/prijave-web/pogledi').then(r => r.ok ? r.json() : []).then(d => setPogledi(Array.isArray(d) ? d : [])).catch(() => {})
  }, [])

  function postavi(promjena: Partial<Filteri>) {
    setF(prev => ({ ...prev, ...promjena }))
    setStr(1)
    setOdabrani(new Set())
  }

  // pretraga s malom odgodom
  useEffect(() => {
    if (!spreman || trazi === f.q) return
    const t = setTimeout(() => postavi({ q: trazi }), 300)
    return () => clearTimeout(t)
  }, [trazi, f.q, spreman])

  const params = useMemo(() => {
    const p = filteriUParams(f)
    if (sort !== 'created_at') p.set('sort', sort)
    if (uzlazno) p.set('smjer', 'asc')
    if (str > 1) p.set('str', String(str))
    if (vel !== 50) p.set('vel', String(vel))
    return p.toString()
  }, [f, sort, uzlazno, str, vel])

  useEffect(() => {
    if (!spreman) return
    window.history.replaceState(null, '', `?${params}`)
    const ac = new AbortController()
    setUcitavanje(true)
    fetch(`/api/prijave-web?${params}`, { signal: ac.signal })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then((d: OdgovorPopisa) => {
        setPodaci(d); setGreska(''); setUcitavanje(false)
        if (otvoriNakon && d.redovi.length) setOtvoren(otvoriNakon === 'prvi' ? d.redovi[0].id : d.redovi[d.redovi.length - 1].id)
        setOtvoriNakon(null)
      })
      .catch(e => { if (e?.name !== 'AbortError') { setGreska('Prijave nije moguće učitati.'); setUcitavanje(false) } })
    return () => ac.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, spreman, osvjezi])

  useEffect(() => {
    if (!pogledOtvoren) return
    const onDown = (e: MouseEvent) => { if (!pogledRef.current?.contains(e.target as Node)) setPogledOtvoren(false) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [pogledOtvoren])

  const redovi = podaci?.redovi || []
  const ukupno = podaci?.ukupno || 0
  const stranica = Math.max(1, Math.ceil(ukupno / vel))
  const aktivni = brojAktivnihFiltera(f)
  const imena = (podaci?.opcije.dodijeljeni || []).map(o => o.v)

  function sortiraj(s: Sort) {
    if (sort === s) setUzlazno(!uzlazno)
    else { setSort(s); setUzlazno(s === 'ime' || s === 'drzavljanstvo' || s === 'posao' || s === 'dodijeljeno') }
    setStr(1)
  }

  function azurirajRed(nova: WebPrijava) {
    setPodaci(prev => {
      if (!prev) return prev
      const stara = prev.redovi.find(r => r.id === nova.id)
      const brojevi = { ...prev.brojevi }
      if (stara && stara.status !== nova.status) {
        brojevi[stara.status] = Math.max(0, (brojevi[stara.status] || 0) - 1)
        brojevi[nova.status] = (brojevi[nova.status] || 0) + 1
      }
      return { ...prev, brojevi, redovi: prev.redovi.map(r => r.id === nova.id ? nova : r) }
    })
  }

  function makniRed(id: string) {
    const idx = redovi.findIndex(r => r.id === id)
    const sljedeci = redovi[idx + 1]?.id || redovi[idx - 1]?.id || null
    setPodaci(prev => {
      if (!prev) return prev
      const r = prev.redovi.find(x => x.id === id)
      const brojevi = { ...prev.brojevi }
      if (r) { brojevi[r.status] = Math.max(0, (brojevi[r.status] || 0) - 1); brojevi['sve'] = Math.max(0, (brojevi['sve'] || 0) - 1) }
      return { ...prev, brojevi, ukupno: Math.max(0, prev.ukupno - 1), redovi: prev.redovi.filter(x => x.id !== id) }
    })
    setOtvoren(sljedeci)
  }

  const idx = otvoren ? redovi.findIndex(r => r.id === otvoren) : -1
  const naPrethodnu = idx > 0 ? () => setOtvoren(redovi[idx - 1].id)
    : idx === 0 && str > 1 ? () => { setOtvoriNakon('zadnji'); setStr(str - 1) } : null
  const naSljedecu = idx >= 0 && idx < redovi.length - 1 ? () => setOtvoren(redovi[idx + 1].id)
    : idx === redovi.length - 1 && str < stranica ? () => { setOtvoriNakon('prvi'); setStr(str + 1) } : null

  async function skupno(akcija: 'status' | 'dodijeli' | 'obrisi', vrijednost?: string) {
    const ids = [...odabrani]
    if (!ids.length) return
    if (akcija === 'obrisi' && !confirm(`Trajno obrisati ${ids.length} ${ids.length === 1 ? 'prijavu' : 'prijava'} zajedno sa životopisima?\nOvo se ne može vratiti.`)) return
    setRadim(true)
    const res = await fetch('/api/prijave-web/skupno', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, akcija, vrijednost }) })
    setRadim(false); setSkupnoMeni(''); setSkupnoIme('')
    if (!res.ok) { alert('Radnja nije uspjela.'); return }
    setOdabrani(new Set()); setOsvjezi(x => x + 1)
  }

  async function spremiPogled() {
    const naziv = prompt('Naziv pogleda (npr. „Viličaristi u Hrvatskoj s putovnicom”):')
    if (!naziv?.trim()) return
    const res = await fetch('/api/prijave-web/pogledi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ naziv, filteri: f }) })
    if (!res.ok) { alert('Pogled nije spremljen.'); return }
    const novi = await res.json()
    setPogledi(p => [...p, novi].sort((a, b) => a.naziv.localeCompare(b.naziv, 'hr')))
  }
  async function obrisiPogled(p: Pogled) {
    if (!confirm(`Obrisati pogled „${p.naziv}”?`)) return
    const res = await fetch(`/api/prijave-web/pogledi?id=${p.id}`, { method: 'DELETE' })
    if (res.ok) setPogledi(l => l.filter(x => x.id !== p.id))
  }
  function primijeniPogled(p: Pogled) {
    setF(p.filteri); setTrazi(p.filteri.q); setStr(1); setOdabrani(new Set()); setPogledOtvoren(false)
  }
  function ocisti() {
    postavi({ ...PRAZNI_FILTERI, status: f.status }); setTrazi('')
  }

  const posloviOpcije = useMemo(() => {
    const n = new Map((podaci?.opcije.poslovi || []).map(o => [o.v, o.n]))
    const sve = [...POSLOVI, ...[...n.keys()].filter(k => !POSLOVI.includes(k))]
    return sve.map(v => ({ v, n: n.get(v) || 0 }))
  }, [podaci?.opcije.poslovi])
  const drzaveOpcije = useMemo(() => {
    const l = (podaci?.opcije.drzave || []).map(o => ({ v: o.v, n: o.n, ikona: <Zastava drzava={o.v} sirina={16} /> }))
    for (const v of f.drz) if (!l.some(o => o.v === v)) l.push({ v, n: 0, ikona: <Zastava drzava={v} sirina={16} /> })
    return l
  }, [podaci?.opcije.drzave, f.drz])

  const sviOznaceni = redovi.length > 0 && redovi.every(r => odabrani.has(r.id))
  const izvozHref = odabrani.size ? `/api/prijave-web/izvoz?ids=${[...odabrani].join(',')}` : `/api/prijave-web/izvoz?${params}`

  const Naslov = ({ s, children, className = '' }: { s?: Sort; children: ReactNode; className?: string }) => (
    <th className={`${th} ${className}`} style={{ color: '#64748B' }} aria-sort={s && sort === s ? (uzlazno ? 'ascending' : 'descending') : undefined}>
      {s ? (
        <button type="button" onClick={() => sortiraj(s)} className="inline-flex items-center gap-1" style={{ color: sort === s ? '#1E293B' : '#64748B' }}>
          {children}<span style={{ fontSize: 10, opacity: sort === s ? 1 : 0.35 }}>{sort === s ? (uzlazno ? '▲' : '▼') : '▼'}</span>
        </button>
      ) : children}
    </th>
  )

  return (
    <div className="p-4 md:p-8" style={{ maxWidth: 1720, paddingBottom: odabrani.size ? 96 : undefined }}>
      <div className="flex flex-wrap items-start gap-2 mb-5">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold" style={{ color: '#0F172A', letterSpacing: '-0.3px' }}>Prijave s weba</h1>
          <p className="text-sm mt-1" style={{ color: '#64748B' }}>
            Radnici koji su se prijavili preko obrasca na kvantus.com. Prijave starije od 12 mjeseci brišu se automatski.
          </p>
        </div>
      <div ref={pogledRef} className="relative">
        <button type="button" onClick={() => setPogledOtvoren(!pogledOtvoren)} className="px-4 rounded-lg border text-sm font-medium bg-white whitespace-nowrap"
          style={{ height: 38, borderColor: pogledOtvoren ? '#2563EB' : '#D1D5DB', color: '#334155' }}>
          ★ Spremljeni pogledi {pogledi.length ? `(${pogledi.length})` : ''}
        </button>
        {pogledOtvoren && (
          <div className="absolute right-0 mt-1 z-50" style={{ width: 300, background: 'white', border: '1px solid #E2E8F0', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', padding: 6 }}>
            {pogledi.length === 0 && <p className="text-sm px-3 py-2" style={{ color: '#94A3B8' }}>Još nema spremljenih pogleda.</p>}
            {pogledi.map(p => (
              <div key={p.id} className="flex items-center gap-1">
                <button type="button" onClick={() => primijeniPogled(p)} className="flex-1 text-left text-sm px-3 py-2 rounded-lg truncate" style={{ color: '#1E293B' }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#F1F5F9')} onMouseLeave={e => (e.currentTarget.style.background = '')}>{p.naziv}</button>
                <button type="button" onClick={() => obrisiPogled(p)} aria-label={`Obriši pogled ${p.naziv}`} className="text-xs px-2 py-2" style={{ color: '#94A3B8' }}>✕</button>
              </div>
            ))}
            <div style={{ borderTop: '1px solid #F1F5F9', marginTop: 4, paddingTop: 4 }}>
              <button type="button" onClick={spremiPogled} className="w-full text-left text-sm px-3 py-2 rounded-lg" style={{ color: '#2563EB' }}>
                + Spremi trenutne filtre kao pogled
              </button>
            </div>
          </div>
        )}
      </div>
        <a href={izvozHref} className="btn-secondary px-4 py-2 rounded-lg text-sm font-medium border bg-white whitespace-nowrap" style={{ borderColor: '#E2E8F0', color: '#334155' }}>
          ⤓ Izvoz u Excel {odabrani.size ? `(${odabrani.size} označenih)` : `(${ukupno})`}
        </a>
      </div>

      {/* statusi */}
      <div className="flex gap-1 overflow-x-auto mb-4" style={{ overflowY: 'hidden', boxShadow: 'inset 0 -1px 0 #E2E8F0' }} role="tablist">
        {TABOVI.map(([v, naziv]) => {
          const akt = f.status === v
          const n = podaci?.brojevi[v || 'sve']
          return (
            <button key={naziv} type="button" role="tab" aria-selected={akt} onClick={() => postavi({ status: v })}
              className="px-4 py-2.5 text-sm whitespace-nowrap flex items-center gap-2"
              style={{ color: akt ? '#1D4ED8' : '#475569', fontWeight: akt ? 600 : 500, borderBottom: `2px solid ${akt ? '#2563EB' : 'transparent'}` }}>
              {naziv}
              {n !== undefined && (
                <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: akt ? '#DBEAFE' : '#F1F5F9', color: akt ? '#1D4ED8' : '#64748B', fontWeight: 600 }}>{n}</span>
              )}
            </button>
          )
        })}
      </div>

      {/* filtri */}
      <div className="flex gap-2 mb-2 md:hidden">
        <input type="search" placeholder="Traži ime, telefon, e-mail..." value={trazi} onChange={e => setTrazi(e.target.value)}
          className="flex-1 min-w-0 px-3 rounded-lg border text-sm bg-white" style={{ borderColor: '#D1D5DB', height: 38 }} />
        <button type="button" onClick={() => setFiltriMob(!filtriMob)} className="px-3 rounded-lg border text-sm bg-white whitespace-nowrap"
          style={{ height: 38, borderColor: aktivni || filtriMob ? '#2563EB' : '#D1D5DB', color: aktivni ? '#1D4ED8' : '#334155', fontWeight: aktivni ? 600 : 400 }}>
          Filtri{aktivni ? ` (${aktivni})` : ''} {filtriMob ? '▴' : '▾'}
        </button>
      </div>
      <div className={`${filtriMob ? 'flex' : 'hidden'} md:flex flex-col md:flex-row md:flex-wrap md:items-center gap-2 mb-4`}>
        <input type="search" placeholder="Traži ime, telefon, e-mail..." title="Traži po imenu, telefonu, e-mailu ili napomeni" value={trazi} onChange={e => setTrazi(e.target.value)}
          className="hidden md:block px-3 rounded-lg border text-sm bg-white" style={{ borderColor: '#D1D5DB', width: 220, height: 38 }} />
        <MultiFilter label="Posao" opcije={posloviOpcije} value={f.posao} onChange={v => postavi({ posao: v })} />
        <MultiFilter label="Državljanstvo" opcije={drzaveOpcije} value={f.drz} onChange={v => postavi({ drz: v })} pretraga />
        <MultiFilter label="Iskustvo" opcije={ISKUSTVA.map(v => ({ v }))} value={f.isk} onChange={v => postavi({ isk: v })} />
        <FilterDropdown label="U Hrvatskoj" value={f.hr} onChange={v => postavi({ hr: v as Filteri['hr'] })} options={DA_NE} />
        <FilterDropdown label="Putovnica" value={f.put} onChange={v => postavi({ put: v as Filteri['put'] })} options={DA_NE} />
        <FilterDropdown label="Životopis" value={f.cv} onChange={v => postavi({ cv: v as Filteri['cv'] })} options={[{ value: 'da', label: 'Ima' }, { value: 'ne', label: 'Nema' }]} />
        <FilterDropdown label="Dodijeljeno" value={f.dod} onChange={v => postavi({ dod: v })} allLabel="svi"
          options={[{ value: '-', label: 'Nitko' }, ...imena.map(v => ({ value: v }))]} />
        <DatumFilter od={f.od} do={f.do} onChange={(od, doD) => postavi({ od, do: doD })} />
        {aktivni > 0 && (
          <button type="button" onClick={ocisti} className="text-xs px-2.5 py-1.5 rounded-lg whitespace-nowrap"
            style={{ background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE' }}>Očisti filtere ✕</button>
        )}
      </div>

      {/* tablica */}
      <div className="bg-white rounded-2xl overflow-hidden" style={kartica}>
        <div className="overflow-x-auto">
          <table className="w-full" style={{ minWidth: 1080, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #F1F5F9' }}>
                <th className="pl-4 pr-1 py-3" style={{ width: 36 }}>
                  <input type="checkbox" aria-label="Označi sve na stranici" className="cursor-pointer" checked={sviOznaceni}
                    onChange={e => setOdabrani(e.target.checked ? new Set(redovi.map(r => r.id)) : new Set())} />
                </th>
                <Naslov s="ime">Ime i prezime</Naslov>
                <Naslov s="drzavljanstvo">Državljanstvo</Naslov>
                <Naslov s="posao">Posao</Naslov>
                <Naslov s="iskustvo_red">Iskustvo</Naslov>
                <Naslov>U HR</Naslov>
                <Naslov>Putovnica</Naslov>
                <Naslov>CV</Naslov>
                <Naslov s="dodijeljeno">Dodijeljeno</Naslov>
                <Naslov s="status">Status</Naslov>
                <Naslov s="created_at">Poslano</Naslov>
              </tr>
            </thead>
            <tbody style={{ opacity: ucitavanje && podaci ? 0.55 : 1, transition: 'opacity 0.15s' }}>
              {!podaci && ucitavanje ? (
                <tr><td colSpan={11} className="text-center py-12 text-sm" style={{ color: '#94A3B8' }}>Učitavanje...</td></tr>
              ) : greska ? (
                <tr><td colSpan={11} className="text-center py-12 text-sm" style={{ color: '#DC2626' }}>{greska}</td></tr>
              ) : redovi.length === 0 ? (
                <tr><td colSpan={11} className="text-center py-12 text-sm" style={{ color: '#94A3B8' }}>
                  {aktivni || f.status ? 'Nema prijava koje odgovaraju odabiru.' : 'Još nema prijava s weba.'}
                </td></tr>
              ) : redovi.map(r => {
                const ozn = odabrani.has(r.id)
                const ponovljeno = r.telefon_norm ? podaci?.ponavljanja[r.telefon_norm] : undefined
                const akt = otvoren === r.id
                return (
                  <tr key={r.id} onClick={() => setOtvoren(r.id)} className="cursor-pointer"
                    style={{ borderBottom: '1px solid #F1F5F9', background: akt ? '#EFF6FF' : ozn ? '#F8FBFF' : undefined }}
                    onMouseEnter={e => { if (!akt && !ozn) e.currentTarget.style.background = '#F8FAFC' }}
                    onMouseLeave={e => { e.currentTarget.style.background = akt ? '#EFF6FF' : ozn ? '#F8FBFF' : '' }}>
                    <td className="pl-4 pr-1 py-2.5" onClick={e => e.stopPropagation()}>
                      <input type="checkbox" aria-label={`Označi ${r.ime}`} className="cursor-pointer" checked={ozn}
                        onChange={() => setOdabrani(s => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n })} />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2" style={{ width: 230 }}>
                        <span className="text-sm truncate" title={r.ime} style={{ color: '#1E293B', fontWeight: r.status === 'Nova' ? 700 : 500 }}>{r.ime}</span>
                        {ponovljeno && (
                          <span className="text-xs px-1.5 py-0.5 rounded-full font-semibold whitespace-nowrap" title="Ista osoba (isti telefon) prijavila se više puta"
                            style={{ background: '#FEF3C7', color: '#92400E' }}>{ponovljeno}× prijava</span>
                        )}
                      </div>
                      <div className="text-xs truncate" style={{ color: '#94A3B8', width: 230 }}>{r.telefon || r.email || ''}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      {r.drzavljanstvo ? (
                        <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap" style={{ color: '#334155' }}>
                          <Zastava drzava={r.drzavljanstvo} sirina={20} />{r.drzavljanstvo}
                        </span>
                      ) : <span style={{ color: '#CBD5E1' }}>—</span>}
                    </td>
                    <td className="px-3 py-2.5 text-sm whitespace-nowrap" style={{ color: '#334155' }}>{r.posao || '—'}</td>
                    <td className="px-3 py-2.5 text-sm whitespace-nowrap" style={{ color: '#334155' }}>{r.iskustvo ? (KRATKO_ISKUSTVO[r.iskustvo] || r.iskustvo) : '—'}</td>
                    <td className="px-3 py-2.5 text-sm">
                      {r.u_hrvatskoj === 'Da'
                        ? <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: '#DCFCE7', color: '#15803D' }}>Da</span>
                        : <span style={{ color: '#94A3B8' }}>{r.u_hrvatskoj || '—'}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-sm" style={{ color: r.putovnica === 'Da' ? '#334155' : '#DC2626' }}>{r.putovnica || '—'}</td>
                    <td className="px-3 py-2.5 text-sm" title={r.cv_naziv || 'Bez životopisa'}>
                      {r.cv_putanja ? <span style={{ color: '#2563EB' }}>📎</span> : <span style={{ color: '#CBD5E1' }}>—</span>}
                    </td>
                    <td className="px-3 py-2.5 text-sm whitespace-nowrap" style={{ color: r.dodijeljeno ? '#334155' : '#CBD5E1' }}>{r.dodijeljeno || '—'}</td>
                    <td className="px-3 py-2.5"><Pill s={r.status} /></td>
                    <td className="px-3 py-2.5 text-sm whitespace-nowrap" style={{ color: '#64748B' }}>{kratkiDatum(r.created_at)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* stranice */}
        {ukupno > 0 && (
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm" style={{ borderTop: '1px solid #F1F5F9', color: '#64748B' }}>
            <span>{(str - 1) * vel + 1}–{Math.min(str * vel, ukupno)} od {ukupno}</span>
            <label className="flex items-center gap-2">
              Po stranici
              <select value={vel} onChange={e => { setVel(Number(e.target.value)); setStr(1); setOdabrani(new Set()) }}
                className="px-2 py-1 rounded-lg border bg-white text-sm" style={{ borderColor: '#E2E8F0' }}>
                {[25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <div className="flex items-center gap-2 ml-auto">
              <button type="button" disabled={str <= 1} onClick={() => { setStr(str - 1); setOdabrani(new Set()) }}
                className="px-3 py-1.5 rounded-lg border bg-white" style={{ borderColor: '#E2E8F0', color: str <= 1 ? '#CBD5E1' : '#334155' }}>‹ Prethodna</button>
              <span>Stranica {str} od {stranica}</span>
              <button type="button" disabled={str >= stranica} onClick={() => { setStr(str + 1); setOdabrani(new Set()) }}
                className="px-3 py-1.5 rounded-lg border bg-white" style={{ borderColor: '#E2E8F0', color: str >= stranica ? '#CBD5E1' : '#334155' }}>Sljedeća ›</button>
            </div>
          </div>
        )}
      </div>

      {/* skupne radnje */}
      {odabrani.size > 0 && (
        <div className="fixed z-30 flex flex-wrap items-center gap-2 px-4 py-3 rounded-2xl"
          style={{ bottom: 20, left: '50%', transform: 'translateX(-50%)', background: '#0F172A', color: 'white', boxShadow: '0 12px 32px rgba(15,23,42,0.35)', maxWidth: 'calc(100vw - 24px)' }}>
          <span className="text-sm font-semibold mr-2">{odabrani.size} označeno</span>
          <div className="relative">
            <button type="button" disabled={radim} onClick={() => setSkupnoMeni(skupnoMeni === 'status' ? '' : 'status')} className="text-sm px-3 py-1.5 rounded-lg" style={{ background: '#1E293B' }}>Promijeni status ▾</button>
            {skupnoMeni === 'status' && (
              <div className="absolute bottom-full mb-2 left-0 py-1" style={{ background: 'white', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', minWidth: 180 }}>
                {STATUSI_PRIJAVE.map(s => (
                  <button key={s} type="button" onClick={() => skupno('status', s)} className="w-full text-left px-3 py-2"><Pill s={s} /></button>
                ))}
              </div>
            )}
          </div>
          <div className="relative">
            <button type="button" disabled={radim} onClick={() => setSkupnoMeni(skupnoMeni === 'dodijeli' ? '' : 'dodijeli')} className="text-sm px-3 py-1.5 rounded-lg" style={{ background: '#1E293B' }}>Dodijeli ▾</button>
            {skupnoMeni === 'dodijeli' && (
              <div className="absolute bottom-full mb-2 left-0 p-3" style={{ background: 'white', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', width: 240 }}>
                <input autoFocus list="kv-skupno-imena" value={skupnoIme} onChange={e => setSkupnoIme(e.target.value)} placeholder="Ime osobe"
                  onKeyDown={e => { if (e.key === 'Enter' && skupnoIme.trim()) skupno('dodijeli', skupnoIme) }}
                  className="w-full px-3 rounded-lg border text-sm" style={{ height: 34, borderColor: '#E2E8F0', color: '#1E293B' }} />
                <datalist id="kv-skupno-imena">{imena.map(i => <option key={i} value={i} />)}</datalist>
                <div className="flex gap-2 mt-2">
                  <button type="button" disabled={!skupnoIme.trim()} onClick={() => skupno('dodijeli', skupnoIme)} className="text-sm px-3 py-1.5 rounded-lg text-white" style={{ background: '#2563EB', opacity: skupnoIme.trim() ? 1 : 0.5 }}>Dodijeli</button>
                  <button type="button" onClick={() => skupno('dodijeli', '')} className="text-sm px-3 py-1.5 rounded-lg" style={{ color: '#64748B' }}>Ukloni dodjelu</button>
                </div>
              </div>
            )}
          </div>
          <a href={izvozHref} className="text-sm px-3 py-1.5 rounded-lg" style={{ background: '#1E293B', color: 'white' }}>⤓ Izvoz u Excel</a>
          <button type="button" disabled={radim} onClick={() => skupno('obrisi')} className="text-sm px-3 py-1.5 rounded-lg" style={{ background: '#7F1D1D' }}>Obriši</button>
          <button type="button" onClick={() => { setOdabrani(new Set()); setSkupnoMeni('') }} className="text-sm px-2 py-1.5" style={{ color: '#94A3B8' }}>Odznači</button>
        </div>
      )}

      {otvoren && (
        <Ladica
          id={otvoren}
          pozicija={idx >= 0 ? String((str - 1) * vel + idx + 1) : '–'}
          ukupno={ukupno}
          imena={imena}
          onZatvori={() => setOtvoren(null)}
          onPrethodna={naPrethodnu}
          onSljedeca={naSljedecu}
          onOtvori={id => setOtvoren(id)}
          onPromjena={azurirajRed}
          onObrisano={makniRed}
        />
      )}
    </div>
  )
}
