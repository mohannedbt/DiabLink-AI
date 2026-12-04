#!/usr/bin/env python3
"""Builds the final PDFs (docs/final) from docs/*.md + brand/. Needs: pandoc, google-chrome. Run from repo root."""
import base64, pathlib, re, subprocess, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS, OUT, CSS = ROOT / 'docs', ROOT / 'docs' / 'final', ROOT / 'scripts' / 'docs.css'
LOGO = 'data:image/svg+xml;base64,' + base64.b64encode((ROOT / 'brand' / 'logo-horizontal.svg').read_bytes()).decode()
DATE = '3 décembre 2026'
JOBS = [  # md, output name, title, subtitle, audience, toc
 ('RAPPORT_PROJET.md', 'DiabLink_AI_Rapport_de_projet.pdf', 'Rapport de projet', 'Plateforme de suivi du diabète et de coordination des soins patient – médecin – laboratoire', 'Jury, partenaires, équipe', True),
 ('MEDICAL_DATA_TO_COLLECT.md', 'DiabLink_AI_Donnees_a_collecter.pdf', 'Données à collecter', 'Liste complète des données médicales et de terrain nécessaires pour rendre l’application réaliste', 'Référente médicale', False),
 ('ANNEXE_B_FICHE_PROJET.md', 'DiabLink_AI_Annexe_B_textes_a_copier.pdf', 'Annexe B — textes à copier', 'Fiche projet du jury : un texte par champ du formulaire', 'Équipe (à compléter avant 22:00)', False),
 ('HANDOFF.md', 'DiabLink_AI_Guide_equipe_et_taches.pdf', 'Guide d’équipe et tâches', 'Qui fait quoi : état d’avancement, tableau des tâches, détail et critères d’acceptation', 'Développeurs et lead', False),
]
def chrome(html: pathlib.Path, pdf: pathlib.Path):
    r = subprocess.run(['google-chrome', '--headless', '--no-sandbox', '--disable-gpu', '--allow-file-access-from-files', '--no-pdf-header-footer', f'--print-to-pdf={pdf}', html.as_uri()], capture_output=True, text=True)
    if not pdf.exists(): sys.exit(r.stderr)
tmp = pathlib.Path(tempfile.mkdtemp())
OUT.mkdir(exist_ok=True)
for md, name, title, sub, who, toc in JOBS:
    html = tmp / (md + '.html')
    cmd = ['pandoc', str(DOCS / md), '-s', '--metadata', f'title={title}', '-c', str(CSS), '--embed-resources', '--resource-path', str(DOCS), '-f', 'markdown+pipe_tables+implicit_figures-smart', '-o', str(html)]
    if toc: cmd += ['--toc', '--toc-depth=2']
    subprocess.run(cmd, check=True)
    t = html.read_text()
    t = re.sub(r'<header id="title-block-header">.*?</header>', '', t, flags=re.S)
    cover = f'''<section class="cover"><div class="band"></div><img class="logo" src="{LOGO}" alt="DiabLink AI">
<div class="kicker">Hack’n’Heal 2026 · Track 02 · Diabète</div><h1 class="title">{title}</h1><p class="sub">{sub}</p>
<div class="meta"><div><b>Version finale 1.0</b><br>{DATE}</div><div><b>Pour</b><br>{who}</div><div><b>Statut</b><br>Prototype · données de démonstration fictives</div></div></section>'''
    t = t.replace('<body>', '<body>' + cover, 1)
    html.write_text(t)
    chrome(html, OUT / name)
    print('built', name)
# brand sheet
sheet = ROOT / 'brand' / 'charte-graphique.html'
chrome(sheet, OUT / 'DiabLink_AI_Charte_graphique.pdf'); print('built DiabLink_AI_Charte_graphique.pdf')
