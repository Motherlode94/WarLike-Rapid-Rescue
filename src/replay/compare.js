// Comparaison de deux replays (v0.12). Fonction pure : rejoue les deux parties et met leurs résultats côte à côte.
// L'écart au fil du parcours n'a de sens que si les deux replays portent sur le même parcours.
import { analyzeReplay, courseKey, ghostDelta } from './record.js';
import { SIM_DT } from '../core/clock.js';

const reach = (path, z) => { const d = ghostDelta(path, 0, z); return d === null ? null : -d; };   // instant où le bateau atteint z, ou null s'il n'y est jamais allé
const side = (replay, a) => ({ score: a.result.score, stars: a.result.stars, saved: a.result.saved, total: a.result.total, success: !!a.result.success, sunk: !!a.result.sunk, hull: a.result.hull,
  time: Math.round(a.steps * SIM_DT * 10) / 10, collisions: a.collisions.length, lost: a.rescues.filter(e => e.type === 'lost' || e.type === 'gone').length, boat: replay.boat || (replay.loadout && replay.loadout.boat) || null, date: replay.date || null, verified: a.verified });

export function compareReplays(ra, rb, step = 20) {
  const a = analyzeReplay(ra), b = analyzeReplay(rb);
  if (!a.ok) return { ok: false, reason: 'Premier replay : ' + a.reason }; if (!b.ok) return { ok: false, reason: 'Second replay : ' + b.reason };
  const same = courseKey(a.course) === courseKey(b.course), A = side(ra, a), B = side(rb, b), gaps = [];
  if (same) {
    const end = Math.min(a.path[a.path.length - 2], b.path[b.path.length - 2]);
    for (let z = -step; z >= -a.track.L; z -= step) { const ta = reach(a.path, z), tb = reach(b.path, z); gaps.push({ z: -z, gap: ta === null || tb === null ? null : Math.round((ta - tb) * 100) / 100 }); if (z < end - step) break; }
  }
  const known = gaps.filter(g => g.gap !== null), last = known.length ? known[known.length - 1].gap : null, worst = known.reduce((m, g) => (Math.abs(g.gap) > Math.abs(m.gap) ? g : m), { gap: 0, z: 0 });
  // Vainqueur : au score, à condition que les deux rejeux confirment leur résultat ; sinon pas de verdict.
  const winner = !a.verified || !b.verified ? null : A.score === B.score ? 'égalité' : A.score > B.score ? 'A' : 'B';
  return { ok: true, sameCourse: same, bothVerified: a.verified && b.verified, a: A, b: B, gaps, finalGap: last, biggestGap: known.length ? worst : null, winner, length: a.track.L, course: a.course };
}
