# JAMMER CORE

> Un dos solide pour tenir la piste.

Webapp d’entraînement (PWA) pour iPhone, destinée à une pratiquante de roller derby : trois séances de 20 minutes par semaine pour renforcer et contrôler le tronc, les hanches, les fessiers et les stabilisateurs du bassin, dans un but de prévention (débuts de sciatalgie, surcharges lombaires et pelviennes).

**Avertissement :** à faire une fois la douleur actuelle calmée. Ces séances ne sont pas un traitement d’une douleur lombaire ou irradiant dans la jambe. Fais idéalement vérifier une douleur récurrente par un médecin ou un kinésithérapeute.

## Fonctionnalités

- Séances A (stabilité du tronc), B (hanches et fessiers) et C (contrôle et derby), reprises fidèlement du document de référence, sur trois jours non consécutifs (lundi, mercredi, vendredi par défaut).
- Rotation sur un cycle de 4 semaines : semaine 1 conforme au document, puis 1 à 2 variantes par séance ; les exercices d’ancrage reviennent au moins une semaine sur deux.
- Progression prudente : une seule variable à la fois, deux séances « faciles » sans gêne et un lendemain sans douleur pour monter d’un cran, régression en cas de douleur.
- Minuteurs précis (horodatages), mode durée et mode répétitions avec métronome facultatif, bips, sonneries distinctes, annonce vocale française.
- Schémas animés en SVG pour chaque exercice (34 animations), zone musculaire surlignée et flèche de mouvement.
- Bouton « Gêne » toujours visible, écran des signes d’alerte, repère d’intensité.
- Historique (IndexedDB), réglages (localStorage), export et import JSON. Aucune donnée ne quitte l’appareil.
- Fonctionnement hors ligne (service worker), mode sombre par défaut, mode clair, suivi du réglage système.

## Choix d’architecture

| Choix | Raison |
|---|---|
| React 18, TypeScript, Vite, Tailwind | Pile demandée ; TypeScript sécurise les données d’exercices, Vite produit un bundle léger (environ 85 Ko compressé). |
| Moteurs purs (`src/engine/`) séparés de l’interface | Minuteur, déroulé de séance, rotation et progression sont des fonctions sans effet de bord, recevant l’heure en paramètre : ils sont testables et l’interface ne fait que les afficher. |
| Temps calculé à partir de `performance.now()` | iOS ralentit ou gèle la page (écran verrouillé) ; un compteur décrémenté dériverait. Le moteur rattrape aussi les phases écoulées en enchaînant depuis l’heure de fin théorique. |
| Échelle de progression par exercice | Deux paliers consécutifs ne diffèrent que par une variable : l’impossibilité d’augmenter deux variables à la fois est structurelle, et vérifiée par les tests. |
| Silhouette en cinématique directe (angles) | Interpoler des angles plutôt que des points garde la longueur des membres : mouvement naturel, 34 animations en environ 400 lignes de données, zéro fichier image. |
| Sons synthétisés (Web Audio) | Aucun fichier, disponibles hors ligne, quatre thèmes au choix. |
| Service worker écrit à la main | Un plugin Vite de 20 lignes injecte la liste exacte des fichiers produits ; Workbox aurait été surdimensionné. |
| Musique en deux niveaux | Une webapp ne pilote pas l’app Musique : niveau 1 gratuit (playlists + session audio « ambient »), niveau 2 MusicKit isolé, chargé à la demande, jamais bloquant. |

## Structure

```
src/
  data/          fiches d’exercices, séances, messages de sécurité
  engine/        timer.ts, runner.ts (déroulé), plan.ts (séance), rotation.ts, progression.ts, schedule.ts
  animation/     figure.ts (silhouette), library.ts (poses des 34 schémas)
  audio/         sounds.ts (Web Audio), voice.ts (Web Speech), wakeLock.ts
  music/         playlists.ts (niveau 1), musickit.ts (niveau 2)
  storage/       settings.ts (localStorage), history.ts (IndexedDB), backup.ts (JSON)
  state/         store React, hooks
  components/    interface commune, schéma animé, barre d’onglets, lecteur MusicKit
  screens/       Aujourd’hui, Séance, Fin de séance, Programme, Exercices, Historique, Réglages, alertes
tests/           tests du minuteur, du déroulé, de la rotation et de la progression
server/          musickit-token-worker.js (facultatif)
scripts/         génération des icônes, planche de contrôle des animations
```

## Installation et lancement local

Prérequis : Node.js 20 ou plus.

```bash
npm install
npm run dev          # serveur de développement (http://localhost:5173)
npm test             # tests unitaires (Vitest)
npm run build        # version de production dans dist/
npm run preview      # sert dist/ localement
npm run icons        # régénère les icônes PNG depuis public/icons/jammer-core-icon.svg
```

Pour tester sur l’iPhone pendant le développement : `npm run dev -- --host`, puis ouvre l’adresse réseau affichée dans Safari (même Wi-Fi). Le service worker et l’installation complète demandent HTTPS : utilise une version déployée.

## Déploiement gratuit

Le build utilise des chemins relatifs : il fonctionne à la racine d’un domaine comme dans un sous-dossier.

**Netlify :** « Add new site » puis « Import from Git », commande `npm run build`, dossier `dist`. Ou glisser-déposer le dossier `dist` sur app.netlify.com/drop.

**Vercel :** importer le dépôt ; Vercel détecte Vite (commande `npm run build`, dossier `dist`).

**GitHub Pages :** `npm run build`, puis publier le contenu de `dist` sur la branche `gh-pages` (par exemple `npx gh-pages -d dist`), et activer Pages sur cette branche.

## Ajouter l’application à l’écran d’accueil de l’iPhone

1. Ouvre l’adresse déployée dans **Safari**.
2. Touche le bouton **Partager**, puis **Sur l’écran d’accueil**.
3. Vérifie le nom « Jammer Core » et touche **Ajouter**.

L’application s’ouvre alors en plein écran, fonctionne hors ligne et garde ses données sur l’iPhone.

**Bon à savoir sur iPhone :**
- le **mode silencieux** (bouton latéral) peut couper les sons de la page : désactive-le pendant la séance ;
- le son est déverrouillé au premier toucher (exigence d’iOS) ;
- l’écran reste allumé pendant la séance (Screen Wake Lock, iOS 16.4 et plus) ;
- les bips se mélangent à la musique grâce à `navigator.audioSession.type = "ambient"` (Safari 17 et plus), sans l’interrompre ;
- iOS ne permet pas de notification locale programmée sans serveur : le rappel du lendemain (« Comment te sens-tu ? ») apparaît donc à l’ouverture de l’application ;
- si tu supprimes l’icône de l’écran d’accueil, iOS efface aussi les données : pense à l’export JSON (Réglages, Données).

## Musique

### Niveau 1 (inclus, gratuit)

Lance ta musique dans l’app Musique, puis ouvre Jammer Core : la musique continue et les sons s’y superposent. Dans **Réglages, Musique**, enregistre jusqu’à 5 liens de playlists (`https://music.apple.com/...`, obtenus avec « Partager, Copier le lien » dans l’app Musique). Le bouton **Ma musique** de l’écran Aujourd’hui ouvre la playlist choisie.

### Niveau 2 (facultatif) : lecteur intégré MusicKit JS v3

Ce module permet de se connecter à Apple Music, de choisir une playlist de la bibliothèque et de la piloter (lecture, pause, morceau suivant), avec baisse automatique du volume pendant les annonces vocales. Il n’est jamais nécessaire au fonctionnement de l’application.

Contraintes :
1. **Adhésion payante au programme Apple Developer** (99 USD par an).
2. Dans le compte développeur, **créer une clé MusicKit** (Certificates, Identifiers & Profiles, Keys) et télécharger le fichier `AuthKey_XXXXXXXXXX.p8`. Noter le Key ID et le Team ID.
3. Générer un **jeton développeur** : JWT signé ES256, d’une validité maximale de **6 mois**. Ce jeton **ne doit jamais figurer dans le code client**.
4. Déployer la petite fonction serveur fournie, `server/musickit-token-worker.js` (Cloudflare Worker, offre gratuite) :
   ```bash
   npx wrangler deploy server/musickit-token-worker.js --name jammer-core-token
   npx wrangler secret put TEAM_ID --name jammer-core-token
   npx wrangler secret put KEY_ID --name jammer-core-token
   npx wrangler secret put PRIVATE_KEY --name jammer-core-token   # contenu du .p8
   npx wrangler secret put ALLOWED_ORIGIN --name jammer-core-token # ex. https://jammer-core.netlify.app
   ```
   Une Vercel Function équivalente peut être écrite sur le même modèle (renvoyer `{ "token": "..." }`).
5. Dans **Réglages, Lecteur Apple Music intégré**, activer MusicKit et saisir l’adresse du worker.

L’utilisatrice doit disposer d’un abonnement Apple Music. Si le jeton est refusé ou si le réseau manque, le lecteur ne s’affiche pas et le reste de l’application fonctionne normalement.

## Ajouter une vidéo personnelle à un exercice

Chaque fiche accepte un champ facultatif `videoUrl` (`src/data/exercises.ts`). Place par exemple `pont.mp4` dans `public/videos/` et ajoute `videoUrl: 'videos/pont.mp4'` à la fiche : la vidéo remplace le schéma, lue en boucle, sans son, avec `playsinline`. Garde des fichiers courts (quelques secondes, moins de 2 Mo) pour le hors ligne.

## Tests

`npm test` vérifie notamment :
- le minuteur : calcul par horodatages, pause et reprise, +10 s, bips uniques, rattrapage après gel de la page, absence de dérive ;
- la rotation : semaine 1 conforme au document, **aucune semaine identique à la précédente** (sur 6 cycles, avec trois jeux de matériel), 1 à 2 remplacements, retour des ancrages au moins une semaine sur deux, niveaux respectés, matériel respecté ;
- la progression : **une seule variable de progression à la fois** (pour chaque palier de chaque exercice et pour chaque progression appliquée), pas de progression en semaines 1 et 2, régression en cas de douleur ;
- la durée estimée de chaque séance, comprise entre 17 et 23 minutes ;
- le respect d’un jour de récupération.
