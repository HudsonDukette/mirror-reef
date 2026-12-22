/* Dev tool: checks every level for solvability, prints par and a solution.
   Run: node tools/solve.js [levelId] [--moves] */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const ctx = { console, Math, Map, Set, Array, Object, Error, globalThis: null };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/engine.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/levels.js'), 'utf8'), ctx);
const E = ctx.MirrorEngine;
const defs = ctx.MirrorLevels;

const args = process.argv.slice(2);
const wantMoves = args.includes('--moves');
const only = args.find(a => !a.startsWith('--'));

let bad = 0;
const seenNames = new Set();
const seenGrids = new Set();
for (const def of defs) {
  const lv = E.parse(def);
  if (!only) {
    if (seenNames.has(def.name)) { console.log(`!! duplicate name: ${def.name}`); bad++; }
    seenNames.add(def.name);
    const sig = def.grid.join('/') + JSON.stringify(def.movers || []);
    if (seenGrids.has(sig)) { console.log(`!! duplicate grid: L${def.id}`); bad++; }
    seenGrids.add(sig);
  }
  const sol = E.solve(lv);
  if (only && String(def.id) !== only) continue;
  if (!sol) { console.log(`L${String(def.id).padStart(2, '0')} ${def.name}: UNSOLVED`); bad++; continue; }
  const start = E.simulate(lv, lv.rot.map(t => t.ori), 0);
  let flag = '';
  if (sol.par !== def.par) { flag += ` PAR MISMATCH (hardcoded ${def.par})`; bad++; }
  if (start.won) { flag += ' STARTS-SOLVED'; bad++; }
  const kinds = new Set(lv.rot.map(t => t.kind));
  console.log(`L${String(def.id).padStart(2, '0')} ${def.name.padEnd(22)} ${lv.w}x${lv.h} rot:${lv.rot.length} par:${sol.par} prisms:${lv.prismCount} movers:${lv.movers.length} rocks:${lv.rocks.length}${flag}`);
  if (only && wantMoves) {
    console.log(def.grid.join('\n'));
    console.log('solution:', sol.moves.map(t => { const r = lv.rot[t]; return `(${r.x},${r.y})`; }).join(' '));
    // replay to show final orientation
    const oris = lv.rot.map(t => t.ori); let phase = 0;
    sol.moves.forEach(t => { oris[t] = (oris[t] + 1) & 3; phase = (phase + 1) % lv.period; });
    console.log('final oris:', lv.rot.map((t, i) => `(${t.x},${t.y})=${E.ORI_CHARS[oris[i]]}`).join(' '));
    const res = E.simulate(lv, oris, phase);
    console.log('lit:', res.lit.join(','), 'won:', res.won);
  }
}
if (bad && !only) { console.log(`\n${bad} problem(s) found`); process.exitCode = 1; }
