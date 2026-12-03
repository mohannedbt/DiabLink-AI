# Déploiement en production (Render + Docker)

## Avant de commencer
- Les secrets (`GEMINI_API_KEY`, `ADMIN_PASSWORD`) se saisissent **dans le tableau de bord de l'hébergeur**, jamais dans un fichier du dépôt.
- Données **fictives uniquement** tant que le cadre légal (données de santé) n'est pas réglé (rapport §10).
- Il faut un **disque persistant** : sans lui, comptes, photos et données importées disparaissent à chaque redéploiement. Sur Render cela impose une instance payante (« Starter »).

## Étapes (Render)
1. Pousser le dépôt sur GitHub (déjà fait). Sur render.com : **New → Blueprint** → choisir le dépôt ; `render.paid.yaml` (à choisir dans « Blueprint file path ») crée le service Docker, le disque de 1 Go monté sur `/data` et le contrôle de santé `/api/health`.
2. Dans l'écran, renseigner les 3 secrets : `GEMINI_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (≥ 8 caractères, forte). `AUTH_SECRET` est généré automatiquement.
3. Lancer le déploiement (≈ 5 min). Le HTTPS est fourni (`https://diablink-ai.onrender.com`) ; l'application redirige le HTTP et envoie les en-têtes de sécurité.
4. Se connecter avec l'administrateur (`ADMIN_EMAIL`) → **Comptes** : créer les médecins et laboratoires réels. Les patients s'inscrivent seuls.
5. *(Démonstration uniquement)* données fictives : onglet **Shell** de Render → `npm run seed` (comptes `…@demo.diablink`, mot de passe `Demo12345!` : **ne jamais le faire sur une instance avec de vrais utilisateurs**).
6. Onglet **Données médicales** de l'admin : importer les CSV de la référente. Ils sont stockés sur le disque (`/data/reference`) et survivent aux redéploiements ; au premier démarrage le disque est rempli avec les valeurs par défaut du dépôt.
7. Mobile : mettre l'adresse HTTPS dans `capacitor.config.json` puis suivre `docs/MOBILE.md`.

## Même chose sans Render (n'importe quel serveur avec Docker)
```bash
docker build -t diablink .
docker run -d --name diablink --restart unless-stopped -p 3000:3000 -v diablink-data:/data \
  -e GEMINI_API_KEY=… -e ADMIN_EMAIL=… -e ADMIN_PASSWORD=… -e AUTH_SECRET=$(openssl rand -hex 32) diablink
```
Placer devant un proxy HTTPS (Caddy : `diablink.exemple.tn { reverse_proxy localhost:3000 }`, certificat automatique).

## Après la mise en ligne
- **Sauvegarde** : copier régulièrement le volume `/data` (`db.json`, `uploads/`, `reference/`). Le disque Render a des instantanés quotidiens.
- **Surveillance** : `/api/health` doit répondre `{"ok":true,"ai":true}` (`ai:false` = clé Gemini absente).
- **Un seul serveur** : le stockage est un fichier JSON ; ne pas lancer plusieurs instances (migration SQL = tâche E4).
- **Clé Gemini exposée dans une conversation ou un chat** : la révoquer et en créer une nouvelle.
- **Limites connues avant un vrai pilote** : photos accessibles par lien non devinable (E3), pas de chiffrement au repos, pas de « mot de passe oublié ».

## Test gratuit, sans carte bancaire
`render.yaml` (instance *free*, sans disque) : New → Blueprint → *Blueprint file path* = `render.yaml` (par défaut). Ou sans fichier : New → Web Service → dépôt → Runtime **Docker** → plan **Free**, puis variables `SEED_DEMO=1`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `GEMINI_API_KEY`, `AUTH_SECRET`. Les comptes de démonstration sont recréés à chaque démarrage (mot de passe `Demo12345!`). Limites : données **effacées** à chaque redéploiement ou redémarrage, mise en veille après ~15 min d'inactivité (premier chargement ≈ 1 min), jamais pour de vrais utilisateurs. Alternative sans compte : tunnel `cloudflared` depuis votre machine (voir plus haut).
