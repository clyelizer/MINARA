// Lecture du markdown des documents. Sans dépendance et sans page web : tout est testable. Le HTML n'est jamais recopié, seulement lu pour ses tableaux.
export interface Cellule { texte: string; large: number; haut: number }
export type BlocLu = { t: 'p' | 'titre'; texte: string } | { t: 'liste'; items: string[] } | { t: 'tableau'; lignes: Cellule[][] }
export type Morceau = { t: 'texte'; texte: string; style?: 'gras' | 'italique' | 'exposant' | 'indice' | 'souligne' } | { t: 'formule'; tex: string; bloc: boolean } | { t: 'image'; nom: string; alt: string } | { t: 'br' } | { t: 'illisible' }

const nombre = (t: string, r: RegExp) => (t.match(r) ?? []).length
const ouvert = (t: string) => nombre(t, /\$\$/g) % 2 === 1 || nombre(t, /\\begin\{/g) !== nombre(t, /\\end\{/g) || nombre(t, /<table/gi) > nombre(t, /<\/table/gi) || nombre(t, /\\\[/g) > nombre(t, /\\\]/g)
/** Coupe aux lignes vides, sauf dans une formule ou un tableau. Une ouverture jamais fermée ne retient pas plus de 40 paragraphes. */
export function couper(t: string): string[] {
  const l = t.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '').split(/\n[ \t]*\n+/).filter((x) => x.trim()), r: string[] = []
  for (let i = 0; i < l.length; i++) {
    let a = l[i], j = i
    while (ouvert(a) && j + 1 < l.length && j - i < 40) a += `\n${l[++j]}`
    if (ouvert(a)) a = l[i]; else i = j
    r.push(a.trim())
  }
  return r
}
const cellules = (l: string) => {
  const g: string[] = [], s = l.trim().replace(/\$[^$]+\$/g, (x) => `\u0003${g.push(x) - 1}\u0003`).replace(/\\\|/g, '\u0004').replace(/^\|/, '').replace(/\|$/, '')
  return s.split('|').map((c) => ({ texte: c.trim().replace(/\u0003(\d+)\u0003/g, (_, i) => g[+i]).replace(/\u0004/g, '|'), large: 1, haut: 1 }))
}
const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': '\'' }
const entites = (t: string) => t.replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, n: string) => ENTITES[n])
export function lireTableau(h: string): Cellule[][] {
  return [...h.matchAll(/<tr\b[^>]*>([\s\S]*?)(?=<\/tr>|<tr\b|$)/gi)].map((r) => [...r[1].matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)(?=<\/t[dh]>|<t[dh]\b|$)/gi)].map((c) => {
    const n = (k: string, max: number) => Math.min(max, Math.max(1, Number(new RegExp(`${k}\\s*=\\s*["']?(\\d+)`, 'i').exec(c[1])?.[1] ?? 1)))
    return { texte: entites(c[2].replace(/<\/?(?:p|div|li|ul|ol|span|strong|b|em|i|thead|tbody|math)\b[^>]*>/gi, ' ')).trim(), large: n('colspan', 50), haut: n('rowspan', 200) }
  })).filter((r) => r.length)
}
/** Un paragraphe peut contenir un titre, un tableau et du texte à la suite. */
export function lireBloc(t: string): BlocLu[] {
  const h = /<table\b[\s\S]*?<\/table>/i.exec(t)
  if (h) return [...(t.slice(0, h.index).trim() ? lireBloc(t.slice(0, h.index).trim()) : []), { t: 'tableau', lignes: lireTableau(h[0]) }, ...(t.slice(h.index + h[0].length).trim() ? lireBloc(t.slice(h.index + h[0].length).trim()) : [])]
  if (ouvert(t.split('\n')[0]) || t.startsWith('$$')) return [{ t: 'p', texte: t }]
  const r: BlocLu[] = []; let p: string[] = []
  const vider = () => { if (p.join('').trim()) r.push({ t: 'p', texte: p.join('\n').trim() }); p = [] }
  const l = t.split('\n')
  for (let i = 0; i < l.length; i++) {
    const m = /^#{1,6}\s+(.+?)\s*#*$/.exec(l[i])
    if (m && !ouvert(p.join('\n'))) { vider(); r.push({ t: 'titre', texte: m[1] }) }
    else if (/^\s*\|/.test(l[i]) && /^\s*\|/.test(l[i + 1] ?? '')) {
      vider(); const g: string[] = []; while (/^\s*\|/.test(l[i] ?? '')) g.push(l[i++]); i--
      r.push({ t: 'tableau', lignes: g.filter((x) => !/^\s*\|[\s:|-]+\|?\s*$/.test(x)).map(cellules) })
    } else if (/^\s*[-*•]\s+\S/.test(l[i]) && !ouvert(p.join('\n'))) {
      vider(); const items: string[] = []
      while (i < l.length && (/^\s*[-*•]\s+\S/.test(l[i]) || (items.length && /^\s{2,}\S/.test(l[i])))) { const x = /^\s*[-*•]\s+(.*)$/.exec(l[i]); if (x) items.push(x[1]); else items[items.length - 1] += `\n${l[i].trim()}`; i++ } i--
      r.push({ t: 'liste', items })
    } else p.push(l[i])
  }
  vider(); return r
}
const LIGNE = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$([^$]+?)\$|!\[([^\]]*)\]\((?:images\/)?([^)\s]+)\)|\[illisible\]|<br\s*\/?>|\n|\*\*([^\n]+?)\*\*|<(u|sup|sub|b|i|strong|em)>([\s\S]*?)<\/\8>|(?<![\w*])\*([^*\n]+?)\*(?![\w*])/gi
export function decouperLigne(t: string): Morceau[] {
  const r: Morceau[] = []; let fin = 0
  const texte = (x: string) => { if (x) r.push({ t: 'texte', texte: entites(x).replace(/\\([$*_#])/g, '$1') }) }
  for (const m of t.matchAll(LIGNE)) {
    texte(t.slice(fin, m.index)); fin = m.index + m[0].length
    const bloc = m[1] ?? m[2], tex = bloc ?? m[3] ?? m[4]
    if (tex !== undefined) r.push({ t: 'formule', tex: tex.trim(), bloc: bloc !== undefined })
    else if (m[6] !== undefined) r.push({ t: 'image', nom: m[6], alt: m[5] })
    else if (m[0].toLowerCase() === '[illisible]') r.push({ t: 'illisible' })
    else if (m[0] === '\n' || /^<br/i.test(m[0])) r.push({ t: 'br' })
    else if (m[7] !== undefined) r.push({ t: 'texte', texte: m[7], style: 'gras' })
    else if (m[9] !== undefined) r.push({ t: 'texte', texte: m[9], style: ({ u: 'souligne', sup: 'exposant', sub: 'indice', b: 'gras', strong: 'gras', i: 'italique', em: 'italique' } as const)[m[8].toLowerCase() as 'u'] })
    else r.push({ t: 'texte', texte: m[10], style: 'italique' })
  }
  texte(t.slice(fin)); return r
}
const dansLigne = (t: string): string[] => decouperLigne(t).flatMap((m) => (m.t === 'formule' ? [m.tex] : m.t === 'texte' && m.style ? dansLigne(m.texte) : []))
/** Toutes les formules d'un texte, pour les contrôler. */
export const formulesDe = (t: string): string[] => couper(t).flatMap(lireBloc).flatMap((b) => (b.t === 'tableau' ? b.lignes.flat().map((c) => c.texte) : b.t === 'liste' ? b.items : [b.texte])).flatMap(dansLigne)
export const imagesDe = (t: string): string[] => [...new Set([...t.matchAll(/!\[[^\]]*\]\((?:images\/)?([^)\s]+)\)/g)].map((m) => m[1]))]
