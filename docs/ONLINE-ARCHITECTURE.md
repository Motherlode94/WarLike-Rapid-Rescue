# RR.21 — Comptes et classements : étude d'architecture

**Statut : étude uniquement.** Rien n'est créé : aucun Worker, aucun Durable Object, aucune base D1, aucun service. Ce document sert à décider plus tard, à budget supplémentaire nul.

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

Conditions préalables côté jeu, état en v0.6 :

1. **Pas de temps fixe** : fait (60 Hz, `src/core/clock.js`).
2. **Aucun hasard hors graine** dans la simulation : fait, et vérifié par un test qui lit le code source des modules de simulation.
3. **Flottants** : les opérations de base sont identiques entre moteurs JavaScript, mais `Math.sin`, `Math.exp` et consorts peuvent différer. Vérifié sous V8 seulement ; les rejeux croisés entre navigateurs restent à faire.
4. **Coût du rejeu** : mesuré ci-dessous.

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

Conséquences : la limite de 10 ms rend le rejeu complet d'une partie incertain sur le plan gratuit ; mesuré en local dans workerd en v0.7 (voir plus bas), sans rien déployer. Si le rejeu ne tient pas, les replis sont le rejeu échantillonné, le rejeu en plusieurs requêtes, ou un classement « non vérifié » clairement étiqueté.

Sources : [limites des Durable Objects](https://developers.cloudflare.com/durable-objects/platform/limits/), [tarifs des Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/), [Durable Objects sur le plan gratuit](https://developers.cloudflare.com/changelog/post/2025-04-07-durable-objects-free-tier/), [limites de Workers](https://developers.cloudflare.com/workers/platform/limits/).

## Mesures locales du rejeu autoritaire (v0.6)

Depuis la v0.6, les prérequis côté jeu sont en place : pas fixe à 60 Hz, commandes quantifiées et enregistrées, en-tête complet, empreinte d'état, version des règles (`SIM_VERSION`). Le « serveur » n'aurait qu'à exécuter `validateReplay` puis `playReplay` et comparer l'empreinte et le score ; c'est exactement ce que mesure `node tools/bench-replay.mjs`.

**Ce qui est mesuré** : du temps processeur (`process.cpuUsage`), sous Node v22.24.0 sur un Intel(R) Xeon(R) Processor, sans réseau. Ce ne sont pas des temps de réponse HTTP, et ce n'est pas une mesure dans un isolat Workers : même moteur V8, mais matériel, démarrage et optimisation à chaud différents. Les chiffres donnent un ordre de grandeur, pas une garantie.

- **À froid** : premier rejeu dans un processus neuf, code non encore optimisé par le moteur (médiane de 5 processus).
- **À chaud** : médiane de 30 rejeux dans le même processus.

| Scénario | Pas | Durée de partie | Commandes (plages) | Replay JSON | Cercles de collision | Mécaniques | CPU à froid | CPU à chaud | Par pas, à chaud |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Canyon, pneumatique | 6669 | 111 s | 3389 | 13.9 ko | 77 | 0 | 115.9 ms | 6.77 ms | 1.01 µs |
| Ville, pneumatique | 7425 | 124 s | 3339 | 13.7 ko | 83 | 25 | 184.8 ms | 21.82 ms | 2.94 µs |
| Tempête, pneumatique | 6007 | 100 s | 2562 | 10.6 ko | 69 | 24 | 228.4 ms | 17.19 ms | 2.86 µs |
| Ville, sauvetage lourd amélioré (8 places, 16 bouées) | 9736 | 162 s | 4093 | 16.7 ko | 83 | 25 | 140.7 ms | 28.6 ms | 2.94 µs |
| Tempête, aéroglisseur | 8554 | 143 s | 4280 | 17.5 ko | 69 | 24 | 248.1 ms | 24.95 ms | 2.92 µs |
| Tempête difficile, courant fort, bateau rapide | 5691 | 95 s | 2777 | 11.5 ko | 69 | 24 | 229.1 ms | 19.47 ms | 3.42 µs |

Lecture des résultats :

- **Durée de la partie** : le coût est proportionnel au nombre de pas (1856 pas : 6.39 ms, 3712 pas : 12.42 ms, 5568 pas : 17.23 ms, 7425 pas : 23.58 ms, même parcours tronqué). Une partie plus longue coûte donc plus cher, sans plafond naturel autre que la limite de 30 minutes imposée par `validateReplay`.
- **Nombre d'entités et complexité des collisions** : le canyon (77 cercles, aucune mécanique) coûte environ 1 µs par pas ; la ville et la tempête (70 à 83 cercles et 24 à 25 mécaniques actives) environ 3 µs par pas. Ce sont les mécaniques de niveau et les tests de collision des bouées contre tous les cercles qui pèsent, pas le bateau.
- **Nombre de commandes et taille du journal** : négligeables. La lecture et la validation du JSON prennent moins de 0,1 ms ; la génération du parcours à partir de la graine aussi. Le journal fait 10 à 18 ko.
- **Niveau et événements** : pas d'effet mesurable des événements eux-mêmes (chocs, sauvetages) ; c'est le niveau qui fixe le coût par pas.
- **Froid contre chaud** : l'écart est d'un facteur 7 à 17. C'est le point le plus important : un rejeu exécuté dans un isolat qui vient de démarrer coûte de l'ordre de 100 à 250 ms de processeur, pas 20.

**Conséquence pour le plan gratuit** (10 ms de processeur par requête Workers) : un rejeu complet ne tient pas. À chaud, seul le canyon passe sous 10 ms ; les autres niveaux demandent 17 à 29 ms, et à froid tous dépassent la limite d'un facteur 10 à 25. Il ne faut donc pas compter sur un rejeu complet dans une requête du plan gratuit.

## Mesure dans workerd, en local (v0.7)

`node tools/bench-workerd.mjs DOSSIER` regroupe le moteur de rejeu en un module, le charge dans **workerd** (le moteur d'exécution libre des Workers, version 2026-12-17) lancé sur cette machine, et lui envoie des replays par HTTP local. Rien n'est créé ni déployé chez Cloudflare. La mesure est le **temps processeur du processus workerd** (lu dans `/proc`), pas un temps de réponse ; une requête à vide est déduite. Relevés : `docs/replay-cost-workerd.json`.

| Scénario | Pas | À chaud (CPU) | À froid, médiane (CPU) |
| --- | --- | --- | --- |
| Canyon, pneumatique | 6669 | 6.15 ms | 60 ms |
| Ville, pneumatique | 7425 | 19.5 ms | 100 ms |
| Tempête, pneumatique | 6007 | 15.35 ms | 110 ms |
| Ville, sauvetage lourd amélioré (8 places, 16 bouées) | 9736 | 23.45 ms | 90 ms |
| Tempête, aéroglisseur | 8554 | 21 ms | 120 ms |
| Tempête difficile, courant fort, bateau rapide | 5691 | 18.25 ms | 110 ms |

Lecture :

- À chaud, workerd donne les mêmes ordres de grandeur que Node (même moteur V8) : seul le canyon passe sous 10 ms, les autres niveaux demandent 15 à 24 ms.
- À froid, le premier rejeu coûte 60 à 120 ms, la résolution du compteur étant de 10 ms.
- Ces temps sont ceux de cette machine de développement, pas du matériel de Cloudflare, et le temps de démarrage facturé peut être compté différemment en production. La conclusion ne change pas : **un rejeu complet dans une requête du plan gratuit (10 ms) n'est pas fiable.** La documentation indique une certaine tolérance pour un dépassement occasionnel, pas pour un dépassement systématique.

## Classement par Durable Object SQLite : étude (v0.7)

Un Durable Object à stockage SQLite par classement (niveau × mode × saison), derrière un Worker frontal. Schéma envisagé :

```sql
CREATE TABLE scores (
  id INTEGER PRIMARY KEY, player TEXT NOT NULL, name TEXT NOT NULL,
  score INTEGER NOT NULL, time_ms INTEGER NOT NULL, boat TEXT NOT NULL,
  rules INTEGER NOT NULL,            -- version des règles de simulation
  status TEXT NOT NULL,              -- 'provisoire' | 'verifie' | 'rejete' | 'non_verifiable'
  replay_hash TEXT NOT NULL, replay BLOB, received INTEGER NOT NULL, checked INTEGER
);
CREATE INDEX by_rank ON scores (status, score DESC, time_ms ASC);
CREATE UNIQUE INDEX one_best ON scores (player, rules);
```

### Scores provisoires et vérification différée

1. **Dépôt** : le Worker reçoit le replay (10 à 20 ko), contrôle sa forme (moins d'une milliseconde) et le transmet à l'objet, qui l'enregistre avec le statut `provisoire`. Coût : quelques lectures et une écriture.
2. **Affichage** : un score provisoire apparaît marqué « en attente de vérification », dans une liste distincte ou grisé. **Il n'est jamais présenté comme vérifié**, ne donne ni rang officiel ni récompense.
3. **Vérification** : plus tard, le replay est rejoué en entier par le serveur ; l'empreinte finale et le score recalculé doivent correspondre. Le statut passe à `verifie` ou `rejete`.
4. **Règles inconnues** : un replay d'une version de règles que le serveur ne sait plus rejouer reste `non_verifiable`, hors classement officiel.

Où faire tourner l'étape 3, à budget nul :

| Piste | Principe | Réserve |
| --- | --- | --- |
| Rejeu découpé | L'objet rejoue 2 000 pas par invocation et mémorise l'état entre deux | La simulation devrait être sérialisable (elle ne l'est pas aujourd'hui) ; multiplie les requêtes et les écritures |
| Alarme du Durable Object | La file est traitée par une alarme, hors de la requête du joueur | La limite de temps processeur d'une alarme sur le plan gratuit reste à confirmer dans la documentation au moment de décider |
| Vérification à la demande | Seuls les scores qui entreraient dans les 100 premiers sont rejoués | Réduit le volume, pas le coût unitaire |
| Vérification hors Cloudflare | Un script lancé à la main ou par une tâche planifiée gratuite récupère les replays provisoires, les rejoue sous Node (7 à 29 ms) et renvoie les verdicts signés | Introduit un second service : nécessite une autorisation |
| Plan payant | Limite portée à 30 s par requête | Hors budget : nécessite une autorisation |

Limites du plan gratuit à surveiller : 100 000 requêtes par jour, 10 ms de processeur par requête, stockage SQLite limité à 5 Go par compte, plafonds quotidiens de lignes lues et écrites au-delà desquels les objets ne démarrent plus avant minuit UTC. Un classement par objet borne naturellement les lectures (les 100 premiers, puis le voisinage du joueur).

Ce que la v0.7 apporte déjà à ce projet, sans serveur : format de replay et version des règles séparés, mode de jeu dans l'en-tête, codes de parcours par mode, et la règle d'affichage « jamais vérifié sans rejeu avec les bonnes règles », appliquée dès maintenant aux replays importés.

## Architectures comparées

| | A. Worker seul + D1 | B. Worker frontal + Durable Object SQLite par classement | C. Rejeu différé ou échantillonné | D. Rejeu par les pairs |
| --- | --- | --- | --- | --- |
| Principe | Le Worker valide, rejoue, écrit dans une base D1 partagée | Le Worker frontal valide la forme et limite le débit ; un objet durable par classement (niveau × catégorie × saison) rejoue et stocke, comme pour Rise of Empire | Le score est accepté comme « non vérifié », le rejeu n'est fait que pour les scores qui entrent dans le haut du classement, ou plus tard | D'autres joueurs rejouent le replay dans leur navigateur et confirment l'empreinte |
| Coût processeur côté serveur | Rejeu complet à chaque soumission | Identique, mais sérialisé par classement | Faible : validation de forme seulement pour la plupart des soumissions | Quasi nul |
| Tenue dans 10 ms | Non | Non | Oui pour l'acceptation ; non pour le rejeu lui-même | Oui |
| Concurrence d'écriture | À gérer en SQL | Résolue par construction (un objet, un fil) | Selon le stockage choisi | Selon le stockage choisi |
| Confiance | Forte | Forte | Forte seulement pour les scores rejoués | Moyenne : suppose des pairs honnêtes, à croiser |
| Complexité | Faible | Moyenne | Moyenne | Élevée |

Points encore inconnus, à lever avant toute décision et sans rien déployer :

1. Le temps processeur réel dans `workerd` en local (Miniflare), à froid et à chaud. Les mesures Node ne le remplacent pas.
2. Les limites de temps processeur applicables à un Durable Object sur le plan gratuit, à relire dans la documentation au moment de décider.
3. La reprise d'un rejeu en plusieurs requêtes : elle exigerait de sérialiser l'état complet de la simulation, ce que le code ne sait pas faire aujourd'hui (les objets se référencent entre eux). C'est un chantier à part entière.
4. Le déterminisme entre moteurs : un replay enregistré sous Firefox ou Safari doit donner la même empreinte sous V8. Non vérifié.

Avec les éléments actuels, l'option la plus réaliste à budget nul est **C adossée à B** : acceptation immédiate et peu coûteuse, classement stocké dans un objet durable, rejeu complet réservé aux scores de tête, exécuté hors du chemin de la requête si la plateforme le permet. Si le rejeu ne peut pas s'exécuter du tout sur le plan gratuit, il reste un classement « non vérifié » clairement étiqueté, ou l'option D.

## Décisions à prendre par le propriétaire du projet

1. Autoriser ou non la création d'un Worker et d'objets durables sur le compte Cloudflare.
2. Classements vérifiés par rejeu dès le départ, ou classements non vérifiés d'abord.
3. Comptes WarLike Server : obligatoires, facultatifs ou absents pour figurer au classement.
4. Données personnelles : un pseudonyme et un identifiant suffisent ; prévoir une suppression à la demande.

## Ordre proposé

1. RR.20 côté client : fait en v0.6.
2. Mesure locale du coût du rejeu sous Node : faite en v0.6 (ci-dessus).
3. Même mesure dans `workerd` en local, et rejeux croisés entre navigateurs.
4. Décisions ci-dessus, puis seulement déploiement.
