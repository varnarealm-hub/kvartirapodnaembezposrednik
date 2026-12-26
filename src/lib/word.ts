import type { PaperBlock } from './docs'

/**
 * Истински .docx от същите редове, от които е и листът на екрана. Без библиотека: файлът за Word е zip с няколко
 * XML-а вътре. Един и същ код пълни бутона „Свали в Word“ в браузъра и празните бланки в public/blanki.
 */
export type WordBlock = PaperBlock | { n: string; p: string } | { page: string }
/** `fit`: колко сбит е листът. „tight“ събира договора на две страници, „hand“ оставя място за писане на ръка. */
export type WordDoc = { title: string; blocks: WordBlock[]; fit?: 'tight' | 'hand' }
export const WORD_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACK = 'http://schemas.openxmlformats.org/package/2006'

const run = (t: string, bold = false) => `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${x(t)}</w:t></w:r>`
const par = (inner: string, style = '', extra = '') => `<w:p>${style || extra ? `<w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${extra}</w:pPr>` : ''}${inner}</w:p>`
const LINE = '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((b) => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="777777"/>`).join('') + '</w:tblBorders>'
/** Ширина на листа между полетата, в двадесети от пункта */
const WIDE = 9638

function table(rows: string[][], widths: number[], o: { lines?: boolean; head?: boolean } = {}) {
  const cell = (t: string, i: number, bold: boolean) => `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/></w:tcPr>${par(t ? run(t, bold) : '', 'Kletka')}</w:tc>`
  return `<w:tbl><w:tblPr><w:tblW w:w="${WIDE}" w:type="dxa"/>${o.lines ? LINE : ''}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.map((r, k) => `<w:tr><w:trPr><w:cantSplit/>${o.head && !k ? '<w:tblHeader/>' : ''}</w:trPr>${r.map((t, i) => cell(t, i, !!o.head && !k)).join('')}</w:tr>`).join('')}</w:tbl>`
}
/** Първата колона е за думите, останалите си делят останалото място */
const columns = (n: number) => { const rest = n > 2 ? 0.24 : 0.42; const w = Math.round(WIDE * rest); return [WIDE - w * (n - 1), ...Array.from({ length: n - 1 }, () => w)] }

/** Word иска ред след таблица. Този не заема място, за да не отваря празна страница. */
const END = par('', '', '<w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>')

function block(b: WordBlock, i: number, all: WordBlock[]): string {
  // подписите не остават сами на нова страница: последните два реда преди тях вървят с тях
  const near = all.slice(i + 1, i + 3).some((z) => 'sign' in z) ? '<w:keepNext/>' : ''
  if ('page' in b) return par(run(b.page), 'Title', '<w:pageBreakBefore/>')
  if ('h' in b) return par(run(b.h), 'Heading1')
  if ('n' in b) return par(run(b.n + ' ', true) + run(b.p), '', near)
  if ('p' in b) return par(run(b.p), '', near)
  if ('sign' in b) { const w = Math.floor(WIDE / b.sign.length); return par('', 'Podpis') + table([b.sign.map((s) => `${s} ${'.'.repeat(b.sign.length > 2 ? 18 : 34)}`)], b.sign.map(() => w)) + END }
  return table([b.table.head, ...b.table.rows], columns(b.table.head.length), { lines: true, head: true }) + par('', 'Kletka')
}

const FIT = { plain: [22, 100, 259], tight: [21, 64, 247], hand: [22, 140, 380] } as const
const styles = ([size, after, line]: readonly [number, number, number]) => `${HEAD}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/><w:lang w:val="bg-BG" w:eastAsia="bg-BG" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="${after}" w:line="${line}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="0" w:after="240" w:line="259" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:sz w:val="34"/><w:szCs w:val="34"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${after * 2}" w:after="60" w:line="259" w:lineRule="auto"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:customStyle="1" w:styleId="Kletka"><w:name w:val="Клетка"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/></w:pPr></w:style>
<w:style w:type="paragraph" w:customStyle="1" w:styleId="Podpis"><w:name w:val="Подпис"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="right" w:pos="${WIDE}"/></w:tabs><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:color w:val="767676"/><w:sz w:val="16"/><w:szCs w:val="16"/></w:rPr></w:style></w:styles>`
const field = (what: string) => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${what} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`

/** Готовият файл. `from` е адресът на страницата, от която идва бланката: стои дребно най-долу и може да се изтрие. */
export function word(d: WordDoc, from: string): Uint8Array<ArrayBuffer> {
  const rel = (list: [string, string, string][]) => `${HEAD}<Relationships xmlns="${PACK}/relationships">${list.map(([id, type, to]) => `<Relationship Id="${id}" Type="${type}" Target="${to}"/>`).join('')}</Relationships>`
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="${PACK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${WORD_MIME}.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', rel([['rId1', `${REL}/officeDocument`, 'word/document.xml'], ['rId2', `${PACK}/relationships/metadata/core-properties`, 'docProps/core.xml']])],
    ['word/_rels/document.xml.rels', rel([['rId1', `${REL}/styles`, 'styles.xml'], ['rId2', `${REL}/footer`, 'footer1.xml']])],
    ['word/document.xml', `${HEAD}<w:document ${W} xmlns:r="${REL}"><w:body>${par(run(d.title), 'Title')}${d.blocks.map(block).join('')}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1021" w:right="1134" w:bottom="1021" w:left="1134" w:header="567" w:footer="510" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ['word/styles.xml', styles(FIT[d.fit ?? 'plain'])],
    ['word/footer1.xml', `${HEAD}<w:ftr ${W}>${par(`${run(from)}<w:r><w:tab/></w:r>${run('стр. ')}${field('PAGE')}${run(' от ')}${field('NUMPAGES')}`, 'Footer')}</w:ftr>`],
    ['docProps/core.xml', `${HEAD}<cp:coreProperties xmlns:cp="${PACK}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${x(d.title)}</dc:title><dc:creator>Вход Б, ${x(from)}</dc:creator><dc:language>bg-BG</dc:language></cp:coreProperties>`],
  ])
}

/* ───── zip без компресия: малък е и излиза един и същ, байт по байт ───── */
const TABLE = /* @__PURE__ */ (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const v of b) c = TABLE[(c ^ v) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
function zip(files: [string, string][]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder()
  const list = files.map(([name, text]) => { const n = enc.encode(name), d = enc.encode(text); return { n, d, c: crc(d) } })
  const size = list.reduce((s, f) => s + 76 + 2 * f.n.length + f.d.length, 22)
  const out = new Uint8Array(size), v = new DataView(out.buffer)
  let at = 0
  const w2 = (n: number) => { v.setUint16(at, n, true); at += 2 }, w4 = (n: number) => { v.setUint32(at, n, true); at += 4 }, wb = (b: Uint8Array) => { out.set(b, at); at += b.length }
  // 0x0800: имената са в UTF-8; дата 1 януари 1980, за да не се мени файлът без причина
  const common = (f: (typeof list)[number]) => { w2(20); w2(0x0800); w2(0); w2(0); w2(0x21); w4(f.c); w4(f.d.length); w4(f.d.length); w2(f.n.length); w2(0) }
  const starts = list.map((f) => { const s = at; w4(0x04034b50); common(f); wb(f.n); wb(f.d); return s })
  const dir = at
  list.forEach((f, i) => { w4(0x02014b50); w2(20); common(f); w2(0); w2(0); w2(0); w4(0); w4(starts[i]!); wb(f.n) })
  const end = at
  w4(0x06054b50); w2(0); w2(0); w2(list.length); w2(list.length); w4(end - dir); w4(dir); w2(0)
  return out
}

/** Сваля файла от браузъра. Вграденият браузър на Facebook, Instagram и Viber мълчаливо отказва, затова казваме къде става. */
export function saveWord(d: WordDoc, from: string, name: string): string {
  if (/FBAN|FBAV|Instagram|Viber/i.test(navigator.userAgent)) return 'Оттук файлове не се свалят. Отвори сайта в Chrome или Safari.'
  const url = URL.createObjectURL(new Blob([word(d, from)], { type: WORD_MIME }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.docx` })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'Файлът за Word е готов.'
}
