# Partial Captioning — aider à comprendre une vidéo anglaise en temps réel

Fork de `kami-subs` avec un objectif précis : produire des sous-titres qui
**aident à comprendre** une vidéo en anglais, plutôt que des sous-titres
exhaustifs. Tout est transcrit, mais seuls les passages qui posent vraiment
problème à l'auditeur sont affichés comme aide.

## Architecture

1. **Étage acoustique, local et en temps réel.** `faster-whisper` transcrit le
   son et renvoie notamment une confiance par mot. Aucune requête réseau ni
   aucun quota. Voir `backend/partial_captioning/acoustics.py`.
2. **Étage sémantique, hors temps réel.** Un LLM note chaque segment de 0 à 10
   selon sa difficulté pour un niveau donné (par exemple `B2 technique`).
   Cette note aide à décider si le passage mérite une aide. Voir
   `backend/partial_captioning/semantic.py`.

La fusion des deux signaux et la décision d'afficher les sous-titres constituent
une étape ultérieure et ne sont pas encore spécifiées.
