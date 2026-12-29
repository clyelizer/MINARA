/** Le temps restant se déduit toujours de l'heure de fin : il reste juste si le téléphone s'endort. */
const MIN = 60_000
export const echeanceDe = (debut: number, minutes: number) => debut + minutes * MIN
export const restant = (echeance: number, maintenant: number) => Math.max(0, echeance - maintenant)
export const ecoule = (echeance: number | undefined, maintenant: number) => echeance !== undefined && maintenant >= echeance

/** Dernier seuil franchi (30 ou 5 min). Un seuil égal ou supérieur à la durée totale n'alerte pas. */
export function palier(debut: number, echeance: number, maintenant: number): 30 | 5 | null {
  const r = restant(echeance, maintenant), total = echeance - debut
  if (r <= 5 * MIN && total > 5 * MIN) return 5
  if (r <= 30 * MIN && total > 30 * MIN) return 30
  return null
}
/** « 1:05:09 » ou « 05:09 ». Arrondi à la seconde supérieure : 00:00 signifie vraiment terminé. */
export function horloge(ms: number) {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), d = (n: number) => String(n).padStart(2, '0')
  return `${h ? `${h}:` : ''}${d(Math.floor((s % 3600) / 60))}:${d(s % 60)}`
}
export function duree(minutes: number) {
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60)
  return h ? `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`
}
