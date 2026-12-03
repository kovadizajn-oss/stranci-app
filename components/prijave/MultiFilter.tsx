'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

export type MultiOpcija = { v: string; n?: number; ikona?: ReactNode }

function fold(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
}

function useZatvaranje(open: boolean, setOpen: (b: boolean) => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open, setOpen])
  return ref
}

function Gumb({ open, aktivno, onClick, children }: { open: boolean; aktivno: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-haspopup="true" aria-expanded={open}
      className="w-full md:w-auto flex items-center justify-between gap-2 px-3 rounded-lg border text-sm bg-white"
      style={{
        height: 38, minWidth: 130,
        borderColor: open || aktivno ? '#2563EB' : '#D1D5DB',
        boxShadow: open ? '0 0 0 3px rgba(37,99,235,0.15)' : 'none',
        transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
      }}>
      <span className="flex items-center gap-1.5 min-w-0 whitespace-nowrap" style={{ color: '#64748B' }}>{children}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth={2.2}
        style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease', flexShrink: 0 }}>
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
  )
}

const popover = { top: '100%', background: 'white', border: '1px solid #E2E8F0', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }

/** Filter s više odabira (npr. nekoliko poslova ili država odjednom), s pretragom. */
export function MultiFilter({ label, opcije, value, onChange, pretraga = false }: {
  label: string; opcije: MultiOpcija[]; value: string[]; onChange: (v: string[]) => void; pretraga?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const ref = useZatvaranje(open, setOpen)
  const odabrano = new Set(value)
  const f = fold(q.trim())
  const vidljive = f ? opcije.filter(o => fold(o.v).includes(f)) : opcije
  // odabrane uvijek pri vrhu
  const poredane = [...vidljive.filter(o => odabrano.has(o.v)), ...vidljive.filter(o => !odabrano.has(o.v))]

  function prebaci(v: string) {
    onChange(odabrano.has(v) ? value.filter(x => x !== v) : [...value, v])
  }

  return (
    <div ref={ref} className="relative w-full md:w-auto">
      <Gumb open={open} aktivno={value.length > 0} onClick={() => { setOpen(!open); setQ('') }}>
        {label}:
        <span style={{ color: value.length ? '#1D4ED8' : '#334155', fontWeight: value.length ? 600 : 400 }}>
          {value.length === 0 ? 'sve' : value.length === 1 ? value[0] : `${value.length} odabrano`}
        </span>
      </Gumb>
      {open && (
        <div className="absolute left-0 mt-1 z-50" style={{ ...popover, width: 280 }}>
          {(pretraga || opcije.length > 8) && (
            <div style={{ padding: 8, borderBottom: '1px solid #F1F5F9' }}>
              <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Traži..."
                className="w-full px-3 rounded-lg border text-sm" style={{ height: 34, borderColor: '#E2E8F0' }} />
            </div>
          )}
          <div style={{ maxHeight: 300, overflowY: 'auto', padding: 4 }}>
            {poredane.length === 0 && <p className="text-sm" style={{ padding: '10px 12px', color: '#94A3B8' }}>Nema rezultata</p>}
            {poredane.map(o => (
              <label key={o.v} className="flex items-center gap-2.5 text-sm cursor-pointer"
                style={{ padding: '7px 10px', borderRadius: 8, color: '#334155', background: odabrano.has(o.v) ? '#F8FAFC' : undefined }}
                onMouseEnter={e => (e.currentTarget.style.background = '#F1F5F9')}
                onMouseLeave={e => (e.currentTarget.style.background = odabrano.has(o.v) ? '#F8FAFC' : '')}>
                <input type="checkbox" checked={odabrano.has(o.v)} onChange={() => prebaci(o.v)} className="cursor-pointer" />
                {o.ikona}
                <span className="flex-1 truncate" style={{ fontWeight: odabrano.has(o.v) ? 600 : 400 }}>{o.v}</span>
                {o.n !== undefined && <span className="text-xs" style={{ color: '#94A3B8' }}>{o.n}</span>}
              </label>
            ))}
          </div>
          {value.length > 0 && (
            <div style={{ padding: 8, borderTop: '1px solid #F1F5F9' }}>
              <button type="button" onClick={() => onChange([])} className="text-xs" style={{ color: '#2563EB' }}>Poništi odabir</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function danISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function prijeDana(n: number) { const d = new Date(); d.setDate(d.getDate() - n); return danISO(d) }
function hrDatum(s: string) { const [y, m, d] = s.split('-'); return `${Number(d)}.${Number(m)}.${y}.` }

/** Filter po datumu prijave (od - do), s brzim izborom. */
export function DatumFilter({ od, do: doD, onChange }: { od: string; do: string; onChange: (od: string, doD: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useZatvaranje(open, setOpen)
  const aktivno = !!(od || doD)
  const danas = danISO(new Date())
  const opis = !aktivno ? 'sve' : od && doD ? (od === doD ? hrDatum(od) : `${hrDatum(od)} – ${hrDatum(doD)}`) : od ? `od ${hrDatum(od)}` : `do ${hrDatum(doD)}`
  const brzi: [string, string, string][] = [
    ['Danas', danas, danas], ['Jučer', prijeDana(1), prijeDana(1)],
    ['Zadnjih 7 dana', prijeDana(6), danas], ['Zadnjih 30 dana', prijeDana(29), danas],
  ]
  const polje = { height: 34, borderColor: '#E2E8F0' }
  return (
    <div ref={ref} className="relative w-full md:w-auto">
      <Gumb open={open} aktivno={aktivno} onClick={() => setOpen(!open)}>
        Datum:
        <span style={{ color: aktivno ? '#1D4ED8' : '#334155', fontWeight: aktivno ? 600 : 400 }}>{opis}</span>
      </Gumb>
      {open && (
        <div className="absolute left-0 mt-1 z-50" style={{ ...popover, width: 260, padding: 12 }}>
          <div className="flex flex-col gap-1" style={{ marginBottom: 10 }}>
            {brzi.map(([t, a, b]) => (
              <button key={t} type="button" onClick={() => { onChange(a, b); setOpen(false) }}
                className="text-left text-sm" style={{ padding: '6px 8px', borderRadius: 8, color: '#334155', background: od === a && doD === b ? '#EFF6FF' : undefined }}>
                {t}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 text-xs" style={{ color: '#64748B', borderTop: '1px solid #F1F5F9', paddingTop: 10 }}>
            <label className="flex items-center gap-2"><span style={{ width: 24 }}>Od</span>
              <input type="date" value={od} max={doD || undefined} onChange={e => onChange(e.target.value, doD)}
                className="flex-1 min-w-0 px-2 rounded-lg border text-sm" style={polje} /></label>
            <label className="flex items-center gap-2"><span style={{ width: 24 }}>Do</span>
              <input type="date" value={doD} min={od || undefined} onChange={e => onChange(od, e.target.value)}
                className="flex-1 min-w-0 px-2 rounded-lg border text-sm" style={polje} /></label>
          </div>
          {aktivno && (
            <button type="button" onClick={() => { onChange('', ''); setOpen(false) }} className="text-xs" style={{ color: '#2563EB', marginTop: 10 }}>Poništi datum</button>
          )}
        </div>
      )}
    </div>
  )
}
