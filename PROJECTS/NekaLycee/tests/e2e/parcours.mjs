// Essais dans Chrome sur la version construite. Usage : npx vite build && node tests/e2e/parcours.mjs [dossier de captures]
import p from 'puppeteer-core'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const DOS = process.argv[2] ?? '/tmp/nek'; mkdirSync(DOS, { recursive: true })
const PORT = 5190, U = `http://localhost:${PORT}`
const srv = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', PORT, '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 200; i++) { try { await fetch(U); break } catch { await new Promise((r) => setTimeout(r, 100)) } }
const b = await p.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] })
let ko = 0
const dire = (ok, t, d = '') => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'ÉCHEC', t, ok ? '' : d) }
const attendre = (g, t) => g.waitForFunction((x) => document.body.innerText.includes(x), { timeout: 8000 }, t)
const cliquer = async (g, sel, t) => { const h = await g.waitForFunction((s, x) => [...document.querySelectorAll(s)].find((e) => e.offsetParent && (e.innerText || e.ariaLabel || '').includes(x)), { timeout: 8000 }, sel, t); await h.evaluate((e) => e.click()) }
const suivre = (g, err) => { g.on('pageerror', (e) => err.push(String(e))); g.on('console', (m) => m.type() === 'error' && !m.location().url?.endsWith('/favicon.ico') && err.push(m.text())) }

async function parcours() {
  const ctx = await b.createBrowserContext(); const g = await ctx.newPage(); const err = []; suivre(g, err)
  await g.setViewport({ width: 360, height: 740 }); await g.goto(U)
  await attendre(g, 'Tu es en quelle classe ?'); dire(true, 'la première visite demande la classe')
  await g.screenshot({ path: `${DOS}/classe_360.png` })
  await cliquer(g, 'label', '10e'); dire(!(await g.evaluate(() => document.body.innerText.includes('Ta série'))), 'la 10e commune n’a pas de choix de série')
  await cliquer(g, 'label', '11e'); await cliquer(g, 'label', 'Sciences\n'); await g.screenshot({ path: `${DOS}/serie_360.png`, fullPage: true }); await cliquer(g, 'button', 'Commencer')
  await attendre(g, 'Mes matières'); dire((await g.$eval('h1', (e) => e.innerText)) === '11e Sciences', 'accueil 11e Sciences')
  dire(!/\bbac\b/i.test(await g.$eval('main', (e) => e.innerText)), 'l’accueil de 11e ne parle pas du bac')
  await cliquer(g, 'a', 'Mathématiques'); await cliquer(g, 'a', 'Suites arithmétiques'); await cliquer(g, 'button', 'Marquer comme travaillé'); await attendre(g, 'Chapitre travaillé')
  await g.type('textarea', 'Revoir la raison'); await cliquer(g, 'button', 'Télécharger'); await attendre(g, 'Retirer du téléphone'); await attendre(g, 'Enregistré sur ce téléphone')
  // Changer de classe depuis Réglages
  await cliquer(g, 'button', 'Menu'); await cliquer(g, 'dialog a', 'Réglages'); await cliquer(g, 'a', 'Ma classe'); await cliquer(g, 'label', 'Terminale'); await cliquer(g, 'label', 'TSE,'); await cliquer(g, 'button', 'Enregistrer')
  await attendre(g, 'Terminale Sciences exactes'); dire(true, 'changement de classe depuis Réglages')
  // Retour depuis Mon espace, rien de perdu
  await cliquer(g, 'button', 'Menu'); await cliquer(g, 'dialog a', 'Mon espace'); await cliquer(g, 'a', 'Ma classe'); await cliquer(g, 'label', '11e'); await cliquer(g, 'label', 'Sciences\n'); await cliquer(g, 'button', 'Enregistrer')
  await attendre(g, '1 chapitre travaillé'); await cliquer(g, '[role=tab]', 'Notes'); await attendre(g, 'Revoir la raison'); dire(true, 'progression et note conservées après deux changements')
  // Hors connexion
  await g.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await g.goto(U); await attendre(g, 'Continuer')
  srv.kill(); await new Promise((r) => setTimeout(r, 400)); await g.setOfflineMode(true)
  await g.goto(`${U}/bibliotheque/lire/fiche-suites`); await attendre(g, 'À retenir'); await g.waitForSelector('.katex', { timeout: 8000 }); await g.evaluate(() => document.fonts.ready)
  const polices = await g.evaluate(() => [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family))
  dire(polices.length === 0, 'cours lisible hors connexion, formules comprises', polices.join()); await g.screenshot({ path: `${DOS}/lecteur_hors_connexion_360.png`, fullPage: true })
  for (const [c, t] of [['/', '11e Sciences'], ['/cours', 'Mes cours'], ['/examens', 'Examens'], ['/palmares', 'Palmarès'], ['/telechargements', 'l’essentiel'], ['/numeriser', 'Prendre une photo']]) { await g.goto(U + c); await attendre(g, t) }
  dire(true, 'accueil, cours, examens, palmarès et téléchargements ouverts hors connexion')
  const reels = err.filter((e) => !/ERR_INTERNET_DISCONNECTED|ERR_CONNECTION/.test(e)); dire(!reels.length, 'aucune erreur de page', reels.join('\n'))
}

const ROUTES = ['/', '/examens/tous?genre=bac&classe=TERM-TSE', '/examens/tous?genre=app', '/examens/TERM-TSE-mathematiques--s-bac-2026/lire', '/bibliotheque?type=bac', '/bibliotheque?type=sites', '/equipe/ressources/nouvelle', '/classe', '/cours', '/cours/TERM-TSEXP-mathematiques', '/cours/TERM-TLL-francais', '/cours/chapitre/TERM-TSEXP-mathematiques-m1-nombres-complexes', '/cours/chapitre/11E-S-mathematiques-m1-les-applications', '/cours/chapitre/TERM-TSECO-mathematiques-m2-derivee-seconde-primitives-fonctions-polynomes-r', '/bibliotheque', '/bibliotheque/bac-tsexp-math', '/bibliotheque/lire/fiche-complexes', '/bibliotheque/lire/fiche-pourcentages', '/examens', '/examens/regles', '/examens?classe=TERM-TSECO', '/cours/TERM-TSECO-mathematiques', '/cours/quiz/TERM-TSECO-mathematiques--q-suites-interets', '/bibliotheque/lire/TERM-TSECO-mathematiques--f-systemes-matrices-1', '/cours/TERM-TSECO-economie', '/bibliotheque?classe=TERM-TSE&type=exam', '/examens?classe=TERM-TSE', '/palmares/comprendre', '/palmares', '/espace', '/reglages', '/telechargements', '/numeriser', '/numeriser/x', '/a-propos', '/equipe', '/inconnu']
const CAPT = ['/', '/cours/TERM-TSEXP-mathematiques', '/cours/chapitre/TERM-TSEXP-mathematiques-m1-nombres-complexes', '/bibliotheque', '/bibliotheque/lire/fiche-complexes', '/espace', '/reglages', '/palmares', '/examens', '/examens/regles', '/cours/TERM-TSECO-mathematiques', '/cours/quiz/TERM-TSECO-mathematiques--q-suites-interets', '/bibliotheque/lire/TERM-TSECO-mathematiques--f-systemes-matrices-1', '/examens?classe=TERM-TSECO', '/']
async function quiz() {
  const ctx = await b.createBrowserContext(); const g = await ctx.newPage(); const err = []; suivre(g, err)
  await g.setViewport({ width: 360, height: 740 }); await g.evaluateOnNewDocument(() => localStorage.setItem('nekalycee.profil', JSON.stringify({ classe: 'TERM-TSECO', theme: 'clair' })))
  await g.goto(`${U}/cours/quiz/TERM-TSECO-mathematiques--q-suites-interets`)
  for (let i = 1; i <= 10; i++) { await attendre(g, `Question ${i} sur 10`); await g.evaluate(() => document.querySelector('.quiz-choix').click()); await g.waitForSelector('.retenir'); if (i === 1) await g.screenshot({ path: `${DOS}/quiz_corrige_360.png`, fullPage: true }); await cliquer(g, 'button', i < 10 ? 'Question suivante' : 'Voir mon résultat') }
  await attendre(g, 'Prochaine révision'); dire((await g.$eval('.marge strong', (e) => e.innerText)) === '2', 'quiz corrigé, résultat juste')
  // Avancer l'horloge : la révision apparaît sur l'accueil.
  const g2 = await ctx.newPage(); suivre(g2, err); await g2.evaluateOnNewDocument(() => { const n = Date.now; Date.now = () => n() + 2 * 86400000 })
  await g2.goto(U); await attendre(g2, 'À réviser aujourd’hui'); dire(true, 'la révision prévue apparaît sur l’accueil'); dire(!err.length, 'quiz sans erreur de page', err.join())
}
async function numeriser() {
  const ctx = await b.createBrowserContext(); const g = await ctx.newPage(); const err = []; suivre(g, err); const T = `${DOS}/pdf`; rmSync(T, { recursive: true, force: true }); mkdirSync(T, { recursive: true })
  await g.setViewport({ width: 360, height: 740 }); await g.evaluateOnNewDocument(() => localStorage.setItem('nekalycee.profil', JSON.stringify({ classe: 'TERM-TSECO', theme: 'clair' })))
  // Une base de la version précédente, avec une donnée : elle doit survivre au passage à la suivante.
  await g.goto(`${U}/icone-192.png`)
  await g.evaluate(() => new Promise((ok, non) => { const r = indexedDB.open('nekalycee', 1); r.onerror = non; r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('progression', { keyPath: 'id' }).createIndex('chapitre', 'chapitre'); d.createObjectStore('notes', { keyPath: 'id' }); d.createObjectStore('favoris', { keyPath: 'ressource' }); d.createObjectStore('tentatives', { keyPath: 'id' }).createIndex('examen', 'examen'); for (const [n, k] of [['telechargements', 'ressource'], ['envois', 'id'], ['signalements', 'reference']]) d.createObjectStore(n, { keyPath: k }); d.createObjectStore('divers') }; r.onsuccess = () => { const t = r.result.transaction('notes', 'readwrite'); t.objectStore('notes').put({ id: 'n1', classe: 'TERM-TSECO', chapitre: 'TERM-TSECO-mathematiques-m2-derivee-seconde-primitives-fonctions-polynomes-r', texte: 'Note ancienne', modifie: 1 }); t.oncomplete = () => { r.result.close(); ok() } } }))
  await g.goto(`${U}/espace`); await cliquer(g, '[role=tab]', 'Notes'); await attendre(g, 'Note ancienne'); dire(true, 'les données de la version précédente sont conservées')
  await g.goto(`${U}/numeriser`); await attendre(g, 'Prendre une photo'); await g.screenshot({ path: `${DOS}/numeriser_vide_360.png`, fullPage: true })
  const verifier = async (q) => { const d = await g.evaluate(() => [document.documentElement.scrollWidth > innerWidth, [...document.querySelectorAll('main button,main a.btn')].filter((e) => { const x = e.getBoundingClientRect(); return x.width && (x.height < 43.5 || x.width < 43.5) }).length]); dire(!d[0] && !d[1], q, d.join()) }
  const photos = ['photo1.jpg', 'photo2.jpg'].map((f) => `tests/e2e/photos/${f}`); await g.emulateCPUThrottling(6); const t0 = Date.now() // téléphone modeste
  await (await g.$('[data-essai=photo]')).uploadFile(photos[0]); await attendre(g, 'Page 1 sur 1'); await g.waitForSelector('.scan-vue img'); dire(Date.now() - t0 < 8000, `photo traitée en ${Date.now() - t0} ms, processeur ralenti six fois`); await g.emulateCPUThrottling(1)
  await new Promise((r) => setTimeout(r, 300)); await g.screenshot({ path: `${DOS}/scan_resultat_360.png`, fullPage: true }); await verifier('écran du résultat')
  await cliquer(g, '[role=tab]', 'Recadrer'); await g.waitForSelector('.scan-coin'); await new Promise((r) => setTimeout(r, 300))
  const place = () => g.$$eval('.scan-coin', (l) => l.map((e) => [parseFloat(e.style.insetInlineStart), parseFloat(e.style.insetBlockStart)]))
  const c = await place(); const vrai = [[14, 9.5], [86.7, 6.25], [92, 92.5], [8.7, 89]]; dire(c.every((p, i) => Math.hypot(p[0] - vrai[i][0], p[1] - vrai[i][1]) < 1.5), 'les quatre coins de la feuille sont trouvés', JSON.stringify(c))
  await g.evaluate(() => document.querySelector('.scan-coin').scrollIntoView({ block: 'center' }))
  const r = await g.$eval('.scan-coin', (e) => { const x = e.getBoundingClientRect(); return [x.x + 22, x.y + 22] })
  await g.mouse.move(...r); await g.mouse.down(); await g.mouse.move(r[0] + 40, r[1] + 30, { steps: 4 }); await g.waitForSelector('.scan-loupe'); await g.screenshot({ path: `${DOS}/scan_recadrer_360.png` }); await g.mouse.up()
  const c2 = await place(); dire(c2[0][0] > c[0][0] + 5 && c2[0][1] > c[0][1] + 3 && !(await g.$('.scan-loupe')), 'coin déplacé au doigt, loupe pendant le geste')
  await g.focus('.scan-coin'); await g.keyboard.press('ArrowLeft'); dire((await place())[0][0] < c2[0][0], 'coin déplacé au clavier'); await verifier('écran de recadrage')
  await cliquer(g, 'button', 'Annuler'); await cliquer(g, '[role=tab]', 'Résultat'); await cliquer(g, 'label', 'Noir et blanc'); await g.waitForFunction(() => document.querySelector('.scan-vue')?.getAttribute('aria-busy') === 'false' && document.querySelectorAll('.choix input')[1].checked)
  await cliquer(g, 'button', 'Terminé'); await attendre(g, 'Enregistrer le PDF')
  await (await g.$('[data-essai=images]')).uploadFile(photos[1], photos[0]); await attendre(g, '3 pages'); await g.waitForFunction(() => document.querySelectorAll('.scan-page').length === 3 && document.querySelector('.scan-ajout [role=status]').innerText === '')
  await cliquer(g, 'button', 'Supprimer la page 3'); await cliquer(g, '.scan-sur button', 'Supprimer'); await g.waitForFunction(() => document.querySelectorAll('.scan-page').length === 2)
  await cliquer(g, 'button', 'Avancer la page 2')
  await g.$eval('input.saisie', (e) => { e.focus(); e.select() }); await g.keyboard.type('Cours : suites 1/2'); await g.keyboard.press('Enter'); await g.waitForFunction(() => document.querySelector('h1').innerText === 'Cours : suites 1/2')
  await g.select('select.saisie', 'TERM-TSECO-mathematiques'); await new Promise((x) => setTimeout(x, 300)); await g.screenshot({ path: `${DOS}/scan_document_360.png`, fullPage: true }); await verifier('écran du document')
  const cdp = await b.target().createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: T, browserContextId: ctx.id }); const f = `${T}/Cours suites 1 2.pdf`
  await cliquer(g, 'button', 'Enregistrer le PDF'); for (let i = 0; i < 50 && !existsSync(f); i++) await new Promise((x) => setTimeout(x, 100))
  dire(existsSync(f), 'PDF enregistré'); const info = execFileSync('pdfinfo', [f]).toString(); dire(/Pages:\s+2/.test(info) && /A4/.test(info) && /Cours : suites/.test(info), 'PDF lisible, 2 pages A4', info); dire(readFileSync(f).length < 1_000_000, 'moins de 500 ko par page', readFileSync(f).length)
  execFileSync('pdftoppm', ['-r', '60', '-png', f, `${T}/p`])
  await g.reload(); await attendre(g, 'Cours : suites'); await g.waitForFunction(() => [...document.querySelectorAll('.scan-page img')].length === 2); await g.goto(`${U}/numeriser`); await attendre(g, 'Mathématiques, 2 pages'); dire(true, 'document retrouvé après rechargement')
  await cliquer(g, 'main a', 'Cours : suites'); await cliquer(g, 'button', 'Supprimer le document'); await cliquer(g, '[role=alert] button', 'Supprimer'); await attendre(g, 'Pour une page bien lisible')
  const reste = await g.evaluate(() => new Promise((ok) => { const q = indexedDB.open('nekalycee'); q.onsuccess = () => { const n = q.result.transaction('pages').objectStore('pages').count(); n.onsuccess = () => { q.result.close(); ok(n.result) } } })); dire(reste === 0, 'suppression complète, photos comprises', reste)
  await (await g.$('[data-essai=photo]')).uploadFile('package.json'); await attendre(g, 'n’a pas pu être lue'); dire(true, 'un fichier illisible donne un message clair'); dire(!err.length, 'numérisation sans erreur de page', err.join())
}
async function largeur(w, theme) {
  const ctx = await b.createBrowserContext(); const g = await ctx.newPage(); const err = []; suivre(g, err)
  await g.setViewport({ width: w, height: w < 700 ? 780 : 900 })
  await g.evaluateOnNewDocument((t) => localStorage.setItem('nekalycee.profil', JSON.stringify({ classe: 'TERM-TSEXP', theme: t })), theme)
  const pb = []
  for (const r of ROUTES) {
    await g.goto(U + r, { waitUntil: 'networkidle0' })
    const d = await g.evaluate(() => {
      const o = []
      if (document.documentElement.scrollWidth > innerWidth) o.push('débordement ' + document.documentElement.scrollWidth)
      { const t = [...document.querySelectorAll('main .btn')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2); if (t.length) o.push('bouton trop étroit : ' + t[0].textContent) }
      document.querySelectorAll('main *,.barre *').forEach((e) => { const x = e.getBoundingClientRect(); if (x.width && x.right > innerWidth + 1 && !e.closest('.rail,.puces-mat,.formule,.tableau,.cahier p,.cahier li,.exa-copie p,.exa-enonce p,.sr,.katex-mathml,svg')) o.push('sort : ' + (e.className?.baseVal ?? e.className ?? '') + ' ' + e.tagName) })
      document.querySelectorAll('button,.btn,.saisie,.barre a,.colonne nav a,.ligne a,.choix').forEach((e) => { const x = e.getBoundingClientRect(); if (x.width && (x.height < 43.5 || x.width < 43.5)) o.push(`petite cible ${Math.round(x.width)}x${Math.round(x.height)} ` + (e.innerText || e.ariaLabel)) })
      if (/introuvable/.test(document.querySelector('h1')?.innerText) && !location.pathname.endsWith('/inconnu')) o.push('contenu introuvable')
      if (document.querySelectorAll('h1').length !== 1) o.push('h1 : ' + document.querySelectorAll('h1').length)
      return [...new Set(o)].slice(0, 5)
    })
    if (d.length) pb.push(`${r} : ${d.join(' | ')}`)
    if (CAPT.includes(r) && ([360, 1280].includes(w) || theme === 'sombre')) await g.screenshot({ path: `${DOS}/${(r.split('/').filter(Boolean).slice(0, 2).join('_') || 'accueil').slice(0, 30)}_${w}_${theme}.png`, fullPage: w > 700 ? false : true })
  }
  dire(!pb.length && !err.length, `${ROUTES.length} écrans à ${w} px, thème ${theme}`, '\n   ' + [...pb, ...new Set(err)].join('\n   '))
}
try {
  await Promise.all([[320, 'clair'], [360, 'clair'], [768, 'clair'], [1024, 'clair'], [1280, 'clair'], [1920, 'clair'], [390, 'sombre']].map((a) => largeur(...a)).concat(quiz(), numeriser()))
  await parcours()
} catch (e) { ko++; console.log('ÉCHEC', e.message) } finally { await b.close(); srv.kill() }
console.log(ko ? `${ko} échec(s)` : 'Tout est conforme'); process.exit(ko ? 1 : 0)
