# WarLike — Rapid Rescue

Jeu de sauvetage nautique en 3D, autonome et Web-first : pilotez un bateau de secours dans un canyon, récupérez les naufragés (trois à bord, les suivants remorqués sur des bouées), évitez rochers, troncs et îlots, puis débarquez tout le monde dans les zones sûres.

- **Jouer** : https://warlike-rapid-rescue.pages.dev/
- **Version** : 0.6.0 (règles de simulation n° 1)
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

## Progression, garage et bateaux

Chaque partie rapporte des **pièces de secours** et de l'**expérience**. Les pièces viennent des personnes et animaux sauvés, de la mission réussie, des étoiles, du sauvetage complet, de la navigation sans collision et de la précision (aucune bouée perdue, portes de slalom). L'expérience fait monter en **grade**, de Mousse à Amiral des secours (dix grades).

Il n'y a ni argent réel, ni publicité, ni récompense aléatoire payante. Tout est stocké dans le navigateur : ces valeurs sont modifiables par le joueur et ne sont pas faites pour un classement compétitif (voir [docs/ONLINE-ARCHITECTURE.md](docs/ONLINE-ARCHITECTURE.md)).

Le **garage** montre le bateau en 3D (glisser pour le faire tourner) et propose trois onglets : bateau, améliorations, apparence.

| Bateau | Prix | Grade requis | Points forts | Contreparties |
| --- | --- | --- | --- | --- |
| Pneumatique | — | Mousse | Équilibré, tolérant | Rien d'exceptionnel |
| Vedette de secours | 600 | Matelot | Coque solide, 4 places | Un peu moins vive |
| Bateau rapide | 900 | Équipier | Le plus rapide, très maniable | Fragile, 2 places, 4 bouées, dérape |
| Patrouilleur maritime | 1 400 | Sauveteur | Stable, endurant, 8 bouées | Tourne lentement |
| Sauvetage lourd | 1 800 | Chef de bord | 6 places, 10 bouées, coque la plus épaisse, insensible aux vagues | Le plus lent |
| Aéroglisseur | 2 200 | Patron | Ignore courants, tourbillons et récifs | Glisse beaucoup, fragile, craint les rafales |

Huit caractéristiques par bateau : vitesse, accélération, maniabilité, tenue de cap (inertie), coque, places, remorquage, stabilité dans les vagues. Un test vérifie qu'aucun bateau n'est meilleur qu'un autre sur tous les points.

**Améliorations**, par bateau : coque (3 niveaux), moteur (3), gouvernail (3), places (2), remorquage (3). Quand il n'y a plus de place à bord ni de bouée libre, il faut débarquer avant de reprendre quelqu'un.

**Apparence**, commune à tous les bateaux : 8 peintures, 5 couleurs de coque, 5 autocollants, 4 équipements (pavillon, gyrophare bleu, projecteur, bouées de pont). Aucun effet sur le jeu.

## Missions, médailles et défis

L'écran **Missions** (depuis l'accueil) regroupe quatre onglets.

- **Missions** : le parcours du jour, trois missions quotidiennes facultatives et deux objectifs hebdomadaires. Les missions changent à minuit en temps universel, les objectifs chaque lundi. Il n'y a aucune série de connexions : manquer un jour ne fait rien perdre.
- **Médailles** : cinq par niveau (sauvetage intégral, sans collision, chronomètre, remorquage sûr, mission complète) et trois objectifs secondaires par niveau, rappelés dans l'écran de pause. Chaque médaille et chaque objectif rapporte des pièces une seule fois.
- **Carnet** : les vingt mécaniques découvertes, les bateaux possédés, les grades atteints et les totaux.
- **Records** : meilleur score par niveau et par bateau, et les trente dernières parties.

Le **parcours du jour** est déterministe : à une date donnée, tout le monde joue le même niveau avec la même graine. Le niveau tourne entre les trois existants ; les obstacles et les naufragés changent chaque jour.

## Simulation déterministe, replays, fantômes et codes

- **Pas fixe** : la simulation avance à 60 pas par seconde quelle que soit la fréquence d'affichage ; le rendu interpole entre deux pas. Une partie donne le même résultat à 30, 60, 120 ou 144 images par seconde (testé).
- **Replays** : chaque partie terminée est enregistrée (parcours, règles, bateau, améliorations, version des règles, commandes pas à pas ; 10 à 20 ko). Le lecteur propose lecture, pause, vitesse ×1 à ×8, retour au début, navigation dans le temps, et un résumé : résultat, sauvetages, collisions, trajectoire sur une carte. À l'ouverture, le replay est rejoué en entier et comparé à son empreinte : un replay modifié est signalé.
- **Export et import** : par fichier ou par copier-coller, sans serveur. Un replay d'une autre version des règles est refusé avec un message explicite.
- **Fantômes** : meilleur passage, dernier passage, replay importé ou parcours de référence, au choix dans les paramètres. Le fantôme n'existe que dans le rendu : il n'a ni collision ni effet sur la partie, et n'apparaît que si le parcours est le même (niveau, graine, difficulté, modificateurs, règles). L'écart de temps est affiché.
- **Codes de parcours** (bouton « Parcours ») : un code du type `RR-02NEE1N-PN` contient le niveau, la graine, la difficulté, les modificateurs (courant fort, coque fragile, brume épaisse), la version des règles et un éventuel bateau imposé. Les codes faux ou d'une autre version des règles sont refusés. Les parcours personnalisés rapportent des pièces mais pas de médailles de niveau.
- **Reprise** : la partie en cours est sauvegardée sous forme de journal de commandes. Si le navigateur la suspend ou recharge la page, le menu propose de la reprendre au pas exact.

`SIM_VERSION` (dans `src/core/config.js`) doit être incrémentée à tout changement qui modifie le déroulement d'une partie, puis `node tools/gen-reference.mjs` relancé ; un test échoue sinon.

## Mesures de performance

Ajouter `?fps` à l'adresse, appuyer sur F3, ou activer « Mesures de performance » dans les paramètres. Le panneau affiche : images par seconde instantanées et moyennes, temps par image, temps de simulation (par image et par pas), temps de rendu côté processeur, temps GPU si le navigateur le permet, survivants, bouées, objets actifs, appels de dessin, triangles, résolution interne, profil graphique, mémoire si mesurable.

Deux bancs séparent les coûts : « Banc simulation » rejoue le parcours de référence sans rien afficher, « Banc rendu » survole le parcours simulation à l'arrêt. « Exporter » fournit tous les relevés en JSON.

## Niveaux

Le menu d'accueil sert de sélecteur : chaque carte affiche les étoiles et le record du niveau. Tous les niveaux sont ouverts d'emblée.

| Niveau | Ambiance | Mécaniques |
| --- | --- | --- |
| 1 · Canyon | Jour, parois rouges | Rapides, rochers, troncs, îlots |
| 2 · Ville inondée | Ciel couvert, eau boueuse, immeubles | 10 mécaniques ci-dessous |
| 3 · Archipel en tempête | Orage, pluie, collines et palmiers | 10 mécaniques ci-dessous |

**Ville inondée**

1. **Piles de pont** : trois passages entre les piliers, sous le tablier.
2. **Naufragés sur les toits** : il faut s'arrêter à côté de la maison le temps que la jauge se remplisse.
3. **Écluses** : la porte s'ouvre et se ferme en cycle, un feu passe à l'orange avant la fermeture.
4. **Tourbillons** : ils aspirent le bateau et le font tourner.
5. **Conduites éclatées** : un jet intermittent pousse le bateau vers la berge opposée.
6. **Câbles électriques tombés** : la zone est mortelle par intermittence, l'anneau clignote avant la mise sous tension.
7. **Voitures à la dérive** : obstacles mobiles emportés par le courant.
8. **Trousses de réparation** : +25 % de coque.
9. **Turbo** : poussée accrue pendant trois secondes.
10. **Chiens à sauver** : bonus de 150 points, sans occuper de place.

**Archipel en tempête**

11. **Portes de slalom** : chaque porte franchie d'affilée augmente le bonus.
12. **Rafales** : le vent pousse de côté dans certaines sections.
13. **Foudre** : un cercle rouge se remplit avant l'impact, qui fait aussi lâcher les bouées.
14. **Tremplins et récifs** : sauter par-dessus la barrière de corail, ou la contourner par le passage étroit.
15. **Requins en patrouille** : obstacles mobiles qui traversent le chenal.
16. **Bancs de brume** : la visibilité chute.
17. **Banc supplémentaire** : deux places de plus à bord.
18. **Naufragés sur radeau** : ils dérivent avec le courant.
19. **Appels de détresse** : un compte à rebours démarre à l'approche, passé le délai la personne est emportée.
20. **Vagues géantes** : prises de face et à bonne vitesse, elles se franchissent ; sinon elles repoussent le bateau.

## Lancer en local

Les modules ES exigent un serveur HTTP (pas d'ouverture directe du fichier) :

```
npm run serve        # python3 -m http.server 8080, puis http://localhost:8080
```

## Tests

```
npm test                                   # simulation : 31 tests, sans dépendance
python3 tests/browser-smoke.py             # navigateur : nécessite Playwright (Python) et Chrome
```

- `tests/sim.test.mjs` vérifie le tracé, la génération, la physique du bateau, les collisions, le remorquage, le sauvetage, le score, le cache hors ligne, chacune des vingt mécaniques, les bateaux, l'économie, les achats, les migrations de sauvegarde, les médailles, les missions, le parcours du jour, le pas fixe, les replays, la reprise, les fantômes et les codes de parcours, et fait terminer 8 parcours aléatoires et les trois niveaux avec chacun des six bateaux par un pilote automatique (`tests/bot.mjs`).
- `tests/browser-smoke.py` joue les trois niveaux en entier dans Chrome, parcourt le garage (aperçu des six bateaux, achat, amélioration, cosmétiques, rechargement de la page), l'écran Missions, le parcours du jour, les replays, les fantômes, les codes, la reprise après rechargement, le panneau `?fps` et le chargement hors ligne, contrôle l'absence d'erreur console, la pause, les paramètres, les trois profils graphiques et les commandes tactiles en émulation portrait et paysage.

## Architecture

Pas de build, pas de TypeScript, pas de Rapier : la physique du jeu (cercles, parois analytiques, cordes) tient en quelques dizaines de lignes testables, et un moteur physique généraliste n'apporterait rien de mesurable à ce stade. Three.js est hébergé dans `vendor/` pour le jeu hors ligne.

La simulation est pure (aucun accès au DOM ni à Three.js) et séparée du rendu ; c'est ce qui permet de la tester sous Node.

| Dossier | Rôle |
| --- | --- |
| `src/core` | Boucle de jeu et états (`game.js`), simulation complète (`sim.js`), horloge à pas fixe (`clock.js`), constantes, aléatoire déterministe |
| `src/replay` | Enregistrement, rejeu et analyse (`record.js`), codes de parcours (`code.js`), stockage, fantôme, parcours de référence |
| `src/perf` | Instrumentation |
| `src/rendering` | Scène Three.js, éclairage, ombres, ciel, caméra, profils graphiques, résolution dynamique |
| `src/physics` | Collisions du bateau |
| `src/water` | Shader de l'eau, sillage, éclaboussures, écume |
| `src/boat` | Catalogue des bateaux et améliorations (`boats.js`), cosmétiques, pilotage et physique (`boatSim.js`), modèles 3D (`boatView.js`) |
| `src/progress` | Monnaie, expérience, grades |
| `src/rescue` | Naufragés : logique (`rescueSim.js`), personnages et animations (`survivorView.js`) |
| `src/towing` | Bouées et cordes : dynamique (`towSim.js`), rendu (`towView.js`) |
| `src/world` | Tracé, génération du parcours, niveaux et mécaniques (`levels.js`, `thingsSim.js`, `thingsView.js`), berges, obstacles, zones sûres |
| `src/missions` | Objectif, score, étoiles (`mission.js`) ; médailles, objectifs, parcours du jour, missions, carnet, historique (`challenges.js`) |
| `src/input` | Clavier, tactile, manette |
| `src/ui` | HUD, menus, garage, écran Missions |
| `src/audio` | Moteur, eau, effets |
| `src/save` | Profil, achats et migrations (`profile.js`, pur), accès au stockage (`save.js`) |
| `tests` | Certification automatisée |
| `tools` | Génération du service worker et des parcours de référence, banc de coût du rejeu |
| `docs` | Certification (`CERTIFICATION.md`), étude serveur (`ONLINE-ARCHITECTURE.md`) |
| `prototype/v0.1.html` | Prototype d'origine en un seul fichier, conservé pendant la transition |

## Déploiement

Cloudflare Pages sert la racine du dépôt telle quelle (branche `main`, aucune commande de build). `sw.js` met le jeu en cache pour l'installation PWA et le jeu hors ligne ; après tout ajout de fichier ou changement de `VERSION` (`src/core/config.js`), lancer `node tools/gen-sw.mjs` (un test le vérifie).

## Limites connues (v0.6)

L'état exact de chaque vérification, émulée ou physique, est dans [docs/CERTIFICATION.md](docs/CERTIFICATION.md).


- **Aucun test sur appareil Android physique.** Les commandes tactiles et les mises en page portrait et paysage ont été vérifiées en émulation dans Chrome uniquement.
- **Fréquence d'images non mesurée sur appareils de référence.** Les tests tournent en rendu logiciel, ce qui ne dit rien des 30/60 images par seconde visées. La résolution dynamique et la baisse automatique de profil sont en place mais restent à calibrer sur du matériel réel.
- **Installation PWA et hors ligne** : le service worker est écrit et sa liste de fichiers est testée, mais l'installation et le fonctionnement hors ligne n'ont pas été validés sur un téléphone.
- **Manette** : prise en charge de base, non testée avec du matériel.
- **Reflets** : approximation (dégradé du ciel et teinte des parois), pas de réflexion réelle de la scène.
- **Ombres** : profil élevé uniquement ; l'eau ne reçoit pas d'ombres (une ombre simplifiée suit le bateau).
- **Collisions** : obstacles circulaires ; les troncs sont approchés par trois cercles.
- **Parcours aléatoire** : fait varier le tracé, la largeur, les obstacles et la lumière du canyon ; il n'utilise pas encore les mécaniques des niveaux 2 et 3.
- **Équilibrage des niveaux 2 et 3** : réglé avec le pilote automatique, pas encore par des joueurs. Les voitures à la dérive peuvent traverser une épave fixe.
- **Commandes tactiles** : trois modes, sans repositionnement ni redimensionnement des boutons.
- **Équilibrage de l'économie et des bateaux** : prix, gains et caractéristiques sont une première proposition, validée seulement par le pilote automatique (une partie correcte rapporte environ 150 à 250 pièces).
- **Parcours du jour et missions** : calculés sur l'horloge de l'appareil, donc contournables en changeant la date. Sans conséquence tant que tout est local.
- **Déterminisme entre moteurs** : vérifié sous V8 (Node et Chrome). Les fonctions trigonométriques peuvent différer d'un moteur JavaScript à l'autre ; un replay enregistré sous Firefox ou Safari n'a pas encore été rejoué sous Chrome, ni l'inverse.
- **Commandes par image** : la commande du joueur est lue une fois par image et appliquée à chaque pas de cette image ; à 30 images par seconde la direction est donc échantillonnée 30 fois par seconde.
- **Mesures de performance** : l'outil existe, mais aucun relevé n'a été fait sur un appareil réel. Le temps GPU dépend d'une extension que beaucoup de navigateurs mobiles désactivent ; la mémoire n'est mesurable que sous Chrome.
- **Sauvegarde** : stockage local du navigateur ; dans un cadre isolé ou en navigation privée, le jeu fonctionne mais ne conserve rien.

Feuille de route : voir [ROADMAP.md](ROADMAP.md).
