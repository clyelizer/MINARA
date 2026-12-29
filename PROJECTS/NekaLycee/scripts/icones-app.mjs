// Produit les icônes PNG à partir du SVG (nécessite Chrome).
import p from 'puppeteer-core'
import { readFileSync } from 'node:fs'
const svg = readFileSync('public/icone.svg', 'utf8')
const b = await p.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const g = await b.newPage()
for (const [f, n, m] of [['icone-192', 192, 0], ['icone-512', 512, 0], ['icone-masque-512', 512, 64]]) {
  await g.setViewport({ width: n, height: n })
  await g.setContent(`<style>*{margin:0}body{background:${m ? '#fff' : 'transparent'}}svg{display:block;margin:${m}px;width:${n - 2 * m}px}</style>${svg}`)
  await g.screenshot({ path: `public/${f}.png`, omitBackground: true })
}
await b.close()
