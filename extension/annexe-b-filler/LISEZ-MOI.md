# Extension Brave — remplissage de l'Annexe B

## Installer (1 minute)
1. Brave → `brave://extensions` → activer **Mode développeur** (en haut à droite).
2. **Charger l'extension non empaquetée** → choisir ce dossier (`extension/annexe-b-filler`).
3. Ouvrir l'Annexe B (connecté avec votre lien personnel), cliquer l'icône de l'extension → **Remplir la fiche**.

## Ce qu'elle fait
- Remplit chaque champ en le retrouvant par son intitulé (Problème prioritaire, Proposition de valeur, …), le sélecteur Track (Track 02) et les 6 lignes du tableau « Fonctions médicales prioritaires » (besoin, critère, état).
- **Ne touche pas** aux champs déjà remplis (sauf case cochée), **ne clique pas** sur Enregistrer, n'envoie rien ailleurs : tout reste dans la page.
- Affiche ce qu'elle a rempli, ignoré, ou **n'a pas trouvé** ; pour ceux-là, la section « Copier un champ à la main » met le texte dans le presse-papiers.
- À saisir vous-même : contact principal, rôle/contribution des membres, lien de la vidéo, (site de démonstration).

## Modifier les textes
Éditer `docs/ANNEXE_B_FICHE_PROJET.md` puis `python3 scripts/build-extension.py` (régénère `data.js`), puis recharger l'extension.
