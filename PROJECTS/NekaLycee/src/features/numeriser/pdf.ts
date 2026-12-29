/** PDF minimal : une image JPEG par page A4. Écrit ici pour ne pas charger une bibliothèque de plusieurs centaines de ko. */
export interface PageJpeg { jpeg: Uint8Array; largeur: number; hauteur: number }
const A4 = [595.28, 841.89]
export function fabriquerPdf(titre: string, pages: PageJpeg[], le = new Date()): Blob {
  const enc = new TextEncoder(); const morceaux: Uint8Array[] = []; const debuts: number[] = []; let taille = 0
  const ecrire = (x: string | Uint8Array) => { const o = typeof x === 'string' ? enc.encode(x) : x; morceaux.push(o); taille += o.length }
  const objet = (n: number, corps: string, flux?: Uint8Array) => { debuts[n] = taille; ecrire(`${n} 0 obj\n${corps}\n`); if (flux) { ecrire('stream\n'); ecrire(flux); ecrire('\nendstream\n') } ecrire('endobj\n') }
  const hexa = '<FEFF' + Array.from({ length: titre.length }, (_, i) => titre.charCodeAt(i).toString(16).padStart(4, '0')).join('') + '>'
  ecrire('%PDF-1.4\n'); ecrire(new Uint8Array([37, 226, 227, 207, 211, 10]))
  objet(1, '<< /Type /Catalog /Pages 2 0 R /Lang (fr) /ViewerPreferences << /DisplayDocTitle true >> >>')
  objet(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`)
  objet(3, `<< /Title ${hexa} /Producer (NekaLycee) /CreationDate (D:${le.toISOString().replace(/\D/g, '').slice(0, 14)}Z) >>`)
  pages.forEach((p, i) => {
    const n = 4 + i * 3; const [L, H] = p.largeur > p.hauteur ? [A4[1], A4[0]] : A4
    const e = Math.min(L / p.largeur, H / p.hauteur), l = p.largeur * e, h = p.hauteur * e
    const trace = enc.encode(`q ${l.toFixed(2)} 0 0 ${h.toFixed(2)} ${((L - l) / 2).toFixed(2)} ${((H - h) / 2).toFixed(2)} cm /I Do Q`)
    objet(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${H}] /Resources << /XObject << /I ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`)
    objet(n + 1, `<< /Length ${trace.length} >>`, trace)
    objet(n + 2, `<< /Type /XObject /Subtype /Image /Width ${p.largeur} /Height ${p.hauteur} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>`, p.jpeg)
  })
  const table = taille, nb = 4 + pages.length * 3
  ecrire(`xref\n0 ${nb}\n0000000000 65535 f \n${Array.from({ length: nb - 1 }, (_, i) => `${String(debuts[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${nb} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`)
  return new Blob(morceaux as BlobPart[], { type: 'application/pdf' })
}
/** Nom de fichier accepté par Windows, Android et iOS. */
export const nomFichier = (titre: string) => `${titre.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '').slice(0, 80) || 'document'}.pdf`
