// Campagne (v0.11) : une suite de missions qui enchaîne niveaux, modes et règles existants.
// Fonctions pures. Une mission est un parcours ordinaire : la jouer par son code compte aussi.
// Rien ici ne modifie la simulation : les replays restent valides.
import { LEVELS } from '../world/levels.js';
import { MODES } from './modes.js';

export const STAR_COINS = 40, CHAPTER_COINS = 150;
const ok = r => !!r.success;
const M = (id, title, brief, level, seed, mode, d, m, boat, g2, g3, g1 = ['Réussir la mission', ok]) => ({ id, title, brief, course: { mode: 'custom', level, seed, rules: { d, m, mode }, boat }, goals: [g1, g2, g3] });
const held = sim => sim.survivors.filter(s => s.hold && s.state === 'saved').length;

export const CAMPAIGN = [
  { id: 'c1', title: 'Premiers secours', need: 0, missions: [
    M('c1m1', 'Baptême de l\'eau', 'Une première sortie dans le canyon, par temps calme.', 'canyon', 71001, 'arcade', 0, 0, null, ['Sauver au moins 11 personnes', r => r.saved >= 11], ['Réussir sans aucun choc', (r, s) => ok(r) && s.stats.hits === 0]),
    M('c1m2', 'Contre la montre', 'La crue monte : il faut atteindre l\'arrivée avant la fin du chrono.', 'canyon', 71002, 'time', 1, 0, null, ['Finir avec au moins 15 s au chrono', r => ok(r) && r.timeLeft >= 15], ['Sauver au moins 10 personnes', r => ok(r) && r.saved >= 10]),
    M('c1m3', 'Ville sous les eaux', 'Des habitants attendent sur les toits. Ralentissez dans le cercle jaune pour les embarquer.', 'city', 71003, 'arcade', 1, 0, null, ['Sauver les deux chiens', r => r.dogs >= 2], ['Sauver les trois habitants des toits', (r, s) => held(s) >= 3]) ] },
  { id: 'c2', title: 'Gros temps', need: 5, missions: [
    M('c2m1', 'Patrouille dans la tempête', 'Le patrouilleur vous est confié pour traverser l\'archipel.', 'storm', 72001, 'arcade', 1, 0, 'patrol', ['Valider au moins 4 portes de slalom', (r, s) => s.stats.gates >= 4], ['Finir avec au moins 80 % de coque', r => ok(r) && r.hull >= 80]),
    M('c2m2', 'Voie d\'eau', 'La coque fuit. Chaque personne récupérée aide à colmater.', 'city', 72002, 'survival', 1, 0, null, ['Finir avec au moins 40 % de coque', r => ok(r) && r.hull >= 40], ['Sauver au moins 9 personnes', r => ok(r) && r.saved >= 9]),
    M('c2m3', 'Appels de détresse', 'Huit personnes, huit comptes à rebours.', 'storm', 72003, 'urgent', 1, 0, null, ['Perdre une personne au plus', r => ok(r) && r.gone <= 1], ['Ne perdre personne', r => ok(r) && r.gone === 0]) ] },
  { id: 'c3', title: 'Port d\'attache', need: 12, missions: [
    M('c3m1', 'Quai des grues', 'Cargos, conteneurs et grues : le port ne s\'arrête pas pour vous.', 'port', 73001, 'arcade', 1, 0, null, ['Libérer puis sauver le grutier', (r, s) => s.survivors.some(v => v.keyed && v.state === 'saved')], ['Réussir sans recevoir de conteneur', (r, s) => ok(r) && !s.craneHits]),
    M('c3m2', 'Livraison express', 'Le bateau rapide, un chrono, des quais étroits.', 'port', 73002, 'time', 1, 0, 'rapide', ['Finir avec au moins 10 s au chrono', r => ok(r) && r.timeLeft >= 10], ['Réussir avec un choc au plus', (r, s) => ok(r) && s.stats.hits <= 1]),
    M('c3m3', 'Personne ne reste', 'Retour au canyon : cette fois, tout le monde doit rentrer.', 'canyon', 73003, 'full', 0, 0, null, ['Finir avec au moins 70 % de coque', r => ok(r) && r.hull >= 70], ['Finir en moins de 2 min 30', (r, s) => ok(r) && s.time <= 150]) ] },
  { id: 'c4', title: 'Haute mer', need: 20, missions: [
    M('c4m1', 'Le paquebot', 'Un paquebot a chaviré. Canots, débris et passagers perdus dans la brume.', 'wreck', 74001, 'arcade', 1, 0, null, ['Ramener les six passagers des canots', (r, s) => s.survivors.filter(v => v.raft && v.state === 'saved').length >= 6], ['Trouver les trois isolés et répondre aux deux appels', (r, s) => (s.found || 0) >= 3 && (s.alerts || 0) >= 2]),
    M('c4m2', 'Coque lourde, mer forte', 'Le bateau lourd prend l\'eau au milieu des débris.', 'wreck', 74002, 'survival', 1, 0, 'lourd', ['Sauver au moins 8 personnes', r => ok(r) && r.saved >= 8], ['Finir avec au moins 50 % de coque', r => ok(r) && r.hull >= 50]),
    M('c4m3', 'Sans fin', 'Secteur après secteur, l\'archipel se déchaîne.', 'storm', 74003, 'endless', 1, 0, null, ['Terminer deux secteurs', r => r.sector >= 2], ['Sauver 30 personnes', r => r.saved >= 30], ['Terminer un secteur', r => r.sector >= 1]) ] },
  { id: 'c5', title: 'Maître sauveteur', need: 28, missions: [
    M('c5m1', 'Urgence au large', 'Les passagers du paquebot n\'ont plus beaucoup de temps.', 'wreck', 75001, 'urgent', 1, 0, null, ['Ne perdre personne', r => ok(r) && r.gone === 0], ['Réussir avec au moins 80 % de coque', r => ok(r) && r.hull >= 80]),
    M('c5m2', 'Crue éclair', 'Courant fort, difficulté maximale, et le chrono qui tourne.', 'city', 75002, 'time', 2, 1, null, ['Finir avec au moins 10 s au chrono', r => ok(r) && r.timeLeft >= 10], ['Sauver au moins 9 personnes', r => ok(r) && r.saved >= 9]),
    M('c5m3', 'Sauvetage parfait', 'L\'archipel en tempête, et personne ne doit rester à l\'eau.', 'storm', 75003, 'full', 1, 0, null, ['Réussir avec deux chocs au plus', (r, s) => ok(r) && s.stats.hits <= 2], ['Réussir sans aucun choc', (r, s) => ok(r) && s.stats.hits === 0]) ] },
];
export const MISSIONS = CAMPAIGN.flatMap(c => c.missions.map(m => ({ ...m, chapter: c.id })));
export const MAX_STARS = MISSIONS.length * 3;

export const defaultCampaign = () => ({ stars: {}, chapters: [] });
export function migrateCampaign(raw) {
  const c = defaultCampaign(); if (!raw || typeof raw !== 'object') return c;
  for (const m of MISSIONS) { const n = raw.stars && raw.stars[m.id] | 0; if (n > 0) c.stars[m.id] = Math.min(3, n); }
  for (const id of Array.isArray(raw.chapters) ? raw.chapters : []) if (CAMPAIGN.some(ch => ch.id === id) && !c.chapters.includes(id)) c.chapters.push(id);
  return c;
}
export const totalStars = camp => MISSIONS.reduce((n, m) => n + (camp.stars[m.id] || 0), 0);
export const chapterOpen = (camp, ch) => totalStars(camp) >= ch.need;
export const missionLabel = m => `${LEVELS[m.course.level].name} · ${MODES[m.course.rules.mode].name}` + (m.course.boat ? ' · bateau imposé' : '');

// La mission dont le parcours est exactement celui-ci (niveau, graine, règles, bateau imposé), ou null.
export function missionForCourse(course) {
  if (!course || !course.rules) return null;
  return MISSIONS.find(m => { const c = m.course; return c.level === course.level && c.seed === course.seed && c.rules.d === course.rules.d && c.rules.m === course.rules.m && c.rules.mode === (course.rules.mode || 'arcade') && (c.boat || null) === (course.boat || null); }) || null;
}
// Étoiles d'une partie : la première vaut l'objectif principal, les deux autres leurs objectifs propres, indépendamment.
export function evaluateMission(m, r, sim) { const got = m.goals.map(([, f]) => !!f(r, sim)); return { got, stars: got[0] ? 1 + (got[1] ? 1 : 0) + (got[2] ? 1 : 0) : 0 }; }

// Enregistre le résultat. Chaque étoile et chaque chapitre ne sont payés qu'une fois ; une partie abandonnée ne donne rien.
export function awardCampaign(save, m, r, sim) {
  const camp = save.campaign = save.campaign || defaultCampaign(), lines = [];
  if (sim.state !== 'done' && sim.state !== 'sunk' && sim.state !== 'failed') return { stars: 0, best: camp.stars[m.id] || 0, gained: 0, got: [false, false, false], lines };
  const ev = evaluateMission(m, r, sim), before = camp.stars[m.id] || 0, gained = Math.max(0, ev.stars - before);
  if (gained) { camp.stars[m.id] = ev.stars; lines.push({ label: `Campagne : ${gained} étoile${gained > 1 ? 's' : ''} de mission`, coins: gained * STAR_COINS }); }
  const ch = CAMPAIGN.find(c => c.id === m.chapter);
  if (ch && !camp.chapters.includes(ch.id) && ch.missions.every(x => (camp.stars[x.id] || 0) >= 1)) { camp.chapters.push(ch.id); lines.push({ label: `Chapitre terminé : ${ch.title}`, coins: CHAPTER_COINS }); }
  return { stars: ev.stars, best: camp.stars[m.id] || 0, gained, got: ev.got, lines };
}
