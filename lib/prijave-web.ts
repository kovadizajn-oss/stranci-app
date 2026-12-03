export const STATUSI_PRIJAVE = ['Nova', 'Kontaktirana', 'U postupku', 'Zaposlena', 'Odbijena']

export const STATUS_BOJE: Record<string, { color: string; bg: string }> = {
  'Nova':         { color: '#4338CA', bg: '#EEF2FF' },
  'Kontaktirana': { color: '#2563EB', bg: '#EFF6FF' },
  'U postupku':   { color: '#CA8A04', bg: '#FEF9C3' },
  'Zaposlena':    { color: '#16A34A', bg: '#DCFCE7' },
  'Odbijena':     { color: '#DC2626', bg: '#FEE2E2' },
}

export type WebPrijava = {
  id: string
  ime: string
  telefon: string | null
  email: string | null
  drzavljanstvo: string | null
  zemlja: string | null
  posao: string | null
  iskustvo: string | null
  putovnica: string | null
  u_hrvatskoj: string | null
  jezik: string | null
  stranica: string | null
  cv_putanja: string | null
  cv_naziv: string | null
  status: string
  napomena: string | null
  created_at: string
}
