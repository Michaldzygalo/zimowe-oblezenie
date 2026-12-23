{
const $ = id => document.getElementById(id), G = Game, U = G.UNITS;
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
let tabId = (() => { let v; try { v = sessionStorage.getItem('ob-id'); } catch {} v ||= Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('ob-id', v); } catch {} return v; })();
let net = null, isHost = false, code = '', st = null, game = null, lane = 0, tab = 'u', seen = 0;
let view = new Map(), shots = [], fallen = [], demo = G.create(2, [1, 1, 1, 1]), demoEnd = 0, shake = 0, warned = 0;
const hashCode = () => /^#[a-z]{4}$/.test(location.hash) ? location.hash.slice(1) : '';

// ---------- powrót do przerwanej gry ----------
const last = () => { try { const l = JSON.parse(store('ob-last')); return l && l.v === 10 && Date.now() - l.at < 30 * 60000 ? l : null; } catch { return null; } };
const forget = () => store('ob-last', '');
let savedAt = 0;
function remember(now) { // gospodarz zapisuje całą bitwę, gość tylko kod i swój numer
  if (!st || (!now && Date.now() - savedAt < 2000)) return;
  if (st.ph === 2) { savedAt = 0; forget(); return; }
  savedAt = Date.now();
  const l = { v: 10, code, id: tabId, at: savedAt, solo: !net };
  if (isHost) l.host = { ph: H.ph, m: H.m, d: H.d, l: H.l, w: H.w, seats: H.seats, n: H.n, people: [...H.people.values()], game: game && { ...game, fx: [], players: game.players.map(p => ({ ...p, hist: [] })) } };
  store('ob-last', JSON.stringify(l));
}
async function goBack() {
  const l = last(); if (!l) throw Error('Ta gra już się skończyła.');
  tabId = l.id; try { sessionStorage.setItem('ob-id', tabId); } catch {}
  if (!l.host) return joinGame(l.code);
  const h = l.host, now = Date.now();
  code = l.code; lastN = 0; game = h.game; isHost = true;
  H = { ...newLobby(), ph: h.ph, m: h.m, d: h.d, l: h.l, w: h.w, seats: h.seats, n: h.n + 1000, slow: 0, people: new Map(h.people.map(p => [p.id, { ...p, at: now }])) };
  if (!l.solo) for (;;) { // serwer może jeszcze przez chwilę pamiętać poprzednie połączenie
    try { net = await Net.host(code, admit); break; } catch (e) {
      if (e.taken && Date.now() - now < 25000) { await new Promise(ok => setTimeout(ok, 1500)); continue; }
      isHost = false; H = game = null; throw e.taken ? Error('Ta gra jest już otwarta w innej karcie.') : e;
    }
  }
  runHost(); if (net) showInvite(); publish();
}

// ---------- gospodarz: poczekalnia i symulacja ----------
let H = null, loops = [];
const newLobby = () => ({ ph: 0, m: 1, d: 1, l: 0, w: 0, seats: [null, null, null, null], people: new Map() });
const active = () => H.m === 1 ? 2 : 4; // m: 1 albo 2 graczy na stronę, 4 = razem na bossa; w: 1 = Epoki
function admit(m) {
  if (!H || !m || typeof m.id !== 'string' || m.id.length > 12) return;
  let p = H.people.get(m.id);
  if (!p) {
    if (H.people.size >= 16) return;
    p = { id: m.id, q: 0 }; H.people.set(m.id, p);
    { // w trakcie bitwy nowy gracz przejmuje miejsce komputera
      let i = H.seats.findIndex((s, k) => !s && k < active());
      if (i < 0 && H.m === 1 && H.ph !== 1) { H.m = 2; i = H.seats.findIndex(s => !s); }
      if (i >= 0) { H.seats[i] = m.id; if (H.ph === 1 && [0, 1, 2, 3].includes(m.b)) game.players[i].hero = m.b; }
    }
  }
  if ([0, 1, 2, 3].includes(m.b)) p.b = m.b;
  p.n = String(m.n || 'Gracz').slice(0, 12);
  if (p.k !== m.k) { p.k = m.k; p.at = Date.now(); }
  if (m.bye) { const i = H.seats.indexOf(m.id); if (H.ph !== 1 && i >= 0) H.seats[i] = null; p.at = 0; if (H.ph !== 1) H.people.delete(m.id); return; }
  for (const e of Array.isArray(m.q) ? m.q : []) if (Array.isArray(e) && e[0] > p.q) { p.q = e[0]; order(m.id, e[1]); }
}
function order(id, c) {
  if (!Array.isArray(c)) return;
  const i = H.seats.indexOf(id);
  if (c[0] === 'sit') {
    if (H.ph === 1 || !Number.isInteger(c[1]) || c[1] < 0 || c[1] >= active() || H.seats[c[1]]) return;
    if (i >= 0) H.seats[i] = null; H.seats[c[1]] = id;
  } else if (c[0] === 'stand') { if (H.ph !== 1 && i >= 0) H.seats[i] = null; }
  else if (game && H.ph === 1 && i >= 0) G.command(game, i, c);
}
const away = id => id !== tabId && Date.now() - (H.people.get(id)?.at || 0) > 8000;
const halted = () => (document.hidden && H.ph === 1) || (!net && !$('menu').hidden); // gospodarz odszedł albo trening w menu
function publish() {
  const s = { v: 2, z: net && document.hidden && H.ph === 1 ? 1 : 0, ph: H.ph, d: H.d, l: H.l, w: H.w, m: H.m, n: ++H.n || (H.n = 1), sl: H.seats.slice(0, active()).map(id => id ? [id, H.people.get(id)?.n || 'Gracz', away(id) ? 1 : 0, H.people.get(id)?.b ?? -1] : 0) };
  if (game) s.g = G.snapshot(game);
  if (Net.inClaude && s.g && JSON.stringify(s).length > 3600) s.g.f = [];
  net?.send(s); receive(s); remember();
}
function begin() {
  game = G.create(H.m, H.seats.map(s => !s), H.d, H.l, H.seats.map(id => H.people.get(id)?.b), { ages: H.w, off: H.seats.map(s => !s) }); if (Net.inClaude) game.cap = 20; H.ph = 1; publish(); awake();
}
function runHost() {
  let last = performance.now(), acc = 0;
  loops = [setInterval(() => {
    const now = performance.now(); acc = Math.min(1.5, acc + (now - last) / 1000);
    if (now - last > 3000 || halted()) { acc = 0; for (const p of H.people.values()) p.at = Date.now(); } // po uśpieniu nikogo nie wyrzucaj
    last = now;
    if (H.ph !== 1) { acc = 0; return; }
    game.players.forEach((p, i) => { p.bot = !H.seats[i] || away(H.seats[i]); if (p.off && H.seats[i]) G.enter(game, i); });
    while (acc >= 0.05) { G.step(game, 0.05); acc -= 0.05; }
    if (game.win >= 0) H.ph = 2;
  }, 50), setInterval(() => {
    if (net?.info && H.ph === 0) { const i = net.info(); text('netT', `Serwer łączący: ${i[0] ? 'działa' : 'brak'}. Droga zapasowa: ${i[1] ? 'działa' : 'brak'}.`); }
    if (halted()) return;
    if (H.ph !== 1) for (const [id] of H.people) if (away(id)) { const i = H.seats.indexOf(id); if (i >= 0) H.seats[i] = null; H.people.delete(id); }
    if (H.ph === 1 || ++H.slow % 4 === 0) publish();
  }, 120)];
}
async function hostGame(online) {
  isHost = true; H = newLobby(); H.slow = 0; H.n = 0; game = null; lastN = 0;
  if (online) for (let n = 0; ; n++) {
    code = Array.from({ length: 4 }, () => 'abcdefghjkmnprstuwxyz'[Math.random() * 21 | 0]).join('');
    try { net = await Net.host(code, admit); break; } catch (e) { if (!e.taken || n > 4) { isHost = false; H = null; throw e; } }
  }
  admit({ id: tabId, n: nick(), k: 1, b: hero }); runHost();
  if (online) { showInvite(); } publish();
}

// ---------- gracz ----------
let hero = [0, 1, 2, 3].includes(+store('ob-hero')) ? +store('ob-hero') : 0;
let queue = [], seq = Date.now(), beat = 0;
const hello = extra => net?.send({ id: tabId, n: nick(), k: ++beat, b: hero, q: queue, ...extra });
function send(c) {
  if (isHost) { order(tabId, c); if (H.ph !== 1) publish(); return; }
  queue = [...queue.slice(-5), [++seq, c]]; hello();
}
async function joinGame(c) {
  const l = last(); if (l && l.code === c && !l.host) tabId = l.id; // ta sama osoba po ponownym zeskanowaniu
  code = c; isHost = false; queue = []; lastN = 0;
  const my = ++session; // po wyjściu spóźnione wiadomości są ignorowane
  net = await Net.join(c, s => { if (my !== session) return; if (s && s.v === 2) { if (s.x) { quit(); $('msg').textContent = 'Gospodarz wyszedł z gry. Jeśli wróci, stuknij „Wróć do gry”.'; return; } seen = Date.now(); receive(s); lost(); remember(); } }, m => { if (my !== session) return; if (!st) $('msg').textContent = m; else say(m); });
  loops = [setInterval(hello, 1500), setInterval(() => { lost(); if (st && Date.now() - Math.max(seen, poked) > 10000) { poked = Date.now(); net?.poke?.(); } }, 1000)];
  const route = () => { const i = net?.info?.(); return i ? ` Serwer łączący: ${i[0] ? 'działa' : 'brak'}. Droga zapasowa: ${i[1] ? 'działa' : 'brak'}.` : ''; };
  setTimeout(() => { if (my === session && !st) $('msg').textContent = 'Szukam gry ' + code.toUpperCase() + '… Gospodarz musi mieć na ekranie stronę z kodem. Jeśli wyszedł, niech stworzy nową grę i wyśle nowy link.' + route(); }, 12000);
  setTimeout(hello, 300); setTimeout(hello, 900);
}
let poked = 0, session = 0;
function lost() {
  const quiet = !!st && !isHost && Date.now() - seen > 3500, away = !!st && !isHost && !!st.z;
  show('pause', quiet || away);
  if (away || quiet) text('pauseT', away ? 'Gospodarz wyszedł z gry. Bitwa stoi i ruszy, gdy wróci.' : 'Brak kontaktu z telefonem gospodarza. Bitwa ruszy, gdy połączenie wróci.');
}
function quit() {
  if (st?.ph === 1) remember(true); else forget();
  if (isHost) net?.send({ v: 2, x: 1 }); else hello({ bye: 1 });
  show('menu', false); show('pause', false);
  session++; loops.forEach(clearInterval); loops = []; const n = net; setTimeout(() => n?.close(), 300);
  net = H = game = st = null; isHost = false; view.clear(); busy(false); $('msg').textContent = ''; try { history.replaceState(null, '', location.pathname + location.search); } catch {} screens(); invited();
}

// ---------- stan -> ekran ----------
const mySlot = () => st ? st.sl.findIndex(s => s && s[0] === tabId) : -1;
const mySide = () => mySlot() < 0 ? 0 : G.sideOf(st.m, mySlot());
const flip = () => mySide() === 1;
const eraOf = (g, s) => Math.max(...g.P.filter((p, i) => G.sideOf(g.m, i) === s && !p[17]).map(p => p[16])); // wygląd zamku: najwyższa epoka strony
const who = i => st.sl[i]?.[1] || (st.m === 4 ? 'Boss' : 'Komputer');
let lastPh = -1, lastN = 0;
function receive(s) {
  if (st && s.n <= lastN) return; lastN = s.n;
  const old = st; st = s; if (s.ph !== 1) show('menu', false);
  if (s.ph === 1 && old?.ph !== 1) { view.clear(); shots = []; fallen = []; warned = 0; lane = 0; combos = 0; setTab('u'); awake(); combos = s.g?.P[mySlot()]?.[13][1] || 0; news = s.g?.nw[2] || 0; casts = s.g?.sp[1] || 0; waves = s.g?.wv || 0; eras = null; tipAt = 0; say(mySlot() < 0 ? 'Oglądasz bitwę' : 'Dotknij ścieżki, żeby wybrać kierunek ataku', 5000); }
  if (s.g && s.ph > 0) absorb(s.g);
  if (s.ph !== lastPh) { lastPh = s.ph; if (s.ph === 2) beep(mySide() === s.g.win ? [523, 659, 784] : [330, 262, 196], 0.22); }
  screens();
}
function absorb(g) {
  const ids = new Set();
  for (let i = 0; i < g.u.length; i += 9) {
    const [id, t, own, ln, y, off, hp, lv, atk] = g.u.slice(i, i + 9); ids.add(id);
    const era = t / 6 | 0, v = view.get(id) || { y, seed: id * 0.7 }; if (v.hp > hp) v.hit = 1; if ((atk & 1) && !v.atk) v.swing = 1; view.set(id, Object.assign(v, { t: t % 6, era, side: G.sideOf(g.m, own), own, lane: ln, ty: y, off, hp, lv, atk: atk & 1, star: atk & 2, big: atk & 8, ice: atk & 16, rage: atk & 32, slow: atk & 4, mv: Math.abs(y - v.y) > 0.1 }));
  }
  for (const [id, v] of view) if (!ids.has(id)) { if (v.px !== undefined && fallen.length < 45) fallen.push({ ...v, t0: 0 }); view.delete(id); }
  for (const f of g.f) { shots.push({ f, t: 0 }); if (f[0] === 5 && f[4] === (flip() ? 1 : 0)) shake = 1; if (f[0] === 7 && f[4] && g.m === 4 && st?.ph === 1) { shake = 1; say('Boss wpadł w szał! Kontratak!', 3500); beep([220, 185, 156], 0.14); } }
  if (shots.length > 90) shots = shots.slice(-90);
}
const show = (id, on) => { $(id).hidden = !on; };
const text = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
function screens() {
  const ph = st ? st.ph : -1, me = mySlot();
  show('home', !st); show('lobby', ph === 0); show('end', ph === 2); show('hud', ph > 0); show('panel', ph === 1 && me >= 0); show('spell', ph === 1 && me >= 0); show('offer', ph === 1 && st.g.h > 0);
  if (ph === 0) lobby(); else sig = '';
  if (ph > 0) hud();
  if (ph === 2) {
    const g = st.g; text('res', me < 0 && st.m !== 4 ? (g.win ? 'Czerwoni wygrali' : 'Niebiescy wygrali') : mySide() === g.win ? (st.m === 4 ? 'Boss pokonany!' : 'Zwycięstwo!') : 'Zamek padł');
    text('stats', me < 0 ? '' : `Wysłane jednostki: ${g.P[me][9]}. Pokonani wrogowie: ${g.P[me][10]}. Comba: ${g.P[me][13][1]}.` + (st.m === 4 ? ` Odparte fale: ${Math.max(0, g.wv - 1)}.` : '')); show('again', isHost); show('wait', !isHost); show('toLobby', isHost);
  }
}
let sig = '';
function lobby() {
  const s = JSON.stringify([st.sl, st.m, st.d, st.l, st.w, hero]); const coop = st.m === 4; if (s === sig) return; sig = s;
  show('invite', !!net); show('soloT', !net); show('mode', isHost); show('world', isHost); show('len', isHost && !st.w); show('about', !!st.w || coop); show('boss', coop);
  text('about', [coop && `Wszyscy razem przeciw jednemu bossowi. Co 50 sekund wysyła falę, a co 20% życia zamku kontratakuje. Im was więcej, tym jest silniejszy.`, st.w && 'Epoki: od jaskiniowców po czołgi. Zbieraj złoto na kolejną epokę, rozbudowuj zamek i nie daj się w tym czasie rozbić. Ok. 8 minut.'].filter(Boolean).join(' '));
  document.querySelectorAll('#world button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.w === st.w)); document.querySelectorAll('#diff button').forEach((b, i) => { b.textContent = (coop ? ['Trudny', 'Brutalny', 'Koszmar'] : ['Bot łatwy', 'Średni', 'Trudny'])[i]; });
 
  document.querySelectorAll('#len button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.l === st.l)); show('diff', isHost && (coop || st.sl.some(x => !x))); show('start', isHost);
  document.querySelectorAll('#mode button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === st.m));
  document.querySelectorAll('#diff button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.d === st.d));
  $('slots').replaceChildren(...st.sl.map((p, i) => {
    const b = document.createElement('button'), sm = document.createElement('small');
    b.className = 's' + G.sideOf(st.m, i) + (p ? '' : ' empty') + (p && p[0] === tabId ? ' me' : ''); b.textContent = p ? p[1] : coop ? 'Wolne miejsce' : 'Komputer';
    sm.textContent = p ? (p[0] === tabId ? 'to ty' : G.sideOf(st.m, i) ? 'czerwoni' : 'niebiescy') + (G.HERO[p[3]] ? ', ' + G.HERO[p[3]].name.toLowerCase() : '') : 'dotknij, żeby usiąść'; b.append(sm); b.onclick = () => { if (!p) send(['sit', i]); }; return b;
  }));
  heroCards.forEach((b, i) => b.setAttribute('aria-pressed', i === hero)); text('heroT', G.HERO[hero].spell + ': ' + G.HERO[hero].tip);
  text('hint', !net ? (coop ? 'Walczysz sam na sam z bossem.' : 'Puste miejsca zajmie komputer.') : isHost ? 'Zostaw tę stronę na ekranie, bo ten telefon prowadzi grę. ' + (coop ? 'Można dołączyć też w trakcie bitwy, boss wtedy urośnie.' : 'Puste miejsca zajmie komputer, ale kto dołączy później, przejmie je w trakcie bitwy.') : 'Czekamy, aż gospodarz zacznie.');
}
function showInvite() {
  const link = Net.url(code), q = qrcode(0, 'M'); q.addData(link); q.make();
  $('qr').innerHTML = q.createSvgTag({ scalable: true, margin: 0 }); text('code', code); text('url', link); show('url', false); $('copy').textContent = navigator.share && !Net.inClaude ? 'Wyślij link' : 'Kopiuj link';
}
function hud() {
  const g = st.g, me = mySlot(), t = g.T;
  [0, 1].forEach(s => { const b = $('b' + s); b.firstChild.style.transform = `scaleX(${g.c[s] / g.cm[s]})`; b.lastChild.textContent = g.c[s]; });
  text('clock', `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`);
  if (st.ph === 1 && t >= G.LEN[g.len].sudden && warned < 1) { warned = 1; say('Końcówka: ciosy w zamek liczą się podwójnie!', 4000); }
  if (st.ph === 1 && t >= G.LEN[g.len].burn && warned < 2) { warned = 2; say('Zamki płoną!', 4000); }
  if (st.ph !== 1) return;
  if (g.nw[2] !== news) { news = g.nw[2]; if (news) { sayWait = Date.now() + 5000; $('say').className = 'jack'; say(`SUPER AUGMENT! ${who(g.nw[0])}: ${G.augment(g.nw[1], g.ag)[0]}`, 5000, true); sparks = 1; if (g.nw[0] !== me) beep([784, 659, 523], 0.15); } }
  if (g.sp[1] !== casts) { casts = g.sp[1]; const [w] = g.sp; if (casts) { say(`${who(w)}: ${G.HERO[g.P[w][14]].spell}`, 1800); beep(G.sideOf(st.m, w) === mySide() ? [392, 587] : [587, 392], 0.09); } }
  if (g.r && !rush) { say('Gorączka złota! Dochód ×2 dla wszystkich', 4000); beep([659, 784, 988], 0.09); } rush = g.r; $('gold').classList.toggle('rush', g.r > 0);
  if (g.wv !== waves) { waves = g.wv; if (waves) { say(`Fala ${waves}!`, 2500); beep([196, 196, 262], 0.13); } }
  const now = g.P.map(p => p[16]); if (g.ag && eras) now.forEach((e, i) => { if (e > eras[i] && !g.P[i][17]) { say(i === me ? `Nowa epoka: ${G.ERA[e].name}!` : `${who(i)}: ${G.ERA[e].name}`, 3000); beep(i === me ? [523, 659, 784, 1047] : [392, 494], 0.11); } }); eras = now;
  const picking = me >= 0 && g.P[me][11].length > 0; $('panel').classList.toggle('hold', g.h > 0);
  text('pickT', picking ? `Wybierz augment (${g.h} s)` : `Pozostali wybierają augmenty (${g.h} s)`); show('picks', picking); show('reroll', picking);
  if (me < 0) return;
  const [gold, mine, ...r] = g.P[me], [offer, aug, cb, hr, wait, era] = r.slice(9), kinds = U.map((_, t) => G.kind(g.ag, era, t)), full = r[6] >= g.cap;
  text2($('gold').firstChild, gold); text2($('gold').lastChild, `+${String((G.income(mine) + (g.ag ? 3 * era : 0)) * (g.r ? 2 : 1) + (aug.includes(0) ? 3 : 0) + (aug.includes(15) ? 4 : 0)).replace('.', ',')}/s${g.r ? ` ×2 (${g.r} s)` : ''}${r[6] >= g.cap * 0.7 ? `, wojsko ${r[6]}/${g.cap}` : ''}`);
  if (cb[1] > combos) { combos = cb[1]; const c = G.COMBO[cb[0]]; say(`Combo: ${c.name}! ${c.tip}`); beep([440, 554, 659], 0.09); }
  const os = offer.join(); if (os !== offered) {
    offered = os; if (offer.some(a => a >= G.SUPER)) { beep([523, 659, 784, 1047, 1319, 1568, 2093], 0.13); try { navigator.vibrate?.([80, 60, 80, 60, 300]); } catch {} } else if (offer.some(a => a >= G.LEGEND)) beep([523, 659, 784, 1047], 0.1);
    $('picks').replaceChildren(...offer.map(a => { const b = make('button'); if (a >= G.LEGEND) { const top = a >= G.SUPER; b.className = top ? 'leg sup' : 'leg'; b.append(make('i', top ? 'SUPER!' : 'Legendarny!')); }
      const [an, at] = G.augment(a, g.ag); b.append(make('b', an), make('span', at)); b.onclick = () => { send(['a', a]); beep([600, 800], 0.08); show('offer', false); }; return b; }));
  }
  text('reroll', `Losuj inne za ${G.REROLL} złota`); $('reroll').disabled = gold < G.REROLL;
  const as = [g.ag, era, ...aug].join(); if (as !== owned) { owned = as; comboList(aug, kinds, g.ag); cards.forEach((c, t) => { text2(c.name, kinds[t].name); c.name.style.fontSize = kinds[t].name.length > 9 ? '12.5px' : ''; text2(c.cost, kinds[t].cost); text2(c.tip, kinds[t].short); c.b.title = kinds[t].tip; text2(ups[t].label, kinds[t].name + ' '); }); painted = ''; }
  show('era', !!g.ag && era < 4); if (g.ag && era < 4) { const cost = G.eraCost(era); text('eraT', `Nowa epoka: ${G.ERA[era + 1].name}`); text('eraC', cost); $('era').disabled = gold < cost || g.h > 0; $('era').style.setProperty('--p', Math.min(100, 100 * gold / cost) + '%'); }
  cards.forEach((c, t) => { c.b.disabled = gold < kinds[t].cost || full; text2(c.lv, r[t] > 1 ? 'p. ' + r[t] : ''); });
  ups.forEach(u => { const [cost, now, off] = u.info(mine, r, g, mySide()); u.b.disabled = off || cost === null || gold < cost; text2(u.cost, cost === null ? 'maks.' : cost); text2(u.now, now); if (u.title) text2(u.label, u.title(g, mySide()) + ' '); });
  if (spellHero !== hr) { spellHero = hr; portrait($('spellC'), hr); $('spell').setAttribute('aria-label', G.HERO[hr].spell); }
  $('spell').disabled = wait > 0 || g.h > 0; $('spell').style.setProperty('--p', 100 - 100 * wait / G.CHARGE + '%'); text('spellT', wait ? wait + ' s' : 'Gotowe');
  if (!g.h) tips(g, me, mine, gold, cb, wait);
}
// Podpowiedzi: każda raz na telefon, w chwili, gdy się przydaje.
let tipAt = 0; const known = new Set((store('ob-tips') || '').split(','));
function tips(g, me, mine, gold, cb, wait) {
  if (g.T < tipAt + 7) return;
  const enemy = t => { for (const v of view.values()) if (v.t === t && v.side !== mySide()) return v; };
  const go = (t, a) => { const v = enemy(t); return v && (g.ag ? `${G.ERA[v.era].units[t]}! Zatrzyma: ${G.ERA[g.P[me][16]].units[a]}` : 0); };
  const tip = [
    ['kopalnia', g.T > 7 && mine === 1 && gold >= G.mineCost(1), 'Zakładka Ulepsz: kopalnia daje więcej złota'],
    ['bohater', wait === 0 && g.P[me][8] > 1, 'Bohater gotowy! Wybierz ścieżkę i dotknij go w rogu pola'],
    ['epoka', g.ag && g.T > 25 && !g.P[me][16], 'Zbieraj na nową epokę: mocniejsze wojsko, większy dochód i dalsza kopalnia'],
    ['smok', enemy(5), go(5, 1) || 'Leci smok! Wyślij łuczników'], ['rycerz', enemy(3), go(3, 2) || 'Idzie rycerz! Zatrzyma go pikinier'], ['katapulta', enemy(4), go(4, 3) || 'Katapulta! Dogoni ją rycerz'],
    ['combo', g.T > 35 && !cb[1], 'Combo: trzy razy pierwsza jednostka na jedną ścieżkę'],
  ].find(([k, on]) => on && !known.has(k));
  if (tip) { tipAt = g.T; known.add(tip[0]); store('ob-tips', [...known].join()); say(tip[2], 5500); }
}
function spend(cost) { // pokaż wydane złoto od razu, zanim wróci stan od gospodarza
  const p = st?.g?.P[mySlot()]; if (!p || p[0] < cost) return false; p[0] -= cost; hud(); return true;
}
let waves = 0, eras = null, casts = 0, spellHero = -1;
function portrait(cv, i) { const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); const s = cv.width / 44; c.setTransform(s, 0, 0, s, cv.width / 2 - 2 * s, cv.height - 3 * s); Draw.heroSprite(c, i); }
const heroCards = G.HERO.map((h, i) => {
  const b = document.createElement('button'), cv = document.createElement('canvas'), n = document.createElement('span'); cv.width = 120; cv.height = 120; n.textContent = h.name; b.append(cv, n); portrait(cv, i);
  b.onclick = () => { hero = i; store('ob-hero', i); if (isHost) { admit({ id: tabId, n: nick(), k: Date.now(), b: i }); publish(); } else hello(); lobby(); }; $('heroes').append(b); return b;
});
let rush = 0, news = 0, sayWait = 0, sparks = 0;
let combos = 0, offered = '', owned = null;
function comboList(aug, kinds = U, ages = 0) {
  const row = (a, b) => { const d = make('div'); d.append(make('b', a), make('span', b)); return d; };
  $('combos').replaceChildren(...aug.map(a => row(...G.augment(a, ages))), ...G.COMBO.map(c => row(c.name, c.seq.map(t => kinds[t].name).join(' → ') + ': ' + c.tip)));
}
const text2 = (e, v) => { v = String(v); if (e.textContent !== v) e.textContent = v; };

// ---------- karty ----------
const make = (tag, txt) => Object.assign(document.createElement(tag), { textContent: txt || '' });
const cards = U.map((d, t) => {
  const b = make('button'), cv = make('canvas'), box = make('span'), name = make('span', d.name), cost = make('em', d.cost), lv = make('u'), tip = make('small', d.short);
  b.className = 'card'; cv.width = 126; cv.height = 138; box.append(name, cost); b.append(cv, box, tip, lv); b.title = d.tip;
  b.onclick = () => { const g = st?.g, p = g?.P[mySlot()]; if (!p || !spend(G.kind(g.ag, p[16], t).cost)) return; send(['u', t, lane]); beep([300 + t * 40], 0.05); }; $('send').append(b); return { b, cv, lv, name, cost, tip };
});
function paintCards(side, e = 2) { cards.forEach(({ cv }, t) => { const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 126, 138); const s = t > 2 ? 2.7 : 3.9; c.setTransform(s, 0, 0, s, t === 5 ? 60 : t > 1 ? 52 : 60, 126); Draw.sprite(c, t, side, 0.2, 0, false, false, 0, 0.42, 0, e); }); }
const ups = [
  ...U.map((d, t) => ({ name: d.name, cmd: () => ['l', t], info: (m, r, g) => [r[t] < G.MAXLV ? G.upCost(t, r[t], G.kind(g.ag, r[14], t).cost) : null, r[t] < G.MAXLV ? `poz. ${r[t]}, +30% życia i obrażeń` : `poz. ${r[t]}, najwyższy`] })),
  { name: 'Kopalnia', cmd: () => ['m'], info: (m, r, g) => { const cap = G.mineCap({ ages: g.ag, era: r[14] }); return [m < G.MAXMINE ? G.mineCost(m) : null, m >= cap && m < G.MAXMINE ? 'czeka na epokę' : `poz. ${m}, +2,5/s`, m >= cap]; } },
  { name: 'Wieża', cmd: () => ['t', lane], info: (m, r, g, s) => { const lv = g.w[s * 2 + lane][0]; return [lv < G.MAXTOWER ? G.towerCost(lv) : null, lv ? `poz. ${lv}, ta ścieżka` : 'na tej ścieżce']; } },
  { name: 'Naprawa', title: (g, s) => g.ag && g.z[s] < G.MAXZ ? 'Zamek' : 'Naprawa', cmd: () => { const g = st.g; return [g.ag && g.z[mySide()] < G.MAXZ ? 'z' : 'r']; }, info: (m, r, g, s) => g.ag && g.z[s] < G.MAXZ ? [G.castleCost(g.z[s]), `poz. ${g.z[s] + 1}, +25% życia`] : [G.REPAIR, g.c[s] < g.cm[s] ? `+${g.m === 4 ? 7 : 10}% zamku` : 'zamek cały', g.c[s] >= g.cm[s]] },
].map(u => { const b = make('button'), box = make('span'), label = make('span', u.name + ' '), cost = make('em'), now = make('small'); cost.style.display = 'inline'; b.className = 'card'; box.append(label, cost, now); b.append(box); b.onclick = () => { send(u.cmd()); beep([520, 700], 0.06); }; $('up').append(b); return { ...u, b, label, cost, now }; });
$('era').onclick = () => { const p = st?.g?.P[mySlot()]; if (p && p[16] < 4 && spend(G.eraCost(p[16]))) send(['e']); };
function setTab(t) { tab = t; show('send', t === 'u'); show('up', t === 'l'); show('combos', t === 'c'); $('tabC').setAttribute('aria-pressed', t === 'c'); $('tabU').setAttribute('aria-pressed', t === 'u'); $('tabL').setAttribute('aria-pressed', t === 'l'); }
$('spell').onclick = () => { const p = st?.g?.P[mySlot()]; if (!p || p[15] > 0) return; p[15] = G.CHARGE; send(['h', lane]); hud(); };
$('tabU').onclick = () => setTab('u'); $('tabL').onclick = () => setTab('l'); $('tabC').onclick = () => setTab('c'); $('reroll').onclick = () => send(['x']);

// ---------- pole bitwy ----------
const cv = $('cv'), cx = cv.getContext('2d'); let W = 0, HH = 0, D = 1, bg = null, bgKey = '';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const mirror = y => flip() ? y : G.L - y; // 0 = dół ekranu
const sy = y => HH - 22 - mirror(y) / G.L * (HH - 22 - Math.min(96, HH * 0.2));
const lx = (l, y) => { const a = Math.sin(Math.PI * Math.min(1, Math.max(0, y / G.L))), s = (l ? 1 : -1) * (flip() ? -1 : 1); return W / 2 + s * W * (0.1 + 0.17 * Math.sqrt(a)); };
const pond = () => [W / 2, HH * 0.5, W * 0.13, HH * 0.085];
function background() { // rysowane raz, więc może być bogate
  bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const c = bg.getContext('2d'); c.scale(D, D);
  let g = c.createLinearGradient(0, 0, W * 0.6, HH); g.addColorStop(0, '#fff6e2'); g.addColorStop(0.5, '#eee8e0'); g.addColorStop(1, '#e6e4e3'); c.fillStyle = g; c.fillRect(0, 0, W, HH);
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) { const x = rnd() * W, y = rnd() * HH, q = 30 + rnd() * 70; Draw.glow(c, x + 8, y + 9, q, '150,160,190', 0.3); Draw.glow(c, x, y, q * 0.95, '255,252,244', 0.85); } // zaspy
  const [px, py, pw, ph] = pond(); // zamarznięty staw
  Draw.el(c, '#ffffff', px, py + 1, pw + 7, ph + 6); Draw.el(c, '#8fa9c4', px, py, pw + 2, ph + 2);
  g = c.createLinearGradient(px - pw, py - ph, px + pw, py + ph); g.addColorStop(0, '#d8f0fa'); g.addColorStop(0.5, '#a9d3ea'); g.addColorStop(1, '#7fb2d3'); Draw.el(c, g, px, py + 1.5, pw, ph);
  c.save(); c.beginPath(); c.ellipse(px, py + 1.5, pw, ph, 0, 0, 7); c.clip(); c.globalAlpha = 0.6; for (const k of [-0.7, -0.35, 0.3]) Draw.ln(c, '#fff', 5, px + k * pw - 12, py + ph, px + k * pw + 22, py - ph); c.globalAlpha = 0.8; Draw.ln(c, '#eefaff', 1.2, px - pw * 0.5, py + ph * 0.2, px - pw * 0.1, py - ph * 0.1, px + pw * 0.15, py + ph * 0.35, px + pw * 0.6, py + ph * 0.1); Draw.ln(c, '#eefaff', 1, px - pw * 0.1, py - ph * 0.1, px + pw * 0.05, py - ph * 0.7); c.restore();
  const road = (col, w, dx = 0, dy = 0, off = 0) => { for (const l of [0, 1]) { c.strokeStyle = col; c.lineWidth = W * w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); for (let y = 0; y <= G.L; y += 3) c.lineTo(lx(l, y) + dx + off * W, sy(y) + dy); c.stroke(); } };
  road('#7d86a038', 0.185, 3, 4); road('#fffdf6', 0.172, -1, -1); road('#8d7a60', 0.146); road('#b39c7c', 0.138, 0, 2); road('#c3ad8c', 0.1, -1, 2);
  for (const o of [-0.028, 0.028]) road('#9c866955', 0.012, 0, 2, o); // koleiny
  for (let i = 0; i < 260; i++) { const l = i & 1, y = rnd() * G.L, x = lx(l, y) + (rnd() - 0.5) * W * 0.125, Y = sy(y), q = 1 + rnd() * 2.6; if (i % 4 === 0) { Draw.el(c, '#6f5f4a66', x + 0.8, Y + 1, q, q * 0.6); Draw.el(c, '#d8c8ae', x, Y, q, q * 0.6); } else Draw.el(c, i % 3 ? '#8d776044' : '#fffaf077', x, Y, q * 2, q * 0.55); }
  for (let i = 0; i < 9; i++) { const l = i & 1, y = 18 + i * 14.5, x = lx(l, y) + (i % 4 < 2 ? 1 : -1) * W * 0.088, Y = sy(y), q = 3 + rnd() * 4; Draw.glow(c, x + 3, Y + 2, q * 2.2, '57,69,104', 0.45); Draw.el(c, '#7c7f8c', x, Y, q * 1.3, q); Draw.el(c, '#a9abb5', x - q * 0.25, Y - q * 0.25, q, q * 0.65); Draw.el(c, '#fffdf7', x - q * 0.2, Y - q * 0.65, q * 0.85, q * 0.35); }
  const trees = []; for (let i = 0; i < 260 && trees.length < 28; i++) {
    const x = rnd() * W, y = 60 + rnd() * (HH - 90), wy = G.L * (1 - (HH - 22 - y) / (HH - 110));
    if ([0, 1].every(l => Math.abs(x - lx(l, wy)) > W * 0.12) && (Math.abs(x - W / 2) > 95 || (y > 135 && y < HH - 85)) && ((x - px) / (pw + 14)) ** 2 + ((y - py - 8) / (ph + 20)) ** 2 > 1) trees.push([x, y, 0.75 + rnd() * 0.55]);
  }
  trees.sort((a, b) => a[1] - b[1]).forEach(t => Draw.pine(c, ...t));
  g = c.createRadialGradient(W / 2, HH * 0.45, Math.min(W, HH) * 0.35, W / 2, HH * 0.5, Math.max(W, HH) * 0.75); g.addColorStop(0, 'rgba(30,40,80,0)'); g.addColorStop(1, 'rgba(30,40,80,.17)'); c.fillStyle = g; c.fillRect(0, 0, W, HH);
}
// Jakość sama spada, gdy telefon nie nadąża, i nie wraca w tej samej sesji.
let quality = 2, slow = 0, seenFrames = 0;
function measure(dt) {
  if (document.hidden) return; seenFrames++; slow += (Math.min(dt, 0.1) - slow) * 0.06;
  if (seenFrames > 50 && slow > 0.027 && quality > 0) { quality--; seenFrames = 0; slow = 0; bgKey = ''; }
}
const UNITS_MELEE = [1, 0, 1, 1, 0, 0], melee = v => v.era < 4 && UNITS_MELEE[v.t], rank = lv => lv >= 5 ? 2 : lv >= 3 ? 1 : 0;
// Szyk: jednostki tej samej strony stoją w trzech kolumnach, jedna za drugą, zamiast w jednym punkcie. Tylko obraz, walka liczy się po staremu.
function formation(dt) {
  for (const l of [0, 1]) for (const s of [0, 1]) {
    const row = [...view.values()].filter(v => v.lane === l && v.side === s).sort((a, b) => s ? b.y - a.y || a.seed - b.seed : a.y - b.y || a.seed - b.seed), cols = [null, null, null];
    for (const v of row) {
      const adv = s ? v.y : G.L - v.y, gap = v.big ? 20 : v.t > 2 ? 11 : 8;
      if (v.col === undefined) v.col = Math.round(v.seed / 0.7) % 3;
      const room = k => cols[k] === null ? 999 : cols[k] - adv;
      if (room(v.col) < gap) { const best = [1, 0, 2].sort((a, b) => room(b) - room(a))[0]; if (room(best) > room(v.col) + 2) v.col = best; }
      const pos = cols[v.col] === null ? adv : Math.max(adv - 26, Math.min(adv, cols[v.col] - gap)); cols[v.col] = pos;
      const y = s ? pos : G.L - pos, x = (v.col - 1) * 7.2 + v.off * 0.15, k = Math.min(1, dt * 6);
      if (v.px === undefined) { v.vy = y; v.vx = x; } else { v.vy += (y - v.vy) * k; v.vx += (x - v.vx) * k; }
      v.px = lx(l, v.vy) + v.vx * W / 135; v.py = sy(v.vy) + (v.col === 1 ? 3 : 0);
    }
  }
}
// Licznik sił w rogach pola: liczba jednostek każdej strony, a pasek pokazuje, kto jest mocniejszy (koszt, poziom i życie).
const share = [0.5, 0.5];
function forces(c, g) {
  for (const l of [0, 1]) {
    const n = [0, 0], p = [0, 0]; for (const v of view.values()) if (v.lane === l) { n[v.side]++; p[v.side] += U[v.t].cost * (g.ag ? 1.69 ** v.era : 1) * (1 + 0.3 * (v.lv - 1)) * v.hp / 100 * (v.big ? 6 : 1); }
    const all = p[0] + p[1]; share[l] += ((all ? p[0] / all : 0.5) - share[l]) * 0.12; if (!n[0] && !n[1]) continue;
    const right = (l === 1) !== flip(), w = 96, x = right ? W - w - 8 : 8, y = 8, h = 25, m = x + 3 + (w - 6) * Math.min(0.78, Math.max(0.22, share[l]));
    c.fillStyle = '#12332d'; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, 8) : c.rect(x, y, w, h); c.fill();
    c.fillStyle = '#3f83e6'; c.fillRect(x + 3, y + 3, m - x - 3, h - 6); c.fillStyle = '#e2492f'; c.fillRect(m, y + 3, x + w - 3 - m, h - 6); c.fillStyle = '#ffffff30'; c.fillRect(x + 3, y + 3, w - 6, 6); c.fillStyle = '#fff8ea'; c.fillRect(m - 1, y + 1, 2, h - 2);
    c.font = '800 16px "Alegreya Sans",sans-serif'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(n[0], x + 8, y + h / 2 + 1); c.textAlign = 'right'; c.fillText(n[1], x + w - 8, y + h / 2 + 1);
  }
}
const flakes = Array.from({ length: 45 }, () => [Math.random(), Math.random(), 1 + Math.random() * 1.8]);
let prev = performance.now(), painted = '', demoT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - prev) / 1000), t = now / 1000; prev = now;
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  const live = st && st.ph > 0;
  if (!st) { G.step(demo, dt); if (demo.win >= 0 && (demoEnd += dt) > 2) { demo = G.create(2, [1, 1, 1, 1]); demoEnd = 0; } if ((demoT += dt) > 0.12) { demoT = 0; demoSnap = G.snapshot(demo); absorb(demoSnap); } }
  const g = live ? st.g : st ? null : demoSnap;
  const key = [w, h, flip()].join(); if (key !== bgKey) { bgKey = key; W = w; HH = h; D = Math.min([1, 1.6, 2.5][quality], devicePixelRatio || 1); Draw.setRes(D * Math.min(1.35, w / 390)); cv.width = w * D; cv.height = h * D; background(); }
  const side = flip() ? 1 : 0, myEra = live && g.P[mySlot()] ? g.P[mySlot()][16] : 2, look = side + '-' + myEra; if (painted !== look) { painted = look; paintCards(side, myEra); }
  if (!st || st.ph !== 1 || g?.h > 0) Draw.warm(5, st?.w ? (live ? Math.min(4, myEra + 1) : 0) : 2); else if (g?.ag) Draw.warm(1, Math.min(4, myEra + 1));
  if (!g) return;
  if (st?.ph === 1 && !g.h) measure(dt);
  const c = cx, S = Math.min(1.35, W / 390) * (HH < 330 ? 0.8 : 1); shake = Math.max(0, shake - dt * 4);
  c.setTransform(D, 0, 0, D, calm ? 0 : Math.sin(t * 70) * shake * 4, 0); c.drawImage(bg, 0, 0, W, HH);
  if (st?.ph === 1 && mySlot() >= 0) for (let k = 0; k < 4; k++) { // strzałki wybranej ścieżki
    const y0 = 46 + ((k * 14 + (calm ? 0 : t * 16)) % 56), y = flip() ? y0 : G.L - y0, X = lx(lane, y), Y = sy(y); c.globalAlpha = 0.9 - (y0 - 46) / 75; Draw.ln(c, '#ffb700', 6, X - 11, Y + 6, X, Y - 5, X + 11, Y + 6); c.globalAlpha = 1;
  }
  const cs = S * Math.min(1, HH / 400), far = flip() ? 0 : 1;
  const things = [[sy(G.baseY(far)) + 6, () => Draw.castle(c, W / 2, sy(G.baseY(far)) + 6, far, g.c[far] / g.cm[far], t, cs, eraOf(g, far), g.z[far])], [HH + 1, () => Draw.castle(c, W / 2, HH - 5, 1 - far, g.c[1 - far] / g.cm[1 - far], t, cs, eraOf(g, 1 - far), g.z[1 - far])]];
  g.P.forEach((p, i) => { if (p[17]) return; const s = G.sideOf(g.m, i), mates = g.P.map((q, j) => j).filter(j => G.sideOf(g.m, j) === s && !g.P[j][17]), k = mates.indexOf(i), hx = mates.length === 1 ? -30 : -36 + 72 * k / (mates.length - 1), big = g.m === 4 && s ? 1.35 : 0.85, up = s === far, Y = up ? sy(G.baseY(far)) + 6 : HH - 5; things.push([Y + 0.5, () => { c.save(); c.translate(W / 2 + hx * cs, Y - 27 * cs); c.scale(cs * big, cs * big); Draw.heroSprite(c, p[14]); c.restore(); }]); });
  g.w.forEach(([lv, hp], i) => { const s = i >> 1, y = G.towerY(s), X = lx(i & 1, y) + (lx(i & 1, y) > W / 2 ? 1 : -1) * W * 0.09, Y = sy(y); things.push([Y, () => Draw.tower(c, X, Y, s, lv, hp, t, S, eraOf(g, s))]); });
  for (const v of view.values()) v.y += (v.ty - v.y) * Math.min(1, dt * 7);
  formation(dt);
  fallen = fallen.filter(v => (v.t0 += dt) < 1.3);
  for (const v of fallen) things.push([v.py - 6, () => { // przewraca się i znika
    const q = Math.min(1, v.t0 * 3.2), z = S * (1 + v.lv * 0.05) * (v.big ? 2.1 : 1), m = v.side ? -1 : 1;
    c.save(); c.globalAlpha = Math.min(1, (1.3 - v.t0) * 2); c.translate(v.px - m * 9 * q, v.py - Math.sin(q * Math.PI) * 9 + (v.t === 5 ? 16 * q : 0)); c.rotate(-m * 1.45 * q * q); c.scale(z * m, z); Draw.sprite(c, v.t, v.side, v.seed, 0, false, !!v.big, rank(v.lv), 0, 1 - v.t0 * 5, v.era); c.restore(); c.globalAlpha = 1;
  }]);
  for (const v of view.values()) {
    v.hit = Math.max(0, (v.hit || 0) - dt * 4.5); v.swing = Math.max(0, (v.swing || 0) - dt * 3.6);
    const up = v.side === far ? 1 : -1, sw = v.swing > 0 ? Math.sin((1 - v.swing) * Math.PI) : 0, X = v.px + (v.hit > 0.6 ? Math.sin(t * 90) * 1.5 : 0), Y = v.py + up * (melee(v) ? 8 : -3) * sw - up * v.hit * 2.5;
    things.push([v.t === 5 ? Y + 40 : Y, () => {
      if (v.star) Draw.el(c, '#ffc83d88', X, Y, 15 * S, 5 * S); if (v.slow) Draw.el(c, '#6cc7ff88', X, Y, 12 * S, 4 * S);
      c.save(); c.translate(X, Y); const z = S * (1 + v.lv * 0.05) * (v.big ? 2.1 : 1); c.scale(z * (v.side ? -1 : 1), z); Draw.sprite(c, v.t, v.side, v.ice ? v.seed : t + v.seed, v.ice ? 0 : v.atk, v.mv && !v.ice, !!v.big, rank(v.lv), 1, quality ? v.hit : 0, v.era); c.restore();
      if (melee(v) && v.swing > 0.25 && !v.ice && quality) { const m = v.side ? -1 : 1, a = v.swing; c.save(); c.translate(X + m * 5 * S, Y - 11 * S + up * 9); c.scale(m, 1); c.globalAlpha = Math.min(1, a * 1.3); c.strokeStyle = '#fff'; c.lineWidth = 3.2 * S; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 13 * S, -1.9 + (1 - a) * 1.6, -0.5 + (1 - a) * 1.8); c.stroke(); c.restore(); }
      if (v.hit > 0.35 && quality && (view.size < 50 || v.col === 1)) { const a = (v.hit - 0.35) * 1.5, R = (1.4 - a) * 11 * S; Draw.glow(c, X, Y - 12 * S, 12 * S, '255,220,120', a); for (let i = 0; i < 5; i++) { const w = i * 1.26 + v.seed; Draw.ln(c, i % 2 ? '#fff' : '#ffb700', 2, X + Math.cos(w) * R * 0.6, Y - 12 * S + Math.sin(w) * R * 0.6, X + Math.cos(w) * R, Y - 12 * S + Math.sin(w) * R); } }
      if (v.ice) { c.globalAlpha = 0.55; Draw.px(c, '#9fe0ff', X - 13 * S, Y + 3, X - 11 * S, Y - 24 * S, X - 2 * S, Y - 33 * S, X + 10 * S, Y - 26 * S, X + 13 * S, Y + 3); c.globalAlpha = 1; Draw.ln(c, '#fff', 2, X - 7 * S, Y - 20 * S, X - 7 * S, Y - 8 * S); }
      if (v.rage) for (const k of [-1, 0, 1]) Draw.px(c, k ? '#ff7a1a' : '#ffe14d', X + k * 7 - 3, Y + 4, X + k * 7 + 3, Y + 4, X + k * 7, Y - 7 - Math.sin(t * 12 + k * 2) * 4);
      if (v.hp < 100) Draw.hpbar(c, X, Y - (v.big ? 84 : v.t > 2 ? 40 : 30) * S, v.hp, v.side, v.big ? 46 : 20);
      if (v.lv > 1) for (let i = 1; i < v.lv; i++) Draw.el(c, '#d99a00', X + (i - v.lv / 2) * 5, Y + 5, 2);
      if (st && v.own === mySlot() && st.m > 1) Draw.ln(c, '#ffb700', 2, X - 6, Y + 9, X + 6, Y + 9);
    }]);
  }
  things.sort((a, b) => a[0] - b[0]).forEach(x => x[1]());
  shots = shots.filter(s => (s.t += dt * (s.f[0] === 1 ? 1.6 : s.f[0] === 9 ? 0.5 : s.f[0] === 13 ? 0.9 : 3)) < 1);
  for (const { f: [k, l, y1, y2, s], t: q } of shots) {
    if (k === 13) { const X = W / 2, Y = sy(G.baseY(s)) - 30; Draw.glow(c, X, Y, 60 + 150 * q, '255,215,110', 1 - q); for (let i = 0; i < 14; i++) { const a = i * 0.449; Draw.el(c, i % 2 ? '#ffc83d' : '#fff', X + Math.cos(a) * 130 * q, Y + Math.sin(a) * 80 * q - 20 * q, 5 * (1 - q) + 1); } }
    else if (k === 10 || k === 11 || k === 12) { // pocisk, rakieta, kamyk
      const at = z => [lx(l, y1 + (y2 - y1) * z), sy(y1) + (sy(y2) - sy(y1)) * z - 13 - Math.sin(Math.PI * z) * (k === 12 ? 16 : 3)], z = Math.min(1, k === 10 ? q * 1.8 : q), [X, Y] = at(z), [a, b] = at(Math.max(0, z - 0.14));
      if (z >= 1) Draw.glow(c, X, Y, (k === 11 ? 26 : 9) * S, '255,170,70', 1 - q); else if (k === 12) Draw.el(c, '#7a7f88', X, Y, 2.6 * S); else if (k === 10) { Draw.ln(c, '#ffb700', 3, a, b, X, Y); Draw.ln(c, '#fffbe0', 1.4, a, b, X, Y); } else { for (let i = 1; i < 4; i++) { const [m, n] = at(Math.max(0, z - i * 0.08)); Draw.glow(c, m, n, (5 + i * 2) * S, '225,225,230', 0.6 - i * 0.12); } Draw.glow(c, X, Y, 12 * S, '255,150,40', 0.9); Draw.ln(c, '#39414b', 4, a + (X - a) * 0.5, b + (Y - b) * 0.5, X, Y); }
    } else if (k < 3) {
      const at = z => [lx(l, y1 + (y2 - y1) * z), sy(y1) + (sy(y2) - sy(y1)) * z - 14 - Math.sin(Math.PI * z) * (k === 1 ? 50 : 12)], [X, Y] = at(q), [x2, yy] = at(Math.min(1, q + 0.08));
      if (k === 0) Draw.ln(c, '#3d2411', 2, X, Y, x2, yy); else if (k === 1) { const gy = sy(y1) + (sy(y2) - sy(y1)) * q; Draw.glow(c, X, gy, 9 * S, '29,34,51', 0.35); Draw.el(c, '#3c424c', X, Y, 5.6 * S); Draw.el(c, '#7a828e', X - 1, Y - 1, 4.2 * S); Draw.el(c, '#aab1bb', X - 2, Y - 2, 1.8 * S); } else { for (let i = 1; i < 4; i++) { const [a, b] = at(Math.max(0, q - i * 0.07)); Draw.glow(c, a, b, (12 - i * 2) * S, '255,120,30', 0.6 - i * 0.13); } Draw.glow(c, X, Y, 20 * S, '255,150,40', 0.8); Draw.el(c, '#ffe14d', X, Y, 4.5 * S); Draw.el(c, '#fffbe0', X, Y, 2.4 * S); }
    } else if (k === 9) {
      const path = (col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); for (let y = 8; y <= G.L - 8; y += 4) c.lineTo(lx(l, y), sy(y)); c.stroke(); };
      if (y1 === 0) for (let i = 0; i < 24; i++) { const z = q * 1.5 - i * 0.02 - (i % 3) * 0.12, X = lx(l, i * 6.5 + 6) + (i * 7 % 5 - 2) * 7, Y = sy(i * 6.5 + 6); if (z > 0 && z < 0.4) { for (let j = 4; j >= 0; j--) Draw.glow(c, X + 40 * (0.4 + j * 0.022 - z), Y - 420 * (0.4 + j * 0.022 - z), 15 - j * 2, j ? '255,110,25' : '255,190,60', 0.95 - j * 0.16); Draw.el(c, '#fff3b0', X + 40 * (0.4 - z), Y - 420 * (0.4 - z), 4, 5); } else if (z >= 0.4 && z < 0.7) { c.globalAlpha = (0.7 - z) * 3; Draw.glow(c, X, Y, 90 * (z - 0.3), '255,120,30', 1); Draw.el(c, '#ffd23d', X, Y, 34 * (z - 0.35), 15 * (z - 0.35)); c.globalAlpha = 1; } }
      if (y1 === 1 || y1 === 2) { c.globalAlpha = 0.7 * (1 - q); path(y1 === 1 ? '#8fdcff' : '#ffb700', W * 0.14); c.globalAlpha = 1; }
      if (y1 === 3) { const a = sy(G.baseY(1 - s)) - 20, b = sy(G.baseY(s)) - 20; for (let i = 0; i < 14; i++) { const z = Math.min(1, Math.max(0, q * 1.7 - i * 0.05)); if (z > 0 && z < 1) { const X = W / 2 + Math.sin(z * Math.PI) * (i % 2 ? 50 : -50) + (i % 5 - 2) * 8, Y = a + (b - a) * z; Draw.el(c, '#a87400', X, Y, 6, 6); Draw.el(c, '#ffc83d', X - 1, Y - 1, 5, 5); } } }
    } else if (k === 8) { const X = lx(l, y1) + y2 * W / 135, Y = sy(y1); c.globalAlpha = 1 - q; Draw.ln(c, '#fff3a0', 5, X + 14, Y - 130, X - 8, Y - 70, X + 9, Y - 62, X, Y); Draw.ln(c, '#ffb700', 2, X + 14, Y - 130, X - 8, Y - 70, X + 9, Y - 62, X, Y); Draw.el(c, '#ffe14d', X, Y, 16 * q, 6 * q); c.globalAlpha = 1;
    } else { const X = lx(l, y1) + (k === 3 || k === 6 ? y2 * W / 135 : 0), Y = sy(y1); c.globalAlpha = 1 - q; if (k === 7) Draw.glow(c, X, Y - 20, 170 * q + 30, '255,210,110', 0.9); else if (k !== 3 && k !== 6) Draw.glow(c, X, Y - 8, 26 * S, '255,190,90', 0.8); else if (k === 3) Draw.glow(c, X + 3, Y - 14 - 16 * q, 16 * S, '235,235,245', 0.9); for (let i = 0; i < 6; i++) Draw.el(c, k === 6 ? '#ffb700' : k === 3 ? (i % 2 ? '#fff' : Draw.TEAM[s][0]) : i % 2 ? '#ffb347' : '#6b6462', X + Math.cos(i * 1.05) * (k === 7 ? 130 : 20) * q, Y - 10 + Math.sin(i * 1.05) * (k === 7 ? 70 : 12) * q - 8 * q, (k === 7 ? 16 : 5) * (1 - q) + 1); c.globalAlpha = 1; }
  }
  forces(c, g);
  if (sparks > 0) { sparks -= dt / 4; if (!calm) for (let i = 0; i < 40; i++) { const q = (i * 0.37 + t * 0.5) % 1; Draw.el(c, i % 3 ? '#ffc83d' : '#e2492f', (i * 0.618 % 1) * W, q * HH, 4, 7, t * 3 + i); } }
  if (!calm) for (const f of quality ? flakes : []) { const y = (f[1] + t * 0.03 * f[2]) % 1; Draw.el(c, '#ffffffd9', ((f[0] + Math.sin(t * 0.5 + f[1] * 9) * 0.02 + 1) % 1) * W, y * HH, f[2]); }
}
let demoSnap = G.snapshot(demo); for (let i = 0; i < 1000; i++) { G.step(demo, 0.05); demo.fx = []; } demoSnap = G.snapshot(demo); absorb(demoSnap); requestAnimationFrame(frame);
cv.addEventListener('pointerdown', e => { if (st?.ph !== 1 || mySlot() < 0) return; const right = e.offsetX > W / 2; lane = right !== flip() ? 1 : 0; screens(); });

// ---------- drobiazgi ----------
let sayT; function say(m, ms = 2500, top) { if (!top) { if (Date.now() < sayWait) return; $('say').className = ''; } $('say').firstChild.textContent = m; $('say').style.opacity = 1; clearTimeout(sayT); sayT = setTimeout(() => { $('say').style.opacity = 0; }, ms); }
let muted = store('ob-mute') === '1', ac; function beep(notes, len) { if (muted) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); notes.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + i * len; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.12, s); g.gain.exponentialRampToValueAtTime(0.001, s + len); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + len); }); } catch {} }
let hidAt = 0, lock; async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (st && !document.hidden) awake(); if (isHost && H && net) { if (document.hidden) hidAt = Date.now(); else { for (const p of H.people.values()) p.at = Date.now(); if (Date.now() - hidAt > 4000) net.wake?.(); } publish(); } });
const nick = () => $('nick').value.trim() || 'Gracz';
const busy = on => { for (const b of ['create', 'join', 'solo', 'back']) $(b).disabled = on; };
async function attempt(fn, m) { store('ob-nick', nick()); busy(true); $('msg').textContent = m; awake(); beep([440], 0.05); try { await fn(); } catch (e) { $('msg').textContent = e.message || 'Coś poszło nie tak. Spróbuj ponownie.'; busy(false); } }
$('nick').value = store('ob-nick') || '';
$('create').onclick = () => { const h = hashCode(); if (h && !$('create').dataset.own) attempt(() => joinGame(h), 'Łączę z grą…'); else attempt(() => hostGame(true), 'Tworzę grę…'); };
$('join').onclick = () => { const c = $('joincode').value.trim().toLowerCase(); if (/^[a-z]{4}$/.test(c)) attempt(() => joinGame(c), 'Łączę z grą…'); else $('msg').textContent = 'Kod gry ma cztery litery.'; };
$('back').onclick = () => attempt(goBack, 'Wracam do gry…');
addEventListener('pagehide', () => remember(true));
addEventListener('beforeunload', e => { if (st?.ph === 1) e.preventDefault(); });
$('solo').onclick = () => attempt(() => hostGame(false), '');
function invited() { if (st || net) return; const h = hashCode(); $('create').textContent = h ? 'Dołącz do gry ' + h.toUpperCase() : 'Stwórz grę'; $('joinrow').hidden = !!h;
  const l = last(); show('back', !!l); if (l) $('back').textContent = l.solo ? 'Wróć do treningu' : 'Wróć do gry ' + l.code.toUpperCase(); }
addEventListener('hashchange', invited); invited();
$('copy').onclick = async () => { const link = Net.url(code); if (navigator.share && !Net.inClaude) { try { await navigator.share({ title: 'Zimowe oblężenie', text: 'Dołącz do bitwy!', url: link }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(link); $('copy').textContent = 'Skopiowano, wklej w wiadomość'; } catch { show('url', true); } };
document.querySelectorAll('#mode button').forEach(b => b.onclick = () => { H.m = +b.dataset.m; if (H.m === 4 && H.d === 0.7) H.d = 1; if (H.m === 1) H.seats[2] = H.seats[3] = null; publish(); });
document.querySelectorAll('#world button').forEach(b => b.onclick = () => { H.w = +b.dataset.w; publish(); });
document.querySelectorAll('#len button').forEach(b => b.onclick = () => { H.l = +b.dataset.l; publish(); });
document.querySelectorAll('#diff button').forEach(b => b.onclick = () => { H.d = +b.dataset.d; publish(); });
$('start').onclick = begin; document.querySelectorAll('.leave').forEach(b => b.onclick = quit);
const sound = () => document.querySelectorAll('.snd').forEach(b => { b.textContent = muted ? 'Dźwięk: wyłączony' : 'Dźwięk: włączony'; });
document.querySelectorAll('.snd').forEach(b => b.onclick = () => { muted = !muted; store('ob-mute', muted ? '1' : '0'); sound(); beep([520], 0.08); }); sound();
$('menuB').onclick = () => { text('menuT', !net ? 'Trening jest wstrzymany.' : isHost ? 'Bitwa trwa dalej. Jeśli wyjdziesz, gra skończy się dla wszystkich.' : 'Bitwa trwa dalej. Jeśli wyjdziesz, zastąpi cię komputer, ale możesz wrócić.'); show('menu', true); };
$('resume').onclick = () => show('menu', false);
$('toLobby').onclick = () => { if (H) { H.ph = 0; game = null; publish(); } };
$('again').onclick = () => { if (!H) return; begin(); };
screens();
}
