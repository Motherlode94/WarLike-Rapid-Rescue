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

## v0.6 — simulation déterministe, replays, fantômes, codes, mesures (publié)

| Lot | Contenu | État |
| --- | --- | --- |
| RR.20a Simulation déterministe | Pas fixe à 60 Hz, rendu interpolé, aléatoire à graine, commandes quantifiées, en-tête complet, version des règles, reprise après interruption | Fait. Identité vérifiée à 30, 60, 120, 144 images par seconde et à cadence irrégulière, sous V8 uniquement |
| RR.20b Replays | Enregistrement, lecture, pause, vitesse, redémarrage, navigation temporelle, résumé (sauvetages, collisions, trajectoire, résultat), export et import, versions incompatibles signalées | Fait |
| RR.20c Fantômes | Meilleur, dernier, importé, référence ; sans collision ni influence ; parcours compatibles seulement ; écart de temps | Fait |
| RR.20d Codes de parcours | Niveau, graine, difficulté, modificateurs, version des règles, bateau imposé ; copie, import, validation | Fait |
| RR.PERF.01 Instrumentation | Panneau `?fps`, bancs séparés simulation et rendu, export | Fait. Aucun relevé sur appareil réel |
| RR.CERT.01 Compatibilité | Matrice dans `docs/CERTIFICATION.md`, tests émulés étendus | Émulé : fait. **Physique : rien** |
| RR.21 Étude serveur | Coût du rejeu mesuré localement, architectures comparées | Étude seule, rien de créé |

## v0.7 — modes de jeu, compatibilité, optimisation graphique, diagnostic (publié)

| Lot | Contenu | État |
| --- | --- | --- |
| RR.18 Modes | Arcade, Contre-la-montre, Survie, Sauvetage intégral, Exploration libre, Intervention d'urgence, Sauvetage infini ; un seul moteur, les modes sont des règles | Fait. Équilibrage au pilote automatique seulement |
| RR.18a Menu | Écran « Modes de jeu » : mode, niveau, bateau, difficulté, modificateurs, objectifs, record personnel, récompenses, code | Fait |
| RR.18b Progression | Récompenses, médailles, statistiques et historique par mode ; aucun gain par abandon ni par reprise ; exploration libre bornée ; tarifs du garage inchangés | Fait |
| RR.20e Compatibilité | Format et règles versionnés séparément, migration des replays v0.6, codes v0.6 valables, incompatibilités réelles signalées « non vérifiable », quantification testée à 30, 60 et 120 images/s avec changements rapides | Fait |
| RR.PERF.02 Graphismes | Fusion de géométries, partage de matériaux, élimination par tronçon et par distance, ombres une image sur deux ; mesures avant/après sur 3 niveaux × 3 profils | Fait. Appels de dessin divisés par 3 à 4. LOD et réflexions étudiés, non retenus. **Aucun relevé sur appareil réel** |
| RR.FIX Diagnostic | Position, vitesse, collisions, corrections, pénétration, pas par image, changements de résolution, anomalies, export avec journal de partie ; restauration du contexte WebGL sans rechargement | Outils faits. **Cause des à-coups du bateau non identifiée** |
| RR.21 Étude | Rejeu mesuré dans workerd local ; étude du classement par Durable Object SQLite, scores provisoires et vérification différée | Étude seule, rien de créé chez Cloudflare |

## v0.8 — extension de Noël (publié)

| Lot | Contenu | État |
| --- | --- | --- |
| Niveau 4, Fjord de Noël | Thème enneigé, neige, cadeaux, glaçons à la dérive, icebergs, portes en sucre d'orge, blizzard ; sept modes, six bateaux | Fait. Équilibrage au pilote automatique seulement |
| Catégorie « Événements saisonniers » | Section du menu, contenu disponible toute l'année, prête pour d'autres événements | Fait |
| Cosmétiques | Peinture Rouge Noël, autocollant Flocon, Sapin illuminé | Fait |
| Compatibilité | Règles de simulation inchangées (n° 1), replays et codes antérieurs valides, sauvegarde v0.7 migrée, parcours du jour inchangé | Fait, testé |

Ce niveau reprend le thème de glace prévu pour RR.14 (Arctique) ; la glace à briser reste à faire.

## v0.9 — nouveaux environnements, secours diversifiés (publié)

| Lot | Contenu | État |
| --- | --- | --- |
| Corrections | Bouton Paramètres en portrait ; enchaînement des niveaux principaux et saisonniers ; menus intégrés aux tests navigateur | Fait |
| RR.MAP Port industriel | Cargos mobiles, conteneurs flottants, grues, quais, écluses, personnes sur les ouvrages | Fait |
| RR.MAP Naufrage en haute mer | Paquebot, canots, débris, vagues, passagers dispersés, appels d'urgence | Fait |
| RR.GAMEPLAY | Naufragés regroupés, embarcations en détresse, remorquage des canots, sauvetage en deux étapes, zones de débarquement supplémentaires, recherche dans la brume, objectifs dynamiques | Fait, dans les deux nouveaux niveaux. Le canot remorqué n'a pas de physique propre |
| Compatibilité | Règles n° 1 inchangées, replays et codes antérieurs valides, codes `R3-` pour les nouveaux niveaux, sauvegarde v0.8 migrée | Fait, testé |
| Correctif | Intervention d'urgence : les objets liés à un naufragé suivaient mal la renumérotation (risque d'erreur d'affichage sur la Ville inondée) | Corrigé |

**v0.9.1** : pontons de service et ducs-d'Albe au Port, morceaux de coque en haute mer (à la place des toits et des îlots arborés repris d'autres niveaux) ; mesures graphiques des trois derniers niveaux ; analyse de l'échec du pilote automatique au Port en Intervention d'urgence.

Reste à faire sur ces lots : équilibrage par des joueurs, mécaniques nouvelles dans les trois premiers niveaux, physique propre aux embarcations remorquées.

## v0.10 — finitions (publié)

| Lot | Contenu | État |
| --- | --- | --- |
| Certification | Assistant `?cert` : onze essais guidés, constats automatiques, rapport exportable | Outil fait. **Les essais eux-mêmes restent à faire sur de vrais appareils** |
| Canots | Inertie propre et cordage à l'affichage | Fait. Pas de collision (replays préservés) |
| RR.FIX | Balayage des à-coups sur 36 parties ; retour visuel et sonore du frottement | Aucun à-coup trouvé en simulation ; glissements le long des parois signalés au joueur |
| Équilibrage | Relevé au pilote automatique, six niveaux × six bateaux × modes | Analyse faite, aucune règle modifiée |

**v0.10.1** : ombres recalculées à chaque image et calées sur les texels (tremblement de l'ombre du bateau introduit en v0.7, scintillement présent depuis la v0.2) ; balayage de l'affichage à horloge simulée (`tools/scan-render.py`), sans autre défaut trouvé.

## v0.11 — campagne (publié)

| Lot | Contenu | État |
| --- | --- | --- |
| RR.18 Campagne | Cinq chapitres, quinze missions sur les cinq niveaux principaux et six modes, trois étoiles par mission, déblocage par étoiles, récompenses payées une fois | Fait. Réglé au pilote automatique (31 étoiles sur 45) |
| Compatibilité | Simulation inchangée, sauvegarde v0.10 migrée, missions jouables par code | Fait, testé |
| Correctif | La carte de campagne ne déclenche plus le lancement d'un niveau inexistant | Corrigé avant publication |

## v0.12 — replays enrichis (publié)

| Lot | Contenu | État |
| --- | --- | --- |
| RR.20 Carte de résultat | Image exportable ou partageable depuis l'écran de fin, sans mention de vérification serveur | Fait. Partage système non essayé sur téléphone réel |
| RR.20 Comparaison | Deux replays rejoués côte à côte, écart au fil du parcours, verdict réservé aux rejeux confirmés | Fait. Graphique vérifié par le calcul seulement |

## v0.13 — sauvetage sur les bâtiments, règles n° 2 (publié)

| Lot | Contenu | État |
| --- | --- | --- |
| Retour joueur | Sauvetage sur les bâtiments : zone plus large, il suffit de ralentir, progression conservée ; cercle agrandi, faisceau, message d'aide | Fait. À confirmer par le joueur |
| Versionnement | Règles n° 2 ; règles n° 1 conservées dans le moteur pour rejouer les anciens replays | Fait, testé sur les replays de la v0.6 |
| Équilibrage | Une grue sur deux au Port en Intervention d'urgence ; cadeaux du Fjord à 10 pièces | Fait |
| Visuel | Faisceau sur les personnes à sauver, vignette | Retouches limitées |

Prochain lot : RR.19, simulation aquatique (courants variables, météo changeante).

## Calendrier événementiel (vision à long terme, rien de commencé)

Chaque événement devient un niveau ou un ensemble de défis rangé dans « Événements saisonniers », disponible toute l'année une fois sorti. Aucun n'est lancé tant que le propriétaire ne l'a pas demandé.

| Événement | Rapid Rescue | État |
| --- | --- | --- |
| Noël | Sauvetage polaire | Fait en v0.8 (Fjord de Noël) |
| Nouvel An | Courses festives | À planifier |
| Printemps | Rivières et crues | À planifier |
| Été | Sauvetage tropical | À planifier |
| Halloween | Îles mystérieuses | À planifier |
| Anniversaire WarLike | Défis spéciaux | À planifier |

Les calendriers de Rise of Empire et de Tactical relèvent de leurs propres dépôts.

## À valider sur appareils réels

Voir `docs/CERTIFICATION.md`. Aucune plateforme n'est certifiée tant que ces essais ne sont pas faits :

1. Deux téléphones Android (milieu et entrée de gamme) et une tablette : commandes, lisibilité, relevés `?fps` exportés.
2. Installation PWA et lancement hors ligne sur Android.
3. Une vraie manette.
4. Mise en veille, appel entrant, changement d'application en pleine partie, puis reprise.
5. Un replay enregistré sur un navigateur et rejoué sur un autre moteur.
6. Les sept modes au doigt : lisibilité du chrono et des indications, durée des parties.
7. Un export du diagnostic pendant un à-coup du bateau, s'il se reproduit.

## Suite prévue

| Version | Lot | Contenu |
| --- | --- | --- |
| à planifier | RR.20 (reste) | Carte de résultat exportable en image, comparaison côte à côte de deux replays |
| à planifier | RR.18 (reste) | Équilibrage des modes et de la campagne par des joueurs ; modificateurs propres aux modes ; récit et illustrations de campagne |
| 0.7+ | RR.19 Simulation aquatique | Courants variables, vagues plus fortes, météo changeante, réactions des passagers, en gardant les profils graphiques modestes |
| 0.8+ | RR.14 à RR.17 Environnements | Arctique (icebergs dérivants, glace à briser, brouillard), Jungle (cascades, lianes, rapides), Port industriel (cargos en manœuvre, conteneurs flottants, grues), Naufrage (évacuation massive, coque qui s'incline, canots). Chaque niveau apporte ses mécaniques |
| à planifier | RR.14, RR.17 (reste) | Arctique (glace à briser), Jungle ; le Port et le Naufrage sont faits en v0.9 |
| plus tard | RR.21 Comptes et classements | Après décision du propriétaire : voir `docs/ONLINE-ARCHITECTURE.md` |
| plus tard | RR.22 Coopération | Deux à quatre bateaux, WebRTC avec hôte joueur (Android et tablette étudiés comme hôtes au même titre que le PC), reconnexion, mise en veille du navigateur mobile |
| plus tard | RR.23 Équipes de secours | Équipes, blasons, objectifs collectifs, événements saisonniers, messages prédéfinis |

Contraintes permanentes : jeu Web autonome, aucune dépendance à WarLike Engine, Android, PC et tablette à priorité égale, Three.js local, architecture modulaire, infrastructure gratuite, aucun service ni serveur sans autorisation, les niveaux existants sont préservés.
