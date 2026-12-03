# Données médicales à collecter (pour la référente médicale)

## État après lecture du « Guide pratique du diabète » (déc. 2026)
**Déjà couvert et intégré** (`reference-data/guide.json`, onglet *Guide* du patient, avec les renvois [1]–[15]) : règle 15-15 et seuil d'alerte 70 mg/dL, signes d'urgence, méthode de l'assiette, aliments à favoriser/limiter/éviter, repères médicaments, jours de maladie, activité physique 150–300 min/semaine, exemples de plats tunisiens (sans quantités).
**Volontairement NON fourni par le Guide, donc à collecter** : (1) valeurs nutritionnelles des aliments tunisiens ; (2) cibles glycémiques par contexte et seuils au-delà de 70 mg/dL (54, 250, TIR, CV) ; (3) horaires/nombre de repas et Ramadan ; (4) valeurs de référence des analyses ; (5) labos réels ; (6) **protocoles nationaux tunisiens** — la source [15] précise qu'aucune recommandation nationale n'est attribuée sans document officiel : à chercher auprès de la STEDIAM / du ministère. Les liens [5]–[12], [14] du Guide n'ont pas d'URL : à compléter.
⚠ Les fichiers `foods.tn.json`, `meal-guidelines.json` et `glucose-thresholds.json` sont **vides à dessein** : tout ce qui y est ajouté sera utilisé par l'app, donc ne saisir que du vérifié, avec source.

Objectif : rendre DiabLink AI réaliste. Pour chaque point, **citer la source** (OMS, IDF, ADA, Société tunisienne d'endocrinologie, table de composition des aliments ANSES-CIQUAL / INNTA Tunisie, etc.).
Les fichiers à remplir sont dans `reference-data/` (format JSON ; chaque fichier contient un modèle d'entrée `_example_…` à copier). Ne saisir que des valeurs **vérifiées et sourcées**.

## 1. Repas : quand et combien manger  (priorité 1)
Pour chaque profil (diabète type 1 / type 2 / gestationnel ; avec ou sans insuline) :
- Nombre et horaires recommandés des repas et collations (ex : 3 repas + 1-2 collations), délai max entre deux repas.
- Répartition des glucides par repas (g ou % de l'apport énergétique) ; apport glucidique journalier conseillé.
- Horaires adaptés au **Ramadan** (jeûne, suhoor/iftar, hypoglycémie, quand rompre le jeûne) — très important pour la Tunisie.
- Fenêtres de mesure de glycémie : à jeun, avant repas, 2 h après repas, au coucher ; fréquence selon le profil.
→ fichier : `reference-data/meal-guidelines.json`

## 2. Aliments tunisiens courants  (priorité 1)
Pour ~60-100 aliments/plats (couscous, pâtes, riz, pain/baguette, tabouna, brik, ojja, lablabi, makrouna, chakchouka, dattes, fruits de saison, makroudh, bambalouni, thé/boissons sucrées…) :
- Glucides / 100 g, kcal / 100 g, protéines, lipides, fibres.
- Index glycémique (faible <55, moyen 56-69, élevé ≥70) si connu.
- Portion usuelle (g) et son équivalent en mesure ménagère (1 louche, 1 poignée…).
- Aliments **recommandés / à limiter / à éviter** et alternatives.
→ fichier : `reference-data/foods.tn.json`

## 3. Seuils et cibles glycémiques  (priorité 1)
- Cibles mg/dL (ou g/L) : à jeun, avant repas, 2 h après repas, au coucher — par type de diabète, adulte / âgé / grossesse.
- Définition hypoglycémie niveaux 1 / 2 / 3 (70 / 54 mg/dL), hyperglycémie, valeurs « à signaler au médecin ».
- Temps dans la cible recommandé (TIR ≥ 70 %), CV ≤ 36 %.
- Conversion g/L ↔ mg/dL ↔ mmol/L (le patient tunisien pense souvent en g/L : **faut-il afficher g/L ?**).
→ fichier : `reference-data/glucose-thresholds.json`

## 4. Analyses de laboratoire  (priorité 2)
- Liste des analyses du suivi du diabète et leur fréquence (HbA1c tous les 3 mois, bilan lipidique, créatinine/DFG, microalbuminurie, fond d'œil…).
- Valeurs de référence (adulte H/F), unités, conditions (à jeun ?), délai habituel de résultat.
→ fichier : `reference-data/lab-tests.json`

## 5. Laboratoires réels (pour remplacer les disponibilités simulées)  (priorité 2)
3-5 laboratoires d'une même ville : nom, adresse, jours/horaires d'ouverture, durée moyenne d'un prélèvement, capacité par créneau, analyses proposées, téléphone.
→ fichier : `reference-data/labs.tn.json`

## 6. Symptômes et messages de sécurité  (priorité 2)
- Liste des symptômes à proposer à la saisie (hypo / hyper).
- Formulations **autorisées** de l'IA (descriptif) et liste des **interdits** (diagnostic, dose, traitement).
- Texte de l'avertissement légal / consentement patient (à faire relire).
- Seuils pour lesquels l'app doit afficher « contactez votre médecin / les urgences ».

## 7. Persona & validation (pour la soutenance)
2-3 profils patients réalistes (âge, type, traitement, habitudes de repas) pour générer des données de démo **synthétiques** cohérentes ; 1-2 retours d'un vrai médecin ou diabétologue sur l'utilité du résumé IA.
