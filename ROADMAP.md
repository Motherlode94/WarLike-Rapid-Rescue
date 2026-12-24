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

## v0.3 — niveaux et mécaniques (publié)

- Sélecteur de niveaux sur l'écran d'accueil, avec étoiles et record par niveau.
- Niveau 2, Ville inondée : piles de pont, naufragés sur les toits, écluses, tourbillons, conduites éclatées, câbles électriques, voitures à la dérive, trousses de réparation, turbo, chiens à sauver.
- Niveau 3, Archipel en tempête : slalom, rafales, foudre, tremplins et récifs, requins, brume, banc supplémentaire, radeaux à la dérive, appels de détresse, vagues géantes.
- Thèmes de décor (ville, archipel), ambiances lumineuses (couvert, orage), pluie.
- 15 tests de simulation ; les trois niveaux sont terminés par le pilote automatique, sous Node et dans Chrome.

## v0.4 — progression et garage (publié)

| Lot | Contenu | État |
| --- | --- | --- |
| RR.11 Monnaie et progression | Pièces de secours (personnes, animaux, mission, étoiles, sauvetage complet, sans collision, précision), expérience, dix grades | Fait. Médailles et défis comme sources de pièces : v0.5 |
| RR.12 Garage et bateaux | Garage avec aperçu 3D, six bateaux à compromis, huit caractéristiques, cinq améliorations, peintures, coques, autocollants, équipements | Fait. Modèles 3D simples |
| Sauvegarde | Profil versionné, migration depuis les v0.1 à v0.3, données abîmées tolérées | Fait, testé |
| Certification | Trois niveaux × six bateaux terminés par le pilote automatique ; garage et persistance testés dans Chrome | Fait en émulation. **Appareils physiques : à faire** |
| RR.21 Comptes et classements | Étude d'architecture dans `docs/ONLINE-ARCHITECTURE.md` | Étude seule, rien de créé |

## v0.5 — missions, médailles et défis (publié)

| Lot | Contenu | État |
| --- | --- | --- |
| RR.13 Médailles | Cinq médailles par niveau, dont sans collision, chronomètre et sauvetage intégral | Fait |
| RR.13 Objectifs secondaires | Trois par niveau, rappelés en pause, médaille quand les trois sont remplis | Fait |
| RR.13 Parcours du jour | Niveau et graine déterminés par la date, identiques pour tous | Fait |
| RR.13 Missions quotidiennes et hebdomadaires | Trois missions par jour, deux objectifs par semaine, sans série ni pénalité | Fait |
| RR.13 Carnet et records | Vingt découvertes, bateaux, grades, totaux ; meilleur score par niveau et bateau, trente dernières parties | Fait |

## À valider avant de considérer les versions 0.2 à 0.5 comme certifiées

1. Essai sur au moins deux téléphones Android réels (un milieu de gamme, un entrée de gamme) : commandes, lisibilité, 30 images par seconde minimum.
2. Installation PWA et lancement hors ligne sur Android.
3. Essai avec une manette.
4. Calibrage des profils graphiques d'après les mesures.

## Suite prévue

| Version | Lot | Contenu |
| --- | --- | --- |
| 0.6 | RR.20 Replays et partage | Pas de temps fixe, enregistrement des commandes, rejeu déterministe, fantôme du meilleur passage, codes de parcours, carte de résultat exportable. Sans serveur |
| 0.6 | Certification | Mesure des images par seconde, de la mémoire, et du coût séparé simulation / rendu ; écran de diagnostic |
| 0.7 | RR.18 Modes de jeu | Contre-la-montre, survie, sauvetage intégral, parcours infini, puis exploration libre, missions d'urgence, campagne |
| 0.7+ | RR.19 Simulation aquatique | Courants variables, vagues plus fortes, météo changeante, réactions des passagers, en gardant les profils graphiques modestes |
| 0.8+ | RR.14 à RR.17 Environnements | Arctique (icebergs dérivants, glace à briser, brouillard), Jungle (cascades, lianes, rapides), Port industriel (cargos en manœuvre, conteneurs flottants, grues), Naufrage (évacuation massive, coque qui s'incline, canots). Chaque niveau apporte ses mécaniques |
| plus tard | RR.21 Comptes et classements | Après décision du propriétaire : voir `docs/ONLINE-ARCHITECTURE.md` |
| plus tard | RR.22 Coopération | Deux à quatre bateaux, WebRTC avec hôte joueur (Android et tablette étudiés comme hôtes au même titre que le PC), reconnexion, mise en veille du navigateur mobile |
| plus tard | RR.23 Équipes de secours | Équipes, blasons, objectifs collectifs, événements saisonniers, messages prédéfinis |

Contraintes permanentes : jeu Web autonome, aucune dépendance à WarLike Engine, Android, PC et tablette à priorité égale, Three.js local, architecture modulaire, infrastructure gratuite, aucun service ni serveur sans autorisation, les niveaux existants sont préservés.
