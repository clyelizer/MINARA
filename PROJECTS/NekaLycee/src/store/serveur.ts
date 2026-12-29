// Adresse et clé publiques du projet Supabase. Cette clé est faite pour être visible : ce sont les règles d'accès de la base qui protègent les données.
// La clé d'administration ne doit jamais entrer dans ce dépôt.
export const ADRESSE = 'https://hnvpvpuhhmqmpkjhwqay.supabase.co'
export const CLE_PUBLIQUE = 'sb_publishable_WPkVOYb7IthxLWr4wMY9iQ_HUXTnSQ8'
/** L'aperçu dans un cadre isolé ne peut joindre aucun serveur : il garde la démonstration locale. */
export const SERVEUR = import.meta.env.VITE_ROUTER !== 'memoire' && import.meta.env.VITE_SERVEUR !== 'non'
