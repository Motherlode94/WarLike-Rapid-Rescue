# RR.CERT.01 — État de la certification (v0.6)

**Aucune plateforme n'est certifiée.** Tout ce qui suit a été vérifié par des tests automatisés sous Node et dans Chrome sans écran, avec un rendu logiciel. Aucun essai n'a été fait sur un téléphone, une tablette, une manette ou un écran tactile réels.

Trois niveaux de preuve, à ne pas confondre :

- **Automatisé** : `npm test` (31 tests de simulation, sans navigateur).
- **Émulé** : `python3 tests/browser-smoke.py` (Chrome sans écran, rendu logiciel SwiftShader, écrans tactiles et tailles de téléphone simulés).
- **Physique** : essai par une personne sur un appareil réel. **Colonne vide partout pour l'instant.**

| Vérification | Automatisé | Émulé | Physique |
| --- | --- | --- | --- |
| Trois niveaux × six bateaux terminés | Oui, pilote automatique (18 parties) | Trois niveaux joués en entier, deux bateaux | Non testé |
| Sauvegardes et migrations (v0.1 à v0.6, données abîmées) | Oui | Rechargement de page avec progression conservée | Non testé |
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
| Mémoire | — | Non relevée | **Non mesurée** |
| Déterminisme entre navigateurs (Chrome, Firefox, Safari) | V8 seulement | Chrome seulement | **Non testé** |

## Protocole proposé pour les essais physiques

Sur chaque appareil (au moins un Android d'entrée de gamme, un Android milieu de gamme, une tablette, un PC) :

1. Ouvrir `https://warlike-rapid-rescue.pages.dev/?fps`, jouer les trois niveaux en profil automatique, lancer « Banc simulation » puis « Banc rendu », puis « Exporter » et conserver le fichier.
2. Essayer les trois modes tactiles en portrait et en paysage.
3. En pleine partie : verrouiller l'écran dix secondes, puis changer d'application, puis recharger la page. Vérifier la pause et la proposition de reprise.
4. Installer l'application (menu du navigateur, « Ajouter à l'écran d'accueil »), couper le réseau, la relancer.
5. Brancher une manette : stick gauche, gâchettes, Start.
6. Exporter un replay sur un appareil, l'importer sur un autre navigateur, vérifier la mention « vérifié ».

Un appareil n'est déclaré certifié qu'avec ces six points réussis et le fichier de relevés archivé.
