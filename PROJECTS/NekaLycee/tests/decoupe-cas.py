"""Produit des cas de découpe avec la version Python. Usage : python3 decoupe-cas.py <corpus> [tout] > cas.json"""
import glob, json, sys
sys.dont_write_bytecode = True; sys.path.insert(0, sys.argv[1] + '/moteur')
from decoupe import decouper_texte
T = ["", "Durée 2 h\n\n**Exercice 1** : suites\ntexte assez long pour compter ici vraiment deux lignes\n\n## Exercice II\nun autre texte assez long pour compter vraiment ici",
     "Exercice 1\n" + "mot " * 20 + "\nProblème........10 pts\n" + "mot " * 20, "\n".join(f"Q{n}. Une question suffisamment longue pour compter ici\nA. un\nB. deux" for n in range(24, 31)),
     "\n".join(f"{n}) Déduire de la question précédente la valeur demandée" for n in range(1, 8)), "Exercice 1\n" + "mot long " * 12 + "\n**Exercice 2**\nvoir\nExercice 3\n" + "mot fin " * 12,
     "Sujet 1 : dissertation sur la liberté\ntexte\nSujet 2 : commentaire\ntexte", "Partie A\n" + "mot " * 20 + "\nPartie B\n" + "mot " * 20, "Premier exercice\n" + "été " * 20 + "\nDeuxième exercice\n" + "mot " * 20,
     "Exercice 1\n" + "mot " * 20 + "\n<!-- page 2 -->\nExercice 1 (suite)\n" + "mot " * 20 + "\nExercice 2\n" + "un deux " * 10, "\n".join(f"{n}. Quel est le bon choix parmi ces trois\n(a) un\n(b) deux" for n in range(1, 8)),
     "Exercice 1\n" + "mot " * 20 + "\nExercice 2\n" + "mot " * 20 + "\nExercice 1\n" + "autre " * 20 + "\nExercice 4\n" + "encore " * 20]
if len(sys.argv) > 2:
    for f in sorted(glob.glob(sys.argv[1] + '/' + sys.argv[2] + '/*/exercices.json')):
        p = json.load(open(f)); T.append('\n'.join([p['entete'] or ''] + [e['markdown'] for e in p['exercices']]))
R = [dict(texte=t, methode=d['methode'], alertes=d['alertes'], exercices=[[e['numero'], e['libelle'], e['debut'], e['fin'], e['epreuve']] for e in d['exercices']]) for t in T for d in [decouper_texte(t)]]
json.dump(R, sys.stdout, ensure_ascii=False, separators=(',', ':'))
