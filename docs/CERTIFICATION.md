# RR.CERT.01 — État de la certification (v0.13)

**Aucune plateforme n'est certifiée.** Tout ce qui suit a été vérifié par des tests automatisés sous Node et dans Chrome sans écran, avec un rendu logiciel. Aucun essai n'a été fait sur un téléphone, une tablette, une manette ou un écran tactile réels.

Trois niveaux de preuve, à ne pas confondre :

- **Automatisé** : `npm test` (42 tests de simulation, sans navigateur).
- **Émulé** : `python3 tests/browser-smoke.py` et `python3 tests/browser-modes.py` (Chrome sans écran, rendu logiciel SwiftShader, écrans tactiles et tailles de téléphone simulés).
- **Physique** : essai par une personne sur un appareil réel. **Colonne vide partout pour l'instant.**

| Vérification | Automatisé | Émulé | Physique |
| --- | --- | --- | --- |
| Trois niveaux × six bateaux terminés | Oui, pilote automatique (18 parties) | Trois niveaux joués en entier, deux bateaux | Non testé |
| Règles n° 2 : sauvetage sur les bâtiments (v0.13) | Oui : passages à différentes vitesses et distances, règles n° 1 inchangées, replay v0.6 de la Ville toujours vérifié | Suites navigateur rejouées | **Ressenti à confirmer par un joueur** |
| Carte de résultat et comparaison de replays (v0.12) | Comparaison : oui (écarts, symétrie, replay falsifié) | Image produite et téléchargée ; comparaison ouverte depuis la liste | **Non testé** : partage système sur téléphone |
| Campagne (v0.11) | Oui : quinze missions jouées au pilote automatique, étoiles, déblocage, paiement unique, migration | Écran, chapitres verrouillés, une mission jouée en entier, étoiles enregistrées | Non testé |
| Port industriel et Naufrage en haute mer (v0.9) | Oui : mécaniques une à une, six bateaux au pilote automatique, replays vérifiés, codes R3, migration | Une partie complète par niveau, captures, écran des modes | Non testé |
| Menus : niveaux principaux, catégorie saisonnière, « niveau suivant », boutons en portrait | — | Oui (`tests/browser-modes.py`) | Non testé |
| Intervention d'urgence sur les six niveaux | Mise en place et 2 s de simulation sans erreur ; réussite au pilote automatique sur Ville, Archipel et Naufrage ; **échec du pilote sur le Port** | Archipel seulement | Non testé |
| Niveau saisonnier, Fjord de Noël (v0.8) | Oui : six bateaux au pilote automatique, cadeaux, récompenses, codes, migration | Niveau joué en entier une fois, captures du décor ; menu en portrait | Non testé |
| Sept modes de jeu : règles, victoire, échec, rejeu identique | Oui (chaque mode, pilote automatique) | Une partie par mode, sur les trois niveaux et les six bateaux répartis ; écran des modes ; fin volontaire de l'exploration libre | Non testé |
| Récompenses des modes, absence de gain par abandon | Oui | Exploration libre sans sauvetage : aucun gain | Non testé |
| Replays et codes de la v0.6 | Oui (6 replays vérifiés, 36 codes) | Replay v0.6 importé et rejoué | Non testé |
| Simulation identique quel que soit le profil graphique | Par construction (simulation sans rendu) | Même empreinte en profil bas et élevé | Non testé |
| Perte et restauration du contexte WebGL | — | Perte provoquée par `WEBGL_lose_context` : pause, enregistrement, reprise de l'affichage | **Non testé** : perte réelle sur téléphone |
| Diagnostic et export | — | Oui | **Aucun export réel** |
| Sauvegardes et migrations (v0.1 à v0.7, données abîmées) | Oui | Rechargement de page avec progression conservée | Non testé |
| Achats, améliorations, cosmétiques | Oui | Oui (garage, achat, amélioration, apparence) | Non testé |
| Missions, médailles, parcours du jour | Oui | Oui | Non testé |
| Clavier | — | Oui (gaz, pause) | Non testé |
| Souris (menus, garage, lecteur de replay) | — | Oui | Non testé |
| Tactile : joystick, boutons, glissement | — | Joystick et bouton des gaz par événements tactiles simulés ; affichage des trois modes | Non testé |
| Portrait et paysage | — | Oui, 412×915 et 915×412 | Non testé |
| Manette | — | API simulée seulement (stick et gâchette factices) | **Non testé avec une vraie manette** |
| Installation PWA | — | Non testable sans appareil | **Non testé** |
| Fonctionnement hors ligne | Liste de cache vérifiée | Rechargement réseau coupé dans Chrome | **Non testé sur téléphone** |
| Interruption et reprise | Oui (journal partiel puis suite identique) | Rechargement en pleine partie, reprise au pas exact | **Non testé** : mise en veille, appel, changement d'application |
| Pas fixe à 30, 60, 120, 144 images/s | Oui (résultats identiques) | — | Non testé |
| Replays : enregistrement, lecture, navigation, import, falsification | Oui | Oui | Non testé |
| Fantômes et codes de parcours | Oui | Oui | Non testé |
| Panneau `?fps`, bancs, export | — | Oui | **Aucun relevé réel** |
| 30 images/s stables, 60 visées | — | Non mesurable (rendu logiciel) | **Non mesuré** |
| Appels de dessin et triangles, 3 niveaux × 3 profils | — | Mesurés avant et après (`docs/PERFORMANCE.md`) | Non relevés |
| Mémoire | — | Non relevée | **Non mesurée** |
| Déterminisme entre navigateurs (Chrome, Firefox, Safari) | V8 seulement | Chrome seulement | **Non testé** |

## Assistant de certification (v0.10)

Le protocole ci-dessous est intégré au jeu : `https://warlike-rapid-rescue.pages.dev/?cert`, ou « Certifier cet appareil » dans les paramètres. Il guide les essais, relève les constats automatiques et exporte un rapport à archiver. Tant qu'aucun rapport complet n'a été produit sur un appareil réel, la colonne « Physique » reste vide. L'assistant lui-même n'a été vérifié qu'en émulation.

## Protocole proposé pour les essais physiques

Sur chaque appareil (au moins un Android d'entrée de gamme, un Android milieu de gamme, une tablette, un PC) :

1. Ouvrir `https://warlike-rapid-rescue.pages.dev/?fps`, jouer les trois niveaux et au moins une partie de chaque mode en profil automatique, lancer « Banc simulation » puis « Banc rendu », puis « Exporter » et conserver le fichier.
2. Essayer les trois modes tactiles en portrait et en paysage.
3. En pleine partie : verrouiller l'écran dix secondes, puis changer d'application, puis recharger la page. Vérifier la pause et la proposition de reprise.
4. Installer l'application (menu du navigateur, « Ajouter à l'écran d'accueil »), couper le réseau, la relancer.
5. Brancher une manette : stick gauche, gâchettes, Start.
6. Exporter un replay sur un appareil, l'importer sur un autre navigateur, vérifier la mention « vérifié ».

Un appareil n'est déclaré certifié qu'avec ces six points réussis et le fichier de relevés archivé.
