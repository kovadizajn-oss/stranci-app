import { ZASTAVE, zastavaIndeks } from '@/lib/drzave'

/** Zastava države iz slicice /flags.webp (radi i na Windowsima, gdje emoji zastave ne rade). */
export default function Zastava({ drzava, sirina = 20 }: { drzava: string | null | undefined; sirina?: number }) {
  const i = zastavaIndeks(drzava)
  const visina = Math.round(sirina * 0.75)
  if (i === null) {
    return <span aria-hidden="true" style={{ display: 'inline-block', width: sirina, height: visina, borderRadius: 3, background: '#E2E8F0', flexShrink: 0 }} />
  }
  const k = sirina / ZASTAVE.sirina
  return (
    <span aria-hidden="true" style={{
      display: 'inline-block', width: sirina, height: visina, flexShrink: 0,
      backgroundImage: 'url(/flags.webp)', backgroundRepeat: 'no-repeat',
      backgroundSize: `${ZASTAVE.stupci * ZASTAVE.sirina * k}px ${ZASTAVE.redovi * ZASTAVE.visina * k}px`,
      backgroundPosition: `-${(i % ZASTAVE.stupci) * sirina}px -${Math.floor(i / ZASTAVE.stupci) * visina}px`,
    }} />
  )
}
