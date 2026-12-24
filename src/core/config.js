// Constantes partagées par la simulation et le rendu.
export const VERSION = '0.5.0';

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
