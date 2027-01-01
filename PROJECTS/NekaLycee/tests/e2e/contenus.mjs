// Essai complet des contenus sur une copie locale : un .zip déposé, découpé, relu par une autre personne, publié, lu par un élève.
// Usage : U=http://localhost:8021 PROMOUVOIR=./script-qui-donne-le-role node tests/e2e/contenus.mjs [captures]. Crée des comptes : jamais sur une base en ligne.
import p from 'puppeteer-core'
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
const U = process.env.U, DOS = process.argv[2] ?? '/tmp/contenus', MDP = randomBytes(12).toString('hex'), N = randomBytes(3).toString('hex')
if (!/^http:\/\/localhost:/.test(U ?? '')) throw new Error('Adresse locale obligatoire.')
mkdirSync(`${DOS}/lot/td/images`, { recursive: true })
const b = await p.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] })
let ko = 0; const dire = (ok, t, d = '') => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'ÉCHEC', t, ok ? '' : d) }
const totp = (cle) => {
  const bits = [...cle.replace(/=+$/, '')].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join(''), n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const h = createHmac('sha1', Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)))).update(n).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0')
}
const ouvrir = async (l = 1280) => {
  const g = await (await b.createBrowserContext()).newPage(); await g.setViewport({ width: l, height: 860 }); g.err = []; g.on('pageerror', (e) => g.err.push(String(e)))
  await g.evaluateOnNewDocument(() => localStorage.getItem('nekalycee.profil') || localStorage.setItem('nekalycee.profil', JSON.stringify({ classe: 'TERM-TSE', theme: 'clair' })))
  g.lit = async (t) => { try { await g.waitForFunction((x) => document.body.innerText.includes(x), { timeout: 12000 }, t) } catch { throw new Error(`« ${t} » absent sur ${g.url()}. Page : ${(await g.$eval('body', (e) => e.innerText)).slice(0, 700)}`) } }
  g.clic = async (t, sel = 'button, a, [role=tab]') => { const h = await g.waitForFunction((s, x) => [...document.querySelectorAll(s)].find((e) => e.offsetParent && !e.disabled && e.innerText.trim().startsWith(x)), { timeout: 12000 }, sel, t).catch(() => { throw new Error(`bouton « ${t} » absent sur ${g.url()}`) }); await h.evaluate((e) => e.click()) }
  g.ecrit = async (nom, v) => { const s = `[name="${nom}"]`; await g.waitForSelector(s); await g.$eval(s, (e) => e.select()); await g.type(s, v) }
  g.champ = async (nom, v, choix) => { await g.waitForFunction((n) => [...document.querySelectorAll('.champ')].some((x) => x.innerText.trim().startsWith(n)), { timeout: 12000 }, nom).catch(() => {}); const h = await g.evaluateHandle((n) => [...document.querySelectorAll('.champ')].find((x) => x.innerText.trim().startsWith(n))?.querySelector('input,select,textarea'), nom); if (!h.asElement()) throw new Error(`champ « ${nom} » absent`); if (choix) await h.select(v); else { await h.evaluate((e) => e.select()); await h.type(v) } }
  g.vue = async (n) => { for (const w of [360, 1280]) { await g.setViewport({ width: w, height: 860 }); await new Promise((r) => setTimeout(r, 150)); dire(!(await g.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${n} tient à ${w} px`); await g.screenshot({ path: `${DOS}/${n}-${w}.png` }) } }
  return g
}
const inscrire = async (nom, promu) => {
  const email = `${nom}-${N}@essai.test`, r = await fetch(`${U}/auth/v1/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: MDP }) }); if (!r.ok) throw new Error(`inscription ${r.status}`)
  if (promu) execFileSync(process.env.PROMOUVOIR, [email]); const g = await ouvrir()
  await g.goto(`${U}/compte`); await g.ecrit('email', email); await g.ecrit('mdp', MDP); await g.clic('Se connecter', 'form button'); await g.lit('Administrateur')
  await g.clic('Activer'); await g.waitForSelector('.cpt code'); await g.ecrit('code', totp(await g.$eval('.cpt code', (x) => x.innerText.trim()))); await g.clic('Confirmer'); await g.lit('Double authentification confirmée'); return g
}
const image = await (await ouvrir()).evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#0a6'; x.fillRect(20, 20, 260, 120); return c.toDataURL('image/png').split(',')[1] })
writeFileSync(`${DOS}/lot/td/images/fig1.png`, Buffer.from(image, 'base64'))
const T = `Série essai ${N}`
writeFileSync(`${DOS}/lot/td/serie.md`, `# ${T}\n\nLycée d'essai. Calculatrice autorisée.\n\n## Exercice 1\n\nCalculer $\\frac{1}{2}+\\frac{1}{3}$.\n\n![Rectangle](images/fig1.png)\n\n## Exercice 2\n\nRésoudre $x^2=4$.\n\nQuestion bonus : tracer la courbe.\n`)
execFileSync('python3', ['-I', '-c', 'import shutil,sys;shutil.make_archive(sys.argv[1],"zip",sys.argv[2])', `${DOS}/lot`, `${DOS}/lot`])
try {
  const [a, r] = [await inscrire('auteur', true), await inscrire('relecteur', true)]
  await a.goto(`${U}/equipe`); await a.lit('Contenus'); await a.vue('equipe'); await a.clic('Contenus', '.ligne a'); await a.lit('Ajouter une leçon'); await a.vue('liste')
  await a.clic('Exercices', '[role=tab]'); await a.clic('Ajouter une série', 'a'); await (await a.waitForSelector('input[type=file]')).uploadFile(`${DOS}/lot.zip`)
  await a.lit('2 exercices et 1 image'); dire((await a.$eval('.champ input', (x) => x.value)) === T, 'titre lu dans le .zip'); await a.clic('Terminale TSE', '.choix').catch(() => a.clic('Terminale Sciences exactes', '.choix')); await a.lit('Matières'); await a.clic('Mathématiques', '.choix'); await a.vue('fiche')
  await a.champ('Document ou site', 'Essai'); await a.champ('Droit de diffuser', 'minara_owned', true); await a.champ('Preuve', 'Document d’essai'); await a.clic('Enregistrer en brouillon'); await a.lit('Relire et découper'); await a.waitForSelector('.eq-atelier'); dire(true, 'brouillon enregistré'); const id = a.url().split('/').at(-2)
  await a.clic('1. Exercice 1', '.eq-pieces button'); await a.waitForFunction(() => document.querySelector('.eq-apercu img')?.naturalWidth === 300, { timeout: 10000 }); dire(true, 'image du brouillon visible dans l’aperçu'); await a.vue('atelier')
  await a.clic('2. Exercice 2', '.eq-pieces button'); await a.$eval('.eq-texte', (t) => { t.focus(); t.selectionStart = t.selectionEnd = t.value.indexOf('Question bonus') + 3 }); await a.clic('Couper au curseur'); await a.lit('3. Question bonus')
  await a.$eval('.retour, a[href*="/equipe/contenus/"]', (x) => x.click()); await a.lit('Quitter sans enregistrer'); dire(true, 'départ avec changements : question posée'); await a.clic('Rester ici')
  await a.clic('Joindre au précédent'); await a.clic('Couper au curseur').catch(() => {}); await a.clic('Vérifier le texte'); await a.champ('Titre', 'Équation'); await a.clic('Enregistrer'); await a.lit('Enregistré. L’ancienne'); dire(true, 'découpe corrigée et enregistrée')
  await a.champ('Titre', 'Équation du second degré'); await a.clic('Enregistrer'); await a.lit('Enregistré. L’ancienne'); dire(true, 'second enregistrement sans conflit')
  await a.goto(`${U}/equipe/contenus/${id}`); await a.lit('Anciennes versions'); await a.vue('document'); await a.clic('Envoyer en relecture'); await a.lit('La suite revient à une autre personne'); dire(true, 'l’auteur ne relit pas son document')
  const e = await ouvrir(360); await e.goto(`${U}/bibliotheque/lire/${id}`); await new Promise((x) => setTimeout(x, 1500)); dire(!(await e.$eval('body', (x) => x.innerText)).includes('Calculatrice'), 'document invisible avant publication')
  await r.goto(`${U}/equipe/contenus/${id}`); for (const x of ['Commencer la relecture', 'Approuver le contenu', 'Approuver les droits', 'Publier']) await r.clic(x); await r.lit('Voir comme un élève'); dire(true, 'relu puis publié par une autre personne'); await r.vue('publie')
  await e.goto(`${U}/bibliotheque/lire/${id}`); await e.lit('Calculatrice autorisée'); await e.waitForFunction(() => [...document.querySelectorAll('.md-page img, main img')].some((i) => i.naturalWidth === 300), { timeout: 10000 }); dire(!!(await e.waitForSelector('.katex', { timeout: 8000 }).catch(() => null)), 'texte, image et formules lus par l’élève, sans compte'); await e.vue('eleve')
  await r.clic('Retirer'); await r.waitForSelector('dialog[open] textarea'); await r.type('dialog[open] textarea', 'Fin de l’essai complet'); await r.clic('Retirer', 'dialog button'); await r.lit('Retiré : Fin')
  for (const [n, md, faux] of [['quiz', 'Question 1\nCapitale du Mali ?\n- [ ] Ségou\n- [x] Bamako\n', false], ['lecon', '# Leçon collée\n\nUn texte simple.\n', false]]) { await a.goto(`${U}/equipe/contenus/ajouter/${n}`); await a.waitForSelector('.eq-texte'); await a.$eval('.eq-texte', (t, v) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, v); t.dispatchEvent(new Event('input', { bubbles: true })) }, md); await a.clic('Continuer'); await a.lit('Enregistrer en brouillon'); await a.champ('Titre', `Collé ${n}`); await a.clic('Enregistrer en brouillon'); await a.waitForSelector('.eq-atelier'); await a.clic('Vérifier le texte'); await a.lit('Aucun problème'); dire(!faux, `${n} collé, enregistré, vérifié`) }
  // Signalement public, puis traitement par l'équipe
  await e.goto(`${U}/palmares/signaler/lycee-exemple-tres-long-nom`)
  await e.ecrit('message', `Le nombre d'admis est inexact, essai ${N}.`); await e.ecrit('nom', 'Essai'); await e.ecrit('fonction', 'Parent'); await e.ecrit('contact', `c${N}@essai.test`); await e.clic('Envoyer le signalement'); await e.lit('L’équipe l’a reçu'); dire(true, 'signalement envoyé sans compte')
  await a.goto(`${U}/equipe/signalements`); await a.lit(`essai ${N}`); await a.clic('Commencer l’étude'); await a.clic('Accepter'); await a.waitForSelector('dialog[open] textarea'); await a.type('dialog[open] textarea', 'Chiffre corrigé après contrôle.'); await a.clic('Accepter', 'dialog button'); await a.lit('Réponse : Chiffre'); dire(true, 'signalement traité'); await a.vue('signalements')
  await a.goto(`${U}/equipe/palmares/nouveau`); await a.champ('Session', '2026'); await a.champ('Total', '2'); await a.champ('Document officiel', 'Liste essai'); await a.champ('Page officielle', 'https://exemple.test'); await a.champ('Contenu CSV', 'code_etablissement;serie;mention;statut\nLX;TSE;Bien;R\nLX;TSE;Passable;CL'); await a.clic('Analyser'); await a.lit('Le total correspond'); await a.clic('Envoyer pour publication'); await a.lit('Une autre personne doit les publier'); const imp = a.url()
  await r.goto(imp); await r.clic('Les chiffres', 'label'); await r.clic('Publier'); await r.lit('gardé dans la base'); dire(true, 'palmarès saisi par une personne, publié par une autre')
  for (const [n, g] of Object.entries({ auteur: a, relecteur: r, élève: e })) dire(!g.err.length, `${n} sans erreur de page`, g.err.join())
} catch (x) { ko++; console.log('ÉCHEC', x.message); let i = 0; for (const c of b.browserContexts()) for (const g of await c.pages()) await g.screenshot({ path: `${DOS}/echec-${i++}.png` }).catch(() => {}) }
await b.close(); console.log(ko ? `${ko} échec(s)` : 'tout passe'); process.exit(ko ? 1 : 0)
