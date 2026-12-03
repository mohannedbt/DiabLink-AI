# DiabLink AI — Répartition du travail et tâches restantes

## 1. Où en est-on
**Terminé (testé : `npm test` → 17/17 ; `npm run qa` → 29/29 dans un vrai navigateur ; `npm run lint` et `npm run build` passent)** : authentification et rôles, consentement patient↔médecin, glycémies + statistiques réelles, repas + analyse photo Gemini, résumé IA avec garde-fous, messagerie temps réel, prescription d'analyses → créneaux → rendez-vous → résultats, recherche de médecins/labos par distance, écran Urgence + alerte au médecin, saisie hors ligne + PWA, prélèvement à domicile, onglet Guide sourcé, espaces **Patient** et **Médecin**, **toute l'API** (46 routes), un site public (accueil, guide, annuaire de 27 laboratoires, urgence), le logo et la charte (`brand/`) y compris pour Labo et Admin.

**Vérifié dans un vrai navigateur (`npm run qa`)** : pages publiques, parcours patient (saisie, unités, mesure basse, hors ligne, urgence, recherche GPS, annuaire, profil, guide, repas, résumé), médecin (liste, fiche, alerte reçue, prescription), réservation à domicile, résultats en direct, absence de débordement sur téléphone. **Les écrans Laboratoire et Administrateur n'existent pas encore** (le test pilote le labo par l'API).

**Jamais vérifié** : téléphones physiques ; géolocalisation et hors-ligne sur appareil réel et en HTTPS ; appels Gemini réels (pas de clé) ; accessibilité ; charge.

## 2. Rôles
| Rôle | Qui | Responsabilité |
|---|---|---|
| **Lead** | vous | coordination, choix, démo, tâches « Lead » ci-dessous |
| **Dév partenaire** | l'autre développeur | tâches UI A et B, puis le niveau 2 |
| **Référente médicale** | la collègue médecin | tâche C : toutes les données (voir `MEDICAL_DATA_TO_COLLECT.md`) |

## 3. Démarrage (10 min)
```bash
npm install --legacy-peer-deps
cp .env.example .env          # GEMINI_API_KEY, ADMIN_EMAIL, ADMIN_PASSWORD
npm run seed                  # comptes de démo FICTIFS, mot de passe Demo12345!
npm run dev                   # http://localhost:3000
npm test && npm run lint      # doivent rester verts avant chaque commit
npm run build && NODE_ENV=production PORT=3150 npm start &   # puis : npm run qa  (test navigateur ; Chrome requis)
```
Comptes démo : `patient@`, `doctor@`, `doctor2@`, `lab@`, `doctor.kasserine@`, `doctor.sidibouzid@`, `lab.sidibouzid@demo.diablink`. L'admin est créé depuis `ADMIN_EMAIL`/`ADMIN_PASSWORD`.
Plan du dépôt : `brand/` (logo SVG/PNG), `qa/` (test navigateur), `server/` (API : `app.ts` routes, `db.ts` stockage, `stats.ts`, `ai.ts`, `labSlots.ts`, `geo.ts`), `src/components/` (écrans), `src/lib/api.ts` (client typé de toute l'API), `src/types/diablink.ts` (types partagés client/serveur), `reference-data/` (données médicales).
Règles : composants de base dans `components/ui.tsx` ; ne jamais afficher de contenu médical à l'admin ; aucune phrase de diagnostic/dose ; un commit par tâche ; ajouter un test API si vous touchez au serveur.

## 4. Tableau des tâches

| Id | Tâche | Niveau | Pour | Effort estimé |
|--|--------------------------|------|-------|-----|
| A | Écran laboratoire | Facile (UI) | Dév partenaire | 3–4 h |
| B | Écran administrateur | Facile (UI) | Dév partenaire | 2–3 h |
| C | Collecte des données médicales | — | Référente | voir son document |
| D1 | **QA sur téléphones réels + étendre `npm run qa`** (écrans labo/admin une fois faits) | Moyen | Dév partenaire + Lead | 2–3 h |
| D7 | **Vérifier l'annuaire de laboratoires** (appels par échantillon, horaires, GPS, régions rurales) | Moyen | Référente + Lead | 3–4 h |
| D2 | Brancher les données de la référente dans le code | Moyen | Dév partenaire | 2–3 h |
| D3 | HbA1c/résultats labo intégrés au suivi (graphique) | Moyen | Dév partenaire | 2–3 h |
| D4 | Rapport PDF imprimable pour le médecin | Moyen | Dév partenaire | 3 h |
| D5 | Déploiement HTTPS avec disque persistant | Moyen | Lead | 2–4 h |
| D6 | Évaluation de l'analyse de repas (20 photos) | Moyen | Lead + Référente | 2–3 h |
| E1 | Proposition de consultation par le médecin (Annexe, étape 4) | Difficile | Lead (ou Claude) | 4–6 h |
| E2 | Médicaments et activité déclarés à la saisie (Guide §10) | Moyen-difficile | Dév partenaire | 3–4 h |
| E3 | Sécurité renforcée (photos protégées, journal d'accès, mot de passe oublié) | Difficile | Lead | 6–10 h |
| E4 | Base de données SQL à la place du fichier JSON | Difficile | Dév partenaire | 6–10 h |
| E5 | Interface arabe (RTL) | Difficile | Dév partenaire + Référente | 6–10 h |
| E6 | Mode Ramadan | Difficile | Dév + Référente | 4–6 h (données d'abord) |
| E7 | SMS/WhatsApp de secours (zones sans données) | Difficile, externe | Lead | dépend du prestataire |
| E8 | Pharmacies de garde | Moyen, dépend des données | Dév + Référente | 3–4 h |

Ordre conseillé : A, B → D1 → D2, D3, D4 → D5 → D6 → (E1, E3 si le temps) ; E4–E8 = feuille de route après le hackathon.

## 5. Détail des tâches

### A — Écran laboratoire : `src/components/LabWorkspace.tsx`
Props : `{user, tab: 'demandes' | 'horaires', lastEvent}` (`lastEvent` change à chaque notification : recharger la liste). Il faudra aussi passer `onUserChange={setUser}` depuis `App.tsx` (comme pour le médecin).

**Onglet `demandes`** — `api.labRequests()` → `LabRequest[]`. Une carte par demande (patient, analyses, à jeun, statut via `STATUS_LABEL` de `LabRequestsPatient.tsx`) :
| statut | action UI | appel |
|---|---|---|
| `demandee` | cocher des créneaux libres (`api.labSlots(user.id).slots`, groupés par jour) puis « Proposer » | `api.proposeSlots(id, startsISO[])` |
| `creneaux_proposes` | « en attente du patient » | — |
| `rdv_demande` | « Confirmer le rendez-vous » | `api.confirmAppointment(id)` |
| `rdv_confirme` | formulaire résultats : une ligne par analyse (`test`, `value`, `unit`, `refRange`, `flag` normal/bas/eleve) + note, « Publier » | `api.publishResults(id, lignes, note)` |
| `resultats_disponibles` | `<ResultsTable r={r} />` | — |
« Annuler » partout sauf terminé : `api.cancelLabRequest(id)`. **Si `r.homeVisit` est renseigné, afficher en évidence « Prélèvement à domicile : <adresse> ».** Erreurs avec `<ErrorLine>`.
**Onglet `horaires`** — en haut `<ProfilePanel user onUserChange />` (déjà fait : gouvernorat, téléphone, position GPS, case domicile) ; dessous un formulaire sur `user.schedule` (`LabSchedule` : `openDays`, `opensAt`, `closesAt`, `slotMinutes` ∈ {5,10,15,20,30,60}, `capacity`) → `api.updateMe({schedule})` ; aperçu des créneaux libres `api.labSlots(user.id, 7)`.

### B — Écran administrateur : `src/components/AdminWorkspace.tsx`
1. Cartes de chiffres : `api.adminOverview()`. L'admin ne voit **jamais** de contenu médical.
2. Tableau des comptes : `api.adminUsers('doctor' | 'lab' | 'patient')` en onglets ; Suspendre/Réactiver `api.adminUpdateUser(id, {status})` ; réinitialiser le mot de passe `api.adminUpdateUser(id, {password})` (≥ 8 caractères).
3. Formulaire « Créer un médecin / laboratoire » : `api.adminCreateUser({role, name, email, password, phone?, governorate?, lat?, lng?, teleconsult?, homeSampling?, specialty?, clinic?, address?, city?})`. Gouvernorats : `GOVERNORATES` (`types/diablink.ts`) ; bouton « ma position » : `locate()` (`lib/geo.ts`).

### D1 — QA sur appareils réels (le gros est déjà automatisé)
`npm run qa` (fichier `qa/browser-qa.mjs`, documenté en tête de fichier) déroule 29 contrôles dans Chrome. Reste : (1) l'exécuter sur **un vrai téléphone Android** en HTTPS (géolocalisation réelle, mode avion réel, installation PWA, clavier mobile) en suivant le script de démonstration du rapport ; (2) **remplacer les étapes « labo par l'API »** du script par de vraies actions d'interface dès que la tâche A est faite ; (3) ajouter un parcours admin (tâche B) ; (4) noter les défauts (écran, étape, attendu/obtenu) et corriger les bloquants.
*Critère :* parcours complet sans erreur console ni écran blanc sur téléphone, `npm run qa` toujours vert.

### D2 — Brancher les données de la référente
- `reference-data/glucose-thresholds.json` → `server/stats.ts` : remplacer les valeurs codées en dur (54, 250, CV 36 %, cible TIR, variation 20) par des paramètres lus via `reference()` ; si le fichier est vide, ne pas afficher les alertes concernées. Ajouter un test.
- `reference-data/lab-tests.json` → préremplir unité/valeurs de référence dans le formulaire de résultats (tâche A).
- `reference-data/labs.tn.json` contient déjà l'**annuaire de 27 laboratoires** (consultation et appel uniquement, déjà branché dans la recherche et la page publique). **Ne pas** les transformer en comptes sans l'accord du laboratoire ; pour un laboratoire partenaire, le créer via l'écran admin (tâche B), avec horaires et GPS vérifiés. Médecins réels : même principe.
- `meal-guidelines.json` est déjà affiché (`MealGuidelines.tsx`) quand `profiles` n'est pas vide ; choisir le profil selon `user.profile.diabetesType`.

### D3 — Résultats labo dans le suivi (Annexe, étape 7 « intégrés au suivi »)
Extraire des `LabRequest` (`status = resultats_disponibles`) les lignes dont `test` contient « HbA1c », convertir `value` en nombre, tracer la courbe dans l'onglet Suivi (patient) et la fiche patient (médecin) à côté du GMI estimé, avec la mention « HbA1c de laboratoire ≠ GMI estimé ». Pas de nouveau endpoint nécessaire (`api.labRequests(patientId)`).

### D4 — Rapport PDF pour le médecin
`jspdf` est déjà installé. Bouton « Exporter » sur la fiche patient : période, indicateurs, graphique, dernier résumé IA avec son avertissement, résultats d'analyses. En-tête : « Données déclarées par le patient — non validées ».

### D5 — Déploiement
Un serveur Node avec **disque persistant** (le stockage est `data/db.json` + `data/uploads/`) et **HTTPS** (indispensable : géolocalisation et service worker). Variables : `GEMINI_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `AUTH_SECRET`, `TZ=Africa/Tunis`, `NODE_ENV=production`, `DATA_DIR`. `npm run build && npm start`. **Sauvegarde régulière du dossier `data/`.** Ne pas déployer avec le mot de passe de démo ; ne pas y mettre de données réelles de patients.

### D6 — Évaluer l'analyse de repas
20 photos de plats tunisiens, estimation des glucides par la référente/diététicienne, comparaison avec l'IA : erreur moyenne et cas d'échec. À présenter honnêtement au jury (l'IA donne une estimation avec incertitude, pas une mesure).

### E1 — Proposition de consultation (manque par rapport à l'Annexe)
Aujourd'hui le médecin ne peut que répondre par message. À ajouter : entité `Consultation {patientId, doctorId, mode: 'cabinet' | 'teleconsult', proposedSlots, chosenSlot, status}`, routes calquées sur le flux laboratoire (`labSlots`/`propose`/`book`/`confirm`), horaires du médecin (comme `LabSchedule`), notifications, écran patient et médecin. S'inspirer de `server/labSlots.ts`.

### E2 — Médicaments et activité déclarés (Guide §10)
Ajouter à `GlucoseReading` : `activity?` (liste courte) et `medicationsTaken?` (déclaratif, **aucune** suggestion de dose, aucune alerte d'oubli automatique). Listes à valider par la référente.

### E3 — Sécurité renforcée (Annexe : « protection renforcée des données »)
(a) `/uploads` protégé par authentification et propriétaire (aujourd'hui noms aléatoires non authentifiés) ; (b) journal d'accès « quel médecin a consulté quel patient, quand », visible du patient ; (c) mot de passe oublié par email, vérification d'email ; (d) limitation de débit globale ; (e) expiration/révocation des jetons.

### E4 — Base SQL
`server/db.ts` est le seul module de persistance : conserver l'API de `db()`/`save()` côté routes ou migrer route par route vers SQLite/Postgres avec migrations ; reprendre les 15 tests comme filet de sécurité.

### E5 — Arabe / RTL
Extraire les textes en dictionnaire `fr`/`ar`, `dir="rtl"`, textes médicaux traduits **et relus** par la référente (le guide d'abord). Tailwind : utiliser `ms-*`/`me-*` (marges logiques).

### E6 — Mode Ramadan · E7 — SMS · E8 — Pharmacies de garde
Dépendent de données (référente) ou d'un prestataire externe ; ne pas démarrer avant d'avoir la source.

## 6. Critères de fin communs
`npm run lint`, `npm test`, `npm run build` et `npm run qa` verts ; parcours démo complet sans erreur ; aucune valeur médicale introduite sans source ; documentation mise à jour.
