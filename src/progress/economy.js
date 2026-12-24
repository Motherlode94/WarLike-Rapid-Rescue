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
  const st = sim.stats, lines = [], add = (label, coins) => { if (coins > 0) lines.push({ label, coins }); };
  add(`${r.saved} personne${r.saved > 1 ? 's' : ''} sauvée${r.saved > 1 ? 's' : ''}`, r.saved * 10);
  add(`${r.dogs} animal${r.dogs > 1 ? 'aux' : ''} sauvé${r.dogs > 1 ? 's' : ''}`, r.dogs * 25);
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
