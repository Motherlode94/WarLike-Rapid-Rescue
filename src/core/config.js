// Constantes partagées par la simulation et le rendu.
export const VERSION = '0.13.0';
// Version des règles de simulation. À incrémenter dès qu'un changement modifie le déroulement
// d'une partie : les replays et les codes de parcours des versions précédentes sont alors refusés.
export const SIM_VERSION = 2;
// Versions de règles que ce moteur sait rejouer fidèlement. Tant que les replays de référence
// des versions précédentes (tests/fixtures) se rejouent à l'identique, la liste ne change pas.
export const RULES_SUPPORTED = [1, 2];
// Règles n° 2 (v0.13) : sauvetage sur les bâtiments plus tolérant ; moins de grues au Port en Intervention d'urgence.
// Les règles n° 1 restent dans le moteur : un replay enregistré avec elles est rejoué avec elles.
// Niveaux dont le déroulement diffère entre les règles 1 et 2 ; pour les autres, les meilleurs parcours et fantômes restent valables.
export const RULES_CHANGED_V2 = ['city', 'noel', 'port'];
export const keyRules = level => (RULES_CHANGED_V2.includes(level) ? SIM_VERSION : 1);

export const CFG = {
  CLASSIC_SEED: 94,     // parcours « classique », identique à chaque partie
  LENGTH: 1100,         // longueur du canyon
  TOTAL: 14,            // naufragés sur le parcours
  SEATS: 3,             // places à bord
  SEG: 3.4,             // longueur d'un segment de corde
  BOAT_R: 1.5,          // rayon de collision du bateau
  BUOY_R: 0.8,          // rayon de collision d'une bouée
  PICKUP_R: 4.4,        // distance de récupération
  ZONE_R_MID: 9,
  ZONE_R_END: 13,
  REPAIR: 30,           // réparation offerte au poste de secours intermédiaire
  KMH: 2.2,             // conversion unités/s -> km/h affichés
  MAX_SPEED: 24,
};

export const OBJECTIVE = Math.ceil(CFG.TOTAL * 0.6);

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
