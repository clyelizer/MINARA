"""Contrôle de forme des fichiers de contenu NekaLycee. Usage : python3 verifier.py DOSSIER (chapitres.json doit être à côté de ce script)."""
import json, pathlib, re, sys
ici = pathlib.Path(__file__).parent
REF = {m['id']: m for m in json.loads((ici / 'chapitres.json').read_text('utf-8'))}
err, ids, n = [], set(), [0, 0, 0]
def non(o, q): err.append(f'{o} : {q}')
def txt(o, t, mini=1):
    if not isinstance(t, str) or len(t.strip()) < mini: return non(o, 'texte absent ou trop court')
    if t.count('$') % 2: return non(o, 'nombre impair de $')
    for i, s in enumerate(t.split('$')):
        if i % 2: acc(o, s)
        elif re.search(r'\\[a-z]+|\*\*|</?[a-z]', s, re.I): non(o, f'code hors formule : {s[:50]}')
    if re.search(r'https?://', t): non(o, 'lien interdit')
    if '—' in t: non(o, 'tiret long interdit')
def acc(o, s):
    p = s.replace('\\{', '').replace('\\}', '')
    if not s.strip() or p.count('{') != p.count('}') or s.count('\\begin') != s.count('\\end') or re.search(r'[\t\f\b\r]', s): non(o, f'formule mal formée : {s[:50]!r}')
def ident(o, v, pre):
    if not isinstance(v, str) or not v.startswith(pre) or not re.fullmatch(r'[A-Za-z0-9-]+', v): non(o, f'identifiant attendu : {pre}...')
    elif v in ids: non(o, 'identifiant en double')
    ids.add(v)
for f in sorted(pathlib.Path(sys.argv[1]).glob('*.json')):
    if f.name in ('chapitres.json', 'exemple.json'): continue
    try: l = json.loads(f.read_text('utf-8'))
    except Exception as e: non(f.name, f'JSON illisible ({e})'); continue
    m = REF.get(l.get('matiere'))
    if not m or f.stem != m['id']: non(f.name, 'matière inconnue ou nom de fichier différent'); continue
    chap = {c['id'] for c in m['chapitres']}
    def place(o, x):
        if 'chapitre' in x and x['chapitre'] not in chap: non(o, 'chapitre inconnu')
    for x in l.get('fiches', []):
        n[0] += 1; o = f"{f.name} > {x.get('id')}"; ident(o, x.get('id'), m['id'] + '--f-'); place(o, x); txt(o, x.get('titre'), 4); b = x.get('blocs', [])
        if len(b) < 4: non(o, 'au moins 4 blocs')
        if not any(k.get('t') == 'exercice' for k in b): non(o, 'au moins un exercice')
        for i, k in enumerate(b, 1):
            p = f'{o} bloc {i}'; t = k.get('t')
            if t == 'formule': acc(p, k.get('texte', ''))
            elif t == 'liste': [txt(p, y) for y in (k.get('items') or [''])]
            elif t == 'exercice': txt(p, k.get('enonce'), 10); txt(p, k.get('corrige'), 5)
            elif t in ('titre', 'p', 'retenir'): txt(p, k.get('texte'))
            else: non(p, f'type inconnu {t}')
    for x in l.get('quiz', []):
        n[1] += 1; o = f"{f.name} > {x.get('id')}"; ident(o, x.get('id'), m['id'] + '--q-'); place(o, x); txt(o, x.get('titre'), 4); q = x.get('questions', [])
        if len(q) < 4: non(o, 'au moins 4 questions')
        if len(q) > 3 and len({k.get('bonne') for k in q}) == 1: non(o, 'bonne réponse toujours à la même place')
        for i, k in enumerate(q, 1):
            p = f'{o} question {i}'; txt(p, k.get('q'), 8); txt(p, k.get('explication'), 10); c = k.get('choix', []); [txt(p, y) for y in c]
            if not 3 <= len(c) <= 5 or len(set(c)) != len(c): non(p, '3 à 5 choix, tous différents')
            if not isinstance(k.get('bonne'), int) or not 0 <= k['bonne'] < len(c): non(p, 'indice « bonne » invalide')
    ok = ['Sujet d’entraînement'] if m['classe'].startswith('TERM') else ['Devoir', 'Composition']
    for x in l.get('sujets', []):
        n[2] += 1; o = f"{f.name} > {x.get('id')}"; ident(o, x.get('id'), m['id'] + '--s-'); txt(o, x.get('titre'), 4)
        if x.get('type') not in ok: non(o, f'type attendu : {ok}')
        if not x.get('exercices'): non(o, 'aucun exercice')
        for i, e in enumerate(x.get('exercices', []), 1):
            p = f'{o} exercice {i}'; txt(p, e.get('titre'), 3); txt(p, e.get('enonce'), 5)
            if 'formule' in e: acc(p, e['formule'])
            if not e.get('questions'): non(p, 'aucune question')
            for k in e.get('questions', []):
                txt(p, k.get('enonce'), 5)
                if not isinstance(k.get('corrige'), list) or not k['corrige']: non(p, 'corrigé absent, liste attendue')
                else: [txt(p, y) for y in k['corrige']]
print('\n'.join(err) or 'Aucune erreur de forme.'); print(f'{n[0]} fiches, {n[1]} quiz, {n[2]} sujets, {len(err)} erreur(s).'); sys.exit(bool(err))
