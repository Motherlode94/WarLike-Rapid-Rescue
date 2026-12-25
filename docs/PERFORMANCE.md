# RR.PERF.02 — Optimisation graphique (v0.7)

## Méthode

`python3 tools/perf-matrix.py SORTIE.json` lance Chrome sans écran, charge chaque niveau dans chaque profil, relève les appels de dessin au départ d'une partie, puis lance le « Banc rendu » du jeu : un survol identique du parcours, simulation à l'arrêt. Relevés bruts : `docs/perf-v0.6.json` (avant) et `docs/perf-v0.7.json` (après), même machine, même fenêtre de 1280×720.

**Portée des chiffres.** Les appels de dessin et les triangles sont exacts et valent pour tout appareil. Les temps par image viennent d'un rendu logiciel (SwiftShader, sans carte graphique) : ils permettent de comparer deux versions sur cette machine, pas de prédire la fréquence d'images d'un téléphone. Aucun relevé n'a été fait sur un appareil réel.

## Analyse des appels de dessin de la v0.6

Le niveau Ville affichait environ 430 appels au départ en profil élevé (566 pour l'Archipel). Répartition : 11 maillages par naufragé et environ 30 pour le bateau ont été comptés dans le code ; les autres lignes sont des estimations.

| Source | Cause | Ordre de grandeur |
| --- | --- | --- |
| Naufragés | 11 maillages par personne (tête, torse, bras, jambes, cheveux, gilet, marqueur) × 14 | environ 150 |
| Obstacles | un à trois maillages par rocher, tronc, îlot, épave | 60 à 120 |
| Mécaniques du niveau | chaque objet construit pièce par pièce | 60 à 150 |
| Bateau | environ 30 pièces | 30 |
| Ponton, zones sûres | planches et poteaux séparés | 20 à 30 |
| Écume autour des obstacles | un anneau par obstacle | 30 à 60 |
| Ombres (profil élevé) | chaque objet projetant une ombre est dessiné une seconde fois | double une partie du total |

## Ce qui a été fait

| Technique | Application | Effet |
| --- | --- | --- |
| Fusion de géométries statiques | `src/rendering/merge.js` : les pièces immobiles d'un objet sont fusionnées en un seul maillage, la couleur passant dans les sommets. Appliqué au bateau, aux naufragés (corps, bras), aux obstacles, aux mécaniques, au ponton, aux zones sûres, à l'écume | Principal gain |
| Partage de matériaux | Un matériau à couleurs par sommet par famille d'objets, au lieu d'un par couleur | Permet la fusion |
| Élimination hors champ | Obstacles fusionnés par tronçons de 160 unités : un tronçon hors du champ de la caméra n'est pas dessiné | Garde le bénéfice du tri malgré la fusion |
| Élimination par la distance | Naufragés et mécaniques masqués au-delà de la limite du brouillard | Moins d'appels en parcours |
| Ombres | Carte d'ombres recalculée une image sur deux (profil élevé) | **Retiré en v0.10.1** : l'ombre du bateau tremblait. Les ombres sont recalculées à chaque image, le soleil avance par texels entiers |
| Stabilité de la résolution dynamique | Hystérésis conservée ; compteur de changements affiché dans le panneau de diagnostic | Mesurable sur appareil |
| Instanciation | Déjà en place pour la végétation depuis la v0.2 | Inchangé |

## Résultats (avant → après)

| Niveau | Profil | Appels au départ | Appels en survol | Triangles en survol | Temps par image (rendu logiciel) |
| --- | --- | --- | --- | --- | --- |
| Canyon | bas | 334 → 79 | 162 → 30 | 20023 → 17874 | 95.8 → 83.5 ms |
| Canyon | moyen | 372 → 85 | 180 → 34 | 48423 → 46788 | 123.6 → 112.9 ms |
| Canyon | élevé | 373 → 86 | 184 → 34 | 87905 → 86126 | 148.8 → 141.5 ms |
| Ville inondée | bas | 399 → 92 | 195 → 48 | 17187 → 14494 | 94.5 → 83.9 ms |
| Ville inondée | moyen | 418 → 94 | 207 → 51 | 37109 → 34609 | 123.6 → 111.3 ms |
| Ville inondée | élevé | 418 → 94 | 204 → 51 | 71409 → 68987 | 156.4 → 140.6 ms |
| Archipel en tempête | bas | 476 → 134 | 214 → 58 | 25724 → 22935 | 82.1 → 71.9 ms |
| Archipel en tempête | moyen | 538 → 158 | 238 → 69 | 60877 → 58512 | 113.4 → 103.2 ms |
| Archipel en tempête | élevé | 566 → 174 | 251 → 74 | 103936 → 101474 | 143.7 → 130.6 ms |

Le nombre d'appels au départ est divisé par trois à quatre ; le temps par image en rendu logiciel baisse d'environ 10 %, ce rendu étant surtout limité par le remplissage des pixels (eau, ciel) et non par le nombre d'appels. Sur un téléphone, où le coût par appel pèse davantage, le gain attendu est plus net, mais **il reste à mesurer**.

## Niveaux ajoutés en v0.8 et v0.9

Même méthode (`python3 tools/perf-matrix.py docs/perf-v0.9.json port,wreck,noel`), relevés bruts dans `docs/perf-v0.9.json`. Ces niveaux sont construits avec les géométries fusionnées dès l'origine : il n'y a pas de valeur « avant ».

| Niveau | Profil | Appels au départ | Appels en survol | Triangles en survol | Temps par image (rendu logiciel) |
| --- | --- | --- | --- | --- | --- |
| Port industriel | bas | 108 | 55 | 14171 | 93.6 ms |
| Port industriel | moyen | 110 | 55 | 33043 | 125.5 ms |
| Port industriel | élevé | 110 | 56 | 65881 | 164.6 ms |
| Naufrage en haute mer | bas | 113 | 54 | 11364 | 84.9 ms |
| Naufrage en haute mer | moyen | 131 | 64 | 30917 | 111.6 ms |
| Naufrage en haute mer | élevé | 143 | 68 | 63629 | 143 ms |
| Fjord de Noël | bas | 142 | 82 | 17366 | 103.2 ms |
| Fjord de Noël | moyen | 148 | 94 | 44380 | 130.4 ms |
| Fjord de Noël | élevé | 148 | 96 | 81985 | 149.1 ms |

Les trois niveaux restent dans la fourchette des niveaux optimisés en v0.7 (86 à 174 appels au départ en profil élevé). Mêmes réserves : rendu logiciel, aucun relevé sur appareil réel.

## Étudié, non retenu pour l'instant

- **Niveaux de détail (LOD)** : après fusion, les objets lointains coûtent peu d'appels ; le nombre de triangles reste modeste (moins de 110 000 en profil élevé). À reprendre si un relevé réel montre une limite sur les triangles.
- **Réflexions** : le jeu n'a pas de réflexion réelle de la scène (dégradé de ciel dans le shader de l'eau). Rien à optimiser ; une vraie réflexion doublerait le rendu et n'est pas compatible avec les appareils modestes.
- **Réutilisation des particules et des objets** : les éclaboussures et le sillage utilisent déjà des tampons de taille fixe réutilisés. Pas d'allocation par particule.
- **Allocations par image** : la simulation coûte 1 à 3 µs par pas ; aucune pause du ramasse-miettes n'a été observée dans les relevés, mais la mémoire n'est mesurable que sous Chrome. Non approfondi.
- **Instanciation des naufragés** : écartée, chaque personnage ayant des couleurs et une animation propres ; la fusion par personnage donne déjà l'essentiel du gain.

## La simulation ne dépend pas du profil graphique

Aucune de ces optimisations ne touche à la simulation : les six replays enregistrés par la v0.6 se vérifient toujours, et le test navigateur rejoue une même partie à l'écran en profil bas puis élevé et obtient la même empreinte d'état.

Effet visible assumé : les berges et les rochers affichés ont été rapprochés de leur limite de collision réelle (voir RR.FIX dans le README). L'apparence change légèrement, la physique non.
