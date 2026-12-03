# Répartition du travail

**Fait (backend complet + 80 % du front, testé : `npm test` → 10/10)** : authentification et rôles, consentement patient↔médecin, glycémies + statistiques réelles (TIR, CV, GMI, tendances), repas avec analyse photo Gemini, résumé IA avec garde-fous, messagerie temps réel (SSE), prescription d'analyses → créneaux → rendez-vous → résultats, espaces **Patient** et **Médecin**, API complète pour Labo et Admin.

**Reste à faire : 2 tâches UI simples (A et B) + 1 tâche de données (C)**. Aucune ne touche au backend : tout l'API est déjà prêt et typé (`src/lib/api.ts`, types dans `src/types/diablink.ts`).

## Démarrage
```bash
npm install --legacy-peer-deps
cp .env.example .env        # renseigner GEMINI_API_KEY, ADMIN_EMAIL, ADMIN_PASSWORD
npm run seed                # comptes démo (données fictives) : patient/doctor/lab@demo.diablink  – mdp Demo12345!
npm run dev                 # http://localhost:3000
```
Copiez le style de `DoctorWorkspace.tsx` / `LabRequestsPatient.tsx` ; composants prêts dans `components/ui.tsx` (`Card, Btn, Field, Badge, Modal, Empty, ErrorLine`).

## Tâche A — Espace laboratoire : `src/components/LabWorkspace.tsx`
Props : `{user, tab: 'demandes' | 'horaires', lastEvent}` (`lastEvent` change à chaque notification → rechargez la liste).

**Onglet `demandes`** — `api.labRequests()` renvoie les demandes du labo (type `LabRequest`). Afficher une carte par demande (patient, analyses, à jeun, statut avec `STATUS_LABEL` importé de `LabRequestsPatient.tsx`) et selon `status` :
| status | action UI | appel API |
|---|---|---|
| `demandee` | choisir des créneaux libres (cases à cocher parmi `api.labSlots(user.id).slots`, groupés par jour) puis « Proposer » | `api.proposeSlots(id, startsISO[])` |
| `creneaux_proposes` | afficher « en attente du patient » | — |
| `rdv_demande` | bouton « Confirmer le rendez-vous » | `api.confirmAppointment(id)` |
| `rdv_confirme` | formulaire résultats : une ligne par analyse (`test`, `value`, `unit`, `refRange`, `flag`: normal/bas/eleve) + note, bouton « Publier » | `api.publishResults(id, lignes, note)` |
| `resultats_disponibles` | afficher avec `<ResultsTable r={r} />` | — |
Bouton « Annuler » partout sauf terminé : `api.cancelLabRequest(id)`. Si `r.homeVisit` est renseigné, afficher en évidence « Prélèvement à domicile : <adresse> » (le patient l'a demandé). Afficher les erreurs avec `<ErrorLine>`.
Astuce : pré-remplir les lignes de résultats à partir de `r.tests` ; si `/api/reference` fournit `labTests` (fichier de la référente), utiliser son `unit` et `refRange`.

**Onglet `horaires`** — afficher en haut `<ProfilePanel user={user} onUserChange={…} />` (déjà fait : gouvernorat, téléphone, position GPS du labo, case « prélèvement à domicile ») — il faudra donc recevoir/propager `onUserChange` depuis `App.tsx` comme pour le médecin. Puis formulaire sur `user.schedule` (type `LabSchedule` : jours ouverts, `opensAt`, `closesAt`, `slotMinutes` ∈ {5,10,15,20,30,60}, `capacity`), enregistrement : `api.updateMe({schedule})`, puis recharger `user` (`api.me()`). Afficher sous le formulaire un aperçu des prochains créneaux libres (`api.labSlots(user.id, 7)`).

## Tâche B — Espace admin : `src/components/AdminWorkspace.tsx`
1. Cartes de chiffres : `api.adminOverview()` (patients, médecins, labos, mesures, repas, analyses, liens actifs). L'admin ne voit **jamais** de contenu médical — ne pas en afficher.
2. Tableau des comptes : `api.adminUsers('doctor' | 'lab' | 'patient')` (onglets), colonne statut, bouton Suspendre / Réactiver : `api.adminUpdateUser(id, {status})`, bouton « Réinitialiser le mot de passe » : `api.adminUpdateUser(id, {password})` (≥ 8 caractères).
3. Formulaire « Créer un médecin / laboratoire » : `api.adminCreateUser({role, name, email, password, phone?, governorate?, lat?, lng?, teleconsult? (médecin), homeSampling? (labo), specialty?, clinic?, address?, city?})`. Gouvernorats : `GOVERNORATES` dans `types/diablink.ts`. Un bouton « utiliser ma position » est disponible via `locate()` (`lib/geo.ts`).

## Tâche C — Données (référente médicale)
Le contenu éducatif du Guide est déjà intégré (`guide.json`, onglet Guide). Reste à fournir ce que le Guide ne contient pas : voir le haut de `docs/MEDICAL_DATA_TO_COLLECT.md`.
Remplir les fichiers de `reference-data/` en suivant `docs/MEDICAL_DATA_TO_COLLECT.md`. L'app les lit automatiquement (redémarrer le serveur) :
- `foods.tn.json` → injecté dans l'analyse IA des repas (valeurs nutritionnelles de référence).
- `meal-guidelines.json` → carte « Repères : quand et combien manger » dans l'onglet Repas du patient.
- `lab-tests.json`, `glucose-thresholds.json`, `labs.tn.json` → servis par `GET /api/reference` (câblage des seuils/labos réels = amélioration optionnelle).

## Critères d'acceptation A/B
`npm run lint` et `npm test` passent ; parcours démo complet : médecin prescrit → labo propose → patient réserve → labo confirme → labo publie → patient et médecin voient les résultats.
