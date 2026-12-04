# Annexe B — Fiche projet DiabLink AI (textes à copier dans le formulaire)

**À enregistrer avant le vendredi 4 décembre, 22:00 (heure de Tunis).** Chaque bloc ci-dessous correspond à un champ du formulaire ; les crochets **[ ]** sont à compléter par l'équipe. Aucune donnée patient identifiable : toutes les données de démonstration sont fictives.

## 1. L'équipe et le projet
**Nom de la solution :** DiabLink AI
**Track / axes :** Track 02 — Maladies systémiques et diabète (axes A surveillance clinique, B accompagnement thérapeutique, C règles hygiéno-diététiques)
**Contact principal :** [Nom, e-mail ou téléphone]
**Membres** (nom — rôle — contribution) : à remplir par chacun
- Yassmin Jedidi — [rôle] — [contribution]
- mohanned bentaleb — [rôle] — [contribution]
- Aziz Haffouz — [rôle] — [contribution]
- Nour Ayadi — [rôle] — [contribution]
- Med Rayen Bouazizi — [rôle] — [contribution]

## 2. Le problème et les utilisateurs
**Problème prioritaire**
Une personne diabétique vit entre deux consultations avec un suivi éclaté : carnet papier, ordonnances, messages, résultats d'analyses séparés. Son médecin découvre son historique pendant la consultation, et chaque étape (prescription, rendez-vous au laboratoire, retour des résultats) est un déplacement, parfois de plusieurs heures pour les patients éloignés des villes. En cas de malaise, il n'existe pas d'interlocuteur identifié et prévenu.

**Utilisateurs visés**
Principal : le patient diabétique (type 1, 2 ou gestationnel), y compris en zone rurale. Acteurs concernés : son médecin (diabétologue, généraliste), le laboratoire d'analyses, et un administrateur qui gère les comptes professionnels.

**Réalité du besoin**
Sources : Guide pratique du diabète (déc. 2026, 15 références renvoyées information par information) et réponse documentée de la référente médicale de l'équipe (CIQUAL/ANSES, ADA, IDF-DAR, NICE, KDIGO). Observations : dispersion des données, déplacements en cascade, accès inégal aux spécialistes et aux laboratoires selon les gouvernorats. Aucune statistique n'est avancée sans source.

**Évolution depuis l'idéation**
L'idée de départ était une plateforme générique ; elle a été recentrée sur la coordination patient–médecin–laboratoire. Nous avons ajouté, après discussion avec la référente médicale : le consentement par médecin, les fonctions pour zones rurales (recherche par GPS, écran Urgence, saisie hors ligne, prélèvement à domicile), une IA strictement descriptive, et une approche « aucune donnée médicale sans source » avec import des données de la référente.

## 3. La solution
**Solution en une phrase**
DiabLink AI permet au patient diabétique de suivre sa glycémie et ses repas, de les partager avec son médecin avec son accord, et d'obtenir ses analyses via son laboratoire sur un seul parcours, pour réduire les ruptures de suivi et les déplacements, même loin des villes.

**Proposition de valeur**
Aujourd'hui : carnet papier, trois acteurs sans lien, trajets multiples. Avec DiabLink : un parcours unique (mesures → résumé clair → partage consenti → prescription → créneau réel → résultats en direct), une IA qui aide à comprendre sans jamais décider, et des fonctions pensées pour le terrain : médecins et laboratoires près de soi, Urgence en un geste avec alerte au médecin, saisie sans réseau, prélèvement à domicile, application installable.

**Fonctions médicales prioritaires**

| Besoin / fonction | Critère et preuve / test | État |
|---|---|---|
| Suivi glycémique quotidien (mesures, contexte, symptômes, g/L – mg/dL – mmol/L) | Statistiques réelles (temps dans la cible, variabilité, GMI indicatif, tendance) ; tests d'API automatiques et tests navigateur | Satisfaite |
| Résumé et observations descriptives, analyse de repas sur photo | Résumé Gemini généré à partir des statistiques, sans diagnostic ni dose ; filtre de sécurité testé ; incertitude affichée ; évaluation sur 20 vraies photos et relecture médicale prévues | Partielle |
| Partage patient ↔ médecin avec consentement, messagerie, notifications | Lien à accepter, partage des repas au choix, retrait immédiat, notifications en temps réel ; tests d'accès et de révocation | Satisfaite |
| Prescription d'analyses → créneaux → rendez-vous → résultats | Créneaux calculés sur les réservations réelles, confirmation, publication des résultats au patient et au médecin ; testé de bout en bout (comptes de démonstration) | Satisfaite |
| Accès en zone rurale : recherche par GPS, Urgence, hors ligne, domicile | Tri par distance, alerte au médecin, file hors ligne sans doublon, prélèvement à domicile ; testés en navigateur, essai sur téléphone en cours | Satisfaite |
| Résultats d'analyses intégrés au suivi (HbA1c dans le graphique) | Résultats visibles par le patient et le médecin ; affichage dans la courbe de suivi à venir | Partielle |

## 4. Intégration de l'IA et validation médicale
**Rôle de l'IA et données**
Modèle Gemini 2.5 Flash, deux tâches. (1) Résumé pour la consultation : entrées = statistiques calculées de façon déterministe, repas récents, notes du patient ; sorties structurées = résumé, observations à examiner, questions à poser au médecin. (2) Analyse d'un repas sur photo : entrée = image + indication facultative ; sortie = aliments, portions, glucides estimés et niveau d'incertitude, guidés par une table de plats tunisiens (statut « à vérifier »). Les indicateurs (temps dans la cible, CV, GMI, tendance, avant/après repas) ne sont pas produits par l'IA mais calculés par le code.

**Explicabilité et traçabilité**
Chaque résumé affiche les chiffres sur lesquels il repose, le tableau glycémie avant/après repas, le moteur utilisé (Gemini ou calcul local) et l'avertissement. Les estimations de repas affichent leur incertitude et sont corrigées par le patient avant enregistrement ; le GMI est présenté comme indicatif, distinct de l'HbA1c de laboratoire. Chaque information du guide garde son renvoi [1]–[15], et chaque donnée importée doit avoir une source.

**Validation médicale**
Faite : intégration d'un guide sourcé (15 références) et réponse documentée de la référente médicale (sources internationales, limites, règles de sécurité) appliquée au produit. Prévue et préparée : relecture par un diabétologue de 5 cas fictifs (hypoglycémie, hyperglycémie, repas photographié, symptômes inquiétants, données insuffisantes), évaluation exploratoire de l'analyse de repas sur 20 photos, vérification par appel d'un échantillon de laboratoires de l'annuaire. Aucune précision médicale n'est revendiquée à ce stade.

**Sécurité et limites**
Cinq garde-fous : consigne système interdisant diagnostic, urgence, dose, traitement et prédiction de complications ; filtre de sortie ; repli sur un moteur local ; avertissement systématique ; revue humaine par le médecin. L'estimation d'un repas sur photo reste approximative (sauces, huile, portions). Confidentialité : consentement par médecin, retrait immédiat, mots de passe hachés, jetons signés, limitation des tentatives, HTTPS en production, administrateur limité à des compteurs, position du patient jamais enregistrée. Prototype à données fictives ; avant toute donnée réelle : examen juridique (loi 2004-63, INPDP), chiffrement au repos et validation médicale du contenu.

## 5. Impact et faisabilité
**Impact utilisateur**
Avant : suivi papier, rendez-vous et résultats en plusieurs déplacements, consultation préparée de mémoire. Après : historique et résumé prêts avant la consultation, prescription, réservation et résultats dans l'application, urgence signalée au médecin. Indicateurs à mesurer lors d'un pilote : taux de saisie des mesures, temps de préparation d'une consultation, nombre de déplacements évités. Aucun gain chiffré n'est affirmé avant ce pilote.

**Ergonomie et accessibilité**
Interface en français, saisie en g/L par défaut (mg/dL et mmol/L au choix), boutons d'appel directs, application installable et utilisable sur téléphone (vérifié sans débordement d'écran), annuaire des laboratoires bilingue arabe/français avec écriture de droite à gauche. Interface entièrement en arabe : prévue.

**Coûts et contraintes**
Technologies ouvertes (React, Node/Express, TypeScript). Coûts : hébergement d'un petit serveur avec disque persistant et usage de l'API Gemini (niveau gratuit pour la démonstration). Dépendances : clé d'API IA, HTTPS pour la géolocalisation et l'installation sur téléphone. Compromis : stockage simple en fichier pour le prototype, base SQL pour un pilote.

**Passage à l'échelle**
Application conteneurisée (une image Docker), API par rôles, données séparées du code. Étapes prévues : base SQL, sauvegardes automatiques, plusieurs instances, supervision. Les données médicales (aliments, analyses, seuils, repères) s'ajoutent par import de fichier sans modifier le code, ce qui facilite la maintenance et l'extension à d'autres régions.

## 6. Avancement et livrables
**État du projet**
Logiciel (pas de matériel). Fonctionne : espaces patient, médecin, laboratoire et administrateur ; suivi et statistiques ; résumé IA et analyse de repas ; consentement et messagerie en temps réel ; prescription, créneaux, résultats ; recherche par GPS, Urgence, hors ligne, domicile ; site public (guide, annuaire de 27 laboratoires) ; application installable et projet Android. Vérifié par 18 tests d'API et 45 contrôles dans un vrai navigateur. Simulé : patients, médecins et laboratoires de démonstration (données fictives). En cours : essais sur téléphone réel, vérification de l'annuaire.

**Dépôt GitHub :** https://github.com/mohannedbt/DiabLink-AI
**Pitch :** https://github.com/mohannedbt/DiabLink-AI/blob/main/docs/final/DiabLink_AI_Pitch.pdf
**Architecture :** https://github.com/mohannedbt/DiabLink-AI/blob/main/docs/RAPPORT_PROJET.md (section 7, architecture ; section 8, qualité ; guide d'équipe : docs/HANDOFF.md)
**Démo (4–5 min) :** [lien de la vidéo — voir le script ci-dessous]
**Site de démonstration (facultatif) :** [URL de l'hébergement, comptes dans le README]

**Suite du projet**
Validations : relecture par un diabétologue, validation des données nutritionnelles par une diététicienne, vérification des laboratoires, avis juridique (INPDP). Ressources : un cabinet et un laboratoire partenaires en zone rurale pour un pilote, hébergement avec sauvegardes, base de données SQL, interface en arabe, mode Ramadan, SMS de secours.

---
## Script de la vidéo de démonstration (4 min 30)
1. **0:00–0:25 — Accroche** : le problème (trois acteurs, aucun lien), puis l'accueil du site.
2. **0:25–1:25 — Patient** (`patient@demo.diablink`) : saisie 0,62 g/L → carte « mesure basse » (règle 15-15) ; courbe ; résumé Gemini.
3. **1:25–2:00 — Repas** : photo d'un plat → estimation avec incertitude → correction → enregistrement.
4. **2:00–2:40 — Rural** : « près de moi » (GPS), bouton Urgence (appels + alerte au médecin) ; mode avion : saisie hors ligne puis synchronisation.
5. **2:40–3:20 — Médecin** (`doctor@demo.diablink`) : vue du patient, alerte reçue, prescription d'analyse.
6. **3:20–4:00 — Laboratoire** (`lab@demo.diablink`) : proposition de créneaux, réservation du patient (à domicile), confirmation, résultats reçus en direct.
7. **4:00–4:30 — Admin et conclusion** : import d'un fichier CSV de données médicales ; phrase finale « Moins de trajets. Plus de soins, mieux partagés. »
Mot de passe des comptes de démonstration : `Demo12345!`. Répéter une fois avant d'enregistrer.
