// Adresse et clé publiques de la base. Cette clé est faite pour être visible : ce sont les règles d'accès de la base qui protègent les données.
// La clé d'administration ne doit jamais entrer dans ce dépôt.
// VITE_BASE_ADRESSE et VITE_BASE_CLE remplacent la base en ligne par une base locale. « ici » : la même adresse que le site.
const autre = import.meta.env.VITE_BASE_ADRESSE as string | undefined
export const LOCALE = !!autre
export const ADRESSE = autre === 'ici' ? globalThis.location?.origin ?? '' : autre ?? 'https://hnvpvpuhhmqmpkjhwqay.supabase.co'
export const CLE_PUBLIQUE = autre ? (import.meta.env.VITE_BASE_CLE as string) : 'sb_publishable_WPkVOYb7IthxLWr4wMY9iQ_HUXTnSQ8'
/** L'aperçu dans un cadre isolé ne peut joindre aucun serveur : il garde la démonstration locale. */
export const SERVEUR = import.meta.env.VITE_ROUTER !== 'memoire' && import.meta.env.VITE_SERVEUR !== 'non'
