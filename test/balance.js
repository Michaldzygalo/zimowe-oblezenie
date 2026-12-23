// Balans: skrypt gracza (kopalnia do poz. 4, potem jedno i to samo na jednej ścieżce) kontra bot.
// node test/balance.js [comba|jednostki|augmenty|czas] [liczba gier]
const G = require('../game.js'), what = process.argv[2] || 'comba', N = +process.argv[3] || 100;
const DIFF = { 'łatwy': 0.7, 'średni': 1, 'trudny': 1.35 };
function duel(seq, diff, len = 0) {
  const g = G.create(1, [0, 1], diff, len), p = g.players[0]; let k = 0, wait = 0;
  while (g.win < 0 && g.time < 2400) {
    G.step(g, 0.05);
    if (p.offer.length) G.command(g, 0, ['a', p.offer[Math.random() * 3 | 0]]);
    if ((wait -= 0.05) > 0) continue; wait = 0.4; // tempo zbliżone do człowieka
    if (p.mine < 4) G.command(g, 0, ['m']);
    else if (k || p.gold >= seq.reduce((a, t) => a + G.UNITS[t].cost, 0)) { if (G.command(g, 0, ['u', seq[k], 0])) k = (k + 1) % seq.length; }
  }
  return g.win === 0;
}
const row = (name, seq) => console.log(name.padEnd(14), Object.entries(DIFF).map(([d, v]) => { let w = 0; for (let i = 0; i < N; i++) w += duel(seq, v); return `${d} ${String(Math.round(100 * w / N)).padStart(3)}%`; }).join('  '));
if (what === 'comba') G.COMBO.forEach(c => row(c.name, c.seq));
if (what === 'jednostki') G.UNITS.forEach((u, t) => row(u.name, [t]));
const bots = len => { const g = G.create(1, [1, 1], 1, len); while (g.win < 0) G.step(g, 0.05); return g; };
if (what === 'augmenty') { const w = G.AUG.map(() => [0, 0]); for (let i = 0; i < N * 10; i++) { const g = bots(0); g.players.forEach(p => p.aug.forEach(a => { w[a][1]++; w[a][0] += g.win === p.side; })); } w.forEach(([a, b], i) => console.log(G.AUG[i][0].padEnd(16), Math.round(100 * a / b) + '%')); }
if (what === 'czas') for (const l of [0, 1]) { const t = Array.from({ length: N }, () => bots(l).time).sort((a, b) => a - b); console.log(l ? 'długa' : 'normalna', 'min/med/max', ...[t[0], t[N >> 1], t[N - 1]].map(x => (x / 60).toFixed(1))); }
if (what === 'poczatek') { // kiedy zamek pierwszy raz obrywa i ile traci do 2. minuty; oraz czy opłaca się atak bez kopalni
  const r = []; for (let i = 0; i < N; i++) { const g = G.create(1, [1, 1]); let hit = 0; while (g.win < 0 && g.time < 120) { G.step(g, 0.05); if (!hit && Math.min(...g.castle) < g.max[0]) hit = g.time; } r.push([hit || 120, 100 - 100 * Math.min(...g.castle) / g.max[0]]); }
  const med = k => r.map(x => x[k]).sort((a, b) => a - b)[N >> 1]; console.log('pierwszy cios w zamek (s)', med(0).toFixed(0), ' strata do 2 min', med(1).toFixed(0) + '%');
  for (const [n, s] of [['Miecznik', [0]], ['Rycerz', [3]], ['Falanga', [0, 2, 1]]]) for (const d of [1, 1.35]) { let w = 0; for (let i = 0; i < N; i++) { const g = G.create(1, [0, 1], d), p = g.players[0]; let k = 0, t = 0; while (g.win < 0) { G.step(g, 0.05); if (p.offer.length) G.command(g, 0, ['a', p.offer[0]]); if ((t -= 0.05) <= 0) { t = 0.4; if (G.command(g, 0, ['u', s[k], 0])) k = (k + 1) % s.length; } } w += g.win === 0; } console.log('szturm bez kopalni', n, d, Math.round(100 * w / N) + '%'); }
}
if (what === 'bohaterowie') { const w = G.HERO.map(() => [0, 0]); for (let i = 0; i < N * 6; i++) { const a = i % 4, b = (a + 1 + (i >> 2) % 3) % 4, g = G.create(1, [1, 1], 1, 0, [a, b]); while (g.win < 0) G.step(g, 0.05); w[a][1]++; w[b][1]++; w[g.win ? b : a][0]++; } console.log(w.map(([x, n], i) => `${G.HERO[i].name} ${Math.round(100 * x / n)}%`).join(', ')); }
const pct = (n, f) => { let w = 0; const t = []; for (let i = 0; i < n; i++) { const g = f(); while (g.win < 0) G.step(g, 0.05); w += g.win === 0; t.push(g.time / 60); } t.sort((a, b) => a - b); return `${Math.round(100 * w / n)}% wygranych, mediana ${t[n >> 1].toFixed(1)} min (${t[n * 0.1 | 0].toFixed(1)}–${t[n * 0.9 | 0].toFixed(1)})`; };
if (what === 'boss') for (const ages of [0, 1]) for (const d of [0.7, 1, 1.35]) for (const k of [1, 2, 4]) console.log(ages ? 'epoki  ' : 'zwykła ', 'trudność', d, 'graczy', k, pct(N, () => G.create(4, [1, 1, 1, 1, 1], d, 0, [], { ages, off: [0, 1, 2, 3].map(i => i >= k) })));
if (what === 'epoki') { const e = []; console.log('epoki 1 na 1', pct(N, () => { const g = G.create(1, [1, 1], 1, 0, [], { ages: 1 }); e.push(g); return g; })); for (let k = 1; k < 5; k++) console.log('  doszło do epoki', k + 1, Math.round(100 * e.filter(g => Math.max(...g.players.map(p => p.era)) >= k).length / N) + '%'); console.log('epoki 2 na 2', pct(N, () => G.create(2, [1, 1, 1, 1], 1, 0, [], { ages: 1 }))); }
