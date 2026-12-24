# RR.21 — Comptes et classements : étude d'architecture

**Statut : étude uniquement.** Rien n'est créé : aucun Worker, aucune base, aucun service. Ce document sert à décider plus tard, à budget supplémentaire nul.

## Principe directeur : deux progressions séparées

| | Progression locale | Progression compétitive |
| --- | --- | --- |
| Contenu | Pièces, expérience, grades, bateaux, améliorations, cosmétiques, records personnels | Scores classés, saisons, équipes |
| Stockage | Navigateur (`localStorage`) | Serveur |
| Confiance | Aucune : modifiable par le joueur | Validée côté serveur |
| Hors ligne | Oui | Non (les scores attendent la connexion) |

Les pièces et grades locaux ne sont pas sécurisés et ne doivent jamais alimenter un classement. Un score classé n'est accepté que s'il est **rejoué** par le serveur.

## Validation des scores par rejeu déterministe

La simulation (`src/core/sim.js`) est pure et déterministe : même graine, même bateau, mêmes commandes, même résultat. Un test le vérifie déjà. Le client envoie donc, au lieu d'un score :

- l'identifiant du niveau ou la graine du parcours ;
- le bateau et ses améliorations (plafonnées par catégorie, voir plus bas) ;
- la suite des commandes à pas fixe (gaz, direction), compressée ;
- la version du jeu.

Le serveur rejoue la partie avec le même module et calcule lui-même le score. Un score falsifié est impossible à soumettre sans produire une vraie suite de commandes qui y mène.

Conditions préalables côté jeu (lot RR.20) :

1. **Pas de temps fixe.** Aujourd'hui le pas suit la fréquence d'affichage, donc deux appareils ne produisent pas la même partie. Il faut un pas fixe (par exemple 1/60 s) avec accumulateur.
2. **Aucun hasard hors graine** dans la simulation (c'est déjà le cas ; `Math.random` ne sert qu'au rendu).
3. **Flottants** : les opérations de base sont identiques entre moteurs JavaScript, mais `Math.sin`, `Math.exp` et consorts peuvent différer d'un moteur à l'autre. À vérifier par des rejeux croisés navigateur / serveur ; en cas d'écart, tolérance sur le score ou tables de fonctions maison.
4. **Coût du rejeu.** Une partie de deux minutes représente environ 7 000 pas. Le plan gratuit de Workers limite le temps processeur par requête (voir limites) : il faudra mesurer, et au besoin découper le rejeu en plusieurs appels ou ne rejouer que les scores qui entrent dans le haut du classement.

Ce que le rejeu ne bloque pas : un robot qui joue parfaitement. Parades possibles, par ordre de coût : classements séparés par catégorie de bateau, plafonds de plausibilité, signalement, puis revue manuelle des premiers rangs.

## Identité des joueurs

- **Étape 1, sans compte** : identifiant aléatoire créé à la première soumission, gardé dans le navigateur, plus un pseudonyme. Simple, mais perdu si le stockage est effacé et non transférable.
- **Étape 2, WarLike Server (facultatif)** : si un compte WarLike existe, il devient l'identité, et l'identifiant local lui est rattaché. Le jeu doit rester entièrement jouable sans.
- **Synchronisation entre appareils** : possible seulement avec un compte. La progression locale est envoyée comme un bloc opaque daté ; en cas de conflit, on garde par domaine le plus avancé (records : maximum ; achats : union ; pièces : la valeur du bloc le plus récent). Elle reste non fiable et sans effet sur les classements.

## Classements

- Par niveau, par catégorie de bateau (un classement « toutes améliorations » et un classement « bateau d'origine » pour l'équité), par saison, et pour le parcours du jour.
- Entrée de classement : joueur, score recalculé, temps, bateau, date, version du jeu, référence du rejeu.
- Le rejeu des meilleurs scores est conservé : il sert de preuve et de fantôme téléchargeable.

## Option étudiée : Cloudflare Workers et Durable Objects SQLite

Le site est déjà sur Cloudflare Pages, ce qui rend cette option naturelle.

- **Worker** : reçoit les soumissions, vérifie le format, limite le débit par identité, lance le rejeu, lit les classements.
- **Durable Object à stockage SQLite** : un objet par classement (niveau × catégorie × saison). Chaque objet est une petite base SQLite à accès sérialisé, ce qui évite les écritures concurrentes sur un même classement.
- **D1** serait l'alternative classique (une base partagée) ; l'objet par classement isole mieux la charge et les données.

Limites du plan gratuit relevées dans la documentation Cloudflare le 24 décembre 2026 (à revérifier avant toute décision) :

- Workers : 100 000 requêtes par jour, 10 ms de temps processeur par requête.
- Durable Objects : disponibles sur le plan gratuit uniquement avec le stockage SQLite ; 1 Go par objet, 5 Go au total par compte ; des plafonds quotidiens de lignes lues et écrites, au-delà desquels les objets ne démarrent plus jusqu'à la remise à zéro.

Conséquences : la limite de 10 ms rend le rejeu complet d'une partie incertain sur le plan gratuit ; c'est le premier point à mesurer avec un prototype local (Miniflare), sans rien déployer. Si le rejeu ne tient pas, les replis sont le rejeu échantillonné, le rejeu en plusieurs requêtes, ou un classement « non vérifié » clairement étiqueté.

Sources : [limites des Durable Objects](https://developers.cloudflare.com/durable-objects/platform/limits/), [tarifs des Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/), [Durable Objects sur le plan gratuit](https://developers.cloudflare.com/changelog/post/2025-04-07-durable-objects-free-tier/), [limites de Workers](https://developers.cloudflare.com/workers/platform/limits/).

## Décisions à prendre par le propriétaire du projet

1. Autoriser ou non la création d'un Worker et d'objets durables sur le compte Cloudflare.
2. Classements vérifiés par rejeu dès le départ, ou classements non vérifiés d'abord.
3. Comptes WarLike Server : obligatoires, facultatifs ou absents pour figurer au classement.
4. Données personnelles : un pseudonyme et un identifiant suffisent ; prévoir une suppression à la demande.

## Ordre proposé

1. RR.20 côté client : pas fixe, enregistrement des commandes, rejeu local, fantôme. Aucun serveur.
2. Prototype local du rejeu serveur et mesure du temps processeur.
3. Décisions ci-dessus, puis seulement déploiement.
