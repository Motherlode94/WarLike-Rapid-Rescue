// Service worker : met le jeu en cache pour l'installation PWA et le jeu hors ligne.
// La liste ASSETS est vérifiée par tests/sim.test.mjs ; changer CACHE à chaque version.
const CACHE = 'rapid-rescue-0.13.1';
const ASSETS = [
  './',
  'index.html',
  'manifest.json',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'vendor/three.module.min.js',
  'src/audio/audio.js',
  'src/boat/boatSim.js',
  'src/boat/boatView.js',
  'src/boat/boats.js',
  'src/boat/cosmetics.js',
  'src/core/clock.js',
  'src/core/config.js',
  'src/core/game.js',
  'src/core/rng.js',
  'src/core/sim.js',
  'src/input/input.js',
  'src/main.js',
  'src/missions/campaign.js',
  'src/missions/challenges.js',
  'src/missions/mission.js',
  'src/missions/modes.js',
  'src/perf/perf.js',
  'src/physics/collide.js',
  'src/progress/economy.js',
  'src/rendering/camera.js',
  'src/rendering/merge.js',
  'src/rendering/quality.js',
  'src/rendering/sky.js',
  'src/rendering/stage.js',
  'src/replay/code.js',
  'src/replay/compare.js',
  'src/replay/ghostView.js',
  'src/replay/record.js',
  'src/replay/reference.js',
  'src/replay/store.js',
  'src/rescue/rescueSim.js',
  'src/rescue/survivorView.js',
  'src/save/profile.js',
  'src/save/save.js',
  'src/three.js',
  'src/towing/towSim.js',
  'src/towing/towView.js',
  'src/ui/campaignUI.js',
  'src/ui/cert.js',
  'src/ui/garage.js',
  'src/ui/hud.js',
  'src/ui/journal.js',
  'src/ui/menus.js',
  'src/ui/replayUI.js',
  'src/ui/resultCard.js',
  'src/water/fx.js',
  'src/water/water.js',
  'src/world/canyonView.js',
  'src/world/levels.js',
  'src/world/propsView.js',
  'src/world/thingsSim.js',
  'src/world/thingsView.js',
  'src/world/track.js',
  'src/world/worldgen.js',
  'src/world/zoneView.js'
];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord (pour recevoir les mises à jour), cache en secours hors ligne.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
