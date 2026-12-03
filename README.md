# DiabLink AI

Plateforme web de suivi du diabète reliant **patient**, **médecin** et **laboratoire** (Hack'n'Heal 2026, Track 02). Dérivée de [Rayen59/IRM](https://github.com/Rayen59/IRM) (conservé : Express + Vite/React + Tailwind, stockage JSON, SSE) ; domaine entièrement réécrit.

**Pensé pour les zones rurales** : recherche de médecins/labos par distance (GPS ou gouvernorat, rayon, téléconsultation, prélèvement à domicile), écran **Urgence** (appels SAMU/contact, alerte au médecin avec dernière mesure et position facultative), saisie **hors ligne** synchronisée au retour du réseau, installable (PWA), images compressées. La position du patient n'est jamais enregistrée.

**L'IA est descriptive uniquement** : ni diagnostic, ni urgence, ni dose/traitement (garde-fous dans le prompt + filtre de sortie `server/ai.ts`). Sans `GEMINI_API_KEY`, l'app fonctionne : résumés calculés localement, repas saisis manuellement.

```bash
npm install --legacy-peer-deps && cp .env.example .env
npm run seed   # données de démo FICTIVES
npm run dev    # http://localhost:3000
npm test       # tests API de bout en bout
```

Répartition du travail restant : [docs/HANDOFF.md](docs/HANDOFF.md) · Données à collecter : [docs/MEDICAL_DATA_TO_COLLECT.md](docs/MEDICAL_DATA_TO_COLLECT.md)

## Limites connues (prototype)
- Stockage dans `data/db.json` (un seul serveur) ; à remplacer par une vraie base avant tout usage réel.
- Les photos (`/uploads/<nom aléatoire>`) ne sont pas protégées par authentification.
- Créneaux labo calculés depuis un planning hebdomadaire (disponibilités simulées, réservations réelles).
- Données de santé réelles : nécessiteraient autorisations, chiffrement et validation médicale (cf. Annexe A).
