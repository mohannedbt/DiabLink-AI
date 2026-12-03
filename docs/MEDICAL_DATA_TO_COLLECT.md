# DiabLink AI — Données à collecter (liste complète)

**Pour :** la référente médicale (et l'équipe pour les données de terrain). **Objectif :** rendre l'application réaliste et défendable devant un jury médical.

## Règles d'or
1. **Une source par donnée** (institution, document, page, date). Une donnée sans source ne doit pas entrer dans l'app.
2. **Mieux vaut vide que faux.** Les fichiers `reference-data/*.json` sont volontairement **vides** : ce qu'on y met est utilisé tel quel par l'application (analyse IA des repas, repères affichés au patient, seuils d'alerte…).
3. **Aucun conseil de dose / traitement / diagnostic** dans ce qu'on fournit. L'application est descriptive.
4. **Données patients : uniquement fictives** pour la démo (Annexe A). Pour les labos/médecins réels : leur **accord écrit** avant d'utiliser leurs coordonnées.

## Ce qui est déjà couvert (Guide pratique du diabète, déc. 2026)
Intégré dans `reference-data/guide.json` et dans l'onglet *Guide* (chaque phrase garde son renvoi [1]–[15]) : règle 15-15 et seuil d'alerte 70 mg/dL, signes d'urgence, méthode de l'assiette, aliments à favoriser/limiter/éviter, repères médicaments, jours de maladie, activité physique, exemples de plats tunisiens (sans quantités).
**À faire sur ce guide :** (a) compléter les URL manquantes des sources [5]–[12] et [14] ; (b) faire valider le texte condensé par un médecin ; (c) ajouter l'arabe (voir §9).

## Tableau de collecte

| # | Donnée à collecter | Où elle sert dans l'app | Fichier | Prio. |
|--|------------------------------|--------------------|-------|--|
| 1 | **Valeurs nutritionnelles des aliments tunisiens** (60–100 aliments/plats : couscous, pain, pâtes, riz, brik, ojja, lablabi, makrouna, chakchouka, dattes, fruits de saison, pâtisseries, boissons sucrées) : glucides, kcal, protéines, lipides, fibres pour 100 g, index glycémique si connu, portion usuelle en g et en mesure ménagère | Table de référence envoyée à l'IA qui analyse les photos de repas ; suggestions de saisie | `foods.tn.json` | **1** |
| 2 | **Seuils et cibles glycémiques** par contexte (à jeun, avant repas, 2 h après repas, coucher) et par profil (adulte, âgé, grossesse, type 1/2) ; définition hypoglycémie niveau 2 (valeur), seuil d'hyperglycémie « à signaler », objectif de temps dans la cible, variabilité acceptable. *Le Guide ne donne que 70 mg/dL et précise que les seuils sont personnalisés.* | Alertes descriptives et indicateurs (aujourd'hui des valeurs par défaut codées en dur : 54, 250, CV 36 %, cible 70–180) | `glucose-thresholds.json` | **1** |
| 3 | **Fréquence et moments de mesure** conseillés selon le profil (à jeun, avant/après repas, coucher), nombre de mesures par semaine | Rappels et message « peu de mesures » | `glucose-thresholds.json` | 2 |
| 4 | **Repas : nombre, horaires, délai maximal entre repas, répartition des glucides** par profil — *si* une source valide existe (le Guide dit « individualiser ») | Carte « Repères : quand et combien manger » | `meal-guidelines.json` | 2 |
| 5 | **Ramadan** : conduite du jeûne chez le patient diabétique (qui peut jeûner, quand rompre, adaptation de la surveillance, horaires suhoor/iftar) | Mode Ramadan (à développer) | `meal-guidelines.json` | **1** (Tunisie) |
| 6 | **Analyses de laboratoire du suivi** : liste, fréquence (HbA1c, lipides, créatinine/DFG, microalbuminurie…), unités, valeurs de référence H/F, à jeun ou non, délai de résultat | Formulaire de prescription et préremplissage des résultats par le labo | `lab-tests.json` | 2 |
| 7 | **Laboratoires réels** (3–5 par ville/gouvernorat, avec accord) : nom, adresse, coordonnées GPS, téléphone, jours/horaires, durée d'un prélèvement, capacité par créneau, prélèvement à domicile (oui/non) | Remplace les créneaux simulés ; recherche « près de moi » | `labs.tn.json` | 2 |
| 8 | **Médecins** (généralistes/diabétologues, avec accord) en zones rurales : gouvernorat, adresse, GPS, téléphone, téléconsultation (oui/non) | Recherche « près de moi » | via compte admin | 2 |
| 9 | **Numéros d'urgence** : confirmer SAMU 190, Protection civile 198, Police 197, Garde nationale 193 ; existe-t-il un numéro régional/gouvernorat plus pertinent ? | Écran Urgence | `emergency.json` | **1** (sécurité) |
| 10 | **Messages de sécurité** : symptômes à proposer à la saisie (hypo/hyper), formulations autorisées et interdites pour l'IA, texte d'avertissement, quand écrire « contactez votre médecin / les secours » | Prompt IA, filtre de sécurité, écrans | `docs` + `server/ai.ts` | **1** |
| 11 | **Protocoles tunisiens officiels** (STEDIAM, ministère de la Santé, INNTA) : existe-t-il des recommandations nationales sur le suivi/les objectifs ? *La source [15] du Guide précise qu'aucune n'est attribuée sans document officiel.* | Crédibilité ; alignement des seuils | références | 2 |
| 12 | **Cadre légal** : protection des données de santé en Tunisie (loi organique 2004-63 et INPDP — *à vérifier*), consentement patient, hébergement des données, statut « dispositif médical » d'un outil d'IA | Texte de consentement, slide « conformité » | document | 2 |
| 13 | **Textes en arabe** (et si possible dialecte simple) : guide, écran Urgence, règle 15-15, libellés des symptômes — relus par un médecin | Interface bilingue (à développer) | `guide.json` (champ `ar`) | 2 |
| 14 | **Pharmacies de garde** par gouvernorat : source officielle et format des données | Fonction optionnelle | `pharmacies-garde.json` | 3 |
| 15 | **Personas de démo** (2–3, dont un rural) : âge, type de diabète, habitudes de repas, horaires de mesure → pour générer des données **synthétiques** cohérentes | Seed de démonstration | `server/seed.ts` | 2 |
| 16 | **Validation par un vrai médecin** : relecture du résumé IA (utile ? trompeur ? trop long ?) sur 5 cas fictifs ; retour écrit | Preuve pour le jury | document | **1** |
| 17 | **Évaluation de l'analyse de repas** : 20 photos de plats tunisiens avec estimation de glucides par une diététicienne, pour comparer à l'IA | Mesure de précision à présenter honnêtement | tableur | 2 |

## Format d'une entrée (exemple vide, à copier)
Chaque fichier JSON contient un modèle `_example_entry` à copier ; remplir la liste (`foods`, `profiles`, `tests`, `labs`, `pharmacies`) et **toujours renseigner `source`**. Redémarrer le serveur après modification.

## Livrables attendus de la référente
- Fichiers JSON remplis (ou un tableur par thème que le développeur convertit).
- Un document « Sources » listant chaque référence avec lien et date de consultation.
- Une relecture signée (même informelle) du Guide intégré et des garde-fous de l'IA.

## Questions ouvertes à trancher avec elle
- Afficher la glycémie en **g/L** par défaut pour le patient tunisien ? (l'app accepte déjà mg/dL, g/L, mmol/L)
- Quels symptômes proposer par défaut ? Faut-il ajouter « activité physique récente » et « médicaments pris » à la saisie ?
- À partir de quelle valeur le message « contactez votre médecin » doit-il apparaître, et avec quelle formulation ?
