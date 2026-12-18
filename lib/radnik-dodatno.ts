// Dodatni osobni podaci radnika za obrasce (Obrazac 2a i dalje).
// Stupci se dodaju skriptom scripts/supabase-migracija-radnik-2a.sql.

export const NOVA_POLJA_RADNIKA = ['spol', 'ime_majke', 'bivse_prezime', 'bracno_stanje'] as const

export const SPOL_OPCIJE = [
  { value: 'M', label: 'Muško' },
  { value: 'Ž', label: 'Žensko' },
]

export const BRACNO_STANJE_OPCIJE = [
  { value: 'neozenjen', label: 'Neoženjen / neudana' },
  { value: 'ozenjen', label: 'Oženjen / udana' },
  { value: 'izvanbracna', label: 'Izvanbračna zajednica' },
  { value: 'udovac', label: 'Udovac / udovica' },
  { value: 'razveden', label: 'Rastavljen / rastavljena' },
  { value: 'zivotno_partnerstvo', label: 'Životno partnerstvo' },
  { value: 'neformalno_partnerstvo', label: 'Neformalno životno partnerstvo' },
  { value: 'ostalo', label: 'Ostalo' },
]

/** Spol iz putovnice (M / F / Ž / Male / Female) → 'M' | 'Ž' */
export function normalizirajSpol(v: unknown): 'M' | 'Ž' | null {
  if (typeof v !== 'string') return null
  const s = v.trim().toUpperCase()
  if (s === 'M' || s === 'MALE' || s === 'MUŠKO') return 'M'
  if (s === 'F' || s === 'Ž' || s === 'FEMALE' || s === 'ŽENSKO' || s === 'Z') return 'Ž'
  return null
}

/** Polja za bazu: samo ona koja su poslana (da stari pozivi ne brišu podatke). */
export function dodatnaPolja(body: Record<string, unknown>) {
  const out: Record<string, string | null> = {}
  for (const k of NOVA_POLJA_RADNIKA) {
    if (k in body) out[k] = typeof body[k] === 'string' && (body[k] as string).trim() ? (body[k] as string).trim() : null
  }
  return out
}

/** Je li greška zato što stupci još nisu dodani u bazu (SQL nije pokrenut) */
export function nedostajuStupci(poruka: string | undefined) {
  return !!poruka && NOVA_POLJA_RADNIKA.some(k => poruka.includes(k))
}
