# Feuille de route — Rapid Rescue

## v0.1 — prototype (publié)

Un seul fichier HTML : bateau pilotable, canyon, naufragés, bouées remorquées, zone d'arrivée. Conservé dans `prototype/v0.1.html`.

## v0.2 — état des lots

| Lot | Contenu | État |
| --- | --- | --- |
| RR.03 Architecture | Modules ES par domaine, simulation pure séparée du rendu, Three.js local, prototype conservé | Fait. TypeScript et Rapier écartés faute de bénéfice démontré |
| RR.04 Eau | Shader animé, vagues, ondulations, profondeur et transparence, écume sur les berges et autour des obstacles, sillage en V, éclaboussures en virage et aux chocs, trois niveaux de détail | Fait. Reflets approximés |
| RR.05 Bateau | Semi-rigide détaillé, gaz progressifs, inertie et dérive, marche arrière, gîte, flottabilité visuelle, hélice et moteur animés, collisions glissantes, caméra lissée à trois distances | Fait |
| RR.06 Naufragés | Humanoïdes variés (peau, vêtements, cheveux, chapeau), appel au secours, récupération, assis à bord, remorqués, marqueur et onde de repérage | Fait. Animations procédurales simples |
| RR.07 Remorquage | Cordes avec flèche, inertie propre à chaque bouée, balancement, espacement, collisions individuelles, récupération des personnes perdues, débarquement sur ponton | Fait |
| RR.08 Environnement | Parois stratifiées irrégulières, six formes de rochers, troncs, îlots, végétation instanciée, ombres (profil élevé), brouillard, ciel avec nuages mobiles, deux ambiances lumineuses, mesas lointaines, parcours générés par graine | Fait. Génération variée encore expérimentale |
| RR.09 Interface | Barre de progression, sauvés / objectif, à bord, remorqués, coque, km/h, pause, paramètres graphiques, audio et caméra, joystick virtuel, boutons, glissement, portrait et paysage | Fait. Pas de repositionnement des boutons |
| RR.10 Multiplateforme | Tactile, clavier, souris pour les menus, manette, trois profils graphiques + auto, résolution dynamique, manifeste et service worker, dépendances locales, sauvegardes | Écrit. **Validation sur appareils à faire** |
| Tests | 11 tests de simulation, pilote automatique sur 8 parcours, test navigateur PC et mobile émulé | Fait |

## À valider avant de considérer la v0.2 comme certifiée

1. Essai sur au moins deux téléphones Android réels (un milieu de gamme, un entrée de gamme) : commandes, lisibilité, 30 images par seconde minimum.
2. Installation PWA et lancement hors ligne sur Android.
3. Essai avec une manette.
4. Calibrage des profils graphiques d'après les mesures.

## v0.3 — pistes

- Carburant et ravitaillement (RES.10 d'origine).
- Météo, courants variables, vagues plus fortes (RES.11).
- Deuxième environnement : ville inondée.
- Modes contre-la-montre et survie.
- Commandes tactiles repositionnables, retour haptique réglable.
- Écume réactive au bateau, reflets de la scène en profil élevé.
- Boutique et amélioration des bateaux (RES.12), une fois la boucle de jeu stabilisée.
- Coopération (RES.14) : à étudier, sans service payant.
