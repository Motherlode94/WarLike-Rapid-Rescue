// Profils graphiques. « auto » choisit un profil de départ puis s'adapte (voir stage.js).
export const QUALITY = {
  low:    { pr: 1.0,  shadows: false, waterSegs: 1,   waterDetail: 0, veg: 0.3, clouds: false, foam: false, wake: 14, splash: 0 },
  medium: { pr: 1.5,  shadows: false, waterSegs: 96,  waterDetail: 1, veg: 0.7, clouds: true,  foam: true,  wake: 28, splash: 80 },
  high:   { pr: 2.0,  shadows: true,  waterSegs: 160, waterDetail: 2, veg: 1.0, clouds: true,  foam: true,  wake: 40, splash: 160 },
};
export const QUALITY_ORDER = ['low', 'medium', 'high'];

export function defaultQuality() {
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
  return coarse ? 'medium' : 'high';
}
