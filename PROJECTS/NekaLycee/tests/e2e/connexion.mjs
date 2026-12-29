// Essai contre le vrai projet Supabase, avec trois comptes d'essai créés pour l'occasion puis supprimés (voir supabase/README.md).
// Usage : npx vite build && ADMIN=adresse RELECTEUR=adresse ELEVE=adresse MDP=motdepasse node tests/e2e/connexion.mjs [captures]
// L'administrateur doit déjà avoir le rôle admin. Le compte étudiant est supprimé par l'essai lui-même.
import p from 'puppeteer-core'
import { spawn } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { mkdirSync } from 'node:fs'
const { ADMIN, RELECTEUR, ELEVE, MDP } = process.env, DOS = process.argv[2] ?? '/tmp/connexion'; mkdirSync(DOS, { recursive: true })
const U = 'http://localhost:5196', srv = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', '5196', '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 200; i++) { try { await fetch(U); break } catch { await new Promise((r) => setTimeout(r, 100)) } }
const b = await p.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', ...(process.env.HTTPS_PROXY ? [`--proxy-server=${process.env.HTTPS_PROXY}`] : [])] })
let ko = 0; const dire = (ok, t, d = '') => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'ÉCHEC', t, ok ? '' : d) }
const totp = (cle) => {
  const bits = [...cle.replace(/=+$/, '')].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('')
  const n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const h = createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)))).update(n).digest(), o = h[19] & 15
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0')
}
const ouvrir = async () => {
  const g = await (await b.createBrowserContext()).newPage(); await g.setViewport({ width: 360, height: 740, deviceScaleFactor: 1 })
  await g.evaluateOnNewDocument(() => localStorage.setItem('nekalycee.profil', JSON.stringify({ classe: '10E-COM', theme: 'clair' })))
  g.err = []; g.on('pageerror', (e) => g.err.push(String(e)))
  g.lit = async (t) => { try { await g.waitForFunction((x) => document.body.innerText.includes(x), { timeout: 15000 }, t) } catch { throw new Error(`« ${t} » absent. Page : ${(await g.$eval('main', (e) => e.innerText)).slice(0, 600)}`) } }
  g.clic = async (t, sel = 'button, a, [role=tab]') => { const h = await g.waitForFunction((s, x) => [...document.querySelectorAll(s)].find((e) => e.offsetParent && !e.disabled && e.innerText.trim().startsWith(x)), { timeout: 15000 }, sel, t).catch(() => { throw new Error(`bouton « ${t} » absent`) }); await h.click() }
  g.ecrit = async (nom, v) => { const s = `[name="${nom}"]`; await g.waitForSelector(s); await g.$eval(s, (e) => e.select()); await g.type(s, v) }
  g.vue = async (n) => { const d = await g.evaluate(() => document.documentElement.scrollWidth > innerWidth); dire(!d, `${n} tient à 360 px`); await g.screenshot({ path: `${DOS}/${n}.png`, fullPage: true }) }
  g.entre = async (email, mdp) => { await g.goto(`${U}/compte`); await g.ecrit('email', email); await g.ecrit('mdp', mdp); await g.clic('Se connecter', 'form button') }
  g.double = async () => { await g.goto(`${U}/compte`); await g.clic('Activer'); await g.waitForSelector('.cpt code'); await g.ecrit('code', totp(await g.$eval('.cpt code', (x) => x.innerText.trim()))); await g.clic('Confirmer'); await g.lit('Double authentification confirmée') }
  return g
}
try {
  const e = await ouvrir()
  await e.goto(`${U}/equipe`); await e.lit('réservé à l’administrateur'); dire(true, 'espace de l’équipe fermé sans compte'); await e.vue('equipe-fermee')
  await e.entre(ELEVE, 'mauvais-mot-de-passe'); await e.lit('Adresse ou mot de passe incorrect'); dire(true, 'mauvais mot de passe expliqué')
  await e.clic('Créer un compte', '[role=tab]'); await e.lit('sans compte'); await e.vue('creation'); await e.clic('Se connecter', '[role=tab]')
  await e.entre(ELEVE, MDP); await e.lit('Étudiant'); dire(true, 'connexion étudiant'); await e.vue('compte-etudiant')
  await e.ecrit('nom', 'Awa essai'); await e.clic('Enregistrer'); await e.lit('Surnom enregistré'); await e.reload(); await e.lit('Étudiant'); dire((await e.$eval('[name=nom]', (x) => x.value)) === 'Awa essai', 'surnom gardé sur le serveur')
  await e.goto(`${U}/equipe/comptes`); await e.lit('compte étudiant'); dire(true, 'étudiant refusé dans l’équipe')

  const a = await ouvrir()
  await a.entre(ADMIN, MDP); await a.lit('Administrateur'); await a.goto(`${U}/equipe`); await a.lit('Il reste à confirmer'); dire(true, 'administrateur refusé sans second code')
  await a.goto(`${U}/compte`); await a.clic('Activer'); await a.waitForSelector('.cpt-qr'); await a.vue('double')
  const cle = await a.$eval('.cpt code', (x) => x.innerText.trim())
  await a.ecrit('code', '000000'); await a.clic('Confirmer'); await a.lit('n’est pas le bon'); dire(true, 'mauvais code refusé')
  await a.ecrit('code', totp(cle)); await a.clic('Confirmer'); await a.lit('Double authentification confirmée'); dire(true, 'double authentification activée'); await a.vue('compte-admin')
  await a.goto(`${U}/equipe`); await a.lit('Mon compte'); dire(!(await a.$eval('main', (x) => /Démonstration|fictif/.test(x.innerText))), 'aucun texte de démonstration'); await a.vue('equipe')
  await a.goto(`${U}/equipe/comptes`); await a.lit('Awa essai'); await a.vue('comptes')
  await a.goto(`${U}/equipe/ressources/nouvelle`); await a.lit('Titre')
  await a.waitForSelector('.eq-form')
  const champ = async (nom, v, sel) => { const h = await a.evaluateHandle((n) => [...document.querySelectorAll('.champ')].find((x) => x.innerText.trim().startsWith(n)).querySelector('input,select,textarea'), nom); if (sel) await h.select(v); else await h.type(v) }
  await champ('Titre', 'Essai de liaison'); await champ('Classe', '10E-COM', 1); await champ('Matière', '10E-COM-mathematiques', 1)
  await champ('Document ou page', 'Page d’essai'); await champ('Auteur ou organisme', 'Essai'); await champ('Adresse web', 'https://example.com/essai')
  await a.vue('brouillon'); await a.$eval('.eq-form', (f) => f.requestSubmit()); await a.lit('Envoyer'); await a.waitForFunction(() => /ressources\/[0-9a-f-]{36}$/.test(location.pathname)); dire(true, 'brouillon enregistré sur le serveur'); await a.vue('ressource')
  const fiche = a.url(); await a.clic('Envoyer en relecture'); await a.lit('La suite revient à une autre personne'); dire(true, 'l’auteur ne relit pas son contenu')

  // Donner le rôle et trois permissions, puis relire et publier avec l'autre compte.
  await a.goto(`${U}/equipe/comptes`); await a.clic('Essai Relecteur', '.ligne button, .ligne a'); await a.clic('Contributeur', 'dialog label')
  for (const x of ['Relire le contenu', 'Relire les droits', 'Publier ou retirer']) { await a.clic(x, 'dialog label'); await a.waitForFunction((t) => [...document.querySelectorAll('dialog label')].find((l) => l.innerText.trim().startsWith(t))?.querySelector('input').checked && ![...document.querySelectorAll('dialog input')].some((i) => i.disabled), { timeout: 15000 }, x) }
  dire(true, 'rôle et permissions donnés'); await a.vue('permissions')
  const r = await ouvrir(); await r.entre(RELECTEUR, MDP); await r.lit('Contributeur'); await r.double(); await r.goto(`${U}/equipe/comptes`); await r.lit('Seul un administrateur'); dire(true, 'le contributeur ne gère pas les comptes')
  await r.goto(fiche); for (const x of ['Commencer la relecture', 'Approuver le contenu', 'Approuver les droits', 'Publier']) await r.clic(x)
  await r.lit('visible dans la bibliothèque'); dire(true, 'relue puis publiée par une autre personne'); await r.vue('publiee')
  const v = await ouvrir(); await v.goto(`${U}/bibliotheque`); await v.lit('Ajoutés par l’équipe'); await v.lit('Essai de liaison'); dire(true, 'visible dans la bibliothèque, sans compte'); await v.vue('bibliotheque')
  await r.goto(fiche); await r.clic('Retirer'); await r.waitForSelector('dialog[open] textarea'); await r.type('dialog[open] textarea', 'Fin de l’essai de liaison'); await r.clic('Retirer', 'dialog button'); await r.lit('Retirée : Fin')
  await v.goto(`${U}/bibliotheque`); await v.waitForFunction(() => !document.body.innerText.includes('Essai de liaison'), { timeout: 15000 }); dire(true, 'contenu retiré, disparu de la bibliothèque')
  dire(!r.err.length && !v.err.length, 'relecteur et élève sans erreur de page', [...r.err, ...v.err].join())
  await a.goto(`${U}/equipe/journal`); await a.lit('Essai de liaison'); dire(true, 'journal lu depuis la base'); await a.vue('journal')
  await a.goto(`${U}/equipe/signalements`); await a.lit('pas encore reliée')
  dire(!a.err.length, 'administrateur sans erreur de page', a.err.join())

  await e.goto(`${U}/compte`); await e.clic('Supprimer mon compte'); await e.lit('définitive'); await e.clic('Supprimer mon compte', '[role=alert] button'); await e.lit('Créer un compte'); dire(true, 'compte étudiant supprimé')
  await e.entre(ELEVE, MDP); await e.lit('Adresse ou mot de passe incorrect'); dire(true, 'le compte supprimé ne s’ouvre plus'); dire(!e.err.length, 'étudiant sans erreur de page', e.err.join())
  await a.goto(`${U}/compte`); await a.clic('Se déconnecter'); await a.lit('Créer un compte'); dire(true, 'déconnexion')
} catch (x) { dire(false, 'essai interrompu', String(x)); for (const c of b.browserContexts()) for (const g of await c.pages()) if (g.url().startsWith(U)) await g.screenshot({ path: `${DOS}/echec-${ko++}.png` }) }
await b.close(); srv.kill(); console.log(ko ? 'Des essais échouent' : 'Tout est conforme'); process.exit(ko ? 1 : 0)
