import { inflateRawSync } from 'zlib'


// Pretvara .docx (Word) u jednostavan HTML za pregled u pregledniku, bez vanjskih servisa.
// Prikazuje tekst, naslove, podebljano/kurziv, popise i tablice; slike se ne prikazuju.

function procitajIzZipa(buf: Buffer, trazeno: string): Buffer | null {
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) return null
  const broj = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  for (let n = 0; n < broj; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) return null
    const metoda = buf.readUInt16LE(p + 10)
    const velicina = buf.readUInt32LE(p + 20)
    const lenIme = buf.readUInt16LE(p + 28)
    const lenExtra = buf.readUInt16LE(p + 30)
    const lenKom = buf.readUInt16LE(p + 32)
    const lokalno = buf.readUInt32LE(p + 42)
    const ime = buf.toString('utf8', p + 46, p + 46 + lenIme)
    if (ime === trazeno) {
      const ln = buf.readUInt16LE(lokalno + 26)
      const le = buf.readUInt16LE(lokalno + 28)
      const start = lokalno + 30 + ln + le
      const podaci = buf.subarray(start, start + velicina)
      if (metoda === 0) return Buffer.from(podaci)
      if (metoda === 8) return inflateRawSync(podaci)
      return null
    }
    p += 46 + lenIme + lenExtra + lenKom
  }
  return null
}

function dekodiraj(s: string) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&')
}
function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
function ukljuceno(rPr: string, tag: string) {
  const m = rPr.match(new RegExp(`<w:${tag}(?:\\s+w:val="([^"]*)")?\\s*/>`))
  return !!m && !(m[1] && /^(0|false|none)$/i.test(m[1]))
}

function odlomak(xml: string): string {
  const stil = (xml.match(/<w:pStyle\s+w:val="([^"]+)"/) || [])[1] || ''
  const popis = /<w:numPr>/.test(xml) || /^(List|Odlomakpopisa|Popis)/i.test(stil)
  let html = ''
  const runovi = xml.match(/<w:r[\s>][\s\S]*?<\/w:r>|<w:hyperlink[\s\S]*?<\/w:hyperlink>/g) || []
  for (const r of runovi) {
    if (r.startsWith('<w:hyperlink')) { html += odlomak(r).replace(/^<p>|<\/p>$/g, ''); continue }
    const rPr = (r.match(/<w:rPr>([\s\S]*?)<\/w:rPr>/) || [])[1] || ''
    let t = ''
    for (const dio of r.match(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>|<w:tab\s*\/>|<w:br\s*\/>|<w:cr\s*\/>/g) || []) {
      if (dio.startsWith('<w:tab')) t += '&emsp;'
      else if (dio.startsWith('<w:br') || dio.startsWith('<w:cr')) t += '<br>'
      else t += esc(dekodiraj(dio.replace(/^<w:t(?:\s[^>]*)?>|<\/w:t>$/g, '')))
    }
    if (!t) continue
    if (ukljuceno(rPr, 'b')) t = `<strong>${t}</strong>`
    if (ukljuceno(rPr, 'i')) t = `<em>${t}</em>`
    if (ukljuceno(rPr, 'u')) t = `<u>${t}</u>`
    html += t
  }
  if (!html.trim()) return '<p class="prazno"></p>'
  if (/^(Title|Naslovdokumenta)$/i.test(stil)) return `<h1>${html}</h1>`
  if (/^(Heading|Naslov)\s*1$/i.test(stil)) return `<h2>${html}</h2>`
  if (/^(Heading|Naslov)\s*[2-9]$/i.test(stil)) return `<h3>${html}</h3>`
  if (popis) return `<p class="popis">• ${html}</p>`
  return `<p>${html}</p>`
}

function tablica(xml: string): string {
  const redovi = xml.match(/<w:tr[\s>][\s\S]*?<\/w:tr>/g) || []
  return '<table>' + redovi.map(tr => '<tr>' + (tr.match(/<w:tc[\s>][\s\S]*?<\/w:tc>/g) || [])
    .map(tc => '<td>' + (tc.match(/<w:p[\s>][\s\S]*?<\/w:p>|<w:p\s*\/>/g) || []).map(odlomak).join('') + '</td>').join('') + '</tr>').join('') + '</table>'
}

export function docxUHtml(buf: Buffer, naslov: string, linkPreuzmi: string): string | null {
  const doc = procitajIzZipa(buf, 'word/document.xml')
  if (!doc) return null
  const xml = doc.toString('utf8')
  const tijelo = (xml.match(/<w:body>([\s\S]*)<\/w:body>/) || [])[1] || ''
  let html = ''
  const re = /<w:tbl>[\s\S]*?<\/w:tbl>|<w:p[\s>][\s\S]*?<\/w:p>|<w:p\s*\/>/g
  let m: RegExpExecArray | null
  while ((m = re.exec(tijelo))) html += m[0].startsWith('<w:tbl') ? tablica(m[0]) : odlomak(m[0])
  const slike = /<w:drawing>|<w:pict>/.test(tijelo)
  return `<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(naslov)}</title><meta name="robots" content="noindex">
<style>body{margin:0;background:#F1F5F9;font:15px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1E293B}
.traka{position:sticky;top:0;display:flex;gap:12px;align-items:center;justify-content:space-between;padding:12px 20px;background:#0F172A;color:#fff;font-size:14px}
.traka a{color:#93C5FD;text-decoration:none;font-weight:600}.list{max-width:820px;margin:24px auto;background:#fff;padding:48px 56px;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
h1{font-size:24px;margin:0 0 12px}h2{font-size:18px;margin:20px 0 8px}h3{font-size:16px;margin:16px 0 6px}p{margin:0 0 6px}p.prazno{min-height:8px}p.popis{padding-left:12px}
table{border-collapse:collapse;width:100%;margin:8px 0 14px}td{border:1px solid #E2E8F0;padding:6px 8px;vertical-align:top}
.napomena{color:#64748B;font-size:13px;margin-top:24px}@media(max-width:600px){.list{padding:24px 20px;margin:0;border-radius:0}}</style></head>
<body><div class="traka"><span>${esc(naslov)}</span><a href="${esc(linkPreuzmi)}">Preuzmi izvornu datoteku</a></div>
<div class="list">${html || '<p>Dokument nema teksta.</p>'}${slike ? '<p class="napomena">Slike iz dokumenta ovdje nisu prikazane. Za izvorni izgled preuzmite datoteku.</p>' : ''}</div></body></html>`
}
