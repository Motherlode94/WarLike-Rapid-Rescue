// Catalogue des éléments cosmétiques (aucun effet sur le jeu).
export const COSMETICS = {
  paint: { name: 'Peinture', items: {
    orange: { name: 'Orange secours', color: 0xff6a00, price: 0 }, red: { name: 'Rouge', color: 0xd62839, price: 80 },
    yellow: { name: 'Jaune', color: 0xffc928, price: 80 }, blue: { name: 'Bleu', color: 0x2a7de1, price: 80 },
    green: { name: 'Vert', color: 0x2fa36b, price: 80 }, white: { name: 'Blanc', color: 0xf2f2ee, price: 80 },
    black: { name: 'Noir', color: 0x23282d, price: 120 }, noel: { name: 'Rouge Noël', color: 0xc8102e, price: 120 }, pink: { name: 'Rose', color: 0xff5fa2, price: 120 } } },
  hull: { name: 'Coque', items: {
    navy: { name: 'Marine', color: 0x1c2f3d, price: 0 }, grey: { name: 'Gris', color: 0x6f7a84, price: 60 },
    white: { name: 'Blanc', color: 0xe9ecee, price: 60 }, red: { name: 'Rouge', color: 0x8f1d2c, price: 60 }, teal: { name: 'Turquoise', color: 0x157a7a, price: 60 } } },
  sticker: { name: 'Autocollant', items: {
    none: { name: 'Aucun', price: 0 }, cross: { name: 'Croix', price: 100 }, star: { name: 'Étoile', price: 100 },
    flame: { name: 'Flammes', price: 150 }, teeth: { name: 'Dents de requin', price: 150 }, n94: { name: 'Numéro 94', price: 100 }, flake: { name: 'Flocon', price: 100 } } },
  gear: { name: 'Équipement', items: {
    none: { name: 'Aucun', price: 0 }, flag: { name: 'Pavillon', price: 150 }, blue: { name: 'Gyrophare bleu', price: 150 },
    spot: { name: 'Projecteur', price: 200 }, ring: { name: 'Bouées de pont', price: 120 }, tree: { name: 'Sapin illuminé', price: 150 } } },
};
export const COSMETIC_SLOTS = ['paint', 'hull', 'sticker', 'gear'];
export const DEFAULT_COSMETICS = { paint: 'orange', hull: 'navy', sticker: 'none', gear: 'none' };
