// Monnaie (« pièces de secours »), expérience et grades. Fonctions pures.
// Tout est local : ces valeurs ne sont PAS sécurisées et ne doivent jamais servir
// telles quelles à un classement compétitif (voir docs/ONLINE-ARCHITECTURE.md).
export const GRADES = [
  ['Mousse', 0], ['Matelot', 200], ['Équipier', 500], ['Sauveteur', 1000], ['Chef de bord', 1800],
  ['Patron', 2800], ['Capitaine', 4000], ['Commandant', 5500], ['Commodore', 7500], ['Amiral des secours', 10000],
];

export function gradeFor(xp) {
  let i = 0; while (i + 1 < GRADES.length && xp >= GRADES[i + 1][1]) i++;
  const cur = GRADES[i][1], next = i + 1 < GRADES.length ? GRADES[i + 1][1] : null;
  return { index: i, name: GRADES[i][0], next, nextName: next ? GRADES[i + 1][0] : null, progress: next ? (xp - cur) / (next - cur) : 1 };
}

// Récompenses d'une partie : liste détaillée (affichée en fin de partie), total et expérience.
export function computeRewards(r, sim) {
  const st = sim.stats, lines = [], add = (label, coins) => { if (coins > 0) lines.push({ label, coins: Math.round(coins) }); };
  // Une partie abandonnée ne rapporte rien : seules les parties terminées (réussies, échouées ou coulées) sont récompensées.
  if (sim.state !== 'done' && sim.state !== 'sunk' && sim.state !== 'failed') return { lines, coins: 0, xp: 0 };
  const m = r.mode || 'arcade', people = n => `${n} personne${n > 1 ? 's' : ''} sauvée${n > 1 ? 's' : ''}`, total = () => lines.reduce((s, l) => s + l.coins, 0);
  const gifts = n => `${n} cadeau${n > 1 ? 'x' : ''} récupéré${n > 1 ? 's' : ''}`;
  if (m === 'free') {                                   // entraînement : récompense réduite, bornée par le nombre de naufragés
    add(people(r.saved), r.saved * 5); add('Animaux sauvés', r.dogs * 10);
    return { lines, coins: total(), xp: r.saved * 5 };
  }
  if (m === 'endless') {
    add(people(r.saved), r.saved * 8); add('Animaux sauvés', r.dogs * 25); add(gifts(r.gifts), r.gifts * 10); add(`${r.sector} secteur${r.sector > 1 ? 's' : ''} terminé${r.sector > 1 ? 's' : ''}`, r.sector * 40);
    return { lines, coins: total(), xp: r.saved * 10 + r.sector * 60 };
  }
  if (m !== 'arcade') {
    add(people(r.saved), r.saved * 10); add('Animaux sauvés', r.dogs * 25); add(gifts(r.gifts), r.gifts * 15);
    if (r.success) {
      if (m === 'time') { add('Chrono battu', 60); add(`Temps restant : ${Math.floor(r.timeLeft)} s`, Math.floor(r.timeLeft)); }
      else if (m === 'survival') { add('Survie réussie', 60); add(`Coque restante : ${r.hull} %`, r.hull * 0.5); }
      else if (m === 'full') add('Sauvetage intégral', 200);
      else if (m === 'urgent') { add('Intervention réussie', 80); add("Personne n'a été emporté", r.gone === 0 ? 60 : 0); }
      add(`${r.stars} étoile${r.stars > 1 ? 's' : ''}`, r.stars * 30); add('Navigation sans collision', st.hits === 0 ? 60 : 0);
    }
    return { lines, coins: total(), xp: r.saved * 20 + (r.success ? r.stars * 50 + 120 : 0) };
  }
  add(`${r.saved} personne${r.saved > 1 ? 's' : ''} sauvée${r.saved > 1 ? 's' : ''}`, r.saved * 10);
  add(`${r.dogs} animal${r.dogs > 1 ? 'aux' : ''} sauvé${r.dogs > 1 ? 's' : ''}`, r.dogs * 25);
  add(gifts(r.gifts), r.gifts * 15);
  if (!r.sunk) {
    add('Mission réussie', r.success ? 50 : 0);
    add(`${r.stars} étoile${r.stars > 1 ? 's' : ''}`, r.stars * 30);
    add('Sauvetage complet', r.saved >= r.total ? 100 : 0);
    add('Navigation sans collision', r.saved > 0 && st.hits === 0 ? 60 : 0);
    add('Précision : aucune bouée perdue', r.saved >= 3 && st.towed >= 1 && st.lost === 0 ? 30 : 0);
    add('Précision : slalom', st.gates * 5);
  }
  const coins = lines.reduce((s, l) => s + l.coins, 0);
  const xp = r.saved * 20 + r.dogs * 30 + (r.sunk ? 0 : r.stars * 50 + (r.success ? 100 : 0));
  return { lines, coins, xp };
}
