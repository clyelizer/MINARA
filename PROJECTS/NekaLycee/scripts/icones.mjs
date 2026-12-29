// Sprite limité aux icônes listées dans src/ui/icones.liste.txt (Phosphor, licence MIT).
import { readFileSync, writeFileSync } from 'node:fs'
const noms = [...new Set(readFileSync('src/ui/icones.liste.txt', 'utf8').split('\n').map((s) => s.trim()).filter(Boolean))].sort()
const lire = (n, w) => readFileSync(`node_modules/@phosphor-icons/core/assets/${w}/${n}${w === 'fill' ? '-fill' : ''}.svg`, 'utf8').match(/<svg[^>]*>(.*)<\/svg>/s)[1]
const PLEIN = ['house', 'book-open', 'books', 'exam', 'list', 'ranking', 'download-simple', 'user', 'gear-six', 'bookmark-simple', 'check-circle']
const o = Object.fromEntries(noms.map((n) => [n, lire(n, 'regular')]))
const f = Object.fromEntries(PLEIN.map((n) => [n, lire(n, 'fill')]))
writeFileSync('src/ui/icones.gen.ts', `// Fichier produit par scripts/icones.mjs, ne pas modifier.\nexport const TRAIT = ${JSON.stringify(o, null, 1)} as const\nexport const PLEIN: Partial<Record<keyof typeof TRAIT, string>> = ${JSON.stringify(f, null, 1)}\n`)
console.log(noms.length, 'icônes')
