import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { PageScannee } from '@/store/db'
import { Avis, Chargement, EnTete, Icone, Onglets, Vide } from '@/ui'
import { useUrl } from './commun'
import { messageErreur, retoucher, useDocument } from './depot'
import { cadreValide, TOUT, type Coins, type Mode } from './traitement'

const MODES: [Mode, string, string][] = [['document', 'Document', 'Papier blanchi, couleurs gardées'], ['gris', 'Noir et blanc', 'Le plus net pour imprimer'], ['photo', 'Photo', 'Aucune correction, pour une image ou une carte']]
export function Page() {
  const { id = '', page = '' } = useParams(); const { donnees, erreur } = useDocument(id); const retour = { vers: `/numeriser/${id}`, texte: donnees?.doc.titre ?? 'Document' }
  if (erreur) return <><EnTete titre="Page" retour={retour} /><Avis ton="erreur" icone="warning-circle">Le stockage de ce navigateur est inaccessible.</Avis></>
  if (donnees === undefined) return <><EnTete titre="Page" retour={retour} /><Chargement /></>
  const i = donnees?.pages.findIndex((p) => p.id === page) ?? -1
  if (!donnees || i < 0) return <><EnTete titre="Page supprimée" retour={retour} /><Vide action={<Link className="btn" to="/numeriser">Voir mes documents</Link>}>Cette page n’est plus sur ce téléphone.</Vide></>
  return <><EnTete titre={`Page ${i + 1} sur ${donnees.pages.length}`} retour={retour} /><Retouche key={page} p={donnees.pages[i]} /></>
}
function Retouche({ p }: { p: PageScannee }) {
  const aller = useNavigate(); const rendu = useUrl(p.rendu); const source = useUrl(p.source)
  const [onglet, setOnglet] = useState<'resultat' | 'recadrer'>('resultat')
  const [coins, setCoins] = useState(p.coins as Coins); const [travail, setTravail] = useState(false); const [erreur, setErreur] = useState('')
  const valide = cadreValide(coins); const change = JSON.stringify(coins) !== JSON.stringify(p.coins)
  const faire = async (c: Coins, r: number, m: Mode) => { setTravail(true); setErreur(''); try { await retoucher(p, c, r, m); setOnglet('resultat') } catch (e) { setErreur(messageErreur(e)) } finally { setTravail(false) } }
  return <div className="scan-retouche"><Onglets nom="Page" actif={onglet} choisir={setOnglet} onglets={[{ id: 'resultat', texte: 'Résultat' }, { id: 'recadrer', texte: 'Recadrer' }]}>
    {onglet === 'resultat' ? <div className="pile">
      <div className="scan-vue" aria-busy={travail}>{rendu && <img src={rendu} alt="Page redressée" />}</div>
      <div className="rangee"><button className="btn" disabled={travail} onClick={() => void faire(p.coins as Coins, (p.rotation + 1) % 4, p.mode)}><Icone nom="arrow-clockwise" />Pivoter</button><button className="btn principal" onClick={() => aller(`/numeriser/${p.document}`)}><Icone nom="check" />Terminé</button></div>
      <fieldset className="pile" disabled={travail}><legend style={{ marginBlockEnd: 12 }}><h2>Rendu</h2></legend>{MODES.map(([v, t, s]) => <label key={v} className="choix"><input type="radio" name="rendu" checked={p.mode === v} onChange={() => void faire(p.coins as Coins, p.rotation, v)} /><span><strong>{t}</strong><small>{s}</small></span></label>)}</fieldset>
    </div> : <div className="pile">
      <p className="second" id="aide-coins">Place chaque point sur un coin de la feuille. Au clavier, utilise les flèches.</p>
      {source && <Cadre source={source} coins={coins} setCoins={setCoins} />}
      {!valide && <Avis ton="erreur" icone="warning-circle">Les coins se croisent. Remets-les dans l’ordre autour de la feuille.</Avis>}
      <div className="rangee"><button className="btn principal" disabled={travail || !valide || !change} onClick={() => void faire(coins, p.rotation, p.mode)}><Icone nom="check" />Appliquer</button><button className="btn" disabled={travail} onClick={() => setCoins(TOUT)}>Toute la photo</button>{change && <button className="btn discret" disabled={travail} onClick={() => setCoins(p.coins as Coins)}>Annuler</button>}</div>
    </div>}
    <p role="status" className="second">{travail && 'Traitement de la page…'}</p>{erreur && <Avis ton="erreur" icone="warning-circle">{erreur}</Avis>}
  </Onglets></div>
}
const NOMS = ['haut gauche', 'haut droit', 'bas droit', 'bas gauche']
function Cadre({ source, coins, setCoins }: { source: string; coins: Coins; setCoins: (f: (c: Coins) => Coins) => void }) {
  const zone = useRef<HTMLDivElement>(null); const [pris, setPris] = useState(-1); const decalage = useRef([0, 0])
  const poser = (i: number, x: number, y: number) => setCoins((c) => c.map((p, k) => (k === i ? [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))] : p)) as Coins)
  const lieu = (e: React.PointerEvent) => { const r = zone.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] }
  return <div className="scan-bords"><div className="scan-cadre" ref={zone}>
    <img src={source} alt="Photo d’origine" draggable={false} />
    <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><path fillRule="evenodd" className="ombre" d={`M0 0H1V1H0Z M${coins.map((p) => p.join(' ')).join('L')}Z`} /><path className="trait" vectorEffect="non-scaling-stroke" d={`M${coins.map((p) => p.join(' ')).join('L')}Z`} /></svg>
    {coins.map(([x, y], i) => <button key={i} type="button" className="scan-coin" aria-label={`Coin ${NOMS[i]}`} aria-describedby="aide-coins" style={{ insetInlineStart: `${x * 100}%`, insetBlockStart: `${y * 100}%` }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const [a, b] = lieu(e); decalage.current = [x - a, y - b]; setPris(i) }}
      onPointerMove={(e) => { if (pris !== i) return; const [a, b] = lieu(e); poser(i, a + decalage.current[0], b + decalage.current[1]) }}
      onPointerUp={() => setPris(-1)} onPointerCancel={() => setPris(-1)}
      onKeyDown={(e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const pas = e.shiftKey ? 0.05 : 0.005; poser(i, x + d[0] * pas, y + d[1] * pas) }} />)}
    {pris >= 0 && <Loupe source={source} p={coins[pris]} zone={zone.current!} />}
  </div></div>
}
/** Le doigt cache le coin : la loupe le montre, du côté opposé. */
function Loupe({ source, p: [x, y], zone }: { source: string; p: [number, number]; zone: HTMLElement }) {
  const Z = 2.5, T = 112, l = zone.clientWidth * Z, h = zone.clientHeight * Z
  return <div className="scan-loupe" aria-hidden="true" style={{ [x < 0.5 ? 'right' : 'left']: 8, backgroundImage: `url(${source})`, backgroundSize: `${l}px ${h}px`, backgroundPosition: `${T / 2 - x * l}px ${T / 2 - y * h}px` }} />
}
