"""Construit src/data/referentiel.json à partir des deux dossiers. Usage : python3 -I scripts/referentiel.py DOSSIER_A DOSSIER_B
Les programmes restent « non authentifiés ». Les coefficients viennent du Journal officiel : voir src/data/epreuves.json."""
import json, re, sys, unicodedata
A, B = sys.argv[1:3]
def lire(p): return json.load(open(p, encoding='utf-8'))
def slug(t):
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')
CL = [('10E-COM','10E','COM','10e','10e commune','Commune'),
 ('11E-L','11E','L','11e L','11e Lettres','Lettres'),('11E-SES','11E','SES','11e SES','11e Sciences économiques et sociales','Sciences économiques et sociales'),
 ('11E-S','11E','S','11e S','11e Sciences','Sciences'),
 ('TERM-TSE','TERM','TSE','TSE','Terminale Sciences exactes','Sciences exactes'),('TERM-TSEXP','TERM','TSExp','TSExp','Terminale Sciences expérimentales','Sciences expérimentales'),
 ('TERM-TSECO','TERM','TSEco','TSEco','Terminale Sciences économiques','Sciences économiques'),('TERM-TSS','TERM','TSS','TSS','Terminale Sciences sociales','Sciences sociales'),
 ('TERM-TLL','TERM','TLL','TLL','Terminale Langues et littérature','Langues et littérature'),('TERM-TAL','TERM','TAL','TAL','Terminale Arts et lettres','Arts et lettres')]
ICO = [('biologie','dna'),('math','math-operations'),('physique-chimie','atom'),('phys','atom'),('chimie','test-tube'),('svt','dna'),('philo','brain'),('sociologie','users'),('linguistique','translate'),('histoire','globe-hemisphere-west'),('geo','globe-hemisphere-west'),
 ('anglais','translate'),('lv','translate'),('francais','book-open'),('ecm','scales'),('compta','calculator'),('economie','coins'),('art','palette')]
M = {c[0]: [] for c in CL}
def nettoie(t):
    t = t.replace('Équa. diff.', 'Équations différentielles')
    t = re.sub(r'\s*\(Programme 2025\)|\s*\(APC\)', '', t)
    return re.sub(r'^UA(\d) — ', r'Unité \1 : ', t).replace(' – ', ', ').replace('–', ', ')
def ajoute(c, nom, sources, mods, nature):
    mid = f'{c}-{slug(nom)}'
    ms = []
    for i, (t, chs) in enumerate(mods, 1):
        ms.append({'id': f'{mid}-m{i}', 'titre': nettoie(t), 'chapitres': [{'id': f'{mid}-m{i}-{slug(x[0])[:48].strip("-")}', 'titre': nettoie(x[0]), 'themes': x[1]} for x in chs]})
    M[c].append({'id': mid, 'classe': c, 'nom': nom, 'icone': next((v for k, v in ICO if k in slug(nom)), 'file-text'), 'nature': nature if ms else 'intitule_seul', 'sources': [s for s in sources if 'scribd' not in s], 'modules': ms})
def depuis_a(p, cible, filtre=None):
    for s in lire(f'{A}/COUNTRIES/mali/{p}/curriculum.json')['subjects']:
        if filtre and s['id'] != filtre: continue
        nom = s['name'].replace('SVT / Biologie', 'SVT').replace('Mathématiques générales (APC)', 'Mathématiques').replace('LV1 Anglais/Arabe', 'Langue vivante 1').replace('LV1 Anglais', 'Anglais').replace('ECM', 'Éducation civique et morale')
        nom = {'LV1': 'Langue vivante 1', 'LV2': 'Langue vivante 2'}.get(nom, nom)
        if filtre is None and cible == 'TERM-TLL' and nom == 'Mathématiques': continue
        mods = [('Thèmes recensés' if re.search('BKalan', m['title']) else m['title'], [(c, []) for c in m['chapters']]) for m in s['modules']]
        ajoute(cible, nom, s['source_urls'], mods, 'plateforme')
def depuis_b(p, cible, url):
    d = lire(f'{B}/COUNTRIES/mali/{p}/curriculum.json')
    ajoute(cible, 'Mathématiques', [url], [(f'Unité {i}', [(m['original_label'], m['topics']) for m in u['modules']]) for i, u in enumerate(d['learning_units'], 1)], 'copie_programme')
depuis_a('10e_annee', '10E-COM')
depuis_a('11e_annee', '11E-SES', 'ML-11E-SES-MATH')
K = 'https://bkalan.ml/api/files/WhatsApp/'
depuis_b('11e_annee/sciences/mathematiques', '11E-S', K + '11-eme-Sciences/Mathematiques/BK_Programme_Maths_11-eme-Sciences.pdf')
for c in ('TSE','TSExp','TSEco','TSS','TAL'): depuis_a(f'terminale/serie_{c}', 'TERM-' + c.upper())
depuis_b('terminale/TLL/mathematiques', 'TERM-TLL', K + 'TLL/Mathematiques/BK_Programme_Maths_TLL.pdf')
depuis_a('terminale/serie_TLL', 'TERM-TLL')
# Programmes relus sur les copies BKalan (datées du 4/09/2013). Titres repris de la copie ou abrégés, car le texte est par endroits mal lisible.
def depuis_copie(c, nom, chemin, unites):
    m = next((x for x in M[c] if x['nom'] == nom), None)
    garde = (M[c].index(m), m['id']) if m else None
    if m: M[c].remove(m)
    ajoute(c, nom, [K + chemin], unites, 'copie_programme')
    if garde:
        n = M[c].pop(); assert n['id'] == garde[1]; M[c].insert(garde[0], n)
for x in lire('scripts/programmes_copies.json'):
    for c in x['classes']: depuis_copie(c, x['matiere'], x['chemin'], [(u['titre'], [(k['titre'], k['themes']) for k in u['chapitres']]) for u in x['unites']])
# Matières citées par l'arrêté 2014-1385 (épreuves du bac) et absentes des dossiers. Aucun chapitre connu.
JO = 'https://sgg-mali.ml/JO/2015/mali-jo-2015-31.pdf'
for c, nom in (('TERM-TSE','Chimie'),('TERM-TSE','Géologie et biologie'),('TERM-TSE','Langue vivante 1'),('TERM-TSEXP','Philosophie'),('TERM-TSEXP','Langue vivante 1'),
               ('TERM-TSECO','Géographie'),('TERM-TSECO','Philosophie'),('TERM-TLL','Linguistique'),('TERM-TAL','Mathématiques')):
    assert all(m['nom'] != nom for m in M[c]), (c, nom)
    ajoute(c, nom, [JO], [], 'intitule_seul')
# Matières attestées par une leçon du Campus FOAD Mali (ministère de l'Enseignement supérieur) sur YouTube. Aucun chapitre connu.
Y = 'https://www.youtube.com/watch?v='
for c, nom, v in (('10E-COM','SVT','xEAPKaaoA24'),('11E-L','Philosophie','aBZHxQ2TgcA'),('11E-L','Histoire-Géographie','8qkN5kQ6t_U'),
                  ('11E-SES','Économie','RYBl5qybK3o'),('11E-SES','Philosophie','pplzz5_gl8I'),('11E-SES','Histoire-Géographie','8qkN5kQ6t_U'),
                  ('11E-S','Physique-Chimie','Y26viNjn5Ho'),('11E-S','SVT','MBb9STgVSFc'),('11E-S','Histoire-Géographie','8qkN5kQ6t_U')):
    assert all(m['nom'] != nom for m in M[c]), (c, nom)
    ajoute(c, nom, [Y + v], [], 'intitule_seul')
out = {'pays': 'ML', 'verifie_le': '2026-12-29', 'classes': [dict(zip(('id','niveau','code','court','nom','serie'), c)) for c in CL], 'matieres': [m for c in CL for m in M[c[0]]]}
json.dump(out, open('src/data/referentiel.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
ids = [c['id'] for m in out['matieres'] for mo in m['modules'] for c in mo['chapitres']]
assert len(ids) == len(set(ids)), 'identifiants en double'
print({c: (len(M[c]), sum(len(mo['chapitres']) for m in M[c] for mo in m['modules'])) for c in M})
