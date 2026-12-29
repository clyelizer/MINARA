// Ouvre chaque cours rédigé à 360 px : débordement, formule en erreur, page vide. Usage : node tests/e2e/cours.mjs [captures] [filtre]
import p from 'puppeteer-core'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
const DOS = process.argv[2] ?? '/tmp/cours'; mkdirSync(DOS, { recursive: true })
const U = 'http://localhost:5191', srv = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', '5191', '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 200; i++) { try { await fetch(U); break } catch { await new Promise((r) => setTimeout(r, 100)) } }
const ids = JSON.parse(readFileSync('src/data/contenu.index.json')).fiches.map((f) => f.interne).filter((x) => x.includes(process.argv[3] ?? ''))
const b = await p.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] })
let ko = 0; const file = [...ids]
await Promise.all(Array.from({ length: 6 }, async () => {
  const g = await (await b.createBrowserContext()).newPage(); await g.setViewport({ width: 360, height: 740 }); const err = []; g.on('pageerror', (e) => err.push(String(e)))
  await g.evaluateOnNewDocument(() => localStorage.setItem('nekalycee.profil', JSON.stringify({ classe: 'TERM-TSE', theme: 'clair' })))
  for (let id; (id = file.shift());) {
    await g.goto(`${U}/bibliotheque/lire/${id}`); await g.waitForSelector('.cahier', { timeout: 8000 }).catch(() => err.push('page vide'))
    await g.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true))); await new Promise((r) => setTimeout(r, 150))
    const d = await g.evaluate(() => [document.documentElement.scrollWidth > innerWidth && 'déborde', document.querySelector('.katex-error') && 'formule en erreur : ' + document.querySelector('.katex-error').title, [...document.querySelectorAll('.cahier>*')].some((e) => e.getBoundingClientRect().right > innerWidth) && 'bloc trop large'].filter(Boolean))
    if (d.length || err.length) { ko++; console.log('ÉCHEC', id, d.join(', '), err.splice(0).join(', ')) }
    if (process.argv[3]) await g.screenshot({ path: `${DOS}/${id}.png`, fullPage: true })
  }
}))
await b.close(); srv.kill(); console.log(`${ids.length} cours ouverts, ${ko} en défaut`); process.exit(ko ? 1 : 0)
