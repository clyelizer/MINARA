// Compose et corrige chaque sujet rédigé à 360 px : texte affiché, formule en erreur, débordement. Usage : node tests/e2e/sujets.mjs [captures]
import p from 'puppeteer-core'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
const DOS = process.argv[2] ?? '/tmp/sujets'; mkdirSync(DOS, { recursive: true })
const U = process.env.SERVEUR ?? 'http://localhost:5198', srv = !process.env.SERVEUR && spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', '5198', '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 200; i++) { try { await fetch(U); break } catch { await new Promise((r) => setTimeout(r, 100)) } }
const file = JSON.parse(readFileSync('src/data/contenu.sujets.json')).map((s) => s[0]), n = file.length
const b = await p.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] }); let ko = 0
await Promise.all(Array.from({ length: 6 }, async () => {
  const g = await (await b.createBrowserContext()).newPage(); await g.setViewport({ width: 360, height: 740 }); await g.evaluateOnNewDocument(() => localStorage.setItem('nekalycee.profil', JSON.stringify({ classe: 'TERM-TSE', theme: 'clair' }))); const err = []; g.on('pageerror', (e) => err.push(String(e)))
  const clic = async (t) => { await g.waitForFunction((t) => [...document.querySelectorAll('button')].some((x) => x.textContent.trim() === t && !x.disabled), { timeout: 10000 }, t); await g.evaluate((t) => [...document.querySelectorAll('dialog[open] button,button')].find((x) => x.textContent.trim() === t && !x.disabled).click(), t) }
  const voir = async (id, ou) => {
    await g.waitForFunction(() => !document.querySelector('.tex-brut'), { timeout: 8000 }).catch(() => err.push('formules non affichées'))
    const d = await g.evaluate(() => [document.documentElement.scrollWidth > innerWidth && 'déborde', document.querySelector('.katex-error') && 'formule en erreur', [...document.querySelectorAll('.question,.exa-corrige')].some((x) => !x.textContent.trim()) && 'texte vide'].filter(Boolean))
    if (d.length || err.length) { ko++; console.log('ÉCHEC', id, ou, [...d, ...err.splice(0)].join(', ')) }
  }
  for (let id; (id = file.shift());) try {
    await g.goto(`${U}/examens/${id}`); await clic('Commencer'); await g.waitForSelector('.question', { timeout: 10000 }); await voir(id, 'énoncé')
    await clic(await g.evaluate(() => [...document.querySelectorAll('.exa-nav button')][0].textContent.trim())); await clic('Rendre ma copie'); await clic('Rendre')
    await g.waitForSelector('.exa-corrige', { timeout: 10000 }); await voir(id, 'corrigé')
    if (id.endsWith('sujet-1') || n - file.length < 3) await g.screenshot({ path: `${DOS}/${id}.png`, clip: { x: 0, y: 0, width: 360, height: 1500 }, captureBeyondViewport: true })
  } catch (e) { ko++; console.log('ÉCHEC', id, String(e).slice(0, 200)) }
}))
await b.close(); if (srv) { srv.kill(); await new Promise((r) => srv.once('exit', r)) }; console.log(`${n} sujets composés, ${ko} en défaut`); process.exit(ko ? 1 : 0)
