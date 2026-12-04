# DiabLink AI — Rapport de projet

*Hack'n'Heal 2026 · Track 02 — Maladies systémiques et diabète · Axes A (surveillance clinique), B (accompagnement thérapeutique), C (règles hygiéno-diététiques)*
*Prototype — toutes les données de démonstration sont fictives.*

## 1. Résumé
DiabLink AI est une plateforme web qui relie **le patient diabétique, son médecin et le laboratoire d'analyses**. Le patient saisit ses glycémies et ses repas (photo analysée par IA), voit ses tendances et obtient un résumé descriptif ; il partage ses données avec son médecin **avec son accord**, échange avec lui, reçoit une prescription d'analyse, choisit un créneau réel au laboratoire (ou un prélèvement à domicile) et retrouve ses résultats. L'IA **décrit et résume** ; elle ne diagnostique pas, ne décide pas d'une urgence et ne recommande ni ne modifie aucun traitement ou dose. L'application est conçue pour les **zones rurales** (recherche par distance, téléconsultation, saisie hors ligne, écran d'urgence). Elle intègre un **annuaire de 27 laboratoires** (8 gouvernorats) fourni par l'équipe, un **guide médical sourcé**, une identité visuelle propre et un site public consultable sans compte.

![Accueil public](img/landing-desktop.jpg)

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
| Annuaire des laboratoires (fourni par l'équipe) | 27 laboratoires, recherche par nom/ville/adresse (arabe et latin), gouvernorat, prélèvement à domicile, distance approximative ; **publics, sans compte** ; marqués « non vérifiés » | ✅ testé |
| Espace patient / médecin / laboratoire | Les quatre espaces ont une interface : patient, médecin, **laboratoire** (demandes, créneaux, confirmation, résultats, horaires) et **administrateur** (comptes, import des données) ; testés dans le navigateur | ✅ testé |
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

## 4 bis. Site public, annuaire et identité visuelle
**Accessible sans compte :** accueil (problème, parcours, trois espaces, atouts ruraux, compteurs réels), **Guide** sourcé (9 rubriques, 15 références), **Annuaire des laboratoires**, **Urgence** (numéros + signes d'alerte du guide). Un patient sans compte peut donc déjà trouver un laboratoire proche et consulter le guide ; les données personnelles et les comptes médecins ne sont jamais publics.
**Annuaire (27 laboratoires, Tunis, Ariana, Ben Arous, Sfax, Sousse, Monastir, Gabès, Gafsa)** : transcrit à la main depuis le document de l'équipe (noms et adresses en arabe conservés, affichés de droite à gauche ; téléphones cliquables avec indicatif +216). **Limites assumées :** pas d'horaires, pas de coordonnées GPS (la distance est calculée au centre du quartier et affichée « ≈ »), prélèvement à domicile indiqué pour un seul laboratoire, aucune couverture des régions rurales de l'intérieur (Kasserine, Sidi Bouzid, Kairouan, Jendouba…), et le document source se termine par un avertissement de type IA : **chaque fiche est affichée « non vérifiée — appelez pour confirmer »**. Ces laboratoires ne sont **pas** des comptes de la plateforme : ils ne peuvent ni recevoir de prescription ni proposer de créneaux (seuls les comptes « Sur DiabLink » le peuvent).
**Identité visuelle :** goutte de glucose (le suivi) + courbe de pouls (le soin) + nœud orange (le lien entre acteurs) ; vert-bleu médical `#0d9488`, encre `#0f172a`, accent `#f97316` ; typographie Inter / Plus Jakarta Sans ; fichiers vectoriels et PNG dans `brand/` (voir *Charte graphique*). Icônes PNG et « maskable » pour l'installation sur téléphone.

![Annuaire public des laboratoires](img/labs-public.jpg)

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
   ├─ app.ts        49 routes REST (dont 2 publiques), validation, contrôle d'accès par rôle
   ├─ stats.ts      indicateurs glycémiques (déterministes)
   ├─ ai.ts         Gemini : résumé, analyse de repas, garde-fous
   ├─ labSlots.ts   créneaux = planning hebdo − réservations réelles
   ├─ geo.ts        distance haversine
   └─ db.ts         stockage JSON (écriture atomique séquentielle) + uploads
 reference-data/    données médicales remplies par la référente (guide, foods, seuils…) ; importables par l'admin (CSV/JSON validé)
```
**Déploiement et mobile :** `Dockerfile` (image unique, volume `/data` pour la base, les photos et les données importées), `render.yaml` (test gratuit, données éphémères) et `render.paid.yaml` (production avec disque persistant) ; HTTPS imposé, en-têtes de sécurité (HSTS, anti-framing) en production ; application installable (PWA) et projet Android Capacitor (`android/`) qui charge le site déployé. Guides : `docs/DEPLOY.md`, `docs/MOBILE.md`.

**Modèle de données :** utilisateurs (patient/médecin/labo/admin), liaisons (consentement), mesures, repas, messages, notifications, demandes d'analyse (statuts : demandée → créneaux proposés → rendez-vous demandé → confirmé → résultats ; annulée), résumés IA.
**Origine :** dépôt dérivé de *Rayen59/IRM* (Express + Vite/React + Tailwind, stockage JSON, SSE conservés) ; domaine entièrement réécrit (≈ 6 000 lignes TypeScript/JavaScript, tests compris). Le projet d'origine (plateforme d'anatomie 3D) a été retiré, ainsi que ses identifiants administrateur codés en dur.

## 8. Qualité : ce qui est vérifié et ce qui ne l'est pas
**1) Tests d'API automatiques — 18 tests, tous réussis (`npm test`)** : inscription et rôles ; refus sans authentification ou avec mauvais rôle ; validation des mesures ; consentement, partage des repas et révocation ; conversion d'unités ; statistiques ; repli IA local et filtre de sécurité ; messagerie réservée aux liés ; flux laboratoire complet avec capacité par créneau ; suspension de compte ; recherche par distance (tri, rayon, filtres, position non stockée) ; alerte d'urgence (message, notification, limitation) ; rejeu hors ligne sans doublon ; prélèvement à domicile ; annuaire public (27 fiches, recherche arabe/latin, tri par distance, aucune prescription possible vers l'annuaire) ; guide et numéros publics sans fuite de données privées.
**2) Tests navigateur réels — 29 contrôles, tous réussis (`npm run qa`)** : Chrome piloté sur l'application construite et amorcée, avec géolocalisation simulée (Kasserine) et coupure réseau. Parcours couverts : pages publiques ; connexion ; saisie en g/L convertie ; carte « mesure basse » ; **file hors ligne puis synchronisation** ; écran Urgence et alerte (reçue par le médecin) ; recherche autour de ma position ; annuaire avec noms arabes ; profil ; guide ; repas manuel ; résumé local ; fiche patient côté médecin ; prescription vers un laboratoire de la plateforme ; réservation **à domicile** ; résultats et notification en direct ; absence de débordement horizontal sur téléphone.

**2 bis) Tests navigateur — espaces laboratoire et administrateur, 16 contrôles, tous réussis (`npm run qa:staff`)** : le laboratoire propose des créneaux réels, confirme le rendez-vous choisi par le patient (mise à jour en direct), publie les résultats reçus par le patient, modifie ses horaires ; l'administrateur voit des compteurs seulement, crée et suspend un compte, charge un CSV (aperçu qui signale la ligne invalide sans rien écrire, puis import), règle les seuils ; absence de débordement sur téléphone. Les données importées sont aussitôt servies aux patients.
**3) Défauts réels trouvés par ces tests puis corrigés :** boutons d'en-tête déformés sur téléphone ; débordement horizontal de la page sur 390 px (en-tête, messagerie avec un lien long, onglet Cabinet) ; barre d'onglets tronquée sur ordinateur ; message d'erreur qui restait affiché après le retour du réseau ; dernière date du graphique coupée ; (côté serveur, trouvé plus tôt) écritures concurrentes du fichier de données.
**4) Non vérifié :** téléphones physiques (seulement un émulateur de taille d'écran) ; géolocalisation et mode hors ligne sur appareil réel et en HTTPS ; **précision des estimations de repas** (Gemini a été appelé avec une vraie clé : le résumé IA fonctionne et respecte le format ; l'analyse de photo a été essayée sur une seule image synthétique, correctement refusée comme « non repas » ; une évaluation sur ~20 vraies photos reste à faire, tâche D6) ; relecture médicale des résumés IA ; charge ; audit d'accessibilité ; **déploiement sur l'hébergeur** (l'image Docker a été construite et testée en local : santé, redirection HTTPS, en-têtes de sécurité, import de données conservé après redémarrage).

![Suivi du patient](img/patient-suivi.jpg)

## 9. Données et sources
**Mise à jour 4 déc. :** la référente a transmis un tableau nutritionnel de 20 plats (2 versions contradictoires) et une « Réponse documentée » de 11 pages. 17 plats (version « pour 100 g ») sont chargés comme **provisoires, statut « à vérifier »** ; les écarts à lever (base du 2e tableau, « Jelbana », brik/thé, sources précises) sont listés dans le document de collecte. L'unité de saisie par défaut est désormais g/L. Les seuils 54 / 250 / CV 36 % restent des paramètres à valider.

Source médicale principale : *Guide pratique du diabète* (décembre 2026, références [1]–[15]), intégré tel quel (condensé) et sourcé. **Annuaire de laboratoires :** 27 fiches fournies par l'équipe (voir §4 bis), à vérifier par échantillon téléphonique avant toute utilisation réelle. **Ce que le guide ne fournit pas** et qui reste à collecter par la référente : valeurs nutritionnelles tunisiennes, seuils et cibles au-delà de 70 mg/dL, repas/horaires et Ramadan, valeurs de référence des analyses, laboratoires et médecins réels, vérification des numéros d'urgence, protocoles nationaux (la source [15] précise qu'aucune recommandation nationale n'est attribuée sans document officiel), cadre légal, textes en arabe. Les fichiers correspondants sont **volontairement vides** : aucune valeur non sourcée ne peut atteindre un patient. Détail complet : `MEDICAL_DATA_TO_COLLECT`.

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
| Interface testée sur navigateur mais pas sur téléphone réel ; APK Android non compilé (pas d'Android SDK dans l'environnement de développement) | Moyenne | Tâche D1 : `docs/MOBILE.md` (Android Studio, HTTPS) |
| Annuaire de laboratoires possiblement inexact (source de type IA, sans horaires ni GPS) | Moyenne | Affiché « non vérifié » partout ; vérification par échantillon (donnée n°7) ; ne sert qu'à appeler |
| Aucune couverture des régions rurales de l'intérieur dans l'annuaire | Moyenne | Comptes de démonstration synthétiques pour la démo ; collecte ciblée Kasserine, Sidi Bouzid, Kairouan… |

## 11. Répartition du travail et avancement
- **Fait (Claude / lead)** : backend complet, API pour les 4 rôles, tests API et navigateur, IA, hors ligne/urgence/recherche, **les quatre espaces (patient, médecin, laboratoire, administrateur)**, **import des données médicales par l'administrateur (CSV/JSON validé, sans toucher au code)**, **application mobile (PWA installable + projet Android Capacitor, `docs/MOBILE.md`)**, site public, annuaire, logo et charte, guide, documentation.
- **Dév partenaire** : D1–D4 (QA téléphone, APK, rapport PDF médecin, HbA1c dans le suivi) ; **Référente médicale** : collecte (17 données) puis import via l'écran admin ; **Lead** : déploiement, évaluation, E1/E3. Détail, critères d'acceptation et estimations : `HANDOFF`.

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
*Préparer : `npm run seed`, `npm run dev`, mot de passe des comptes démo `Demo12345!`. Ouvrir deux navigateurs (patient / médecin) et un troisième pour le labo. Les étapes 1 à 9 ont été déroulées automatiquement par `npm run qa` ; une répétition humaine sur téléphone reste conseillée.*
0. **Sans compte** : accueil → Annuaire (filtrer Sfax : 5 fiches, noms arabes) → Guide → Urgence.
1. **Patient** (`patient@demo.diablink`, Kasserine) : onglet Suivi — graphique 30 jours, indicateurs, « À noter ». Saisir **1,2 g/L** : stocké 120 mg/dL. Saisir **65** : la carte rouge « mesure basse » (règle 15-15) apparaît.
2. **Repas** : photo → analyse IA (si clé) ou saisie manuelle ; incertitude affichée ; enregistrer.
3. **Résumé IA** : générer 14 jours ; montrer observations, questions pour le médecin et l'avertissement.
4. **Mon médecin** : « Autour de ma position » (ou gouvernorat Kasserine) → les médecins triés par distance, téléconsultation ; demander le suivi à `doctor.sidibouzid@`. Décocher le partage des repas.
5. **Médecin** (`doctor@`) : accepter la demande ; fiche patient ; le partage des repas est bien refusé ; générer un résumé ; **prescrire** HbA1c au labo de Sidi Bouzid (domicile).
6. **Laboratoire** (`lab.sidibouzid@`, écran « Demandes ») : proposer des créneaux libres. **Patient** : cocher « prélèvement à domicile », choisir un créneau. **Labo** : confirmer puis publier le résultat. **Patient et médecin** voient le résultat et la notification en direct.
7. **Urgence** : bouton rouge — numéros, contact `Sami (fils)`, envoyer l'alerte (médecin reçoit message + notification) ; montrer la limite d'une alerte / 2 min.
8. **Hors ligne** : mode avion, saisir une mesure → bandeau « en attente » ; réseau rétabli → envoyée.
9. **Droits** : le patient révoque la liaison → le médecin perd l'accès immédiatement.
*À vérifier à chaque étape :* aucune erreur console, textes lisibles sur téléphone, boutons utilisables au pouce, messages d'erreur compréhensibles.

## 15. Glossaire
**GMI** (indicateur de gestion de la glycémie) : estimation de l'HbA1c à partir de la glycémie moyenne ; **HbA1c** : mesure de laboratoire de l'équilibre sur ~3 mois ; **TIR** : temps passé dans la cible ; **CV** : coefficient de variation (variabilité) ; **SSE** : flux temps réel serveur→navigateur ; **PWA** : application web installable fonctionnant partiellement hors ligne ; **haversine** : formule de distance entre deux points GPS.

## 16. Annexe — captures d'écran (application réelle, données fictives)
![Recherche près de moi (GPS simulé à Kasserine)](img/findcare.jpg)
![Écran Urgence](img/urgence.jpg)
![Fiche patient côté médecin](img/doctor-patient.jpg)
![Carte « mesure basse » (règle 15-15)](img/low-card.jpg)
![Mobile — espace patient](img/patient-mobile.jpg)
