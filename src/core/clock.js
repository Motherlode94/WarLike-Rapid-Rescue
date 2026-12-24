// Horloge à pas fixe : la simulation avance toujours par pas de SIM_DT, quelle que soit
// la fréquence d'affichage. Le rendu interpole entre deux pas (alpha).
export const SIM_DT = 1 / 60;
export const MAX_STEPS_PER_FRAME = 6;      // au-delà (onglet figé, appareil trop lent), le jeu ralentit au lieu de diverger

export function makeClock() { return { acc: 0, alpha: 0, dropped: 0 }; }

// Ajoute le temps réel écoulé et renvoie le nombre de pas de simulation à exécuter.
export function advance(clock, realDt, max = MAX_STEPS_PER_FRAME) {
  clock.acc += Math.max(0, Math.min(realDt, Math.max(0.25, max * SIM_DT)));
  let n = Math.floor(clock.acc / SIM_DT + 1e-9);
  if (n > max) { clock.dropped += n - max; n = max; clock.acc = n * SIM_DT; }
  clock.acc -= n * SIM_DT; if (clock.acc < 0) clock.acc = 0;
  clock.alpha = clock.acc / SIM_DT;
  return n;
}
export function resetClock(clock) { clock.acc = 0; clock.alpha = 0; }
