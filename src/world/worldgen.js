// Génération déterministe du contenu d'un parcours : zones, obstacles, naufragés.
// Aucune dépendance au rendu : utilisable dans les tests.
import { CFG } from '../core/config.js';
import { makeRng } from '../core/rng.js';
import { planLevel, realizeLevel } from './levels.js';

export function generateWorld(track, seed = track.seed, level = null) {
  const r = makeRng(seed * 31 + 7);
  const { L, cx, hw, midZ, endZ } = track;

  const zones = [
    { id: 'mid', final: false, x: cx(midZ), z: midZ, r: CFG.ZONE_R_MID,
      dock: { x: cx(midZ) + hw(midZ) + 0.2, z: midZ, along: 'z' } },
    { id: 'end', final: true, x: cx(endZ), z: endZ, r: CFG.ZONE_R_END,
      dock: { x: cx(endZ), z: endZ - CFG.ZONE_R_END - 4, along: 'x' } },
  ];

  const plan = level ? planLevel(level, track) : [];
  // Zones de débarquement intermédiaires supplémentaires (v0.9). Elles ne réparent pas : seul le poste de secours le fait.
  plan.filter(p => p.type === 'relay').forEach((p, i) => zones.push({ id: 'relay' + i, final: false, relay: true, repaired: true, x: cx(p.z), z: p.z, r: CFG.ZONE_R_MID,
    dock: { x: cx(p.z) + hw(p.z) + 0.2, z: p.z, along: 'z' } }));
  const reserved = z => plan.some(p => p.clear && Math.abs(z - p.z) < p.clear);
  const obstacles = [], circles = [];
  const add = o => { obstacles.push(o); for (const c of o.circles) circles.push(c); };
  let z = -70;
  while (z > -L + 30) {
    if (Math.abs(z - midZ) > 36 && !reserved(z)) {
      const w = hw(z), c = cx(z), k = r();
      if (w > 15.5 && k < 0.22) {                       // îlot au milieu d'une section large
        const rad = 3.4 + r() * 1.4, x = c + (r() * 2 - 1) * 1.5;
        add({ kind: 'islet', x, z, r: rad, yaw: r() * 6.283, variant: Math.floor(r() * 3), circles: [{ x, z, r: rad }] });
      } else if (k < 0.74) {                            // rocher
        // Jamais de poche étroite entre un rocher et la paroi (le courant y coincerait
        // le bateau) : soit les deux passages sont libres, soit le rocher est pris dans la paroi.
        const rad = 1.1 + r() * r() * 2.3, free = w - rad - 5.6, side = r() < 0.5 ? -1 : 1;
        const off = free > 0.5 && r() < 0.75 ? (r() * 2 - 1) * free : side * (w + rad * 0.3);
        const x = c + off;
        add({ kind: 'rock', x, z, r: rad, yaw: r() * 6.283, variant: Math.floor(r() * 6),
              sx: 0.9 + r() * 0.3, sy: 0.6 + r() * 0.7, sz: 0.9 + r() * 0.3, circles: [{ x, z, r: rad * 0.95 }] });
      } else {                                          // tronc flottant
        const yaw = r() * Math.PI, len = 5 + r() * 2.5, free = w - len / 2 - 5.6;
        if (free > 0.5) {
          const x = c + (r() * 2 - 1) * free, cs = [];
          for (const o of [-len * 0.36, 0, len * 0.36]) cs.push({ x: x + Math.cos(yaw) * o, z: z - Math.sin(yaw) * o, r: 0.9 });
          add({ kind: 'log', x, z, r: len / 2, yaw, len, variant: Math.floor(r() * 2), circles: cs });
        }
      }
    }
    z -= 15 + r() * 13;
  }

  // Le ponton d'arrivée est un obstacle (sans rendu dédié : voir world/zoneView.js).
  for (const o of [-5, -2.5, 0, 2.5, 5]) circles.push({ x: zones[1].dock.x + o, z: zones[1].dock.z, r: 1.8 });

  const looks = r;
  const survivors = [];
  for (let i = 0; i < CFG.TOTAL; i++) {
    let x = 0, sz = 0;
    for (let tries = 0; tries < 40; tries++) {
      sz = -90 - i * (L - 170) / (CFG.TOTAL - 1) + (r() - 0.5) * 24;
      if (Math.abs(sz - midZ) < 26) sz += sz > midZ ? 22 : -22;
      if (plan.some(p => p.clear && Math.abs(sz - p.z) < Math.min(p.clear, 12))) continue;
      x = cx(sz) + (r() * 2 - 1) * (hw(sz) - 3.4);
      if (circles.every(o => Math.hypot(o.x - x, o.z - sz) > o.r + 3.2)) break;
    }
    survivors.push({
      x, z: sz, phase: looks() * 6.283,
      look: { skin: Math.floor(looks() * 5), shirt: Math.floor(looks() * 8), pants: Math.floor(looks() * 4),
              hair: Math.floor(looks() * 5), hat: looks() < 0.25, scale: 0.92 + looks() * 0.16 },
    });
  }
  const extra = level ? realizeLevel(level, track, plan, makeRng(seed * 17 + 3), circles, survivors) : { things: [], dyn: [] };
  return { zones, obstacles, circles, survivors, things: extra.things, dyn: extra.dyn };
}

// Emplacement d'un survivant débarqué sur le ponton d'une zone.
export function dockSlot(zone, i) {
  const a = (i % 7) * 1.9 - 5.7, b = Math.floor(i / 7) * 1.1;
  return zone.dock.along === 'z'
    ? { x: zone.dock.x - b * 0.9 + 0.3, z: zone.dock.z + a, yaw: Math.PI / 2 }
    : { x: zone.dock.x + a, z: zone.dock.z - b + 0.4, yaw: 0 };
}
