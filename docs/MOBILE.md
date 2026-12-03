# Application mobile DiabLink AI

Deux façons de l’installer ; la première ne demande rien de plus que le site en ligne.

## 1. Application installable (PWA) — recommandée, déjà prête
Le site est une PWA : icône, plein écran, saisie hors ligne des mesures (envoyées au retour du réseau).
- **Android (Chrome)** : ouvrir le site → bouton **« Installer l’app »** (page d’accueil) ou menu ⋮ → *Installer l’application*.
- **iPhone (Safari)** : Partager → *Sur l’écran d’accueil*.
- Condition : le site doit être servi en **HTTPS** (tâche D5 du guide d’équipe). Sur `localhost` cela fonctionne pour les tests.

## 2. Fichier APK Android (Capacitor)
Le dossier `android/` est une coque native qui charge le site déployé (même origine : aucun changement d’API, mises à jour automatiques).

Prérequis (une fois) : Android Studio (SDK + JDK 17+), le site déployé en HTTPS.

1. Dans `capacitor.config.json`, remplacer `server.url` par l’adresse HTTPS du site.
2. `npm run mobile:sync`
3. `npm run mobile:open` → Android Studio s’ouvre ; menu **Build → Build Bundle(s)/APK(s) → Build APK(s)**.
4. L’APK est dans `android/app/build/outputs/apk/debug/app-debug.apk` : à copier sur le téléphone et ouvrir (autoriser les sources inconnues). Pour le Play Store : *Generate Signed Bundle* (AAB) avec une clé de signature.

Notes
- Le **GPS** (labos / médecins proches, urgence) demande la permission de localisation au premier usage ; l’application fonctionne sans.
- Les appels (`tel:`) et Google Maps s’ouvrent dans les applications du téléphone.
- Capacitor 7 est utilisé car Capacitor 9 exige Node 24.
- Non testé : l’APK n’a pas pu être compilé dans l’environnement de développement (pas d’Android SDK). Le projet `android/` est généré et synchronisé ; la première compilation est à faire sur une machine avec Android Studio.
