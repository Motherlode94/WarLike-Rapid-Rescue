// Catalogue des bateaux et des améliorations. Fonctions pures.
// Chaque bateau est un compromis : aucun n'est le meilleur partout.
export const BOATS = {
  zodiac: { id: 'zodiac', name: 'Pneumatique', desc: 'Polyvalent et tolérant. Le bateau d\'école.', price: 0, grade: 0,
            accel: 15.5, top: 25, turn: 1.75, grip: 2.4, hull: 1.0, seats: 3, tow: 6, stab: 0.5, radius: 1.5, stern: 3.1 },
  vedette: { id: 'vedette', name: 'Vedette de secours', desc: 'Plus solide, une place de plus, un peu moins vive.', price: 600, grade: 1,
             accel: 14, top: 26, turn: 1.6, grip: 2.8, hull: 1.3, seats: 4, tow: 6, stab: 0.7, radius: 1.6, stern: 3.6 },
  rapide: { id: 'rapide', name: 'Bateau rapide', desc: 'Très rapide et très joueur, mais fragile et peu de places.', price: 900, grade: 2,
            accel: 20, top: 33, turn: 1.9, grip: 1.6, hull: 0.7, seats: 2, tow: 4, stab: 0.35, radius: 1.4, stern: 3.4 },
  patrol: { id: 'patrol', name: 'Patrouilleur maritime', desc: 'Stable et endurant, long à faire tourner.', price: 1400, grade: 3,
            accel: 12, top: 28, turn: 1.35, grip: 3.2, hull: 1.6, seats: 4, tow: 8, stab: 0.85, radius: 1.8, stern: 4.2 },
  lourd: { id: 'lourd', name: 'Sauvetage lourd', desc: 'Emmène tout le monde et encaisse tout. Lent.', price: 1800, grade: 4,
           accel: 10, top: 21, turn: 1.15, grip: 3.6, hull: 2.2, seats: 6, tow: 10, stab: 1.0, radius: 2.0, stern: 4.4 },
  hover: { id: 'hover', name: 'Aéroglisseur', desc: 'Ignore courants, tourbillons et récifs. Glisse beaucoup et craint le vent.', price: 2200, grade: 5,
           accel: 17, top: 29, turn: 2.1, grip: 0.9, hull: 0.85, seats: 3, tow: 5, stab: 0.2, radius: 1.7, stern: 3.3, hover: true },
};
export const BOAT_ORDER = ['zodiac', 'vedette', 'rapide', 'patrol', 'lourd', 'hover'];

export const UPGRADES = {
  hull: { name: 'Coque', desc: '+12 % de résistance par niveau', max: 3 },
  engine: { name: 'Moteur', desc: '+5 % de vitesse et d\'accélération par niveau', max: 3 },
  rudder: { name: 'Gouvernail', desc: '+7 % de maniabilité par niveau', max: 3 },
  seats: { name: 'Places', desc: '+1 place à bord par niveau', max: 2 },
  tow: { name: 'Remorquage', desc: '+2 bouées par niveau', max: 3 },
};
export const UPGRADE_ORDER = ['hull', 'engine', 'rudder', 'seats', 'tow'];
export const NO_UPGRADES = { hull: 0, engine: 0, rudder: 0, seats: 0, tow: 0 };

export function upgradeCost(boatId, key, level) {
  const base = [150, 300, 500][level] * (key === 'seats' ? 1.4 : 1);
  return Math.round(base * (1 + BOATS[boatId].price / 3000) / 10) * 10;
}

// Caractéristiques effectives d'un bateau avec ses améliorations.
export function boatStats(id = 'zodiac', up = NO_UPGRADES) {
  const b = BOATS[id] || BOATS.zodiac, u = { ...NO_UPGRADES, ...up }, e = 1 + 0.05 * u.engine;
  return { ...b, accel: b.accel * e, top: b.top * e, turn: b.turn * (1 + 0.07 * u.rudder), hull: b.hull * (1 + 0.12 * u.hull),
           seats: b.seats + u.seats, tow: b.tow + 2 * u.tow };
}

// Jauges du garage, de 0 à 1.
export function statBars(s) {
  return [
    ['Vitesse', s.top / 36], ['Accélération', s.accel / 23], ['Maniabilité', s.turn / 2.6], ['Tenue de cap', s.grip / 3.6],
    ['Coque', s.hull / 3], ['Places', s.seats / 8], ['Remorquage', s.tow / 16], ['Stabilité', s.stab],
  ].map(([label, v]) => [label, Math.max(0.04, Math.min(1, v))]);
}
