// RR.21 — Mesure LOCALE du rejeu autoritaire dans workerd, le moteur d'exécution des Workers Cloudflare.
// Rien n'est créé ni déployé chez Cloudflare : workerd tourne sur cette machine, sur un port local.
// Mesure le temps PROCESSEUR du processus workerd (/proc/<pid>/stat, Linux), pas un temps de réponse :
// coût d'une requête = (CPU après − CPU avant) / nombre de rejeux, requête à vide déduite.
// Prérequis hors dépôt : npm i workerd esbuild dans un dossier quelconque, passé en argument.
// Usage : node tools/bench-workerd.mjs /chemin/vers/dossier-npm   (écrit docs/replay-cost-workerd.json)
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENARIOS } from './bench-replay.mjs';
import { recordBotRun } from './gen-reference.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url))), bin = join(process.argv[2] || '.', 'node_modules', '.bin'), dir = mkdtempSync(join(tmpdir(), 'rr-workerd-')), PORT = 8793;
writeFileSync(join(dir, 'entry.mjs'), `
import { playReplay, validateReplay, stateHash } from '${root}/src/replay/record.js';
import { computeResult } from '${root}/src/missions/mission.js';
export default { async fetch(req) {
  const n = +new URL(req.url).searchParams.get('n'), text = await req.text(); let ok = true;
  for (let i = 0; i < n; i++) { const r = JSON.parse(text); if (!validateReplay(r).ok) { ok = false; break; } const sim = playReplay(r); ok = ok && stateHash(sim) === r.hash && computeResult(sim).score === r.result.score; }
  return new Response(JSON.stringify({ ok, n }));
} };`);
execFileSync(join(bin, 'esbuild'), [join(dir, 'entry.mjs'), '--bundle', '--format=esm', `--outfile=${join(dir, 'worker.mjs')}`, '--log-level=error']);
writeFileSync(join(dir, 'config.capnp'), `using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (services = [(name = "main", worker = .w)], sockets = [(name = "http", address = "127.0.0.1:${PORT}", http = (), service = "main")]);
const w :Workerd.Worker = (modules = [(name = "worker", esModule = embed "worker.mjs")], compatibilityDate = "2024-09-23");`);

const cpuMs = pid => { const f = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return (+f[11] + +f[12]) * 10; };   // utime + stime, en tics de 10 ms
const call = async (text, n) => (await fetch(`http://127.0.0.1:${PORT}/?n=${n}`, { method: 'POST', body: text })).json();
async function withWorkerd(fn) {
  const p = spawn(join(bin, 'workerd'), ['serve', join(dir, 'config.capnp')], { stdio: 'ignore' });
  try { for (let i = 0; i < 100; i++) { try { await call('{}', 0); break; } catch { await new Promise(r => setTimeout(r, 100)); } } return await fn(p.pid); } finally { p.kill(); await new Promise(r => setTimeout(r, 150)); }
}
const rows = [];
for (const [name, c, boat, up] of SCENARIOS) {
  const { replay } = recordBotRun(c, boat, up), text = JSON.stringify(replay), N = 200;
  // À froid : processus workerd neuf, un seul rejeu (la résolution du compteur, 10 ms, borne la précision ; médiane de 5 démarrages).
  const cold = []; for (let k = 0; k < 5; k++) cold.push(await withWorkerd(async pid => { const a = cpuMs(pid); const r = await call(text, 1); if (!r.ok) throw new Error('rejeu refusé'); return cpuMs(pid) - a; }));
  const warm = await withWorkerd(async pid => { await call(text, 20); const e0 = cpuMs(pid); for (let i = 0; i < 20; i++) await call(text, 0); const empty = (cpuMs(pid) - e0) / 20; const a = cpuMs(pid); const r = await call(text, N); if (!r.ok) throw new Error('rejeu refusé'); return { per: (cpuMs(pid) - a - empty) / N, empty }; });
  cold.sort((a, b) => a - b);
  rows.push({ scenario: name, steps: replay.steps, bytes: text.length, warmCpuMs: Math.round(warm.per * 100) / 100, coldCpuMsMedian: cold[2], coldCpuMsMax: cold[4], emptyRequestCpuMs: Math.round(warm.empty * 100) / 100 });
  console.log(rows[rows.length - 1]);
}
const version = execFileSync(join(bin, 'workerd'), ['--version']).toString().trim();
writeFileSync(join(root, 'docs', 'replay-cost-workerd.json'), JSON.stringify({ measured: 'temps processeur du processus workerd local (utime + stime), pas un temps de réponse ; machine de développement, pas le matériel de Cloudflare', workerd: version, node: process.version, rows }, null, 1));
