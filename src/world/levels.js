// Niveaux et mise en place de leurs mécaniques. Fonctions pures : la simulation et les
// tests les utilisent sans rendu. Chaque « chose » (thing) est animée par thingsSim.js
// et dessinée par thingsView.js.
export const LEVELS = {
  canyon: { id: 'canyon', num: 1, name: 'Canyon', tagline: 'Rapides, rochers et passages étroits', seed: 94, theme: 'canyon', palette: 'day' },
  city: {
    id: 'city', num: 2, name: 'Ville inondée', tagline: 'Toits, écluses, tourbillons et câbles tombés', seed: 2101, theme: 'city', palette: 'overcast',
    track: { a1: 11, f1: 0.008, p1: 0.6, a2: 4, f2: 0.021, p2: 2.1, wb: 14.5, wa: 2.2, wf: 0.017, wp: 1 },
  },
  storm: {
    id: 'storm', num: 3, name: 'Archipel en tempête', tagline: 'Vagues, foudre, requins et tremplins', seed: 3207, theme: 'tropic', palette: 'storm', waves: true, rain: true,
    track: { a1: 20, f1: 0.010, p1: 2.2, a2: 8, f2: 0.027, p2: 0.4, wb: 15.5, wa: 3, wf: 0.019, wp: 4 },
  },
  noel: {                                                // extension de Noël (v0.8) : disponible toute l'année
    id: 'noel', num: '❄', season: 'Noël', name: 'Fjord de Noël', tagline: 'Glaçons à la dérive, cadeaux perdus et blizzard', seed: 2512, theme: 'snow', palette: 'noel', snow: true,
    track: { a1: 15, f1: 0.009, p1: 4.1, a2: 6, f2: 0.024, p2: 1.2, wb: 15, wa: 2.6, wf: 0.018, wp: 2.5 },
  },
  port: {                                                // v0.9 : port industriel
    id: 'port', num: 4, name: 'Port industriel', tagline: 'Cargos en manœuvre, conteneurs, grues et quais étroits', seed: 4409, theme: 'port', palette: 'golden',
    track: { a1: 9, f1: 0.007, p1: 3.3, a2: 3, f2: 0.019, p2: 0.9, wb: 15, wa: 1.6, wf: 0.015, wp: 0.5 },
  },
  wreck: {                                               // v0.9 : naufrage en haute mer
    id: 'wreck', num: 5, name: 'Naufrage en haute mer', tagline: 'Paquebot en détresse, canots, débris et appels d\'urgence', seed: 5512, theme: 'sea', palette: 'dusk', waves: true,
    track: { a1: 17, f1: 0.009, p1: 5.2, a2: 6, f2: 0.023, p2: 2.7, wb: 16.5, wa: 2.4, wf: 0.016, wp: 3.3 },
  },
};
// L'ordre ne change jamais (il sert d'indice dans les codes de parcours) : tout nouveau niveau s'ajoute à la fin.
export const LEVEL_ORDER = ['canyon', 'city', 'storm', 'noel', 'port', 'wreck'];
// Niveaux principaux, et niveaux des événements saisonniers : ces derniers restent jouables toute l'année,
// dans leur propre catégorie du menu. Un nouvel événement s'ajoute à la fin de LEVEL_ORDER et à SEASONAL.
export const MAIN_LEVELS = ['canyon', 'city', 'storm', 'port', 'wreck'], SEASONAL = ['noel'];

// Plan du niveau : position (fraction du parcours) et zone à garder libre d'obstacles.
export function planLevel(level, track) {
  const P = [], add = (type, f, clear, extra = {}) => P.push({ type, z: -track.L * f, clear, ...extra });
  if (level.id === 'city') {
    add('pillars', 0.10, 16); add('roof', 0.13, 12, { survivor: 1 }); add('turbo', 0.16, 8); add('whirl', 0.20, 16);
    add('gate', 0.27, 18, { phase: 0 }); add('dog', 0.31, 8); add('spark', 0.34, 12, { phase: 0 }); add('roof', 0.37, 12, { survivor: 5 });
    add('geyser', 0.40, 14, { dir: 1, phase: 0 }); add('pillars', 0.44, 16);
    add('spark', 0.57, 12, { phase: 1.3 }); add('whirl', 0.62, 16); add('gate', 0.68, 18, { phase: 3 }); add('roof', 0.71, 12, { survivor: 9 });
    add('repair', 0.74, 8); add('geyser', 0.78, 14, { dir: -1, phase: 1 }); add('dog', 0.81, 8); add('pillars', 0.85, 16);
    add('spark', 0.89, 12, { phase: 2.2 }); add('turbo', 0.94, 8);
  } else if (level.id === 'storm') {
    add('slalom', 0.07, 6, { side: -1 }); add('slalom', 0.095, 6, { side: 1 }); add('slalom', 0.12, 6, { side: -1 });
    add('gust', 0.16, 0, { len: 60, dir: 1 }); add('bolt', 0.22, 8, { phase: 0 }); add('bolt', 0.245, 8, { phase: 2 });
    add('turbo', 0.27, 8); add('ramp', 0.30, 26); add('shark', 0.36, 10, { phase: 0 }); add('fog', 0.43, 0, { len: 90 });
    add('shark', 0.45, 10, { phase: 2 }); add('repair', 0.465, 6); add('dinghy', 0.55, 8);
    add('slalom', 0.58, 6, { side: 1 }); add('slalom', 0.605, 6, { side: -1 }); add('slalom', 0.63, 6, { side: 1 });
    add('bolt', 0.66, 8, { phase: 1 }); add('bolt', 0.69, 8, { phase: 3.5 }); add('gust', 0.73, 0, { len: 60, dir: -1 });
    add('turbo', 0.77, 8); add('ramp', 0.80, 26); add('shark', 0.86, 10, { phase: 1 }); add('fog', 0.92, 0, { len: 80 }); add('bolt', 0.92, 8, { phase: 0.5 });
  } else if (level.id === 'port') {
    add('pillars', 0.10, 16); add('roof', 0.15, 12, { survivor: 1 }); add('bolt', 0.19, 8, { phase: 0, crane: true }); add('bolt', 0.215, 8, { phase: 2.5, crane: true });
    add('turbo', 0.235, 8); add('relay', 0.27, 22); add('key', 0.32, 8, { survivor: 5 }); add('gate', 0.36, 18, { phase: 1 });
    add('bolt', 0.43, 8, { phase: 1, crane: true }); add('bolt', 0.45, 8, { phase: 4, crane: true }); add('dog', 0.465, 8);
    add('pillars', 0.58, 16); add('roof', 0.62, 12, { survivor: 8 }); add('repair', 0.66, 8); add('bolt', 0.70, 8, { phase: 0.5, crane: true }); add('bolt', 0.72, 8, { phase: 3, crane: true });
    add('dinghy', 0.75, 8); add('gate', 0.80, 18, { phase: 4 }); add('group', 0.83, 0, { survivors: [10, 11, 12] }); add('pillars', 0.87, 16); add('bolt', 0.905, 8, { phase: 2, crane: true }); add('turbo', 0.94, 8);
    add('ship', 0.255, 0, { to: 0.17, side: -1, phase: 0 }); add('ship', 0.47, 0, { to: 0.385, side: 1, phase: 20 }); add('ship', 0.785, 0, { to: 0.645, side: -1, phase: 45 });
  } else if (level.id === 'wreck') {
    add('lifeboat', 0.09, 8, { survivors: [0, 1] }); add('gust', 0.14, 0, { len: 60, dir: 1 }); add('alert', 0.17, 0, { survivor: 2, time: 22 });
    add('fog', 0.26, 0, { len: 80, hide: [3] }); add('dinghy', 0.30, 8); add('liner', 0.36, 30, { near: [4, 5] }); add('key', 0.42, 8, { survivor: 6 }); add('repair', 0.455, 8);
    add('lifeboat', 0.56, 8, { survivors: [7, 8] }); add('whirl', 0.61, 16); add('alert', 0.64, 0, { survivor: 9, time: 22 }); add('relay', 0.70, 22); add('turbo', 0.74, 8);
    add('fog', 0.79, 0, { len: 90, hide: [10, 11] }); add('lifeboat', 0.86, 8, { survivors: [12, 13] }); add('gust', 0.91, 0, { len: 50, dir: -1 });
  } else if (level.id === 'noel') {
    add('gift', 0.05, 8); add('slalom', 0.09, 6, { side: 1 }); add('slalom', 0.115, 6, { side: -1 }); add('slalom', 0.14, 6, { side: 1 });
    add('roof', 0.18, 12, { survivor: 2 }); add('gift', 0.21, 8); add('turbo', 0.24, 8); add('fog', 0.30, 0, { len: 80 }); add('dog', 0.33, 8);
    add('gift', 0.37, 8); add('whirl', 0.41, 16); add('ramp', 0.45, 26);
    add('gift', 0.54, 8); add('gust', 0.58, 0, { len: 60, dir: -1 }); add('roof', 0.62, 12, { survivor: 8 }); add('dinghy', 0.65, 8);
    add('slalom', 0.68, 6, { side: -1 }); add('slalom', 0.705, 6, { side: 1 }); add('slalom', 0.73, 6, { side: -1 });
    add('gift', 0.76, 8); add('repair', 0.79, 8); add('fog', 0.84, 0, { len: 70 }); add('dog', 0.86, 8); add('whirl', 0.90, 16); add('gift', 0.94, 8);
  }
  return P;
}

// Transforme le plan en objets de jeu. Ajoute les cercles de collision fixes à `circles`,
// renvoie les objets et les cercles mobiles, et adapte certains naufragés.
export function realizeLevel(level, track, plan, r, circles, survivors) {
  const things = [], dyn = [], { cx, hw, dcx } = track;
  const dynCircle = (x, z, rad) => { const c = { x: 1e6, z, r: rad, x0: x, z0: z }; dyn.push(c); return c; };
  for (const p of plan) {
    const z = p.z, c = cx(z), w = hw(z);
    switch (p.type) {
      case 'pillars': {                                  // 1. piles de pont : trois passages
        const xs = [c - w * 0.36, c + w * 0.36];
        for (const x of xs) circles.push({ x, z, r: 1.2 });
        things.push({ type: 'pillars', z, c, w, xs }); break;
      }
      case 'roof': {                                     // 2. naufragé sur un toit : il faut s'arrêter à côté
        const x = c + (r() < 0.5 ? -1 : 1) * w * 0.42, s = survivors[p.survivor];
        circles.push({ x, z, r: 2.2 });
        s.x = x; s.z = z; s.hold = true;
        things.push({ type: 'roof', x, z, survivor: p.survivor, yaw: r() * 0.6 - 0.3 }); break;
      }
      case 'gate': {                                     // 3. écluse qui s'ouvre et se ferme
        // Les murs forment un entonnoir vers l'amont : le courant fait glisser le bateau vers
        // l'ouverture au lieu de le plaquer dans un angle.
        const half = 4.6, slope = 0.8;
        for (const s of [-1, 1]) for (let k = 0; half + 1.3 + k * 2.3 < w + 1.2; k++) circles.push({ x: c + s * (half + 1.3 + k * 2.3), z: z + (1.3 + k * 2.3) * slope, r: 1.3 });
        things.push({ type: 'gate', z, x: c, w, half, slope, cycle: 7, open: 4.4, phase: p.phase, closed: false, warn: false,
                      dyn: [-3.3, -1.1, 1.1, 3.3].map(o => dynCircle(c + o, z, 1.3)) }); break;
      }
      case 'whirl': things.push({ type: 'whirl', x: c + (r() - 0.5) * w * 0.6, z, r: 9 }); break;                                     // 4. tourbillon
      case 'geyser': things.push({ type: 'geyser', x: c - p.dir * (w - 3), z, r: 6.5, dir: p.dir, on: 1.8, off: 2.6, phase: p.phase, active: false }); break;   // 5. conduite éclatée
      case 'spark': things.push({ type: 'spark', x: c + (r() < 0.5 ? -1 : 1) * w * 0.35, z, r: 4.2, on: 1.6, off: 2.6, phase: p.phase, active: false, cd: 0 }); break;   // 6. câble électrique
      case 'repair': case 'turbo': case 'dinghy': case 'dog': case 'gift':                                                                            // 7-10. objets à ramasser
        things.push({ type: p.type, x: c + (r() - 0.5) * w, z, taken: false }); break;
      case 'slalom': things.push({ type: 'slalom', x: c + p.side * w * 0.4, z, half: 3.4, state: 0 }); break;                           // 11. portes de slalom
      case 'gust': things.push({ type: 'gust', z0: z + p.len / 2, z1: z - p.len / 2, dir: p.dir, inside: false }); break;               // 12. rafales
      case 'bolt': things.push({ type: 'bolt', x: c + (r() - 0.5) * w * 1.2, z, r: p.crane ? 4.4 : 5, cycle: p.crane ? 7 : 6, phase: p.phase, warn: 0, ph: 0, flash: 0, ...(p.crane ? { crane: true, side: r() < 0.5 ? -1 : 1, bank: c, w } : {}) }); break;   // 13. foudre
      case 'ramp': {                                     // 14. tremplin et barrière de récif
        const zr = z - 9, cr = cx(zr), wr = hw(zr), side = r() < 0.5 ? -1 : 1, reef = [];
        // Récif en biais : le courant ramène vers le passage latéral un bateau qui a manqué le saut.
        for (let x = -wr; x <= wr; x += 2.3) if (side * x < wr - 7.5) { const o = { x: cr + x, z: zr + (wr - 7.5 - side * x) * 0.3, r: 1.3, low: true }; circles.push(o); reef.push(o); }
        things.push({ type: 'ramp', x: c, z, h: Math.atan(dcx(z)), reef, gapSide: side, gapX: cr + side * (wr - 3.2), reefZ: zr }); break;
      }
      case 'shark': things.push({ type: 'shark', z, amp: w - 4.5, speed: 0.8, phase: p.phase, c: dynCircle(c, z, 1.4), vx: 1 }); break;   // 15. requin en patrouille
      case 'fog': things.push({ type: 'fog', z0: z + p.len / 2, z1: z - p.len / 2 });
        // 23. mission de recherche : des passagers isolés dans la brume, sans repère tant qu'on ne s'en approche pas
        (p.hide || []).forEach((i, k) => { const s = survivors[i], sz = z + (k ? -1 : 1) * p.len * 0.22; s.z = sz; s.x = cx(sz) + (k ? -1 : 1) * hw(sz) * 0.45; s.hidden = true; });
        break;
      case 'ship': {                                     // 22. cargo en manœuvre : fait la navette le long d'un bord du chenal
        const z1 = -track.L * p.to;
        things.push({ type: 'ship', z0: z1, z1: z, off: p.side * 6.2, speed: 2.4, phase: p.phase, len: 4, cs: [0, 1, 2, 3].map(() => dynCircle(0, z, 2.1)) }); break;
      }
      case 'liner': {                                    // 24. paquebot couché : une longue coque qui barre un côté du passage
        const side = r() < 0.5 ? -1 : 1, x = c + side * (w - 5.2), hull = [];
        for (let k = -3; k <= 3; k++) { const o = { x, z: z + k * 4.6, r: 2.7 }; circles.push(o); hull.push(o); }
        p.near.forEach((i, k) => { const s = survivors[i], sz = z + (k ? -9 : 8); s.z = sz; s.x = cx(sz) - side * hw(sz) * (0.25 + 0.3 * k); });   // passagers tombés à l'eau le long de la coque
        things.push({ type: 'liner', x, z, side, hull }); break;
      }
      case 'lifeboat': {                                 // 25. canot en détresse : ses passagers restent dans le canot, pris en remorque
        const x = c + (r() - 0.5) * w * 0.9, off = x - c;
        p.survivors.forEach((i, k) => { const s = survivors[i]; s.z = z + (k ? -0.7 : 0.7); s.x = x + (k ? 0.35 : -0.35); s.drift = true; s.off = off + (k ? 0.35 : -0.35); s.raft = things.length + 1; });
        things.push({ type: 'lifeboat', x, z, survivors: p.survivors }); break;
      }
      case 'key': {                                      // 26. sauvetage en deux étapes : actionner la bouée de commande, puis embarquer la personne
        const s = survivors[p.survivor]; s.locked = true;
        things.push({ type: 'key', x: c + (r() - 0.5) * w, z, survivor: p.survivor, taken: false }); break;
      }
      case 'alert': things.push({ type: 'alert', z, x: c, survivor: p.survivor, time: p.time, fired: false }); break;   // 27. objectif dynamique : appel de détresse en cours de partie
      case 'group': {                                    // 28. naufragés regroupés autour d'une épave flottante
        const g = survivors[p.survivors[0]]; g.z = z; g.x = c + (r() - 0.5) * w * 0.8;
        p.survivors.slice(1).forEach((i, k) => { const s = survivors[i]; s.z = z - 2.2 - k * 1.6; s.x = g.x + (k ? -2.6 : 2.6); });
        things.push({ type: 'group', x: g.x, z: z - 1.5 }); break;
      }                                           // 16. banc de brume
    }
  }
  if (level.id === 'city') {                             // 17. voitures à la dérive entre deux ouvrages
    const blockers = plan.filter(p => p.type === 'gate' || p.type === 'pillars').map(p => p.z).concat([track.midZ, -40, -track.L + 40]).sort((a, b) => b - a);
    for (let i = 0; i + 1 < blockers.length; i++) {
      const top = blockers[i] - 22, bottom = blockers[i + 1] + 22;
      if (top - bottom < 60) continue;
      things.push({ type: 'car', z0: top, z1: bottom, off: (r() - 0.5) * 12, speed: 3 + r() * 1.5, phase: r() * 100, c: dynCircle(0, top, 1.7), color: Math.floor(r() * 5), yaw: r() * 6.283 });
    }
  }
  if (level.id === 'port' || level.id === 'wreck') {     // conteneurs (port) ou débris (naufrage) à la dérive
    const blockers = plan.filter(p => ['gate', 'pillars', 'relay', 'liner', 'lifeboat', 'key'].includes(p.type)).map(p => p.z).concat([track.midZ, -40, -track.L + 40]).sort((a, b) => b - a);
    for (let i = 0; i + 1 < blockers.length; i++) {
      const top = blockers[i] - 24, bottom = blockers[i + 1] + 24;
      if (top - bottom < 60) continue;
      things.push({ type: 'car', [level.id === 'port' ? 'box' : 'debris']: true, z0: top, z1: bottom, off: (r() - 0.5) * 12, speed: 2.4 + r() * 1.4, phase: r() * 100, c: dynCircle(0, top, 1.7), color: Math.floor(r() * 5), yaw: r() * 6.283 });
    }
  }
  if (level.id === 'noel') {                             // 21. glaçons à la dérive entre deux passages gardés libres
    const blockers = plan.filter(p => p.type === 'ramp' || p.type === 'roof' || p.type === 'slalom').map(p => p.z).concat([track.midZ, -40, -track.L + 40]).sort((a, b) => b - a);
    for (let i = 0; i + 1 < blockers.length; i++) {
      const top = blockers[i] - 24, bottom = blockers[i + 1] + 24;
      if (top - bottom < 60) continue;
      things.push({ type: 'car', ice: true, z0: top, z1: bottom, off: (r() - 0.5) * 12, speed: 2.2 + r() * 1.2, phase: r() * 100, c: dynCircle(0, top, 1.7), color: Math.floor(r() * 5), yaw: r() * 6.283 });
    }
    for (const i of [5, 11]) { const s = survivors[i]; s.drift = true; s.off = s.x - cx(s.z); }      // naufragés sur un glaçon, emportés par le courant
  }
  if (level.id === 'storm') {
    for (const i of [3, 8, 12]) { const s = survivors[i]; s.drift = true; s.off = s.x - cx(s.z); }   // 18. naufragés sur radeau, emportés par le courant
    for (const i of [5, 11]) survivors[i].urgent = 18;                                               // 19. appels de détresse à durée limitée
  }                                                                                                  // 20. vagues géantes : level.waves (thingsSim.js)
  return { things, dyn };
}
