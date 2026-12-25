# Équilibrage — relevé au pilote automatique (v0.10)

`node tools/balance.mjs` joue chaque niveau en Arcade avec les six bateaux sans amélioration, et chaque mode avec le pneumatique. Relevés bruts : `docs/balance.json`.

**Ce n'est pas un essai par des joueurs.** Le pilote automatique est prudent, ne cherche pas les bonus et se trompe parfois de cible ; ses résultats classent les niveaux entre eux, ils ne disent pas ce qu'un joueur ressent.

| Niveau | Sauvés (moyenne, 6 bateaux) | Missions réussies | Chocs | Coque finale | Durée | Pièces | Contre-la-montre | Survie | Intégral | Urgence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Canyon | 8.8 | 4/6 | 3.7 | 82.7 % | 127.2 s | 186.7 | réussi | réussi | échec | échec |
| Ville inondée | 10 | 5/6 | 2.3 | 91.5 % | 130.5 s | 238.3 | réussi | réussi | échec | réussi |
| Archipel en tempête | 10.3 | 6/6 | 2.2 | 94.5 % | 102.7 s | 243.3 | réussi | réussi | échec | réussi |
| Fjord de Noël | 10 | 4/6 | 2 | 96.3 % | 120.5 s | 308.3 | réussi | réussi | échec | réussi |
| Port industriel | 8.2 | 2/6 | 2.5 | 89.8 % | 131.7 s | 155.8 | réussi | réussi | échec | échec |
| Naufrage en haute mer | 10.3 | 6/6 | 4 | 87 % | 138.8 s | 213.3 | réussi | réussi | échec | réussi |

## Lecture

- **Le Port industriel n'est pas une anomalie** : il est au niveau du Canyon, le premier niveau du jeu (8,2 contre 8,8 sauvés ; l'Intervention d'urgence échoue sur les deux). L'écart vient surtout du pilote, qui freine devant les grues et les piles.
- **Le Sauvetage intégral échoue partout** au pilote automatique : c'est le mode le plus exigeant, comme prévu.
- **Le Fjord de Noël rapporte le plus** (environ 310 pièces contre 155 à 245 ailleurs), à cause des cadeaux. Le Port rapporte le moins.
- **L'Archipel et le Naufrage** sont les plus réguliers (six missions réussies sur six).

## Décision

Aucune règle n'est modifiée dans cette version. Changer la difficulté d'un niveau change le déroulement des parties, donc rend invérifiables les replays déjà enregistrés sur ce niveau ; cela ne se justifie pas sur la seule foi du pilote automatique. Deux réglages sont proposés pour une prochaine version, à confirmer par des essais réels : ramener les cadeaux du Fjord à 10 pièces, et retirer une grue sur deux au Port en Intervention d'urgence.
