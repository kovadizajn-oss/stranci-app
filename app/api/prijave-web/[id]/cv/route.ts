import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireSession } from '@/lib/session'
import { docxUHtml } from '@/lib/docx-html'

// Otvara zivotopis iz privatnog spremnika.
// PDF i slike: kratkotrajni link (10 min) koji otvara preglednik.
// Word .docx: pretvara se u stranicu za pregled ovdje u aplikaciji (bez vanjskih servisa).
// ?preuzmi=1 skida izvornu datoteku.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireSession()
  if (unauth) return unauth
  const { id } = await params
  const preuzmi = new URL(request.url).searchParams.get('preuzmi') === '1'
  const supabase = createAdminClient()
  const { data } = await supabase.from('web_prijave').select('ime, cv_putanja, cv_naziv').eq('id', id).single()
  if (!data?.cv_putanja) return NextResponse.json({ error: 'Prijava nema životopis.' }, { status: 404 })

  if (!preuzmi && /\.docx$/i.test(data.cv_naziv || data.cv_putanja)) {
    const { data: blob } = await supabase.storage.from('prijave-cv').download(data.cv_putanja)
    if (blob) {
      const html = docxUHtml(Buffer.from(await blob.arrayBuffer()), `Životopis: ${data.ime}`, `/api/prijave-web/${id}/cv?preuzmi=1`)
      if (html) {
        return new NextResponse(html, {
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
        })
      }
    }
    // ne da se procitati: ponudi preuzimanje
  }

  const { data: link, error } = await supabase.storage.from('prijave-cv')
    .createSignedUrl(data.cv_putanja, 600, preuzmi || /\.doc$/i.test(data.cv_naziv || '') ? { download: data.cv_naziv || true } : undefined)
  if (error || !link) return NextResponse.json({ error: 'Link nije moguće napraviti.' }, { status: 500 })
  return NextResponse.redirect(link.signedUrl)
}
