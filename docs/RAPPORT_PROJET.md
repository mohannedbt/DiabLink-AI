# DiabLink AI — Rapport de projet

*Hack'n'Heal 2026 · Track 02 — Maladies systémiques et diabète · Axes A (surveillance clinique), B (accompagnement thérapeutique), C (règles hygiéno-diététiques)*
*Prototype — toutes les données de démonstration sont fictives.*

## 1. Résumé
DiabLink AI est une plateforme web qui relie **le patient diabétique, son médecin et le laboratoire d'analyses**. Le patient saisit ses glycémies et ses repas (photo analysée par IA), voit ses tendances et obtient un résumé descriptif ; il partage ses données avec son médecin **avec son accord**, échange avec lui, reçoit une prescription d'analyse, choisit un créneau réel au laboratoire (ou un prélèvement à domicile) et retrouve ses résultats. L'IA **décrit et résume** ; elle ne diagnostique pas, ne décide pas d'une urgence et ne recommande ni ne modifie aucun traitement ou dose. L'application est conçue pour les **zones rurales** (recherche par distance, téléconsultation, saisie hors ligne, écran d'urgence).

## 2. Problème et objectifs (Annexe A)
- **Problème central :** pas d'espace numérique centralisé pour le suivi quotidien et la coordination patient–médecin–laboratoire ; données dispersées (carnets, ordonnances papier, messages), déplacements évitables.
- **Causes visées :** supports multiples, transmission irrégulière, échanges peu fluides, démarches d'analyses séparées, absence d'historique partagé selon les autorisations.
- **Objectif :** faciliter la continuité du suivi et réduire les déplacements évitables, **sans remplacer** les consultations ni les décisions des professionnels.
- **Persona (fictif) :** patient qui veut suivre ses mesures facilement, que son médecin les consulte sans recopier, et organiser ses analyses sans multiplier les démarches.

## 3. Parcours et couverture de l'Annexe A

| Étape de l'Annexe | Ce que fait l'application | Statut |
|---|---|---|
| 1. Inscription et liaison au médecin | Inscription patient ; demande de suivi ; le médecin accepte ou refuse ; le patient peut révoquer à tout moment ; accès aux données uniquement après acceptation | ✅ testé |
| 2. Suivi quotidien (mesures, photos de repas, symptômes, commentaires, graphiques) | Saisie (mg/dL, g/L, mmol/L), contexte, symptômes, note ; graphique avec zone cible ; photo de repas | ✅ API testée / UI non cliquée |
| 3. Observations IA descriptives | Statistiques calculées (temps dans la cible, variabilité, GMI estimé, tendance, glycémie avant/après repas) + résumé rédigé par Gemini avec garde-fous ; repli local sans clé | ✅ repli testé / Gemini non testé (pas de clé) |
| 4. Échange médical (partage, réponse, recommandations, **proposition de consultation**) | Partage par liaison, messagerie temps réel, notifications. **La proposition de consultation n'existe pas encore** | ⚠️ partiel (tâche E1) |
| 5. Prescription d'analyse vers le laboratoire choisi | Le médecin choisit labo et analyses, option « à jeun » | ✅ testé |
| 6. Créneaux réels et confirmation | Le labo propose des créneaux calculés sur son planning moins les réservations réelles ; le patient choisit ; le labo confirme ; capacité par créneau respectée | ✅ testé |
| 7. Résultats partagés et **intégrés au suivi** | Résultats publiés au patient et au médecin ; **pas encore de courbe HbA1c dans le suivi** | ⚠️ partiel (tâche D3) |
| Espace patient / médecin / laboratoire | Patient et médecin : interface faite. Laboratoire et administrateur : **API prête, interface à faire** (tâches A, B) | ⚠️ partiel |
| Messagerie et notifications | Temps réel (SSE) + cloche | ✅ |
| Rôle de l'IA : suivi, repas, résumé, assistance à l'organisation | Voir §5 | ✅ (sauf « classer/résumer les informations utiles » : seulement le résumé) |
| Sécurité : pas de diagnostic/urgence/dose ; données fictives ; droits d'accès | Voir §6 | ✅ |
| Disponibilités de labo simulées si pas d'intégration | Planning hebdomadaire par labo, réservations réelles | ✅ |

## 4. Fonctions avancées pour les zones rurales
1. **Recherche de médecins et laboratoires par distance** : position GPS du téléphone (ou gouvernorat si refus), tri par distance (formule de haversine), rayon, téléconsultation, prélèvement à domicile, appel en un geste, lien carte. La position du patient n'est **jamais enregistrée**.
2. **Écran Urgence** (bouton rouge permanent) : appel SAMU/protection civile/contact d'urgence en un geste, repères du guide (hypoglycémie 15-15, signes d'alerte), **alerte au médecin** (dernière mesure + position si le patient l'autorise, limitée à une alerte / 2 min). L'application ne juge jamais la gravité et rappelle d'appeler les secours.
3. **Mode hors ligne** : les mesures saisies sans réseau sont gardées sur le téléphone et envoyées au retour du réseau, sans doublon (identifiant client) ; application installable (PWA) dont l'ossature se charge hors ligne ; images réduites avant envoi.
4. **Prélèvement à domicile** : le laboratoire l'annonce, le patient l'indique avec son adresse à la réservation, ce qui évite un déplacement.
5. **Guide sourcé** : chaque conseil de l'onglet Guide garde son renvoi [1]–[15] vers l'OMS, l'ADA, le CDC, le NHS, la FDA, l'IWGDF.

## 5. Rôle et limites de l'intelligence artificielle
- **Statistiques (déterministes, sans IA)** : moyenne, écart-type, coefficient de variation, temps dans la cible / en dessous / au-dessus, nombre de mesures < 70 et > 250, GMI = 3,31 + 0,02392 × glycémie moyenne (indicateur estimé, distinct de l'HbA1c de laboratoire), tendance 1re/2e moitié de période, delta avant/après repas.
- **Résumé (Gemini)** : reçoit uniquement les statistiques, les repas récents et les notes du patient ; produit résumé, observations à examiner et questions à poser au médecin, en JSON structuré.
- **Analyse de repas (Gemini vision)** : identifie les aliments, estime portions et glucides, **annonce son incertitude** (faible/moyenne/élevée) ; le patient vérifie et corrige avant d'enregistrer ; si le fichier de référence nutritionnelle est rempli, il est fourni à l'IA.
- **Garde-fous** : (1) consigne système interdisant diagnostic, urgence, traitement/dose et **prédiction de complications** ; (2) filtre de sortie (expressions interdites) qui remplace la réponse par le résumé local en cas de dépassement ; (3) avertissement affiché avec chaque résumé ; (4) sans clé ou en cas d'erreur de l'IA, repli sur le calcul local ; (5) l'IA ne décide jamais d'une urgence : l'écran Urgence est du contenu fixe.
- **Limites assumées** : l'estimation d'un repas sur photo reste approximative (sauces, huile, portions) ; le filtre de sécurité est une liste d'expressions, pas une garantie ; la qualité du résumé n'a pas encore été relue par un médecin (donnée n°16 à collecter).

## 6. Sécurité et vie privée
| Sujet | Mise en œuvre |
|---|---|
| Comptes | Inscription publique **patient uniquement** ; médecins et laboratoires créés par un administrateur ; premier admin créé depuis des variables d'environnement (aucun identifiant codé en dur) |
| Mots de passe | Hachage scrypt avec sel ; 8 caractères minimum ; limitation des essais (8 échecs / 15 min par IP + email) |
| Sessions | Jeton signé HMAC-SHA256, 7 jours ; compte suspendu ⇒ accès refusé immédiatement ; secret via `AUTH_SECRET` ou généré et stocké hors dépôt |
| Droits d'accès | Médecin : données d'un patient **seulement** avec une liaison acceptée ; révocation immédiate ; partage des repas désactivable séparément ; laboratoire : uniquement les demandes qui lui sont adressées ; **administrateur : compteurs agrégés, jamais de contenu médical** |
| Position | Patient : jamais stockée (utilisée pour une requête). Cabinet/labo : coordonnées publiques, saisies volontairement |
| Fichiers | Types limités (images, PDF), 10 Mo, noms aléatoires. **Limite connue :** `/uploads` n'exige pas d'authentification |
| Données | Fichier JSON local (`data/db.json`), écritures atomiques ; **non chiffré** : prototype, données fictives uniquement |
| Cadre légal | Non traité : voir donnée n°12 (loi tunisienne sur les données personnelles, hébergement, statut de dispositif médical — à vérifier par l'équipe) |

**Matrice des droits**

| Action | Patient | Médecin | Labo | Admin |
|---|---|---|---|---|
| Voir ses propres données | ✅ | — | — | — |
| Voir les données d'un patient | — | ✅ si lien accepté | ❌ | ❌ |
| Saisir mesures/repas | ✅ | ❌ | ❌ | ❌ |
| Résumé IA | ✅ (soi) | ✅ (patient lié) | ❌ | ❌ |
| Prescrire une analyse | ❌ | ✅ (patient lié) | ❌ | ❌ |
| Proposer des créneaux / confirmer / publier | ❌ | ❌ | ✅ | ❌ |
| Choisir un créneau | ✅ | ❌ | ❌ | ❌ |
| Créer médecins/labos, suspendre | ❌ | ❌ | ❌ | ✅ |
| Alerte d'urgence | ✅ | reçoit | ❌ | ❌ |

## 7. Architecture technique
```
 Navigateur / téléphone (PWA, React 19 + Tailwind 4 + Vite)
   ├─ file d'attente hors ligne (localStorage) ─ sync au retour du réseau
   └─ client API typé (src/lib/api.ts) + SSE (notifications temps réel)
                │ HTTPS · jeton Bearer
 Serveur Node (Express 4, TypeScript)
   ├─ app.ts        44 routes REST, validation, contrôle d'accès par rôle
   ├─ stats.ts      indicateurs glycémiques (déterministes)
   ├─ ai.ts         Gemini : résumé, analyse de repas, garde-fous
   ├─ labSlots.ts   créneaux = planning hebdo − réservations réelles
   ├─ geo.ts        distance haversine
   └─ db.ts         stockage JSON (écriture atomique séquentielle) + uploads
 reference-data/    données médicales remplies par la référente (guide, foods, seuils…)
```
**Modèle de données :** utilisateurs (patient/médecin/labo/admin), liaisons (consentement), mesures, repas, messages, notifications, demandes d'analyse (statuts : demandée → créneaux proposés → rendez-vous demandé → confirmé → résultats ; annulée), résumés IA.
**Origine :** dépôt dérivé de *Rayen59/IRM* (Express + Vite/React + Tailwind, stockage JSON, SSE conservés) ; domaine entièrement réécrit (≈ 4 000 lignes TypeScript). Le projet d'origine (plateforme d'anatomie 3D) a été retiré, ainsi que ses identifiants administrateur codés en dur.

## 8. Qualité : ce qui est vérifié et ce qui ne l'est pas
**Vérifié automatiquement (15 tests d'API de bout en bout, build et typage)** : inscription et rôles ; refus sans authentification ou avec mauvais rôle ; validation des mesures ; consentement, partage des repas et révocation ; conversion d'unités ; statistiques ; repli IA local et filtre de sécurité ; messagerie réservée aux liés ; flux laboratoire complet incluant la capacité par créneau ; suspension de compte ; recherche par distance (tri, rayon, filtres, position non stockée) ; alerte d'urgence (message, notification, limitation) ; rejeu hors ligne sans doublon ; prélèvement à domicile. Contrôle réel : serveur démarré avec données de démonstration, connexion et requêtes, page d'accueil rendue par un navigateur sans interface, manifeste et service worker servis.
**Non vérifié :** interface cliquée dans un navigateur (tâche D1) ; téléphones réels ; appels Gemini réels (aucune clé) et leur précision ; comportement hors ligne et géolocalisation sur appareil ; charge ; accessibilité.
Un bug réel a été trouvé et corrigé par les tests (écritures concurrentes du fichier de données).

## 9. Données et sources
Source médicale principale : *Guide pratique du diabète* (décembre 2026, références [1]–[15]), intégré tel quel (condensé) et sourcé. **Ce que le guide ne fournit pas** et qui reste à collecter par la référente : valeurs nutritionnelles tunisiennes, seuils et cibles au-delà de 70 mg/dL, repas/horaires et Ramadan, valeurs de référence des analyses, laboratoires et médecins réels, vérification des numéros d'urgence, protocoles nationaux (la source [15] précise qu'aucune recommandation nationale n'est attribuée sans document officiel), cadre légal, textes en arabe. Les fichiers correspondants sont **volontairement vides** : aucune valeur non sourcée ne peut atteindre un patient. Détail complet : `MEDICAL_DATA_TO_COLLECT`.

## 10. Limites et risques

| Risque / limite | Gravité | Réponse |
|---|---|---|
| Données de santé réelles sans autorisation/chiffrement | Élevée | Prototype à données fictives (Annexe) ; tâches E3, E4 et cadre légal avant tout pilote |
| Hallucination ou conseil inapproprié de l'IA | Élevée | Garde-fous en 5 couches ; relecture médicale (donnée n°16) ; jamais de décision d'urgence par l'IA |
| Estimation de glucides erronée sur photo | Moyenne | Incertitude affichée, correction obligatoire, évaluation chiffrée (D6) ; mention « indicatif » |
| Patient retardant des soins en se fiant à l'application | Élevée | Rappels d'appeler les secours, écran Urgence, textes « ne remplace pas » ; messagerie déconseillée pour l'urgence |
| Numéros d'urgence erronés | Élevée | Marqués « non vérifiés » à l'écran jusqu'à validation (donnée n°9) |
| Fichiers photos accessibles par lien | Moyenne | Noms aléatoires ; protection prévue (E3a) |
| Stockage monoserveur, sans sauvegarde automatique | Moyenne | Sauvegarde du dossier `data/` ; migration SQL (E4) |
| Disponibilités de labo simulées | Faible | Annoncé ; intégration réelle dépend des laboratoires |
| UI jamais testée sur appareil | Moyenne | Tâche D1 en priorité |

## 11. Répartition du travail et avancement
- **Fait (Claude / lead)** : backend complet, API pour les 4 rôles, tests, IA, hors ligne/urgence/recherche, espaces patient et médecin, guide, documentation.
- **Dév partenaire** : A (labo), B (admin), puis D1–D4 ; **Référente médicale** : collecte (17 données) ; **Lead** : déploiement, évaluation, E1/E3. Détail, critères d'acceptation et estimations : `HANDOFF`.

## 12. Feuille de route (après le hackathon)
1. **Avant tout pilote** : sécurité renforcée (E3), base SQL (E4), cadre légal, validation médicale du contenu et de l'IA.
2. **Pilote** avec un cabinet et un laboratoire partenaires de zone rurale : mesurer taux de saisie, temps de préparation d'une consultation, nombre de déplacements évités (hypothèses à vérifier, aucune amélioration n'est affirmée aujourd'hui).
3. **Extensions** : proposition de consultation (E1), arabe (E5), Ramadan (E6), SMS (E7), pharmacies de garde (E8), intégration réelle des disponibilités de laboratoire.

## 13. Atouts à présenter au jury
- Un parcours **complet et réel de bout en bout** (patient → médecin → labo → résultats), pas une maquette.
- **Consentement et droits d'accès** démontrables en direct (révocation immédiate).
- **IA responsable** : descriptive, incertitude affichée, garde-fous testés, repli sans IA.
- **Pensé pour le terrain** : distance, téléconsultation, hors ligne, urgence, domicile.
- **Honnêteté méthodologique** : sources citées, données absentes laissées vides, limites listées.

## 14. Script de démonstration (8 minutes) et liste de contrôle QA
*Préparer : `npm run seed`, `npm run dev`, mot de passe des comptes démo `Demo12345!`. Ouvrir deux navigateurs (patient / médecin) et un troisième pour le labo.*
1. **Patient** (`patient@demo.diablink`, Kasserine) : onglet Suivi — graphique 30 jours, indicateurs, « À noter ». Saisir **1,2 g/L** : stocké 120 mg/dL. Saisir **65** : la carte rouge « mesure basse » (règle 15-15) apparaît.
2. **Repas** : photo → analyse IA (si clé) ou saisie manuelle ; incertitude affichée ; enregistrer.
3. **Résumé IA** : générer 14 jours ; montrer observations, questions pour le médecin et l'avertissement.
4. **Mon médecin** : « Autour de ma position » (ou gouvernorat Kasserine) → les médecins triés par distance, téléconsultation ; demander le suivi à `doctor.sidibouzid@`. Décocher le partage des repas.
5. **Médecin** (`doctor@`) : accepter la demande ; fiche patient ; le partage des repas est bien refusé ; générer un résumé ; **prescrire** HbA1c au labo de Sidi Bouzid (domicile).
6. **Laboratoire** (`lab.sidibouzid@`, après tâche A) : proposer des créneaux. **Patient** : cocher « prélèvement à domicile », choisir un créneau. **Labo** : confirmer puis publier le résultat. **Patient et médecin** voient le résultat et la notification en direct.
7. **Urgence** : bouton rouge — numéros, contact `Sami (fils)`, envoyer l'alerte (médecin reçoit message + notification) ; montrer la limite d'une alerte / 2 min.
8. **Hors ligne** : mode avion, saisir une mesure → bandeau « en attente » ; réseau rétabli → envoyée.
9. **Droits** : le patient révoque la liaison → le médecin perd l'accès immédiatement.
*À vérifier à chaque étape :* aucune erreur console, textes lisibles sur téléphone, boutons utilisables au pouce, messages d'erreur compréhensibles.

## 15. Glossaire
**GMI** (indicateur de gestion de la glycémie) : estimation de l'HbA1c à partir de la glycémie moyenne ; **HbA1c** : mesure de laboratoire de l'équilibre sur ~3 mois ; **TIR** : temps passé dans la cible ; **CV** : coefficient de variation (variabilité) ; **SSE** : flux temps réel serveur→navigateur ; **PWA** : application web installable fonctionnant partiellement hors ligne ; **haversine** : formule de distance entre deux points GPS.
