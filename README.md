# WarLike — Rapid Rescue

Jeu de sauvetage nautique en 3D, autonome et Web-first : pilotez un bateau de secours dans un canyon, récupérez les naufragés (trois à bord, les suivants remorqués sur des bouées), évitez rochers, troncs et îlots, puis débarquez tout le monde dans les zones sûres.

- **Jouer** : https://warlike-rapid-rescue.pages.dev/
- **Version** : 0.13.0 — campagne, replays enrichis, cinq niveaux principaux, un niveau saisonnier (règles de simulation n° 2, règles n° 1 conservées pour les anciens replays ; format de replay n° 2)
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

## Sauvetage sur les bâtiments et règles n° 2 (v0.13)

Retour d'un joueur : sauver les personnes réfugiées sur un bâtiment ne marchait pas à tous les coups. La règle exigeait de passer sous 5 unités par seconde à moins de 6,6 unités pendant 1,1 seconde, alors que le courant emporte le bateau à 2 unités par seconde au moins, et la progression retombait au moindre écart.

| | Règles n° 1 | Règles n° 2 |
| --- | --- | --- |
| Distance | moins de 6,6 unités | moins de 9,5 unités |
| Vitesse | moins de 5 u/s (presque à l'arrêt) | moins de 10 u/s (il suffit de ralentir) |
| Durée | 1,1 s | 0,7 s |
| Si l'on sort des conditions | la progression retombe aussitôt | elle est gardée tant qu'on reste à moins de 12,5 unités |

En pratique, un passage à 8 u/s à cinq unités du bâtiment échouait toujours ; il réussit maintenant. À pleine vitesse, il faut toujours ralentir. Le cercle jaune au sol est agrandi, pulse, se remplit en vert, et un message « Ralentissez dans le cercle jaune » apparaît si l'on y passe trop vite.

**Compatibilité.** Ce changement modifie le déroulement des parties sur la Ville inondée, le Fjord de Noël et le Port industriel. Les règles n° 1 restent dans le moteur : un replay enregistré avec elles est rejoué avec elles et reste vérifiable (les replays de référence de la v0.6 le prouvent à chaque `npm test`). Sur ces trois niveaux, les anciens meilleurs parcours ne servent plus de fantôme ni de record à battre, mais restent consultables ; sur les autres niveaux, rien ne change. Les anciens codes de parcours restent valables.

Deux réglages d'équilibrage accompagnent cette version : au Port en Intervention d'urgence, une grue sur deux est à l'arrêt (règles n° 2) ; les cadeaux du Fjord de Noël rapportent 10 pièces au lieu de 15 (le score est inchangé, donc sans effet sur les replays).

Retouches visuelles : faisceau lumineux au-dessus des personnes à sauver sur un bâtiment, léger assombrissement des bords de l'image.

## Replays enrichis (v0.12)

- **Carte de résultat en image** : sur l'écran de fin, « Carte de résultat (image) » produit une image de 1200 × 630 pixels avec le titre, le parcours, le score, les étoiles, les personnes sauvées, le temps, la coque, le bateau et le code du parcours. Sur téléphone, elle passe par la feuille de partage du système quand le navigateur accepte les fichiers ; sinon elle est téléchargée. La carte porte la mention « Résultat local, à confirmer par le replay » : rien n'y est présenté comme vérifié par un serveur.
- **Comparaison de deux replays** : dans Missions, onglet Replays, « Comparer » sur un replay puis sur un second. Les deux parties sont rejouées et mises côte à côte (score, étoiles, personnes sauvées, durée, coque, collisions, personnes perdues). Si elles portent sur le même parcours, un graphique montre l'écart de temps au fil du parcours. Les valeurs affichées sont celles du rejeu, pas celles déclarées dans le fichier ; si un des deux rejeux ne confirme pas son résultat, aucun vainqueur n'est désigné.

## Campagne (v0.11)

La carte « Campagne », en tête du menu, ouvre quinze missions réparties en cinq chapitres. Chaque mission est un parcours existant avec ses règles : un niveau, un mode, une difficulté, parfois un modificateur ou un bateau imposé.

| Chapitre | Étoiles requises | Missions |
| --- | --- | --- |
| Premiers secours | 0 | Canyon en Arcade facile, Canyon contre la montre, Ville inondée |
| Gros temps | 5 | Archipel au patrouilleur, Ville en Survie, Archipel en Intervention d'urgence |
| Port d'attache | 12 | Port en Arcade, Port contre la montre au bateau rapide, Canyon en Sauvetage intégral |
| Haute mer | 20 | Naufrage en Arcade, Naufrage en Survie au bateau lourd, Archipel en Sauvetage infini |
| Maître sauveteur | 28 | Naufrage en urgence, Ville contre la montre difficile avec courant fort, Archipel en Sauvetage intégral |

- **Trois étoiles par mission** : la première pour l'objectif principal, les deux autres pour deux objectifs propres à la mission (affichés avant de jouer). Sans l'objectif principal, aucune étoile.
- **Récompenses** : 40 pièces par étoile et 150 par chapitre terminé, payées une seule fois. Rejouer une mission ne repaie rien et ne retire jamais une étoile acquise ; une partie abandonnée ne donne rien.
- **Déblocage** par le total d'étoiles ; aucun chapitre n'exige trois étoiles partout. Rien n'est limité dans le temps.
- Une mission étant un parcours ordinaire, elle a son code de parcours, son replay et son fantôme ; la jouer par son code compte aussi pour la campagne.
- Aucune règle de simulation n'a changé.

Au pilote automatique, 31 étoiles sur 45 sont obtenues, avec au moins une étoile sur chaque mission sauf les deux Sauvetages intégraux, qu'il ne réussit pas.

## Finitions de la v0.10

- **Assistant de certification sur appareil** : ajouter `?cert` à l'adresse, ou « Certifier cet appareil » dans les paramètres. Onze essais à dérouler sur un téléphone, une tablette ou un PC (niveaux, modes, tactile, rotation, interruption, installation, hors ligne, manette, replay, bancs de mesure, glissements du bateau). L'assistant relève seul ce que l'appareil permet de constater (écran, processeur graphique, toucher, rotation, retour d'arrière-plan, manette, lancement installé ou hors ligne) et exporte un rapport daté, avec les mesures et le journal de la partie. Il ne certifie rien à votre place : un essai n'est réussi que si vous le cochez.
- **Canots remorqués** : le canot a maintenant sa propre inertie à l'écran (il déborde en virage, s'oriente selon sa route, roule) et un cordage le relie au bateau. C'est un effet d'affichage : il n'a toujours ni collision ni influence sur la partie, pour ne pas invalider les replays.
- **Contact avec les berges** : un frottement prolongé contre une berge ou un obstacle produit une gerbe et un bruit, pour que le bateau qui « glisse » le long d'une paroi se voie et s'entende.
- **Balayage des à-coups** (`node tools/scan-jitter.mjs`, résultats dans `docs/jitter-scan.json`) : 36 parties, 272 455 pas de simulation. Aucun saut de cap, une seule oscillation latérale brève ; en revanche 7 % des pas se passent au contact d'une paroi, avec des glissements continus de une à cinq secondes (jusqu'à quatorze secondes pour le bateau lourd devant une écluse du Port).
- **Équilibrage** : relevé complet dans [docs/BALANCE.md](docs/BALANCE.md) ; aucune règle modifiée.

### Recherche des à-coups à l'affichage (v0.10.1)

- **Défaut trouvé et corrigé : ombres (profil élevé).** Depuis la v0.7, la carte d'ombres n'était recalculée qu'une image sur deux alors que le bateau bouge à chaque image : son ombre prenait une image de retard une fois sur deux et tremblait sous la coque. Les ombres sont de nouveau recalculées à chaque image.
- **Défaut trouvé et corrigé : scintillement des ombres**, présent depuis la v0.2. Le soleil suivait le bateau en continu, si bien que les bords d'ombre se décalaient d'une fraction de texel à chaque image sur les berges. Il se déplace maintenant par pas entiers de texel.
- **Chaîne horloge → pas fixe → interpolation → caméra : rien trouvé.** `python3 tools/scan-render.py` fait tourner le jeu avec une horloge simulée à 30, 60, 90 et 120 images par seconde, régulières ou non, et relève le bateau tel qu'il est dessiné : sur 15 séries de 1 500 images, aucun tremblement à l'écran et aucun saut de cap (`docs/render-scan.json`). Les variations brusques de vitesse relevées (0 à 10 par série) correspondent à des contacts avec une paroi ou à l'impact d'une vague géante.
- **Ce que ces outils ne voient pas** : un vrai processeur graphique, un vrai écran, les pauses du navigateur. Le coût du retour aux ombres à chaque image n'a pas pu être mesuré ici : d'une série à l'autre, les temps du rendu logiciel varient de 15 à 20 %, plus que l'effet cherché.
- **Glissement dans les passages étroits** : le courant y est plus fort par construction (2 unités par seconde en eau large, jusqu'à environ 5 quand le chenal se resserre). Le bateau y est emporté même sans gaz ; c'est voulu, mais cela peut être le « glissement à certains endroits » signalé.

## Nouveaux environnements et secours diversifiés (v0.9)

Deux niveaux principaux s'ajoutent, jouables dans les sept modes et avec les six bateaux.

**4 · Port industriel** — chenal bordé de quais.

- Trois **cargos** font la navette le long d'un bord du chenal (trafic mobile, quatre cercles de collision chacun).
- **Conteneurs flottants** à la dérive et épaves de conteneurs.
- Sept **grues** : un conteneur descend pendant l'avertissement puis tombe ; rester dans le cercle coûte environ 16 % de coque, selon le bateau. Mesures graphiques des deux niveaux : [docs/PERFORMANCE.md](docs/PERFORMANCE.md).
- **Quais et passages étroits** : trois rangées de piles, deux écluses.
- Deux dockers réfugiés **sur les ouvrages** (il suffit de ralentir dans le cercle jaune), un grutier coincé, trois naufragés regroupés autour d'une épave.

**5 · Naufrage en haute mer** — couchant, houle et vagues géantes.

- Un **paquebot couché** barre un côté du passage ; deux passagers sont tombés à l'eau le long de sa coque.
- Trois **canots de sauvetage** à la dérive, deux passagers chacun.
- **Débris flottants**, rafales, tourbillon.
- Trois passagers **dispersés dans la brume**, deux **appels d'urgence** en cours de partie.

**Diversification des secours** (`src/world/levels.js`, `src/rescue/rescueSim.js`) :

| Demande | Réalisation | Où |
| --- | --- | --- |
| Naufragés regroupés | Trois personnes autour d'une épave ; deux le long du paquebot | Port, Naufrage |
| Embarcations en détresse | Canots dérivant avec le courant, deux passagers | Naufrage |
| Remorquage d'embarcations légères | Les passagers d'un canot restent dans leur canot : ils sont toujours pris en remorque, jamais à bord, et le canot suit | Naufrage |
| Sauvetages en plusieurs étapes | Personne coincée sous une passerelle : il faut d'abord toucher la bouée de commande jaune, puis revenir l'embarquer | Port, Naufrage |
| Zones de débarquement intermédiaires | Une zone supplémentaire par niveau, en plus du poste de secours ; elle débarque mais ne répare pas | Port, Naufrage |
| Missions de recherche | Passagers sans repère dans la brume, signalés seulement à moins de 30 unités | Naufrage |
| Objectifs dynamiques | En franchissant un point du parcours, un appel de détresse démarre un compte à rebours de 22 s sur une personne ; la sauver à temps rapporte 150 points | Naufrage |

Chaque niveau a ses trois objectifs secondaires et ses cinq médailles. Les codes de parcours de ces niveaux prennent la forme `R3-…` ; les formes `RR-` et `R2-` sont inchangées. Le parcours du jour reste tiré parmi les trois premiers niveaux jusqu'au 31 décembre 2026, puis parmi les cinq niveaux principaux.

En Intervention d'urgence, il n'y a pas de sauvetage en deux étapes : les personnes coincées sont libres dès le départ.

## Extension de Noël (v0.8)

Un quatrième niveau, **Fjord de Noël**, jouable dans les sept modes et avec les six bateaux : berges enneigées et sapins, neige qui tombe, crépuscule d'hiver.

- Six **cadeaux** tombés à l'eau à récupérer (100 points et 15 pièces chacun ; rien en exploration libre).
- Des **glaçons à la dérive** qui descendent le courant, deux naufragés réfugiés sur des **icebergs** (il suffit de ralentir dans le cercle jaune), deux autres emportés sur un glaçon.
- Six portes de slalom en **sucre d'orge**, deux bancs de blizzard, une rafale, un tremplin de glace, deux tourbillons, deux chiens à sauver.
- Un naufragé sur deux porte un bonnet de Noël.
- Trois objectifs secondaires et les cinq médailles habituelles du niveau.
- Trois cosmétiques au garage : peinture Rouge Noël, autocollant Flocon, équipement Sapin illuminé, aux prix de la grille existante.

Le niveau est rangé dans la catégorie **« Événements saisonniers »** du menu, prévue pour accueillir d'autres événements (Halloween, Pâques, été) : ajouter un niveau à `SEASONAL` dans `src/world/levels.js` suffit à l'y placer. Rien n'est limité dans le temps : le niveau et les cosmétiques restent disponibles toute l'année, et personne n'est pénalisé pour avoir manqué les fêtes. Les trois premiers niveaux, leurs replays et leurs codes sont inchangés ; le parcours du jour reste tiré parmi eux.

## Modes de jeu

Le bouton « Modes de jeu » du menu ouvre l'écran de préparation : mode, niveau, bateau, difficulté, modificateurs, règles du mode (objectif, victoire, échec, récompenses), record personnel et code de parcours. Les sept modes utilisent la même simulation et les trois mêmes niveaux ; un mode n'est qu'un jeu de règles (`src/missions/modes.js`).

| Mode | Règle | Victoire | Échec |
| --- | --- | --- | --- |
| Arcade | Le jeu de base : sauver 9 personnes sur 14 | Arriver avec l'objectif atteint | Bateau coulé |
| Contre-la-montre | 80 s au départ ; +5 s par personne récupérée, +10 s au poste de secours | Arriver à temps avec 6 personnes | Chrono à zéro, bateau coulé |
| Survie | La coque perd 0,6 % par seconde ; chaque personne récupérée colmate 6 % | Arriver avec 5 personnes | Coque à zéro |
| Sauvetage intégral | Personne ne doit rester à l'eau | Arriver avec tout le monde | Arriver en laissant quelqu'un, naufragé emporté, bateau coulé |
| Exploration libre | Ni chrono ni dégâts ; fin quand tout le monde est sauvé, ou depuis la pause | Entraînement, sans condition | Aucun |
| Intervention d'urgence | Huit personnes, chacune avec un compte à rebours de 22 s dès l'approche | Arriver avec 6 personnes | Trois personnes emportées, bateau coulé |
| Sauvetage infini | À chaque arrivée, nouveau secteur : courant +12 %, chocs plus durs, +25 % de coque | Aller le plus loin possible | Bateau coulé |

Progression par mode : statistiques (parties, réussites, personnes sauvées, record par niveau, meilleur secteur, meilleure avance au chrono), onze médailles propres aux modes (60 pièces chacune, une seule fois), historique indiquant le mode. Tout est visible dans l'écran Missions, onglets Médailles et Records.

Garde-fous sur les récompenses :

- Une partie abandonnée ne rapporte rien, quel que soit le mode.
- Reprendre une partie interrompue rejoue le journal des commandes : on retrouve exactement la même partie, sans second tirage ni second gain. La partie enregistrée est effacée dès qu'elle se termine ou qu'une autre commence.
- L'exploration libre ne paie que les personnes réellement sauvées (5 pièces chacune, 14 au plus par partie), sans prime, sans étoile et sans médaille de niveau.
- Les primes de mode ne sont versées qu'en cas de réussite ; les médailles de niveau et les records de niveau restent réservés à l'Arcade aux règles normales.
- Les tarifs du garage sont inchangés.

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
- **Export et import** : par fichier ou par copier-coller, sans serveur.
- **Compatibilité (v0.7)** : le format du fichier (`REPLAY_VERSION`, aujourd'hui 2) et les règles de simulation (`SIM_VERSION`, toujours 1) sont versionnés séparément. Un replay de la v0.6 (format 1) est migré à la lecture et reste vérifiable, puisque les règles n'ont pas changé : les six replays et les 36 codes de référence de la v0.6 sont rejoués à chaque `npm test`. Un replay dont les règles ne sont pas prises en charge est une incompatibilité réelle : son résultat enregistré reste lisible, mais il est affiché « non vérifiable », jamais « vérifié ».
- **Fantômes** : meilleur passage, dernier passage, replay importé ou parcours de référence, au choix dans les paramètres. Le fantôme n'existe que dans le rendu : il n'a ni collision ni effet sur la partie, et n'apparaît que si le parcours est le même (niveau, graine, difficulté, modificateurs, règles). L'écart de temps est affiché.
- **Codes de parcours** (écran « Modes de jeu ») : les codes `RR-…` de la v0.6 restent valables et désignent l'Arcade ; les autres modes ont un code `R2-…` qui contient aussi le mode. Un code du type `RR-02NEE1N-PN` contient le niveau, la graine, la difficulté, les modificateurs (courant fort, coque fragile, brume épaisse), la version des règles et un éventuel bateau imposé. Les codes faux ou d'une autre version des règles sont refusés. Les parcours personnalisés rapportent des pièces mais pas de médailles de niveau.
- **Reprise** : la partie en cours est sauvegardée sous forme de journal de commandes. Si le navigateur la suspend ou recharge la page, le menu propose de la reprendre au pas exact.

`SIM_VERSION` (dans `src/core/config.js`) doit être incrémentée à tout changement qui modifie le déroulement d'une partie d'un mode existant (ajouter un mode ne l'exige pas) ; l'ancienne valeur ne reste dans `RULES_SUPPORTED` que si l'ancien comportement est conservé dans le code, puis `node tools/gen-reference.mjs` relancé ; un test échoue sinon.

## Mesures de performance

Ajouter `?fps` à l'adresse, appuyer sur F3, ou activer « Mesures de performance » dans les paramètres. Le panneau affiche : images par seconde instantanées et moyennes, temps par image, temps de simulation (par image et par pas), temps de rendu côté processeur, temps GPU si le navigateur le permet, survivants, bouées, objets actifs, appels de dessin, triangles, résolution interne, profil graphique, mémoire si mesurable.

**Diagnostic (v0.7).** Le panneau affiche aussi la position et la vitesse du bateau, la dérive, le nombre de chocs et de frottements, le nombre de corrections de position appliquées par les collisions et leur cumul, la plus forte pénétration dans un obstacle, le nombre de pas de simulation par image, le nombre de changements de résolution, et les pertes et restaurations du contexte graphique. Les anomalies (saut de position de plus de 1,2 unité en un pas, image de plus de 200 ms, perte de contexte) sont consignées. « Exporter » joint aux relevés le journal de la partie en cours, qui permet de la rejouer à l'identique : c'est le fichier à envoyer pour signaler un comportement anormal du bateau.

**Perte du contexte WebGL.** Si le navigateur retire le contexte graphique, la partie est mise en pause et enregistrée ; quand il le rend, l'affichage reprend sans rechargement. Testé en provoquant la perte dans Chrome, pas sur un téléphone.

L'optimisation graphique de la v0.7 (appels de dessin divisés par trois à quatre) est décrite dans [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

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
2. **Naufragés sur les toits** : il suffit de ralentir dans le cercle jaune le temps que la jauge se remplisse (règles n° 2, v0.13).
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
npm test                                   # simulation : 42 tests, sans dépendance (environ sept minutes)
python3 tests/browser-smoke.py             # navigateur : nécessite Playwright (Python) et Chrome
python3 tests/browser-modes.py             # navigateur, v0.7 : modes, contexte WebGL, diagnostic
python3 tools/perf-matrix.py sortie.json   # relevé graphique, trois niveaux × trois profils
```

- `tests/sim.test.mjs` vérifie le tracé, la génération, la physique du bateau, les collisions, le remorquage, le sauvetage, le score, le cache hors ligne, chacune des vingt mécaniques, les bateaux, l'économie, les achats, les migrations de sauvegarde, les médailles, les missions, le parcours du jour, le pas fixe, les replays, la reprise, les fantômes et les codes de parcours, et fait terminer 8 parcours aléatoires et les trois niveaux avec chacun des six bateaux par un pilote automatique (`tests/bot.mjs`).
- `tests/browser-smoke.py` joue les trois niveaux en entier dans Chrome, parcourt le garage (aperçu des six bateaux, achat, amélioration, cosmétiques, rechargement de la page), l'écran Missions, le parcours du jour, les replays, les fantômes, les codes, la reprise après rechargement, le panneau `?fps` et le chargement hors ligne, contrôle l'absence d'erreur console, la pause, les paramètres, les trois profils graphiques et les commandes tactiles en émulation portrait et paysage.

- `tests/browser-modes.py` vérifie l'écran des modes, une partie par mode, la fin volontaire de l'exploration libre, la relecture d'un replay v0.6, l'égalité de la simulation entre profils graphiques, la perte et la restauration du contexte WebGL, le diagnostic et son export, en fenêtre PC et en tailles de téléphone émulées.
- `tests/fixtures/` contient les replays et codes produits par la v0.6, qui servent de témoins de compatibilité.

## Architecture

Pas de build, pas de TypeScript, pas de Rapier : la physique du jeu (cercles, parois analytiques, cordes) tient en quelques dizaines de lignes testables, et un moteur physique généraliste n'apporterait rien de mesurable à ce stade. Three.js est hébergé dans `vendor/` pour le jeu hors ligne.

La simulation est pure (aucun accès au DOM ni à Three.js) et séparée du rendu ; c'est ce qui permet de la tester sous Node.

| Dossier | Rôle |
| --- | --- |
| `src/core` | Boucle de jeu et états (`game.js`), simulation complète (`sim.js`), horloge à pas fixe (`clock.js`), constantes, aléatoire déterministe |
| `src/replay` | Enregistrement, rejeu et analyse (`record.js`), codes de parcours (`code.js`), stockage, fantôme, parcours de référence |
| `src/perf` | Instrumentation |
| `src/rendering` | Scène Three.js, éclairage, ombres, ciel, caméra, profils graphiques, résolution dynamique, fusion des géométries statiques (`merge.js`) |
| `src/physics` | Collisions du bateau |
| `src/water` | Shader de l'eau, sillage, éclaboussures, écume |
| `src/boat` | Catalogue des bateaux et améliorations (`boats.js`), cosmétiques, pilotage et physique (`boatSim.js`), modèles 3D (`boatView.js`) |
| `src/progress` | Monnaie, expérience, grades |
| `src/rescue` | Naufragés : logique (`rescueSim.js`), personnages et animations (`survivorView.js`) |
| `src/towing` | Bouées et cordes : dynamique (`towSim.js`), rendu (`towView.js`) |
| `src/world` | Tracé, génération du parcours, niveaux et mécaniques (`levels.js`, `thingsSim.js`, `thingsView.js`), berges, obstacles, zones sûres |
| `src/missions` | Objectif, score, étoiles (`mission.js`) ; campagne (`campaign.js`) ; règles des sept modes (`modes.js`) ; médailles, objectifs, parcours du jour, missions, carnet, historique (`challenges.js`) |
| `src/input` | Clavier, tactile, manette |
| `src/ui` | HUD, menus, garage, écran Missions |
| `src/audio` | Moteur, eau, effets |
| `src/save` | Profil, achats et migrations (`profile.js`, pur), accès au stockage (`save.js`) |
| `tests` | Certification automatisée |
| `tools` | Génération du service worker et des parcours de référence, bancs de coût du rejeu (Node et workerd local), relevé graphique |
| `docs` | Certification (`CERTIFICATION.md`), optimisation graphique (`PERFORMANCE.md`), étude serveur (`ONLINE-ARCHITECTURE.md`), relevés bruts |
| `prototype/v0.1.html` | Prototype d'origine en un seul fichier, conservé pendant la transition |

## Déploiement

Cloudflare Pages sert la racine du dépôt telle quelle (branche `main`, aucune commande de build). `sw.js` met le jeu en cache pour l'installation PWA et le jeu hors ligne ; après tout ajout de fichier ou changement de `VERSION` (`src/core/config.js`), lancer `node tools/gen-sw.mjs` (un test le vérifie).

## Limites connues (v0.11)

L'état exact de chaque vérification, émulée ou physique, est dans [docs/CERTIFICATION.md](docs/CERTIFICATION.md).

- **Port industriel en Intervention d'urgence** : le pilote automatique y échoue. La trace montre qu'il freine devant les grues et les piles puis passe à sept unités de la première personne sans la viser : c'est une faiblesse du pilote. Par construction, chaque compte à rebours (22 s, lancé à 80 unités) laisse le temps d'arriver à une vitesse moyenne de 8 unités par seconde, soit un tiers de la vitesse maximale, arrêt près d'un ouvrage compris. Aucun joueur ne l'a encore confirmé.
- **Sauvetage intégral sur le Naufrage** : un appel de détresse manqué fait échouer la partie ; le pilote automatique n'y parvient pas.
- **Remorquage des canots** : ce sont les passagers qui sont remorqués ; le canot a une inertie d'affichage, pas de collision.
- **Équilibrage des deux niveaux** : réglé au pilote automatique seulement (7 à 12 personnes sauvées selon le bateau).
- **Durée des tests** : `npm test` prend environ six minutes depuis que chaque niveau est joué par les six bateaux.

- **Comparaison de replays** : le graphique d'écart n'a été vérifié que par le calcul (test de simulation) ; le test navigateur a comparé deux parcours différents, cas où il n'est pas tracé.
- **Carte de résultat** : le partage par la feuille système n'a pas été essayé sur un téléphone réel ; seul le téléchargement est testé.
- **Campagne** : difficulté et seuils d'étoiles réglés au pilote automatique seulement. Les deux Sauvetages intégraux (chapitres 3 et 5) n'ont été réussis ni par le pilote ni par un joueur ; les chapitres se débloquent sans eux.
- **Fjord de Noël** : réglé au pilote automatique seulement, qui le trouve plutôt facile (un choc en moyenne, quatre cadeaux sur six). Difficulté à ajuster après essais par des joueurs.

- **Glissements du bateau signalés par un joueur.** Le balayage de la v0.10 ne trouve aucun à-coup dans la simulation, mais de longs glissements le long des parois : c'est le comportement voulu des collisions (le bateau glisse au lieu de rebondir), désormais signalé par une gerbe et un bruit. Si le défaut signalé est autre chose, il reste à reproduire sur l'appareil concerné, avec l'assistant de certification. Deux causes plausibles ont été traitées : en v0.6 le pas fixe avec rendu interpolé et l'hystérésis de la résolution dynamique ; en v0.7 l'alignement des berges et rochers affichés sur leur limite de collision réelle (le bateau pouvait buter sur une limite qu'on ne voyait pas). Le panneau de diagnostic et son export servent à trancher sur l'appareil concerné.
- **Erreur « Error creating WebGL context » signalée une fois** : appareil et navigateur inconnus. Le jeu essaie désormais plusieurs configurations de contexte et explique l'échec ; la cause d'origine n'est pas établie.
- **Équilibrage des modes** : durées, fuites et primes réglées avec le pilote automatique seulement. Le sauvetage intégral est volontairement difficile : le pilote automatique n'y parvient pas.
- **Sauvetage infini** : pas de fantôme ; le record retenu est le score, le secteur atteint figure dans les statistiques.
- **Gains de performance** : mesurés en appels de dessin (exacts) et en rendu logiciel (comparatif). Aucun relevé sur téléphone.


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
