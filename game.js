// Silnik gry: czysta symulacja bez DOM. Uruchamia ją tylko telefon gospodarza.
const Game = (() => {
  const L = 160; // długość pola; niebieski zamek na y=160, czerwony na y=0
  const UNITS = [
    { name: 'Miecznik', tip: 'tani, twardy', short: 'tani', hp: 115, dmg: 12, cd: 0.8, range: 5, speed: 9, cost: 40 },
    { name: 'Łucznik', tip: '3× na smoka', short: '3× na smoka', hp: 60, dmg: 11, cd: 1, range: 26, speed: 8.5, cost: 55, air: true, shot: 0 },
    { name: 'Pikinier', tip: '2,5× na rycerza', short: '2,5× na rycerza', hp: 145, dmg: 14, cd: 1, range: 8, speed: 8.5, cost: 55 },
    { name: 'Rycerz', tip: 'szybki i mocny', short: 'szybki, mocny', hp: 292, dmg: 29, cd: 0.9, range: 5, speed: 15, cost: 120 },
    { name: 'Katapulta', tip: '2,5× na mury', short: '2,5× na mury', hp: 130, dmg: 38, cd: 3, range: 40, speed: 5, cost: 160, splash: 7, shot: 1 },
    { name: 'Smok', tip: 'lata nad mieczami', short: 'lata', hp: 430, dmg: 44, cd: 0.9, range: 18, speed: 10, cost: 240, air: true, fly: true, splash: 6, shot: 2 },
  ];
  // Epoki: te same sześć ról (piechota, strzelec, pogromca jazdy, jazda, machina, latający), inne wojsko i coraz większa siła.
  const ERA = [
    { name: 'Prehistoria', units: ['Jaskiniowiec', 'Procarz', 'Oszczepnik', 'Raptor', 'Mamut', 'Pterodaktyl'], on: ['raptora', 'pterodaktyla'] },
    { name: 'Starożytność', units: ['Legionista', 'Łucznik', 'Włócznik', 'Rydwan', 'Balista', 'Gryf'], on: ['rydwan', 'gryfa'] },
    { name: 'Średniowiecze', units: UNITS.map(u => u.name), on: ['rycerza', 'smoka'] },
    { name: 'Epoka prochu', units: ['Szermierz', 'Muszkieter', 'Grenadier', 'Husarz', 'Armata', 'Balon'], on: ['husarza', 'balon'] },
    { name: 'Nowoczesność', units: ['Komandos', 'Strzelec', 'Rakietowiec', 'Czołg', 'Haubica', 'Śmigłowiec'], on: ['czołg', 'śmigłowiec'] },
  ];
  const ERA_POW = 1.3, ERA_COST = 1.3, eraCost = e => [200, 400, 700, 1100][e]; // życie i obrażenia ×1,3 na epokę, cena też ×1,3
  const EXTRA = [{ 1: { shot: 12 }, 5: { shot: 12 } }, { 5: { shot: undefined } }, {}, { 1: { shot: 10 }, 5: { shot: 1 } }, { 0: { range: 11, shot: 10 }, 1: { shot: 10 }, 2: { range: 15, shot: 11 }, 3: { range: 14, shot: 11, speed: 12 }, 4: { shot: 11 }, 5: { shot: 10 } }];
  const AGE = ERA.map((e, i) => UNITS.map((u, t) => {
    const short = t === 1 ? '3× na ' + e.on[1] : t === 2 ? '2,5× na ' + e.on[0] : t === 5 ? 'lata' : u.short;
    return { ...u, name: e.units[t], short, tip: t === 5 ? 'lata nad piechotą' : t === 1 || t === 2 ? short : u.tip, hp: u.hp * ERA_POW ** i, dmg: u.dmg * ERA_POW ** i, cost: Math.round(u.cost * ERA_COST ** i / 5) * 5, ...EXTRA[i][t] };
  }));
  const kind = (ages, e, t) => ages ? AGE[e][t] : UNITS[t];
  const MAXZ = 4, castleCost = z => [180, 320, 540, 850][z]; // rozbudowa zamku w Epokach: +25% życia i mocniejsze strzały
  const mineCap = p => p.ages ? Math.min(MAXMINE, 2 * p.era + 2) : MAXMINE;
  // Boss: jeden komputer przeciw 1–4 graczom. Siła rośnie z liczbą graczy i trudnością (k = 0, 1, 2).
  const BOSS = { gold: [0.6, 0.75, 0.95], ramp: 0.5, hp: [1, 1.15, 1.3], wave: [0.45, 0.6, 0.8], home: 5000, base: 2500, per: 5000, wall: 1.6, counter: 2.5, every: 50, era: [105, 95, 85] };
  const bells = (g, side) => g.mode === 4 && side ? [0.8, 0.6, 0.4, 0.2] : LEN[g.len].bells; // progi życia, przy których zamek odrzuca oblegających
  const sideOf = (mode, i) => mode === 4 ? +(i === 4) : i & 1;
  const MAXLV = 5, MAXMINE = 8, MAXTOWER = 3, CAP = 50; // jednostek na gracza naraz: tylko po to, żeby telefony nadążały
  // Długość gry: 0 normalna, 1 długa. pierwsze augmenty po 15 s, potem co every sekund do końca partii.
  const LEN = [{ hp: 1, sudden: 360, burn: 600, every: 80, bells: [0.5], wall: 1 }, { hp: 8, sudden: 780, burn: 1080, every: 100, bells: [0.75, 0.5, 0.25], wall: 2.2 }, { hp: 4, sudden: 720, burn: 960, every: 95, bells: [0.6, 0.25], wall: 1.4 }];
  const REROLL = 40;
  const AUG = [
    ['Złota żyła', '+3 złota na sekundę'],
    ['Łowca nagród', '+90% złota za pokonanych'],
    ['Podwójny zaciąg', '18% szans na drugą jednostkę gratis'],
    ['Szczęśliwy cios', '12% szans na potrójne obrażenia'],
    ['Wampiry', 'Wojsko leczy się 40% zadanych obrażeń'],
    ['Sokole oko', 'Łucznicy: +65% obrażeń, większy zasięg'],
    ['Husaria', 'Rycerz gratis. Rycerze: +45% życia, pierwszy cios ×3'],
    ['Smocza krew', 'Smok gratis. Smoki: +20% życia i obrażeń'],
    ['Żelazna skóra', 'Wojsko dostaje 18% mniej obrażeń'],
    ['Wicher', 'Wojsko porusza się i bije 30% szybciej'],
    ['Wielkie głazy', 'Katapulta gratis. Katapulty: +60% obrażeń, większy wybuch'],
    ['Ostatnia zemsta', 'Polegli wybuchają i ranią wrogów obok'],
    ['Hazardzista', 'Co 15 sekund losujesz od 0 do 100 złota'],
    ['Mroźne ostrza', 'Trafieni wrogowie zwalniają o 40%'],
    // Legendarne: od numeru LEGEND, trafiają się rzadko.
    ['Armia cieni', 'Każda jednostka ma 45% szans na drugą gratis'],
    ['Królewski skarbiec', 'Od razu 500 złota i +4 złota na sekundę'],
    ['Smocze gniazdo', 'Smok gratis teraz i co 40 sekund'],
    ['Gniew tytanów', 'Całe wojsko: +45% obrażeń'],
    ['Trzęsienie ziemi', 'Ginie całe wojsko wroga, a jego zamek traci 30% życia. +250 złota'],
    // Super: od numeru SUPER, na każdą kartę tylko 0,8% szans. Gospodarka, wojsko, zamek.
    ['Dotyk Midasa', '1000 złota od razu i kopalnia na maksa'],
    ['Król smoków', 'Olbrzymi smok teraz i co 90 sekund'],
    ['Wieczna twierdza', 'Zamek jak nowy, najlepsze wieże, a co 8 sekund pioruny rażą całe wojsko wroga'],
  ], LEGEND = 14, SUPER = 19, JACKPOT = 0.008, luck = round => Math.min(0.25, 0.03 + 0.03 * round); // szansa na legendę dla każdej z trzech kart, rośnie z rundą
  // Combo: jednostki wysłane w tej kolejności na jedną ścieżkę, każda najdalej 7 s po poprzedniej.
  const COMBO = [
    { name: 'Falanga', seq: [0, 2, 1], tip: '+35% życia', hp: 1.35 },
    { name: 'Fala mieczy', seq: [0, 0, 0], tip: 'czwarta jednostka gratis', free: 0 },
    { name: 'Szarża', seq: [3, 3], tip: '+30% życia i obrażeń, szybciej', hp: 1.3, dmg: 1.3, spd: 1.3 },
    { name: 'Grad strzał', seq: [1, 1, 2], tip: '+20% obrażeń', dmg: 1.2 },
    { name: 'Oblężenie', seq: [3, 4], tip: '+15% życia i obrażeń', hp: 1.15, dmg: 1.15 },
    { name: 'Smocza straż', seq: [1, 0, 5], tip: '+10% życia i obrażeń', hp: 1.1, dmg: 1.1 },
  ];
  // W Epokach te augmenty mówią o rolach, bo rycerza czy smoka może akurat nie być.
  const AUG_AGES = {
    5: ['Sokole oko', 'Strzelcy: +65% obrażeń, większy zasięg'], 6: ['Husaria', 'Jazda gratis. Jazda: +45% życia, pierwszy cios ×3'],
    7: ['Władcy nieba', 'Latający gratis. Latający: +20% życia i obrażeń'], 10: ['Wielkie głazy', 'Machina gratis. Machiny: +60% obrażeń, większy wybuch'],
    16: ['Podniebne gniazdo', 'Latający gratis teraz i co 40 sekund'], 20: ['Król nieba', 'Olbrzymi latający teraz i co 90 sekund'],
  };
  const augment = (a, ages) => ages && AUG_AGES[a] || AUG[a];
  const TOWER_Y = 36;
  // Bohater: jedna moc na wybraną ścieżkę, ładuje się CHARGE sekund (pierwszy raz szybciej).
  const CHARGE = 45, HERO = [
    { name: 'Mag', spell: 'Deszcz ognia', tip: 'Trzy fale ognia parzą wrogów na wybranej ścieżce' },
    { name: 'Królowa lodu', spell: 'Zamrożenie', tip: 'Wrogowie na wybranej ścieżce stoją przez 5 sekund i dostają 70% więcej obrażeń' },
    { name: 'Dowódca', spell: 'Do ataku!', tip: 'Twoje wojsko na wybranej ścieżce przez 8 sekund biegnie szybciej i bije mocniej' },
    { name: 'Skarbnik', spell: 'Skok na kasę', tip: 'Kradnie każdemu wrogowi część złota i dorzuca swoje' },
  ];
  const CALM = 35, RUSH = 20; // Gorączka złota: po tylu sekundach bez ciosu w zamek dochód ×2 przez RUSH sekund
  const mult = lv => 1 + 0.3 * (lv - 1);
  const income = m => 4 + 2.5 * m;
  const mineCost = m => Math.round(70 * 1.55 ** (m - 1) / 5) * 5;
  const upCost = (t, lv, cost = UNITS[t].cost) => Math.round(cost * 1.4 * lv / 5) * 5;
  const towerCost = lv => [100, 180, 300][lv];
  const towerHp = lv => 350 * lv;
  const REPAIR = 150;
  const baseY = s => s ? 0 : L;
  const towerY = s => s ? TOWER_Y : L - TOWER_Y;
  const dir = s => s ? 1 : -1;

  // mode: 1 albo 2 graczy na stronę, 4 = razem przeciw bossowi (gracze 0–3, boss 4). x.ages: Epoki, x.off: puste miejsca przy bossie.
  function create(mode, bots, diff = 1, len = 0, heroes = [], x = {}) {
    if (x.ages) len = 2;
    const coop = mode === 4, off = i => coop && i < 4 && !!x.off?.[i], n = coop ? [0, 1, 2, 3].filter(i => !off(i)).length : mode, k = diff < 0.9 ? 0 : diff < 1.2 ? 1 : 2;
    const max = (coop ? [BOSS.home + 1500 * (n - 1), (BOSS.base + BOSS.per * n) * BOSS.hp[k]] : mode === 2 ? [3200, 3200] : [2000, 2000]).map(h => h * LEN[len].hp);
    return {
      mode, diff, len, ages: x.ages ? 1 : 0, k, z: [0, 0], wave: 0, waveT: 40, fury: 0, cap: CAP, round: 0, hold: 0, calm: -25, rush: 0, news: [0, 0, 0], cast: [0, 0], fires: [], bells: [0, 0], time: 0, win: -1, nid: 1, max, castle: [...max], ccd: [0, 0],
      towers: [0, 1, 2, 3].map(i => ({ side: i >> 1, lane: i & 1, lv: coop && i > 1 ? 2 : 0, hp: coop && i > 1 ? towerHp(2) : 0, cd: 0 })),
      players: Array.from({ length: coop ? 5 : mode * 2 }, (_, i) => ({
        side: sideOf(mode, i), boss: coop && i === 4, off: off(i), ages: !!x.ages, era: x.ages ? 0 : 2, diff: coop ? (i === 4 ? [1, 1.2, 1.35][k] : 1) : diff, gold: 120, mine: 1, lv: [1, 1, 1, 1, 1, 1], cd: 0, bot: !!bots[i], think: 1 + i * 0.3, sent: 0, kills: 0,
        aug: [], offer: [], line: [], hero: heroes[i] ?? Math.random() * HERO.length | 0, charge: 30, lane: coop ? i & 1 : i >> 1 & 1, heat: [0, 0], hist: [], combo: [0, 0], plan: [], luck: 15,
      })),
      units: [], fx: [],
    };
  }
  const team = (g, side) => g.players.reduce((n, p) => n + (p.side === side && !p.off), 0);
  // Ktoś dosiadł się w trakcie walki z bossem: dostaje zaległe złoto, a oba zamki rosną.
  function enter(g, i) {
    const p = g.players[i]; if (!p?.off) return; p.off = false; p.gold = 120 + g.time * 4; p.era = Math.max(...g.players.filter(q => q.side === p.side && !q.off).map(q => q.era));
    [1500, BOSS.per * BOSS.hp[g.k]].forEach((h, s) => { h *= LEN[g.len].hp; const part = g.castle[s] / g.max[s]; g.max[s] += h; g.castle[s] = part * g.max[s]; });
  }
  const count = (g, i) => g.units.reduce((n, u) => n + (u.own === i), 0);
  const PICK = 10; // sekund na wybór augmentu; bitwa wtedy stoi
  function king(g, i) {
    const p = g.players[i], u = spawn(g, i, 5, p.lane); p.king = 90; giant(u);
  }
  function giant(u) {
    u.big = true; u.max *= 5; u.hp = u.max; u.pow = 2.2;
  }
  function take(g, i, a) {
    const p = g.players[i]; p.aug.push(a); p.offer = [];
    const gift = { 6: 3, 7: 5, 10: 4, 16: 5 }[a]; if (gift !== undefined) spawn(g, i, gift, p.lane);
    if (a >= SUPER) g.news = [i, a, g.news[2] + 1];
    if (a === 19) { p.gold += 1000; p.mine = MAXMINE; }
    if (a === 20) king(g, i);
    if (a === 21) { p.storm = 1; g.castle[p.side] = g.max[p.side]; for (const l of [0, 1]) { const w = g.towers[p.side * 2 + l]; w.lv = MAXTOWER; w.hp = towerHp(MAXTOWER); } }
    if (a === 15) p.gold += 500;
    if (a === 16) p.nest = 40;
    if (a === 18) {
      for (const u of g.units) if (u.side !== p.side) { u.hp = 0; fx(g, 3, u.lane, u.y, u.off, u.side); }
      const e = 1 - p.side; g.castle[e] = Math.max(1, g.castle[e] - g.max[e] * (g.mode === 4 ? 0.15 : 0.3)); p.gold += 250;
      while (g.castle[e] <= g.max[e] * (bells(g, e)[g.bells[e]] ?? -1)) g.bells[e]++; // trzęsienie ucisza dzwon
    }
  }
  const has = (p, a) => p.aug.includes(a);
  function deal(p, round) { // trzy różne augmenty, których gracz jeszcze nie ma
    const pool = AUG.map((_, i) => i).filter(i => i < LEGEND && !has(p, i)), top = AUG.map((_, i) => i).filter(i => i >= LEGEND && i < SUPER && !has(p, i)), best = AUG.map((_, i) => i).filter(i => i >= SUPER && !has(p, i)); p.offer = [];
    while (p.offer.length < 3) { const from = best.length && Math.random() < JACKPOT ? best : top.length && (!pool.length || Math.random() < luck(round)) ? top : pool; if (!from.length) break; p.offer.push(from.splice(Math.random() * from.length | 0, 1)[0]); }
  }
  function spawn(g, i, t, lane) {
    const p = g.players[i], d = kind(g.ages, p.era, t), hp = d.hp * mult(p.lv[t]) * (t === 3 && has(p, 6) ? 1.45 : t === 5 && has(p, 7) ? 1.2 : 1);
    const u = { id: g.nid++, t, e: p.era, cost: d.cost, side: p.side, own: i, lane, y: baseY(p.side) + dir(p.side) * 8, off: Math.random() * 12 - 6, hp, max: hp, lv: p.lv[t], cd: 0.3, atk: 0, pow: 1, spd: 1, slow: 0, fresh: true, star: 0 };
    g.units.push(u); return u;
  }
  function combo(g, i, u) {
    const p = g.players[i], last = p.hist.at(-1);
    if (last && (last.lane !== u.lane || g.time - last.at > 7)) p.hist = [];
    p.hist = [...p.hist.slice(-2), { u, lane: u.lane, at: g.time }];
    const k = COMBO.findIndex(c => c.seq.length <= p.hist.length && c.seq.every((t, j) => p.hist[p.hist.length - c.seq.length + j].u.t === t));
    if (k < 0) return;
    const c = COMBO[k], us = p.hist.slice(-c.seq.length).map(h => h.u);
    if (c.free !== undefined) us.push(spawn(g, i, c.free, u.lane));
    for (const v of us) { v.star = 1; v.pow *= c.dmg || 1; v.spd *= c.spd || 1; v.max *= c.hp || 1; if (v.hp > 0) v.hp *= c.hp || 1; }
    p.hist = []; p.combo = [k, p.combo[1] + 1];
  }
  const isInt = (v, n) => Number.isInteger(v) && v >= 0 && v < n;

  function march(g, i) {
    const p = g.players[i];
    if (p.cd > 0 || !p.line.length) return;
    const [t, lane] = p.line.shift(), u = spawn(g, i, t, lane);
    p.lane = lane; p.cd = 0.3; p.sent++;
    if (has(p, 2) && Math.random() < 0.18) spawn(g, i, t, lane);
    if (has(p, 14) && Math.random() < 0.45) spawn(g, i, t, lane);
    combo(g, i, u);
  }

  function castSpell(g, i, lane) {
    const p = g.players[i]; p.charge = CHARGE; g.cast = [i, g.cast[1] + 1]; fx(g, 9, lane, p.hero, 0, p.side);
    if (p.hero === 0) g.fires.push({ own: i, side: p.side, lane, left: 3, t: 0.4 });
    if (p.hero === 1) for (const u of g.units) if (u.side !== p.side && u.lane === lane) u.ice = 5;
    if (p.hero === 2) for (const u of g.units) if (u.side === p.side && u.lane === lane) u.rage = 8;
    if (p.hero === 3) {
      for (const e of g.players) if (e.side !== p.side && !e.off) { const n = Math.min(e.gold * 0.25, 60 + g.time / 4) / team(g, e.side); e.gold -= n; p.gold += n; }
      p.gold += 30 + g.time / 8;
    }
  }

  // Zwraca true, gdy rozkaz został wykonany.
  function command(g, i, c) {
    const p = g.players[i];
    if (!p || p.off || g.win >= 0 || !Array.isArray(c)) return false;
    const pay = n => p.gold >= n && (p.gold -= n, true);
    const [k, a, b] = c;
    if (g.hold > 0 && k !== 'a' && k !== 'x') return false;
    if (k === 'u') {
      // Zapłata od razu; przy szybkim klikaniu jednostka czeka chwilę w kolejce.
      if (!isInt(a, 6) || !isInt(b, 2) || p.line.length >= 3 || count(g, i) + p.line.length >= (p.boss ? 50 + 15 * team(g, 0) : g.cap) || !pay(kind(g.ages, p.era, a).cost)) return false;
      p.line.push([a, b]); march(g, i); return true;
    }
    if (k === 'h') { if (!isInt(a, 2) || p.charge > 0) return false; castSpell(g, i, a); return true; }
    if (k === 'l') {
      if (!isInt(a, 6) || p.lv[a] >= MAXLV || !pay(upCost(a, p.lv[a], kind(g.ages, p.era, a).cost))) return false;
      p.lv[a]++; return true;
    }
    if (k === 'm') {
      if (p.mine >= mineCap(p) || !pay(mineCost(p.mine))) return false;
      p.mine++; return true;
    }
    if (k === 't') {
      if (!isInt(a, 2)) return false;
      const w = g.towers[p.side * 2 + a];
      if (w.lv >= MAXTOWER || !pay(towerCost(w.lv))) return false;
      w.lv++; w.hp = towerHp(w.lv); return true;
    }
    if (k === 'e') { // nowa epoka
      if (!g.ages || p.era >= ERA.length - 1 || !pay(eraCost(p.era))) return false;
      p.era++; fx(g, 13, 0, baseY(p.side), p.era, p.side); return true;
    }
    if (k === 'z') { if (!g.ages || g.z[p.side] >= MAXZ || !pay(castleCost(g.z[p.side]))) return false; fortify(g, p.side); return true; }
    if (k === 'a') {
      if (!p.offer.includes(a)) return false;
      take(g, i, a); return true;
    }
    if (k === 'x') { if (!p.offer.length || !pay(REROLL)) return false; deal(p, g.round); return true; }
    if (k === 'r') {
      if (g.castle[p.side] >= g.max[p.side] || (g.ages && g.z[p.side] < MAXZ) || !pay(REPAIR)) return false;
      g.castle[p.side] = Math.min(g.max[p.side], g.castle[p.side] + g.max[p.side] * (g.mode === 4 ? 0.07 : 0.1)); return true;
    }
    return false;
  }

  function fortify(g, s) { const h = g.max[s] / (1 + 0.25 * g.z[s]) * 0.25; g.z[s]++; g.max[s] += h; g.castle[s] += h; }
  function fx(g, k, lane, y1, y2, side) { if (g.fx.length < 30) g.fx.push([k, lane, Math.round(y1), Math.round(y2), side]); }

  function hurt(g, u, dmg, own) {
    if (u.hp <= 0) return;
    if (u.ice > 0) dmg *= 1.7;
    if (has(g.players[u.own], 8)) dmg *= 0.82;
    if (own >= 0 && has(g.players[own], 13)) u.slow = 1.5;
    u.hp -= dmg;
    if (u.hp > 0) return;
    fx(g, 3, u.lane, u.y, u.off, u.side);
    const prize = u.cost * 0.25 * (own >= 0 && has(g.players[own], 1) ? 1.9 : 1);
    if (own >= 0) { g.players[own].gold += prize; g.players[own].kills++; }
    else for (const p of g.players) if (p.side !== u.side && !p.off) p.gold += prize / team(g, p.side);
    if (has(g.players[u.own], 11)) {
      fx(g, 4, u.lane, u.y, 0, u.side);
      for (const v of g.units) if (v.side !== u.side && v.lane === u.lane && Math.abs(v.y - u.y) <= 10) hurt(g, v, u.max * 0.12, u.own);
    }
  }

  // Najbliższy cel w zasięgu na tej samej ścieżce.
  function nearest(g, side, lane, y, range, air) {
    let best = null, bd = range;
    for (const u of g.units) {
      if (u.side === side || u.hp <= 0 || (lane >= 0 && u.lane !== lane) || (UNITS[u.t].fly && !air)) continue;
      const d = Math.abs(u.y - y);
      if (d <= bd) { bd = d; best = u; }
    }
    return best;
  }

  // Szturm: za połową pola wojsko bije o 30% mocniej, a w końcówce co minutę o kolejne 30%.
  const STORM = 0.3;
  const storm = (g, u) => (u.side ? u.y > L / 2 : u.y < L / 2) ? 1 + STORM + 0.3 * Math.max(0, (g.time - LEN[g.len].sudden) / 60) : 1;
  const might = (g, s) => g.ages ? ERA_POW ** Math.max(...g.players.filter(p => p.side === s).map(p => p.era)) : 1; // siła strzałów zamku i wież
  // Strzały z zamku i wież są na początku słabsze: od 40% do pełnej siły w 4. minucie.
  const guard = g => g.time > LEN[g.len].burn ? 0 : LEN[g.len].wall * Math.min(1, 0.4 + 0.6 * g.time / 240);
  function step(g, dt) {
    if (g.win >= 0) return;
    if (g.hold > 0) {
      g.hold -= dt;
      g.players.forEach((p, i) => { if (p.offer.length && (p.bot || g.hold <= 0)) take(g, i, p.offer.find(a => a >= SUPER) ?? p.offer.find(a => a >= LEGEND) ?? p.offer[Math.random() * p.offer.length | 0]); });
      if (g.players.every(p => !p.offer.length)) g.hold = 0;
      return;
    }
    g.time += dt;
    if (g.rush > 0) { g.rush -= dt; g.calm = 0; } else if ((g.calm += dt) > CALM) g.rush = RUSH;
    if (g.time >= 15 + LEN[g.len].every * g.round) { g.round++; g.hold = PICK; g.players.forEach(p => p.off || deal(p, g.round)); return; }
    if (g.mode === 4) boss(g, dt);
    g.players.forEach((p, i) => {
      if (p.off) return;
      if (has(p, 0)) p.gold += 3 * dt;
      if (has(p, 21) && (p.storm -= dt) <= 0) { p.storm = 8; for (const u of [...g.units]) if (u.side !== p.side && u.hp > 0) { fx(g, 8, u.lane, u.y, u.off, u.side); hurt(g, u, 95, i); } }
      if (has(p, 20) && (p.king -= dt) <= 0) king(g, i);
      if (has(p, 15)) p.gold += 4 * dt;
      if (has(p, 16) && (p.nest -= dt) <= 0) { p.nest = 40; spawn(g, i, 5, p.lane); }
      if (has(p, 12) && (p.luck -= dt) <= 0) { p.luck = 15; p.gold += Math.round(Math.random() * 100); }
      p.gold = Math.min(9999, p.gold + (income(p.mine) + (g.ages ? 3 * p.era : 0)) * (g.rush > 0 ? 2 : 1) * dt * (p.boss ? BOSS.gold[g.k] * team(g, 0) ** 0.9 * (BOSS.ramp + (1 - BOSS.ramp) * Math.min(2, g.time / 180)) : p.bot ? p.diff : 1));
      p.cd -= dt; p.charge -= dt; march(g, i);
      if (p.bot && (p.think -= dt) <= 0) { p.think = (0.8 + Math.random() * 0.8) / p.diff / (p.boss ? 0.5 + 0.5 * team(g, 0) : 1); think(g, i); }
    });
    for (const f of g.fires) if ((f.t -= dt) <= 0) {
      f.t = 0.7; f.left--;
      for (const u of [...g.units]) if (u.side !== f.side && u.lane === f.lane && u.hp > 0) hurt(g, u, 17 * (1 + g.time / 240), f.own);
    }
    g.fires = g.fires.filter(f => f.left > 0);
    for (const u of g.units) {
      if (u.ice > 0) { u.ice -= dt; continue; }
      if (u.rage > 0) u.rage -= dt;
      const d = kind(g.ages, u.e, u.t), e = 1 - u.side, p = g.players[u.own], range = d.range + (u.t === 1 && has(p, 5) ? 5 : 0);
      const pace = (has(p, 9) ? 1.3 : 1) * (u.rage > 0 ? 1.35 : 1) * (u.slow > 0 ? 0.6 : 1); u.slow -= dt;
      u.cd -= dt * pace; u.atk -= dt;
      const foe = nearest(g, u.side, u.lane, u.y, range, d.air);
      const w = g.towers[e * 2 + u.lane];
      const wall = !foe && w.lv && Math.abs(u.y - towerY(e)) <= range + 2 ? w : null;
      const gate = !foe && !wall && Math.abs(u.y - baseY(e)) <= range + 9;
      if (!foe && !wall && !gate) { u.y += dir(u.side) * d.speed * u.spd * pace * dt; continue; }
      if (u.cd > 0) continue;
      u.cd = d.cd; u.atk = 0.3;
      let dmg = d.dmg * mult(u.lv) * u.pow * storm(g, u) * (u.rage > 0 ? 1.55 : 1), splash = d.splash;
      if (has(p, 17)) dmg *= 1.45;
      if (u.t === 1 && has(p, 5)) dmg *= 1.65;
      if (u.t === 5 && has(p, 7)) dmg *= 1.2;
      if (u.t === 4 && has(p, 10)) { dmg *= 1.6; splash *= 2; }
      if (u.t === 3 && has(p, 6) && u.fresh) dmg *= 3;
      u.fresh = false;
      if (has(p, 3) && Math.random() < 0.12) { dmg *= 3; fx(g, 6, u.lane, u.y, u.off, u.side); }
      if (has(p, 4)) u.hp = Math.min(u.max, u.hp + dmg * 0.4);
      const ty = foe ? foe.y : wall ? towerY(e) : baseY(e);
      if (d.shot !== undefined) fx(g, d.shot, u.lane, u.y, ty, u.side);
      if (foe) {
        if (u.t === 2 && foe.t === 3) dmg *= 2.5;
        if (u.t === 1 && foe.t === 5) dmg *= 3;
        if (splash) {
          for (const v of g.units) if (v.side === e && v.lane === u.lane && Math.abs(v.y - ty) <= splash && (d.air || !UNITS[v.t].fly)) hurt(g, v, v === foe ? dmg : dmg * 0.6, u.own);
        } else hurt(g, foe, dmg, u.own);
      } else {
        if (u.t === 4) dmg *= 2.5;
        if (wall) { wall.hp -= dmg; if (wall.hp <= 0) { wall.lv = 0; wall.hp = 0; fx(g, 4, u.lane, ty, 0, e); } }
        else {
          g.calm = 0; g.castle[e] -= dmg * (g.time > LEN[g.len].sudden ? 2 : 1);
          // Dzwon alarmowy: przy progach życia zamek odrzuca oblegających.
          const bell = bells(g, e)[g.bells[e]];
          if (bell && g.castle[e] <= g.max[e] * bell && g.castle[e] > 0) { g.bells[e]++; fx(g, 7, u.lane, baseY(e), 0, e); for (const v of g.units) if (v.side !== e && Math.abs(v.y - baseY(e)) < 60) v.hp = 0; }
          fx(g, 5, u.lane, ty, 0, e); }
      }
    }
    for (const w of g.towers) {
      if (!w.lv || (w.cd -= dt) > 0) continue;
      const y = towerY(w.side), foe = nearest(g, w.side, w.lane, y, 28, true);
      if (foe) { w.cd = 0.9; fx(g, 0, w.lane, y, foe.y, w.side); hurt(g, foe, (9 + 7 * w.lv) * guard(g) * might(g, w.side), -1); }
    }
    for (const s of [0, 1]) {
      if ((g.ccd[s] -= dt) > 0 || g.time > LEN[g.len].sudden) continue;
      const foe = nearest(g, s, -1, baseY(s), 28, true);
      if (foe) { g.ccd[s] = 0.7; fx(g, 0, foe.lane, baseY(s), foe.y, s); hurt(g, foe, 16 * guard(g) * (g.mode === 4 && s ? BOSS.wall : 1) * might(g, s) * (1 + 0.3 * g.z[s]), -1); }
    }
    g.units = g.units.filter(u => u.hp > 0);
    if (g.time > LEN[g.len].burn) for (const s of [0, 1]) g.castle[s] -= g.max[s] * 0.01 * dt; // koniec impasu
    if (g.castle[0] <= 0 || g.castle[1] <= 0) {
      g.win = g.castle[0] / g.max[0] > g.castle[1] / g.max[1] ? 0 : 1;
      g.castle = g.castle.map(h => Math.max(0, h));
    }
  }

  // Boss: co BOSS.every sekund darmowa fala. Co 20% życia zamku odrzuca oblegających i kontratakuje, za drugim razem z olbrzymem.
  function boss(g, dt) {
    const p = g.players[4], n = team(g, 0);
    if (g.ages && p.era < ERA.length - 1 && g.time > BOSS.era[g.k] * (p.era + 1)) { p.era++; fortify(g, 1); fx(g, 13, 0, 0, p.era, 1); }
    if (g.fury < g.bells[1]) { g.fury++; horde(g, BOSS.counter); if (g.fury % 2 === 0) for (const l of n > 2 ? [0, 1] : [p.lane]) giant(spawn(g, 4, 5, l)); }
    if ((g.waveT -= dt) > 0) return;
    g.waveT = BOSS.every; g.wave++; horde(g, 1);
  }
  function horde(g, power) {
    const n = team(g, 0), lanes = n === 1 ? [g.wave & 1] : [0, 1];
    for (const l of lanes) for (let left = (100 + 45 * g.wave) * power * BOSS.wave[g.k] * (n === 1 ? 0.8 : n ** 0.8) / lanes.length, k = 0; left > 0 && k < 24; k++) {
      const t = left > 240 && Math.random() < 0.3 ? 5 : left > 160 && Math.random() < 0.3 ? 4 : left > 120 && Math.random() < 0.45 ? 3 : [0, 1, 2][Math.random() * 3 | 0];
      left -= UNITS[t].cost; const u = spawn(g, 4, t, l); u.y -= k * 1.5; u.star = 1;
    }
  }

  // Bot. Trudność to: złoto (diff), jak często reaguje z głową (wit) i jak szybko decyduje.
  function think(g, i) {
    const p = g.players[i], s = p.side, wit = p.diff < 0.9 ? 0.3 : p.diff < 1.2 ? 0.75 : 1;
    const price = t => kind(g.ages, p.era, t).cost, m = price(0) / 40; // m: ile razy droższa jest epoka
    if (p.charge <= 0 && Math.random() < wit) {
      const sum = (own, l) => g.units.reduce((a, u) => a + ((u.side === s) === own && u.lane === l && u.hp > 0 ? u.cost : 0), 0), own = p.hero === 2;
      const l = sum(own, 0) > sum(own, 1) ? 0 : 1;
      if (p.hero === 3 || (sum(own, l) >= 160 && (p.hero === 0 || sum(!own, l) > 0 || own))) command(g, i, ['h', l]);
    }
    if (p.plan.length) { if (command(g, i, ['u', p.plan[0], p.planLane])) { p.plan.shift(); p.think = 0.4; } else if (++p.wait > 6) p.plan = []; return; }
    const foes = g.units.filter(u => u.side !== s), smart = Math.random() < wit;
    const worth = (side, l) => g.units.reduce((a, u) => a + (u.side === side && u.lane === l ? u.cost * (g.ages ? ERA_POW ** (2 * u.e) / ERA_COST ** u.e : 1) * mult(u.lv) * (0.4 + 0.6 * u.hp / u.max) : 0), 0);
    const gap = [0, 1].map(l => worth(1 - s, l) - worth(s, l));
    const near = [0, 1].map(l => foes.some(u => u.lane === l && Math.abs(u.y - baseY(s)) < 75));
    p.heat = p.heat.map((h, l) => h * 0.93 + (near[l] ? 1 : 0)); // gdzie wróg stale naciska
    const lane = gap[0] > gap[1] ? 0 : 1, danger = gap[lane], w = g.towers[s * 2 + lane];
    if (danger < 60 && !near[lane] && p.mine < Math.min(mineCap(p), 3 + g.time / 45)) { command(g, i, ['m']); return; }
    if (g.ages && !p.boss) {
      if (g.castle[s] < g.max[s] * 0.6 && p.gold > castleCost(g.z[s]) && command(g, i, ['z'])) return;
      // Oszczędza na epokę, gdy jest spokój albo gdy został w tyle.
      const behind = Math.max(...g.players.filter(q => q.side !== s).map(q => q.era)) > p.era;
      if (p.era < ERA.length - 1 && danger < 60 * m && (behind || g.time > 40 + 85 * p.era) && !near[lane]) { command(g, i, ['e']); return; }
    }
    if (smart && p.heat[lane] > 1.5 + w.lv * 2.5 && w.lv < MAXTOWER && p.gold > towerCost(w.lv) + (near[lane] ? 40 : 0) && command(g, i, ['t', lane])) return;
    if (g.castle[s] < g.max[s] * 0.5 && p.gold > REPAIR * 2) command(g, i, ['r']);
    if (danger > 0 && smart) { // odpowiedz kontrą na to, czego na ścieżce jest najwięcej
      const sum = [0, 0, 0, 0, 0, 0]; for (const u of foes) if (u.lane === lane) sum[u.t] += u.cost;
      const top = sum.indexOf(Math.max(...sum)), best = [[5, 4, 0], [3, 0], [4, 1], [2], [3, 0], [1]][top];
      const t = best.find(t => p.gold >= price(t)) ?? -1;
      if (t >= 0) { if (p.gold > 220 * m && p.lv[t] < 4 && Math.random() < 0.3 && command(g, i, ['l', t])) return; command(g, i, ['u', t, lane]); p.think *= 0.6; }
      return;
    }
    const push = Math.random() < 0.7 ? (gap[0] < gap[1] ? 0 : 1) : lane;
    if (p.gold > 150 * m && Math.random() < 0.45 * wit) { p.plan = [...COMBO[Math.random() * COMBO.length | 0].seq]; p.planLane = push; p.wait = 0; return; }
    const r = Math.random(), t = p.gold > price(5) && r < 0.4 ? 5 : p.gold > price(4) && r < 0.6 ? 4 : p.gold > price(3) && r < 0.8 ? 3 : [0, 1, 0, 2][Math.random() * 4 | 0];
    if (p.gold > 200 * m && Math.random() < 0.35 && command(g, i, ['l', t])) return;
    if (danger > 40 || p.gold > 130 * m) command(g, i, ['u', t, danger > 40 ? lane : push]);
  }

  // Zwięzły stan do wysłania (mieści się w 4 KB).
  function snapshot(g) {
    const s = {
      T: Math.round(g.time), win: g.win, m: g.mode, len: g.len, cap: g.cap, h: Math.ceil(g.hold), nw: g.news, sp: g.cast, r: Math.max(0, Math.ceil(g.rush)), cm: g.max.map(Math.ceil), ag: g.ages, z: g.z, wv: g.wave, c: g.castle.map(Math.ceil),
      w: g.towers.map(w => [w.lv, w.lv ? Math.ceil(100 * w.hp / towerHp(w.lv)) : 0]),
      P: g.players.map((p, i) => [Math.floor(p.gold), p.mine, ...p.lv, count(g, i), p.sent, p.kills, p.offer, p.aug, p.combo, p.hero, Math.max(0, Math.ceil(p.charge)), p.era, p.off ? 1 : 0]),
      u: g.units.map(u => [u.id, u.t + 6 * u.e, u.own, u.lane, Math.round(u.y * 10) / 10, Math.round(u.off), Math.ceil(100 * u.hp / u.max), u.lv, (u.atk > 0 ? 1 : 0) + (u.star ? 2 : 0) + (u.slow > 0 ? 4 : 0) + (u.big ? 8 : 0) + (u.ice > 0 ? 16 : 0) + (u.rage > 0 ? 32 : 0)]).flat(),
      f: g.fx,
    };
    g.fx = [];
    return s;
  }
  return { L, UNITS, ERA, AGE, BOSS, MAXZ, sideOf, kind, eraCost, castleCost, mineCap, augment, enter, MAXLV, MAXMINE, MAXTOWER, CAP, LEN, AUG, COMBO, HERO, CHARGE, LEGEND, SUPER, PICK, REROLL, REPAIR, TOWER_Y, income, mineCost, upCost, towerCost, baseY, towerY, create, command, step, snapshot };
})();
if (typeof module !== 'undefined') module.exports = Game;
