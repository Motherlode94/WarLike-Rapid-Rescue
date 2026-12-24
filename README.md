# WarLike — Rapid Rescue

Jeu de sauvetage nautique en 3D, autonome et Web-first : pilotez un bateau de secours dans un canyon, récupérez les naufragés (trois à bord, les suivants remorqués sur des bouées), évitez rochers, troncs et îlots, puis débarquez tout le monde dans les zones sûres.

- **Jouer** : https://warlike-rapid-rescue.pages.dev/
- **Version** : 0.2.0
- **Plateformes** : Android, PC et tablette, à priorité égale (navigateur avec WebGL 2).
- Indépendant de WarLike Engine. Aucun service payant, aucune étape de build.

## Commandes

| Support | Commandes |
| --- | --- |
| Clavier | `Z Q S D` (ou `W A S D`) ou flèches : gaz, frein / marche arrière, direction. `Espace` : frein. `Échap` ou `P` : pause. |
| Tactile | Trois modes au choix dans les paramètres : joystick virtuel + gaz/frein, boutons, ou glissement du doigt (gaz automatiques). |
| Manette | Stick gauche, gâchettes (ou A/B) pour gaz et frein, Start pour la pause. Implémenté, pas encore testé sur une vraie manette. |

## Règles

- Objectif : sauver au moins 9 naufragés sur 14 et rejoindre l'arrivée.
- Trois places à bord. Les suivants sont remorqués ; un choc violent contre un obstacle fait lâcher la bouée, il faut revenir chercher la personne.
- Le poste de secours à mi-parcours débarque tout le monde et répare la coque une fois (+30 %).
- Étoiles : 1 à partir de 9 sauvés, 2 à partir de 11, 3 pour les 14.
- « Parcours aléatoire » génère un canyon différent à chaque partie (expérimental).

## Lancer en local

Les modules ES exigent un serveur HTTP (pas d'ouverture directe du fichier) :

```
npm run serve        # python3 -m http.server 8080, puis http://localhost:8080
```

## Tests

```
npm test                                   # simulation : 11 tests, sans dépendance
python3 tests/browser-smoke.py             # navigateur : nécessite Playwright (Python) et Chrome
```

- `tests/sim.test.mjs` vérifie le tracé, la génération, la physique du bateau, les collisions, le remorquage, le sauvetage, le score, le cache hors ligne, et fait terminer 8 parcours par un pilote automatique (`tests/bot.mjs`).
- `tests/browser-smoke.py` joue une partie complète dans Chrome, contrôle l'absence d'erreur console, la pause, les paramètres, les trois profils graphiques et les commandes tactiles en émulation portrait et paysage.

## Architecture

Pas de build, pas de TypeScript, pas de Rapier : la physique du jeu (cercles, parois analytiques, cordes) tient en quelques dizaines de lignes testables, et un moteur physique généraliste n'apporterait rien de mesurable à ce stade. Three.js est hébergé dans `vendor/` pour le jeu hors ligne.

La simulation est pure (aucun accès au DOM ni à Three.js) et séparée du rendu ; c'est ce qui permet de la tester sous Node.

| Dossier | Rôle |
| --- | --- |
| `src/core` | Boucle de jeu et états (`game.js`), simulation complète (`sim.js`), constantes, aléatoire déterministe |
| `src/rendering` | Scène Three.js, éclairage, ombres, ciel, caméra, profils graphiques, résolution dynamique |
| `src/physics` | Collisions du bateau |
| `src/water` | Shader de l'eau, sillage, éclaboussures, écume |
| `src/boat` | Pilotage et physique (`boatSim.js`), modèle et animation (`boatView.js`) |
| `src/rescue` | Naufragés : logique (`rescueSim.js`), personnages et animations (`survivorView.js`) |
| `src/towing` | Bouées et cordes : dynamique (`towSim.js`), rendu (`towView.js`) |
| `src/world` | Tracé, génération du parcours, canyon, obstacles, zones sûres |
| `src/missions` | Objectif, score, étoiles, progression |
| `src/input` | Clavier, tactile, manette |
| `src/ui` | HUD et menus |
| `src/audio` | Moteur, eau, effets |
| `src/save` | Paramètres et records |
| `tests` | Certification automatisée |
| `prototype/v0.1.html` | Prototype d'origine en un seul fichier, conservé pendant la transition |

## Déploiement

Cloudflare Pages sert la racine du dépôt telle quelle (branche `main`, aucune commande de build). `sw.js` met le jeu en cache pour l'installation PWA et le jeu hors ligne ; il faut changer `CACHE` dans `sw.js` et `VERSION` dans `src/core/config.js` à chaque version (un test le vérifie).

## Limites connues (v0.2)

- **Aucun test sur appareil Android physique.** Les commandes tactiles et les mises en page portrait et paysage ont été vérifiées en émulation dans Chrome uniquement.
- **Fréquence d'images non mesurée sur appareils de référence.** Les tests tournent en rendu logiciel, ce qui ne dit rien des 30/60 images par seconde visées. La résolution dynamique et la baisse automatique de profil sont en place mais restent à calibrer sur du matériel réel.
- **Installation PWA et hors ligne** : le service worker est écrit et sa liste de fichiers est testée, mais l'installation et le fonctionnement hors ligne n'ont pas été validés sur un téléphone.
- **Manette** : prise en charge de base, non testée avec du matériel.
- **Reflets** : approximation (dégradé du ciel et teinte des parois), pas de réflexion réelle de la scène.
- **Ombres** : profil élevé uniquement ; l'eau ne reçoit pas d'ombres (une ombre simplifiée suit le bateau).
- **Collisions** : obstacles circulaires ; les troncs sont approchés par trois cercles.
- **Parcours aléatoire** : fait varier le tracé, la largeur, les obstacles et la lumière, pas encore le type d'environnement.
- **Commandes tactiles** : trois modes, sans repositionnement ni redimensionnement des boutons.
- **Sauvegarde** : stockage local du navigateur ; dans un cadre isolé ou en navigation privée, le jeu fonctionne mais ne conserve rien.

Feuille de route : voir [ROADMAP.md](ROADMAP.md).
