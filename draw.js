// Rysowanie: tło, zamki, wieże i postacie. Wszystko z kształtów, bez obrazków.
const Draw = (() => {
  const TEAM = [['#3f83e6', '#1f4f9d'], ['#e2492f', '#96281a']], INK = '#1b2430';
  const px = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); p.forEach((v, i) => i % 2 || (i ? c.lineTo(v, p[i + 1]) : c.moveTo(v, p[1]))); c.closePath(); c.fill(); };
  const el = (c, f, x, y, a, b = a, r = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); };
  const ln = (c, s, w, ...p) => { c.strokeStyle = s; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); p.forEach((v, i) => i % 2 || (i ? c.lineTo(v, p[i + 1]) : c.moveTo(v, p[1]))); c.stroke(); };

  // Gotowe obrazki: rysunek raz trafia na osobne płótno, dostaje światło z lewej, cień z prawej i ciemny kontur,
  // a potem w każdej klatce jest tylko kopiowany. Dlatego szczegóły nic nie kosztują.
  const cache = new Map(); let res = 2, bare = false;
  const setRes = v => { if (v !== res) { res = v; cache.clear(); todo = 0; } };
  function baked(key, w, up, down, zoom, fn, line = 1, shade = 0) {
    let e = cache.get(key); if (e) return e;
    if (cache.size > 1800) cache.clear();
    const k = Math.min(6, res * zoom), m = 3, W = Math.ceil((2 * w + 2 * m) * k), H = Math.ceil((up + down + 2 * m) * k);
    const mk = () => { const v = document.createElement('canvas'); v.width = W; v.height = H; return v; };
    const cpu = { willReadFrequently: true }, a = mk(), c = a.getContext('2d', cpu); c.setTransform(k, 0, 0, k, (w + m) * k, (up + m) * k); bare = true; fn(c); bare = false;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop';
    const g = c.createLinearGradient(W * 0.2, 0, W * 0.75, H); g.addColorStop(0, 'rgba(255,250,225,.42)'); g.addColorStop(0.42, 'rgba(255,250,225,0)'); g.addColorStop(0.58, 'rgba(24,26,64,0)'); g.addColorStop(1, 'rgba(24,26,64,.42)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const sil = mk(), z = sil.getContext('2d', cpu); z.drawImage(a, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#1d2233'; z.fillRect(0, 0, W, H);
    const out = mk(), o = out.getContext('2d', cpu), d = line * k * 0.8; for (let i = 0; i < 8; i++) o.drawImage(sil, Math.cos(i * Math.PI / 4) * d, Math.sin(i * Math.PI / 4) * d); o.drawImage(a, 0, 0);
    if (shade) { o.globalCompositeOperation = 'destination-over'; o.setTransform(k, 0, 0, k, (w + m) * k, (up + m) * k); o.translate(1.5, 0.8); o.scale(1, 0.34); const q = o.createRadialGradient(0, 0, 0, 0, 0, shade); q.addColorStop(0, 'rgba(29,34,51,.5)'); q.addColorStop(0.6, 'rgba(29,34,51,.3)'); q.addColorStop(1, 'rgba(29,34,51,0)'); o.fillStyle = q; o.beginPath(); o.arc(0, 0, shade, 0, 7); o.fill(); }
    // przycięcie pustych brzegów: mniej pikseli do kopiowania w każdej klatce
    const px4 = o.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px4[(y * W + x) * 4 + 3] > 3) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const cw = Math.max(1, x1 - x0 + 1), ch = Math.max(1, y1 - y0 + 1), v = document.createElement('canvas'); v.width = cw; v.height = ch; v.getContext('2d').drawImage(out, -x0, -y0);
    e = { v, x: x0 / k - (w + m), y: y0 / k - (up + m), w: cw / k, h: ch / k }; cache.set(key, e); return e;
  }
  const put = (c, e) => c.drawImage(e.v, e.x, e.y, e.w, e.h);
  const glows = {};
  function glow(c, x, y, r, rgb, a = 1) { // miękka poświata
    let v = glows[rgb]; if (!v) { v = glows[rgb] = document.createElement('canvas'); v.width = v.height = 64; const q = v.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.35, `rgba(${rgb},.55)`); g.addColorStop(1, `rgba(${rgb},0)`); q.fillStyle = g; q.fillRect(0, 0, 64, 64); }
    const o = c.globalAlpha; c.globalAlpha = o * a; c.drawImage(v, x - r, y - r, 2 * r, 2 * r); c.globalAlpha = o;
  }
  const CYCLE = [2 * Math.PI / 11, 2 * Math.PI / 11, 2 * Math.PI / 11, 2 * Math.PI / 11, Math.PI / 3, 2 * Math.PI / 8];
  // Ta sama postać co unit(), ale z gotowego obrazka (8 klatek ruchu).
  function sprite(c, t, side, time, atk, moving = true, big = false, rank = 0, shade = 0.42, flash = 0, e = 2) {
    const f = moving || t > 3 ? Math.floor(time / CYCLE[t] * 8 % 8 + 8) % 8 : 0, w = t > 2 ? 32 : 24, sw = t === 5 ? 14 : t > 2 ? 14 : 8;
    const im = baked([e, t, side, f, atk ? 1 : 0, moving ? 1 : 0, big, rank, shade ? 1 : 0].join(), w, t === 5 ? 50 : t > 2 ? 46 : 38, t === 5 ? 4 : 5, big ? 2.2 : 1.05, q => (e === 2 ? unit : unitOf)(q, t, side, f * CYCLE[t] / 8, atk, moving, rank, e), big ? 0.7 : 1, shade ? sw + 4 : 0); put(c, im);
    if (flash > 0.4) { // biały błysk trafienia
      if (!im.white) { const v = im.white = document.createElement('canvas'); v.width = im.v.width; v.height = im.v.height; const q = v.getContext('2d'); q.drawImage(im.v, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, v.width, v.height); }
      const o = c.globalAlpha; c.globalAlpha = o * Math.min(0.85, flash); c.drawImage(im.white, im.x, im.y, im.w, im.h); c.globalAlpha = o;
    }
  }
  // Przygotowuje obrazki zawczasu, po trochu (najwyżej ms na klatkę), żeby pierwsza duża bitwa nie haczyła.
  let todo = 0, warmEra = 2;
  function warm(ms, e = 2) {
    if (e !== warmEra) { warmEra = e; todo = 0; }
    const end = performance.now() + ms, q = document.createElement('canvas').getContext('2d');
    while (todo < 384 && performance.now() < end) { const i = todo++, t = (i >> 5) % 6; sprite(q, t, i & 1, ((i >> 1 & 7) + 0.5) * CYCLE[t] / 8, i >> 4 & 1, i < 192, false, 0, 0.42, 0, e); }
  }
  const heroSprite = (c, i) => put(c, baked('h' + i, 26, 40, 3, 1.2, q => hero(q, i)));

  // Postać o wysokości ok. 26 jednostek, stopy w (0,0), patrzy w prawo.
  function unit(c, t, side, time, atk, moving = true, rank = 0) { // rank: 0 zwykły, 1 od poz. 3 (złote zdobienia), 2 od poz. 5 (peleryna)
    const [A, B] = TEAM[side], w = moving ? Math.sin(time * 11) : 0, bob = Math.abs(w) * 1.2, s = atk ? 1 : 0;
    if (t === 5) {
      const f = Math.sin(time * 8) * 7;
      if (!bare) el(c, '#0003', 0, 0, 11, 3.5);
      c.save(); c.translate(0, -17 + f * 0.2);
      ln(c, B, 5, -7, 2, -15, 6, -21, 1); px(c, B, -20, 4, -25, -3, -18, -2);
      px(c, B, 1, -1, -5, -15 - f, -19, -13 - f, -11, 0);
      el(c, A, 0, 2, 11, 7); el(c, '#ffe2a0', 2, 5, 7, 3.5);
      ln(c, A, 6, 7, -1, 12, -9); el(c, A, 15, -11, 7, 5); el(c, A, 20, -9, 4, 3);
      px(c, '#fff3d0', 10, -14, 7, -21, 13, -16); el(c, '#fff', 16, -13, 2); el(c, INK, 16.7, -13, 1);
      px(c, A, 3, 0, 3, -18 - f, 17, -17 - f, 11, -1);
      for (const [x, y] of [[-10, -3], [-6, -5], [-2, -6]]) px(c, '#ffc83d', x - 2, y + 1, x + 2, y, x - 1, y - 5);
      for (const x of [-3, 1, 5]) ln(c, '#e0a94f', 1, x, 3, x + 2, 7.5);
      ln(c, B, 1.2, 5, -2, 14, -17 - f * 0.9); ln(c, B, 1.2, 4, -1, 9, -17.5 - f); el(c, INK, 22, -10, 0.8); ln(c, INK, 0.9, 17, -6.6, 23, -7);
      for (const x of [-4, 5]) { ln(c, B, 2.4, x, 7, x + 1, 11); ln(c, '#fff3d0', 1.2, x + 1, 11, x + 3.5, 12); }
      if (rank) { px(c, '#ffc83d', 11, -16, 13, -22, 15, -18, 17, -23, 18, -17); }
      if (s) { el(c, '#ff8a1f', 27, -8, 5, 3); el(c, '#ffe14d', 26, -8, 3, 1.8); }
      c.restore(); return;
    }
    if (!bare) el(c, '#0003', 0, 0, t === 3 || t === 4 ? 13 : 7, 3);
    if (t === 4) {
      c.save(); c.rotate(0);
      px(c, '#7a4a25', -13, -5, 13, -5, 11, -11, -11, -11); ln(c, '#5b3519', 3, -6, -10, 1, -21, 8, -10);
      c.save(); c.translate(1, -18); c.rotate(s ? 0.5 : -0.75); ln(c, '#9b6535', 3.5, 0, 7, 0, -13); el(c, '#5b3519', 0, -14, 5, 3.5); if (!s) el(c, '#8b929b', 0, -17, 4); c.restore();
      px(c, A, -11, -11, -11, -27, -1, -23.5, -11, -20); ln(c, '#5b3519', 1.5, -11, -10, -11, -27);
      for (const x of [-9, 9]) { el(c, '#3d2411', x, -4, 5); el(c, '#b98350', x, -4, 3); ln(c, '#3d2411', 1, x - 3 * Math.cos(time * 3), -4 - 3 * Math.sin(time * 3), x + 3 * Math.cos(time * 3), -4 + 3 * Math.sin(time * 3)); }
      c.restore(); return;
    }
    let y = -bob;
    if (t === 3) {
      for (const [x, k] of [[-8, 1], [-4, -1], [5, -1], [8, 1]]) ln(c, '#5a3a24', 3, x, -9 + y, x + w * k * 4, -0.5);
      el(c, '#7b5232', 0, -11 + y, 11, 5.5); px(c, '#7b5232', 6, -13 + y, 11, -23 + y, 18, -18 + y, 12, -9 + y); el(c, INK, 13, -19 + y, 1);
      ln(c, '#3c2616', 3, -10, -12 + y, -14, -5 + y); for (let i = 0; i < 4; i++) ln(c, '#3c2616', 2.6, 8 + i * 1.6, -22 + i * 1.8 + y, 6 + i * 1.2, -18 + i * 1.8 + y); ln(c, '#e8d7b8', 1, 10, -20 + y, 14.5, -15.5 + y, 17, -18 + y); el(c, '#a77a50', 15.5, -16 + y, 2.2, 1.7); px(c, A, -7, -15 + y, 5, -15 + y, 6, -7 + y, -8, -7 + y); ln(c, '#ffc83d', 1.3, -8, -7.4 + y, 6, -7.4 + y); if (rank) px(c, '#ffc83d', 13, -24 + y, 10.5, -30 + y, 15.5, -23 + y); y -= 11;
    } else { ln(c, INK, 3.4, -2.5, -5, -2.5 + w * 3, -0.8); ln(c, INK, 3.4, 2.5, -5, 2.5 - w * 3, -0.8); for (const k of [-1, 1]) ln(c, '#6b4426', 3.2, k * 2.5 - k * w * 3, -1, k * 2.5 - k * w * 3 + 1.8, -0.8); }
    if (rank > 1) px(c, '#ffc83d', -3, -14 + y, -11 - w, -2 + y, -5, -1.5 + y, 2, -12 + y);
    if (t === 1) { px(c, '#6b4426', -8, -14 + y, -4, -15 + y, -3, -6 + y, -6.5, -5.5 + y); for (const k of [-7.4, -6, -4.6]) ln(c, '#fff', 1, k, -15 + y, k - 0.6, -18 + y); }
    px(c, A, -5, -13 + y, 5, -13 + y, 6.5, -3.5 + y, -6.5, -3.5 + y); px(c, B, -6.3, -6 + y, 6.3, -6 + y, 6.5, -3.5 + y, -6.5, -3.5 + y);
    ln(c, '#5a3a24', 1.5, -5.6, -7.6 + y, 5.7, -7.6 + y); c.fillStyle = '#ffc83d'; c.fillRect(-0.6, -8.7 + y, 2.2, 2.2); if (t > 0) { px(c, '#fff', 0.5, -12.6 + y, 2.6, -11 + y, 0.5, -9.2 + y, -1.6, -11 + y); }
    for (const k of [-5.4, 5.4]) { el(c, rank ? '#ffc83d' : B, k, -12.3 + y, 2.5, 2); el(c, '#f3c49b', k * 1.12, -8 + y, 1.6); }
    el(c, '#f3c49b', 0.5, -17 + y, 5.6); el(c, '#e88f77', 0.2, -14.9 + y, 1.3, 0.8); el(c, '#e88f77', 5, -14.9 + y, 0.9, 0.8); ln(c, '#a8623f', 0.9, 2.2, -13.6 + y, 4.4, -13.7 + y); ln(c, INK, 0.9, 1.6, -18.9 + y, 3.4, -18.4 + y); el(c, INK, 2.6, -17 + y, 0.9); el(c, INK, 5, -17 + y, 0.9);
    if (t === 1) { px(c, B, -6.5, -15 + y, -5.5, -22 + y, 1, -25 + y, 7, -20 + y, 1, -20 + y, -3, -14 + y); }
    else {
      const m = t === 3 ? '#e3e7ec' : '#aeb7c2';
      c.fillStyle = m; c.beginPath(); c.arc(0.3, -18 + y, 6.4, Math.PI, 0); c.fill(); c.fillRect(-6.5, -19 + y, 13.5, 2); c.fillStyle = rank ? '#ffc83d' : '#7d8794'; c.fillRect(-6.5, -18 + y, 13.5, 1.1); for (const k of [-4.5, 0.3, 5]) el(c, '#5e6774', k, -19.4 + y, 0.6); ln(c, '#eef2f6', 1.2, -3.6, -22 + y, -1.4, -23.3 + y);
      if (t === 3) px(c, B, -1, -24 + y, -9, -30 + y, -7, -22 + y); if (t === 2) px(c, m, -3, -23 + y, 0.3, -29 + y, 3.5, -23 + y);
    }
    if (t === 0) { c.save(); c.translate(6, -9 + y); c.rotate(s ? 1.5 : 0.3); ln(c, '#f4f7fa', 2.8, 0, -2, 0, -14); ln(c, '#7a4a25', 2.4, -3, -2, 3, -2); c.restore(); el(c, B, -4, -8 + y, 4.8, 5.6); ln(c, rank ? '#ffc83d' : '#dfe5ec', 1.1, -4, -13 + y, -8.3, -10.5 + y, -8.3, -5.5 + y, -4, -2.9 + y, 0.3, -5.5 + y, 0.3, -10.5 + y, -4, -13 + y); el(c, '#ffc83d', -4, -8 + y, 1.8); el(c, '#fff', -4.5, -8.6 + y, 0.6); }
    if (t === 1) { c.strokeStyle = '#7a4a25'; c.lineWidth = 2; c.beginPath(); c.arc(4, -10 + y, 8, -1.2, 1.2); c.stroke(); ln(c, '#fff', 0.8, 6.9, -17.4 + y, s ? 7 : 2, -10 + y, 6.9, -2.6 + y); }
    if (t === 2) { const d = s ? 6 : 0; ln(c, '#7a4a25', 2, -6 + d, -4 + y, 15 + d, -17 + y); px(c, '#f4f7fa', 13 + d, -18.5 + y, 20 + d, -20 + y, 15.5 + d, -14.5 + y); }
    if (t === 3) { const d = s ? 6 : 0; ln(c, '#ffc83d', 2.4, -2 + d, -7 + y, 20 + d, -11 + y); px(c, '#f4f7fa', 19 + d, -13 + y, 25 + d, -12 + y, 19.5 + d, -9 + y); }
  }

  // ---------- wojsko pozostałych epok (e: 0 prehistoria, 1 starożytność, 3 proch, 4 nowoczesność) ----------
  const SKIN = '#f3c49b', WOOD = '#7a4a25', IRON = '#c9d0d8', GOLD = '#ffc83d';
  function man(c, y, w, coat, trim, o = {}) { // tułów, nogi i głowa; o: leg, boot, belt, bare (gołe ręce)
    for (const k of [-1, 1]) { ln(c, o.leg || INK, 3.4, k * 2.5, -5, k * 2.5 - k * w * 3, -0.8); ln(c, o.boot || '#6b4426', 3.2, k * 2.5 - k * w * 3, -1, k * 2.5 - k * w * 3 + 1.8, -0.8); }
    px(c, coat, -5, -13 + y, 5, -13 + y, 6.3, -3.5 + y, -6.3, -3.5 + y); px(c, trim, -6, -6 + y, 6, -6 + y, 6.3, -3.5 + y, -6.3, -3.5 + y); ln(c, o.belt || '#5a3a24', 1.5, -5.6, -7.6 + y, 5.7, -7.6 + y);
    for (const k of [-5.4, 5.4]) { el(c, o.bare ? SKIN : trim, k, -12.2 + y, 2.4, 2); el(c, SKIN, k * 1.12, -8 + y, 1.6); }
    el(c, SKIN, 0.5, -17 + y, 5.6); el(c, '#e88f77', 5, -14.9 + y, 0.9, 0.8); ln(c, '#a8623f', 0.9, 2.2, -13.6 + y, 4.4, -13.7 + y); el(c, INK, 2.6, -17 + y, 0.9); el(c, INK, 5, -17 + y, 0.9);
  }
  function horse(c, y, w, cloth, rank, coat = '#7b5232') {
    for (const [x, k] of [[-8, 1], [-4, -1], [5, -1], [8, 1]]) ln(c, '#4a2f1c', 3, x, -9 + y, x + w * k * 4, -0.5);
    el(c, coat, 0, -11 + y, 11, 5.5); px(c, coat, 6, -13 + y, 11, -23 + y, 18, -18 + y, 12, -9 + y); el(c, INK, 13, -19 + y, 1); ln(c, '#3c2616', 3, -10, -12 + y, -14, -5 + y);
    for (let i = 0; i < 4; i++) ln(c, '#3c2616', 2.6, 8 + i * 1.6, -22 + i * 1.8 + y, 6 + i * 1.2, -18 + i * 1.8 + y); ln(c, '#e8d7b8', 1, 10, -20 + y, 14.5, -15.5 + y, 17, -18 + y);
    if (cloth) { px(c, cloth, -7, -15 + y, 5, -15 + y, 6, -7 + y, -8, -7 + y); ln(c, GOLD, 1.3, -8, -7.4 + y, 6, -7.4 + y); } if (rank) px(c, GOLD, 13, -24 + y, 10.5, -30 + y, 15.5, -23 + y);
  }
  const wheel = (c, x, y, q, time, rim = '#3d2411', hub = '#b98350') => { el(c, rim, x, y, q); el(c, hub, x, y, q * 0.62); for (const k of [0, 1.57]) ln(c, rim, 1, x - q * 0.6 * Math.cos(time * 3 + k), y - q * 0.6 * Math.sin(time * 3 + k), x + q * 0.6 * Math.cos(time * 3 + k), y + q * 0.6 * Math.sin(time * 3 + k)); };
  function flash(c, x, y, z = 1) { el(c, '#ff8a1f', x, y, 4.5 * z, 2.6 * z); el(c, '#ffe14d', x - z, y, 2.6 * z, 1.5 * z); }
  function unitOf(c, t, side, time, atk, moving, rank, e) {
    const [A, B] = TEAM[side], w = moving ? Math.sin(time * 11) : 0, y = t < 3 ? -Math.abs(w) * 1.2 : 0, s = atk ? 1 : 0, f = Math.sin(time * 8), trim = rank ? GOLD : B;
    const cape = () => { if (rank > 1) px(c, GOLD, -3, -14 + y, -11 - w, -2 + y, -5, -1.5 + y, 2, -12 + y); };
    c.save();
    if (e === 0) {
      const FUR = '#9a6a3c', hair = q => { px(c, q, -6.5, -13 + y, -7.5, -21 + y, -3, -25 + y, 1, -23.5 + y, 5, -25 + y, 7, -20 + y, 3, -20.5 + y, -2, -19 + y, -3, -12 + y); };
      if (t < 3) {
        cape(); man(c, y, w, t ? A : FUR, t ? FUR : A, { leg: SKIN, boot: '#7b5232', bare: true });
        if (!t) { px(c, A, -5, -13 + y, -1, -13 + y, 6, -5 + y, 3, -4 + y); for (const [a, b] of [[-3, -8], [1, -11], [-1, -5]]) el(c, '#5e3d1f', a, b + y, 1.1); }
        hair(['#4a2f1c', '#8a4b22', '#2f241c'][t]); if (rank || t === 1) ln(c, t === 1 ? A : GOLD, 2, -5.5, -20 + y, 6, -20 + y);
        if (t === 0) { ln(c, '#4a2f1c', 1.6, 1, -12.5 + y, 5, -12.4 + y); c.translate(6, -9 + y); c.rotate(s ? 1.5 : 0.3); px(c, WOOD, -1.3, 1, 1.3, 1, 3.4, -13, 0, -16, -3.4, -13); for (const [a, b] of [[-2, -12], [2, -10], [0, -14]]) el(c, '#e8e0d0', a, b, 1); }
        if (t === 1) { const q = time * 11; ln(c, WOOD, 1.2, 6, -9 + y, 6 + 9 * Math.cos(q), -17 + 5 * Math.sin(q)); el(c, '#8b929b', 6 + 9 * Math.cos(q), -17 + 5 * Math.sin(q), 2.3); }
        if (t === 2) { ln(c, '#f4efe2', 1.6, -6, -24 + y, 4, -27 + y); el(c, '#f4efe2', -6, -24 + y, 1.6); el(c, '#f4efe2', 4, -27 + y, 1.6); const d = s * 6; ln(c, WOOD, 2, -7 + d, -4 + y, 14 + d, -17 + y); px(c, '#8b929b', 12 + d, -18.5 + y, 20 + d, -21 + y, 15 + d, -14 + y); }
      }
      if (t === 3) { // raptor z jeźdźcem
        const G1 = '#5f8f3e', G2 = '#3f6a2a', b = -Math.abs(w); for (const k of [-1, 1]) { ln(c, G2, 4, k * 2 - 2, -12 + b, k * 2 + k * w * 5, -6); ln(c, G2, 2.6, k * 2 + k * w * 5, -6, k * 2 + k * w * 7 + 3, -0.6); }
        ln(c, G1, 5, -4, -15 + b, -14, -16 + b); ln(c, G1, 3, -14, -16 + b, -23, -20 + b - w * 2); el(c, G1, 0, -15 + b, 9.5, 5.5, -0.2); el(c, '#c9d98a', 2, -12 + b, 6, 2.6, -0.2); ln(c, G1, 5.5, 7, -17 + b, 12, -26 + b);
        px(c, G1, 9, -30 + b, 17, -30 + b, 25, -26 + b, 24, -23.5 + b, 12, -23 + b); px(c, G2, 13, -23 + b + s * 2, 23, -22 + b + s * 3, 14, -20.5 + b + s * 2); for (const x of [17, 19.5, 22]) px(c, '#fff', x, -24 + b, x + 1.6, -24 + b, x + 0.8, -21.8 + b); el(c, '#ffe14d', 15, -27.5 + b, 1.5); el(c, INK, 15.5, -27.5 + b, 0.7);
        for (let i = 0; i < 4; i++) px(c, trim, -11 + i * 4, -19 + b, -8 + i * 4, -20 + b, -11 + i * 4, -23.5 + b); ln(c, G2, 1.6, 9, -15 + b, 13, -12 + b);
        px(c, A, -6, -20 + b, 3, -20 + b, 4, -13 + b, -7, -13 + b); c.translate(-2, -14 + b); c.scale(0.72, 0.72); man(c, 0, 0, FUR, A, { leg: SKIN, bare: true }); px(c, '#4a2f1c', -6.5, -13, -7.5, -21, -3, -25, 5, -25, 7, -20, -2, -19, -3, -12);
      }
      if (t === 4) { // mamut
        const M = '#8a5a36', D = '#63401f'; for (const [x, k] of [[-10, 1], [-4, -1], [5, 1], [10, -1]]) { ln(c, D, 6, x, -10, x + w * k * 2.5, -2.5); el(c, '#d9c9a8', x + w * k * 2.5 + 1, -1, 2, 1); }
        el(c, M, -1, -17, 15, 10.5); el(c, M, 12, -22, 8, 8.5); el(c, D, 11, -29, 5, 3.4); for (let i = 0; i < 7; i++) px(c, D, -14 + i * 4, -10, -10 + i * 4, -10, -12.5 + i * 4, -5.5); el(c, D, 7, -21, 4, 6); el(c, INK, 15, -23, 1.1);
        c.strokeStyle = M; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(18, -20); if (s) c.quadraticCurveTo(26, -20, 23, -32); else c.quadraticCurveTo(23, -12, 20, -5); c.stroke(); if (!s) el(c, '#8b929b', 21, -4, 3.6);
        c.strokeStyle = '#fff7e2'; c.lineWidth = 2.8; c.beginPath(); c.moveTo(14, -16); c.quadraticCurveTo(21, -8, 27, -15); c.stroke(); px(c, A, -9, -27.5, 4, -27.5, 6, -14, -11, -14); ln(c, trim, 1.6, -11, -14.4, 6, -14.4); px(c, A, -4, -27, -4, -40, 6, -36.5, -4, -33);
      }
      if (t === 5) { c.translate(0, -18 + f * 1.4); const q = f * 8; px(c, B, -2, -2, -8, -14 - q, -23, -9 - q, -10, 2); el(c, A, 0, 0, 9, 4); ln(c, A, 4, 6, -1, 12, -7); px(c, A, 9, -11, 17, -10, 28, -5, 14, -4); px(c, '#ffe2a0', 16, -7, 28, -5, 14, -4); px(c, trim, 11, -10, -1, -17, 8, -5); el(c, '#fff', 14, -8.5, 1.7); el(c, INK, 14.5, -8.5, 0.9); px(c, A, 4, -1, 2, -17 - q, -13, -20 - q, -6, 2); ln(c, B, 1.2, 2, -2, 1, -16 - q); for (const x of [-4, 0]) ln(c, '#5a3a24', 1.6, x, 3, x - 3, 8); if (s) el(c, '#8b929b', 1, 10, 3.6); }
    }
    if (e === 1) {
      const BR = '#d9a441';
      if (t < 3) {
        cape(); man(c, y, w, t === 1 ? '#f4efe2' : BR, A, { leg: SKIN, boot: '#8a5a2c', bare: true }); if (t === 1) px(c, A, -5, -13 + y, 0, -13 + y, 6, -6 + y, 2, -5 + y);
        if (t === 1) { ln(c, GOLD, 1.8, -5, -20 + y, 6, -20 + y); px(c, '#4a2f1c', -5.5, -13 + y, -5.5, -20 + y, 0, -23.5 + y, 6, -20.5 + y, -2, -19.5 + y); c.strokeStyle = WOOD; c.lineWidth = 2; c.beginPath(); c.arc(4, -10 + y, 8, -1.2, 1.2); c.stroke(); ln(c, '#fff', 0.8, 6.9, -17.4 + y, s ? 7 : 2, -10 + y, 6.9, -2.6 + y); }
        else { c.fillStyle = BR; c.beginPath(); c.arc(0.3, -18 + y, 6.5, Math.PI, 0); c.fill(); c.fillRect(-6.5, -19 + y, 13, 2.4); px(c, BR, -6.5, -18 + y, -3, -18 + y, -3.5, -12 + y, -6, -12.5 + y); if (t === 2) { px(c, A, -8, -16 + y, -9, -26 + y, 1, -31 + y, 8, -25 + y, 1, -26 + y, -5, -22 + y); } else for (let i = -2; i < 3; i++) ln(c, A, 2.6, i * 2, -24 + y, i * 2.6, -29.5 + y); }
        if (t === 0) { c.save(); c.translate(6, -9 + y); c.rotate(s ? 1.5 : 0.4); ln(c, '#f4f7fa', 3, 0, -2, 0, -11); ln(c, BR, 2.4, -3, -2, 3, -2); c.restore(); c.fillStyle = A; c.fillRect(-9, -15 + y, 9.5, 13); c.strokeStyle = trim === B ? BR : GOLD; c.lineWidth = 1.3; c.strokeRect(-9, -15 + y, 9.5, 13); el(c, BR, -4.2, -8.5 + y, 2.2); ln(c, BR, 1, -4.2, -14 + y, -4.2, -3 + y); }
        if (t === 2) { const d = s * 7; ln(c, WOOD, 2, -9 + d, -8 + y, 18 + d, -14 + y); px(c, '#f4f7fa', 16 + d, -16.5 + y, 24 + d, -15.6 + y, 17.5 + d, -11.5 + y); el(c, BR, -3, -8.5 + y, 6.4); el(c, A, -3, -8.5 + y, 5); px(c, '#fff', -3, -12.5 + y, 0, -5.5 + y, -1.8, -5.5 + y, -3, -9 + y, -4.2, -5.5 + y, -6, -5.5 + y); }
      }
      if (t === 3) { c.save(); c.translate(9, 0); horse(c, -Math.abs(w), w, null, rank, '#e9dfd0'); c.restore(); ln(c, WOOD, 2, -10, -9, 8, -11); c.save(); c.translate(-12, -5); c.scale(0.85, 0.85); man(c, 0, 0, BR, A, { bare: true }); c.fillStyle = BR; c.beginPath(); c.arc(0.3, -18, 6.5, Math.PI, 0); c.fill(); for (let i = -2; i < 3; i++) ln(c, A, 2.6, i * 2, -24, i * 2.6, -29.5); ln(c, WOOD, 1.8, 0 + s * 6, -8, 24 + s * 6, -17); px(c, '#f4f7fa', 22 + s * 6, -19, 30 + s * 6, -19.4, 24 + s * 6, -14.5); c.restore(); px(c, A, -22, -15, -3, -14, -5, -4, -19, -4); ln(c, trim === B ? BR : GOLD, 1.6, -22, -15, -3, -14); wheel(c, -13, -5, 5.4, time, WOOD, '#e8c98a'); }
      if (t === 4) { ln(c, WOOD, 4, -12, -6, 12, -13); ln(c, '#5b3519', 3, -4, -8, -8, -2); px(c, A, -12, -9, -2, -12, -2, -5, -12, -4); c.save(); c.translate(6, -13); c.rotate(-0.28); ln(c, WOOD, 4, -16, 0, 12, 0); ln(c, '#9b6535', 3.4, 9, 0, 4, -13); ln(c, '#9b6535', 3.4, 9, 0, 4, 11); const b = s ? 7 : -9; ln(c, '#f4efe2', 1, 4, -13, b, 0, 4, 11); if (!s) { ln(c, '#5a3a24', 2, -9, 0, 17, 0); px(c, IRON, 15, -3, 23, 0, 15, 3); } c.restore(); for (const x of [-9, 6]) wheel(c, x, -4, 5, time); ln(c, '#5b3519', 1.5, -12, -10, -12, -28); px(c, A, -12, -28, -1, -24.5, -12, -21); if (rank) el(c, GOLD, -12, -29, 2); }
      if (t === 5) { c.translate(0, -17 + f * 1.4); const q = f * 7; px(c, B, 0, -1, -6, -15 - q, -20, -14 - q, -11, 1); ln(c, '#c98f3c', 2.4, -10, 1, -18, -2, -21, -7 + f); el(c, '#7b4a1e', -21, -8 + f, 2.4); el(c, '#d9a441', -1, 2, 11, 5.6); for (const x of [-7, -3, 6]) ln(c, '#c98f3c', 3, x, 5, x + 2, 11); ln(c, '#f7f2e6', 7, 7, -1, 12, -9); el(c, '#f7f2e6', 14, -11, 6, 5); px(c, GOLD, 18, -14, 26, -9, 18, -7.5); el(c, INK, 15.5, -12, 1.1); px(c, '#f7f2e6', 9, -14, 7, -20, 13, -16); px(c, A, 4, 0, 4, -18 - q, 9, -21 - q, -11, -17 - q, -5, 1); for (const x of [-7, -2, 3]) ln(c, trim, 1.2, 1, -2, x, -16 - q); if (s) ln(c, '#fff', 1.6, 24, -2, 29, 3); }
    }
    if (e === 3) {
      const gun = (d, bay) => { ln(c, WOOD, 3, -4 + d, -5 + y, 5 + d, -9.5 + y); ln(c, '#59616b', 2, 4 + d, -9 + y, 18 + d, -14 + y); if (bay) ln(c, '#f4f7fa', 1.8, 18 + d, -14 + y, 25 + d, -16.5 + y); };
      if (t < 3) {
        cape(); man(c, y, w, A, t ? B : '#fff', { leg: '#f4efe2', boot: INK }); ln(c, '#fff', 1.6, -4, -13 + y, 4, -5 + y); if (t) ln(c, '#fff', 1.6, 4, -13 + y, -4, -5 + y); for (const k of [-5.4, 5.4]) el(c, GOLD, k, -12.6 + y, 2.4, 1.3);
        if (t === 0) { px(c, INK, -9, -19 + y, 9, -19 + y, 6, -23 + y, 0, -26 + y, -6, -23 + y); ln(c, GOLD, 1.2, -9, -19.4 + y, 9, -19.4 + y); px(c, trim === B ? '#fff' : GOLD, -5, -22 + y, -12, -29 + y, -3, -25 + y); c.translate(6, -9 + y); c.rotate(s ? 1.5 : 0.5); ln(c, '#f4f7fa', 1.8, 0, -2, 0, -17); c.strokeStyle = GOLD; c.lineWidth = 1.6; c.beginPath(); c.arc(0, -1, 3, 0, Math.PI); c.stroke(); }
        if (t === 1) { el(c, B, 0.5, -20.5 + y, 10.5, 2.8); el(c, B, 0.5, -23 + y, 5.5, 4); px(c, rank ? GOLD : '#fff', -4, -23 + y, -14, -26 + y, -9, -20 + y); ln(c, '#4a2f1c', 1.5, 1.5, -14.8 + y, 5.5, -14.8 + y); gun(0, 0); if (s) flash(c, 22, -15 + y, 1.1); }
        if (t === 2) { px(c, '#2b2320', -6.5, -18 + y, -7, -29 + y, -3, -33 + y, 4, -33 + y, 7.5, -29 + y, 7, -18 + y); el(c, GOLD, 4, -22 + y, 2.2); ln(c, A, 2.4, -6, -31 + y, -7, -26 + y); gun(s * 6, 1); }
      }
      if (t === 3) { // husarz ze skrzydłami
        const b = -Math.abs(w); horse(c, b, w, A, rank, '#5e3d25'); c.save(); c.translate(-1, -11 + b);
        for (const k of [0, 5]) { c.strokeStyle = WOOD; c.lineWidth = 2; c.beginPath(); c.moveTo(-5 - k, -4); c.quadraticCurveTo(-13 - k, -20, -3 - k, -31); c.stroke(); for (let i = 0; i < 6; i++) ln(c, i % 2 ? '#fff' : '#e6dccb', 2.6, -8 - k - (i < 3 ? i : 5 - i), -9 - i * 4, -14 - k, -11 - i * 4.4); }
        man(c, 0, 0, IRON, A, {}); c.fillStyle = IRON; c.beginPath(); c.arc(0.3, -18, 6.5, Math.PI, 0); c.fill(); px(c, GOLD, -1.5, -24, 0, -29, 2, -24); ln(c, GOLD, 1.4, -6, -18.4, 7, -18.4); el(c, GOLD, 0, -10, 1.8); const d = s * 6; ln(c, WOOD, 2.2, -4 + d, -6, 26 + d, -15); px(c, '#f4f7fa', 24 + d, -17, 31 + d, -17, 26 + d, -12.5); px(c, A, 20 + d, -14, 14 + d, -21, 11 + d, -11.5); c.restore();
      }
      if (t === 4) { px(c, WOOD, -16, -3, 2, -11, 6, -7, -13, -1); c.save(); c.translate(1 - s * 3, -12); c.rotate(-0.24); c.fillStyle = '#4a515c'; c.beginPath(); c.moveTo(-10, -5); c.lineTo(18, -3.4); c.lineTo(18, 3.4); c.lineTo(-10, 5); c.arc(-10, 0, 5, 1.57, 4.71); c.fill(); for (const x of [-6, 4, 17]) ln(c, rank ? GOLD : '#2f353e', 2, x, -4.6, x, 4.6); ln(c, '#8b95a3', 1.4, -8, -3, 14, -2); if (s) flash(c, 24, 0, 1.8); c.restore(); wheel(c, 1, -6, 7, time); ln(c, '#5b3519', 1.5, -13, -4, -13, -26); px(c, A, -13, -26, -2, -22.5, -13, -19); el(c, '#2f353e', -19, -2.5, 2.8); el(c, '#2f353e', -22.5, -2.5, 2.8); el(c, '#2f353e', -20.7, -7, 2.8); }
      if (t === 5) { c.translate(0, f * 1.2); el(c, A, 0, -31, 13.5, 14); px(c, A, -10, -22, 10, -22, 3.5, -12, -3.5, -12); for (const k of [-1, 1]) { c.fillStyle = '#f4efe2'; c.beginPath(); c.ellipse(k * 5.5, -31, 2.8, 13, k * -0.08, 0, 7); c.fill(); } el(c, trim, 0, -45, 3, 1.4); ln(c, GOLD, 2, -9.5, -22, 9.5, -22); for (const k of [-3, 3]) ln(c, WOOD, 0.9, k * 1.2, -13, k, -7); c.fillStyle = '#b98350'; c.fillRect(-5, -7, 10, 7.5); ln(c, WOOD, 1.4, -5, -7, 5, -7); ln(c, WOOD, 0.8, -5, -3.5, 5, -3.5); el(c, SKIN, 0.5, -9.5, 2.6); px(c, INK, -3, -11, 4, -11, 0.5, -14); flash(c, 0, -13.4, 0.5); if (s) el(c, '#2f353e', 7, 1, 2.6); }
    }
    if (e === 4) {
      const OL = side ? '#a05a48' : '#54759c', OD = side ? '#6e3a2f' : '#344d6d', ST = '#39414b';
      if (t < 3) {
        cape(); man(c, y, w, OL, A, { leg: OD, boot: '#2b2320', belt: '#2b2320' }); px(c, OD, -4.6, -12.6 + y, 4.6, -12.6 + y, 5, -7.8 + y, -5, -7.8 + y); for (const x of [-3, 0, 3]) ln(c, '#8d9a6b', 1.6, x, -10.6 + y, x, -9 + y);
        if (t === 1) { px(c, A, -7, -19 + y, 7, -19.6 + y, 5, -23.5 + y, -5, -24 + y, -9, -21 + y); el(c, GOLD, 3.5, -21 + y, 1.2); } else { c.fillStyle = OL; c.beginPath(); c.arc(0.3, -18 + y, 7, Math.PI, 0); c.fill(); c.fillRect(-7, -19 + y, 14.5, 2.2); ln(c, A, 2, -6.5, -20.4 + y, 7, -20.4 + y); ln(c, OD, 1, -5.6, -18 + y, -2, -12.4 + y); if (rank) el(c, GOLD, 0.5, -23 + y, 1.5); }
        if (t === 0) { ln(c, ST, 3.4, 0, -8 + y, 12, -10 + y); ln(c, ST, 1.8, 11, -10 + y, 18, -11 + y); ln(c, ST, 2.6, 6, -8.5 + y, 7, -4.5 + y); if (s) flash(c, 22, -11.5 + y); }
        if (t === 1) { ln(c, WOOD, 3, -3, -7 + y, 5, -9 + y); ln(c, ST, 1.8, 4, -9.5 + y, 23, -13.5 + y); ln(c, ST, 2.6, 5, -12.4 + y, 10, -13.4 + y); if (s) flash(c, 27, -14.5 + y, 0.9); }
        if (t === 2) { ln(c, OD, 6, -11, -16 + y, 15, -19 + y); ln(c, OL, 3.4, -10, -16.6 + y, 14, -19.4 + y); if (s) { flash(c, -15, -15.6 + y, 1.3); } else px(c, '#e2492f', 15, -22 + y, 22, -19.8 + y, 15, -16 + y); el(c, SKIN, 5, -14 + y, 1.7); }
      }
      if (t === 3) { // czołg
        c.fillStyle = '#23282e'; c.beginPath(); c.ellipse(0, -5, 18, 5.4, 0, 0, 7); c.fill(); for (let i = -2; i < 3; i++) { el(c, '#5a626d', i * 6.4, -4.6, 3); el(c, '#23282e', i * 6.4 + Math.cos(time * 11) * 1.4, -4.6 + Math.sin(time * 11) * 1.4, 0.8); } px(c, OL, -19, -9, 19, -9, 15, -15, -16, -15); px(c, A, -17.4, -11, 17.4, -11, 16.4, -13, -16.7, -13);
        const d = -s * 3; ln(c, OD, 4, 6 + d, -19, 27 + d, -21); ln(c, OD, 5.4, 25 + d, -20.8, 27 + d, -21); px(c, OL, -10, -15, 9, -15, 7, -23, -7, -23); el(c, OD, -2, -23, 4, 1.6); px(c, '#fff', -1, -21.6, 0.4, -18.4, -2.6, -20.4, 0.8, -20.4, -2.4, -18.4); ln(c, ST, 1, -7, -23, -9, -36); px(c, A, -9, -36, -1, -33.6, -8.6, -31); if (rank) ln(c, GOLD, 1.6, -7, -16, 8, -16); if (s) flash(c, 31, -21.4, 1.6);
      }
      if (t === 4) { px(c, OD, -20, -2, -4, -9, 0, -6, -16, 0); c.save(); c.translate(0, -11); c.rotate(-0.62); ln(c, OL, 5, -9 - s * 3, 0, 14 - s * 3, 0); ln(c, OD, 3.4, 12 - s * 3, 0, 27 - s * 3, 0); ln(c, ST, 5, 27 - s * 3, 0, 29 - s * 3, 0); ln(c, rank ? GOLD : A, 5.4, 3, 0, 5, 0); if (s) flash(c, 33, 0, 1.8); c.restore(); px(c, OL, -5, -8, 3, -20, 9, -18, 8, -6); px(c, A, -3, -11, 2, -18.4, 7.6, -16.6, 7, -11); wheel(c, 1, -5.4, 6, time, '#23282e', '#7d8794'); }
      if (t === 5) { c.translate(0, -16 + f * 1); px(c, OL, -6, -3, -26, -7, -27, -4, -6, 3); px(c, A, -24, -6, -30, -14, -26, -14, -21, -6); ln(c, ST, 1.6, -27 - 4 * Math.cos(time * 8), -8 - 4 * Math.sin(time * 8), -27 + 4 * Math.cos(time * 8), -8 + 4 * Math.sin(time * 8)); el(c, OL, 2, 0, 13, 7.4); px(c, '#9fd8f2', 6, -5.6, 13.6, -2.6, 14.6, 1, 6, 1); ln(c, OD, 1, 9.6, -4.6, 9.6, 1); px(c, A, -9, 0, 4, 1, 3, 4, -7, 4); ln(c, ST, 1.8, -7, 10, 11, 10, 14, 8); for (const x of [-3, 6]) ln(c, ST, 1.6, x, 6, x, 10); ln(c, ST, 2, 1, -7, 1, -12); const q = Math.abs(Math.cos(time * 4)) * 22 + 5; ln(c, '#59616b', 2.4, 1 - q, -12, 1 + q, -12); el(c, trim, 1, -12, 2); ln(c, ST, 2.4, 6, 6, 14, 6); if (s) flash(c, 19, 6, 1.1); }
    }
    c.restore();
  }

  // Popiersie bohatera: stopy w (0,0), wysokość ok. 32.
  function hero(c, i) {
    const R = [['#6b3fa0', '#452570'], ['#8fd3f4', '#3f8fc0'], ['#d9a11e', '#8c6206'], ['#2f7d5b', '#1b4f39']][i];
    px(c, R[0], -6, -14, 6, -14, 10, 0, -10, 0); px(c, R[1], -9.3, -3, 9.3, -3, 10, 0, -10, 0);
    if (i === 1) { px(c, '#f4fbff', -7, -24, 7, -24, 8.5, -10, -8.5, -10); }
    el(c, '#f3c49b', 0, -18, 6);
    if (i === 0) { px(c, '#f2f2f2', -5.5, -17, 5.5, -17, 0, -5); px(c, R[1], -9, -21, 9, -21, 2, -38); el(c, '#ffc83d', 1, -28, 1.7); ln(c, '#7a4a25', 2, 12, 0, 12, -24); el(c, '#ff7a1a', 12, -26, 3.6); el(c, '#ffe14d', 12, -26, 1.8); }
    if (i === 1) { px(c, '#f4fbff', -6, -22, 0, -20, 6, -22, 4, -25, -4, -25); px(c, '#ffc83d', -6, -23, -7, -31, -3, -27, 0, -33, 3, -27, 7, -31, 6, -23); ln(c, '#dff5ff', 2, 12, 0, 12, -22); px(c, '#6cc7ff', 12, -31, 16, -25, 12, -19, 8, -25); }
    if (i === 2) { c.fillStyle = '#c9d0d8'; c.beginPath(); c.arc(0, -19, 7, Math.PI, 0); c.fill(); c.fillRect(-7, -20, 14, 2.4); px(c, '#e2492f', -2, -25, -10, -34, 6, -34, 3, -25); ln(c, '#7a4a25', 2, 12, 0, 12, -32); px(c, '#e2492f', 12, -32, 23, -28, 12, -23); }
    if (i === 3) { px(c, R[1], -9, -21, 9, -21, 6, -24, 5, -31, -5, -31, -6, -24); c.fillStyle = '#ffc83d'; c.fillRect(-5.6, -25, 11.2, 2); px(c, '#5a3a24', -4, -15.5, 4, -15.5, 3, -13.5, -3, -13.5); el(c, '#b98350', 11, -5, 6, 5.5); ln(c, '#5a3a24', 2, 8, -10.5, 14, -10.5); el(c, '#ffc83d', 11, -5, 2.6); }
    el(c, INK, -2.2, -18.5, 0.95); el(c, INK, 2.4, -18.5, 0.95);
  }

  function pine(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#39456826'; c.beginPath(); c.ellipse(11, 2, 17, 4, 0.12, 0, 7); c.fill(); put(c, baked('pine', 14, 36, 2, 1.3, q => tree(q, 0, 0, 1), 0.7)); c.restore();
  }
  function tree(c, x, y, s) { c.fillStyle = '#5b3519'; c.fillRect(x - 1.5 * s, y - 5 * s, 3 * s, 5 * s);
    for (const [h, w] of [[4, 10], [11, 8], [18, 6]]) { px(c, '#1c5a49', x - w * s, y - h * s, x + w * s, y - h * s, x, y - (h + 13) * s); px(c, '#fffdf7', x, y - (h + 13) * s, x + w * .5 * s, y - (h + 6) * s, x + w * .1 * s, y - (h + 7.5) * s, x - w * .5 * s, y - (h + 6) * s); }
  }
  function wall(c, x, y, w, h, stone, dark) { // blanki
    c.fillStyle = stone; c.fillRect(x, y, w, h); const n = Math.max(3, Math.round(w / 9)) | 1, q = w / n;
    for (let i = 0; i < n; i += 2) c.fillRect(x + i * q, y - 5, q, 6);
    c.fillStyle = '#fffdf7'; for (let i = 0; i < n; i += 2) c.fillRect(x + i * q, y - 6.5, q, 2.5);
    c.fillStyle = dark; for (let r = 0; r * 9 + 7 < h; r++) for (let k = r & 1; k * 14 + 8 < w; k += 2) c.fillRect(x + 3 + k * 14, y + 5 + r * 9, 7, 2);
  }
  function flag(c, x, y, side, t, s = 1) { ln(c, '#4b3420', 2, x, y, x, y - 24 * s); const f = Math.sin(t * 4 + x) * 2; px(c, TEAM[side][0], x, y - 24 * s, x + 9 * s, y - 22 * s + f, x + 17 * s, y - 20 * s - f, x + 9 * s, y - 15 * s + f, x, y - 14 * s); }
  function castle(c, x, y, side, hp, t, s, e = 2, z = 0) {
    c.save(); c.translate(x, y); c.scale(s, s); glow(c, 6, 3, 92, '57,69,104', 0.35);
    flag(c, 0, -44, side, t, 1.2); put(c, baked('castle' + [side, hp < 0.6, e, z], 78, 74, 6, s, q => { keep(q, side, hp, e); for (let i = 0; i < z; i++) for (const k of [-1, 1]) px(q, '#ffc83d', k * 58 - 6 + i * 4, -10, k * 58 - 4.4 + i * 4, -14, k * 58 - 2.8 + i * 4, -10, k * 58 - 4.4 + i * 4, -6); }, 1));
    for (const k of [-1, 1]) glow(c, k * 58, -28, 13 + Math.sin(t * 5 + k) * 1.5, '255,190,70', 0.55);
    if (hp < 0.35) for (const k of [-40, 30]) { const f = Math.sin(t * 13 + k) * 3; glow(c, k, -36, 34, '255,120,30', 0.6); for (let i = 0; i < 4; i++) { const q = (t * 0.5 + i / 4) % 1; glow(c, k + Math.sin(i * 9 + t) * 6 + q * 14, -46 - q * 46, 8 + q * 14, '60,56,64', 0.5 * (1 - q)); } px(c, '#ff7a1a', k - 8, -26, k - 3, -44 - f, k + 2, -36, k + 6, -48 + f, k + 10, -26); px(c, '#ffdf4d', k - 4, -26, k + 1, -36 + f, k + 6, -26); }
    c.restore();
  }
  function keep(c, side, hp, e) {
    const [A, B] = TEAM[side];
    if (e === 0) { // palisada, namioty ze skór i jaskinia
      const stake = (x, h, q) => { px(c, q, x - 3.4, 1, x - 3.4, -h, x, -h - 7, x + 3.4, -h, x + 3.4, 1); px(c, '#fffdf7', x - 2, -h - 3, x, -h - 7, x + 2, -h - 3); };
      px(c, '#8a8078', -26, 0, -22, -34, -8, -50, 10, -47, 24, -32, 27, 0); px(c, '#a39a90', -22, -34, -8, -50, 0, -30, -14, -20); px(c, '#fffdf7', -17, -40, -8, -50, 10, -47, 16, -41, 4, -43, -6, -45);
      for (let i = 0; i < 15; i++) if (Math.abs(-52 + i * 7.4) > 14) stake(-52 + i * 7.4, 25 + (i * 7 % 5), i % 2 ? '#8a5a30' : '#75491f'); ln(c, '#d9c39a', 2.4, -52, -15, -15, -15); ln(c, '#d9c39a', 2.4, 15, -15, 52, -15);
      for (const k of [-1, 1]) { px(c, '#c59a63', k * 58 - 17, 1, k * 58, -54, k * 58 + 17, 1); px(c, A, k * 58 - 12.4, -14, k * 58 - 9, -25, k * 58 + 9, -25, k * 58 + 12.4, -14); for (const q of [-3, 3]) ln(c, '#5b3519', 2, k * 58, -52, k * 58 + q * 1.6, -62); el(c, '#ffd45e', k * 58, -28, 3, 4); px(c, '#4b2f1a', k * 58 - 5, 1, k * 58, -13, k * 58 + 5, 1); }
      c.fillStyle = '#2b1d12'; c.beginPath(); c.arc(0, -12, 12, Math.PI, 0); c.lineTo(13, 1); c.lineTo(-13, 1); c.fill(); el(c, '#f4efe2', 0, -31, 5.4, 5); c.fillStyle = '#f4efe2'; c.fillRect(-3, -28, 6, 4); for (const k of [-2.2, 2.2]) el(c, INK, k, -31, 1.5); for (const k of [-1, 1]) { c.strokeStyle = '#f4efe2'; c.lineWidth = 2.4; c.beginPath(); c.arc(k * 11, -33, 6, k > 0 ? 0 : 0.9, k > 0 ? 2.2 : Math.PI); c.stroke(); }
    } else if (e === 1) { // świątynia z kolumnami
      const S1 = '#e6d3a8', S2 = '#bfa574'; wall(c, -58, -28, 116, 29, S1, S2); c.fillStyle = S1; c.fillRect(-27, -42, 54, 43); px(c, S1, -31, -42, 0, -58, 31, -42); px(c, A, -21, -44, 0, -54.6, 21, -44); px(c, '#fffdf7', -31, -42, 0, -58, 31, -42, 27, -42, 0, -55, -27, -42); el(c, GOLD, 0, -47, 2.8);
      for (const x of [-23, -16, 16, 23]) { c.fillStyle = '#f7ecd0'; c.fillRect(x - 2.6, -39, 5.2, 39); c.fillStyle = S2; c.fillRect(x + 0.6, -39, 1.2, 39); c.fillRect(x - 3.8, -41, 7.6, 2.4); c.fillRect(x - 3.8, -1, 7.6, 2); }
      for (const k of [-1, 1]) { wall(c, k * 58 - 12, -44, 24, 46, '#efdfb8', S2); el(c, A, k * 58, -48, 12, 9); c.fillStyle = '#efdfb8'; c.fillRect(k * 58 - 14, -48, 28, 4.4); el(c, '#fffdf7', k * 58, -55, 7, 2.6); el(c, GOLD, k * 58, -59, 2); el(c, '#ffd45e', k * 58, -28, 3, 5); px(c, A, k * 36 - 5, -23, k * 36 + 5, -23, k * 36 + 5, -8, k * 36, -4, k * 36 - 5, -8); el(c, GOLD, k * 36, -15, 2.4); }
      c.fillStyle = '#6b4426'; c.fillRect(-10.6, -26, 21.2, 27); for (const x of [-5, 0, 5]) ln(c, '#3f2614', 1.2, x, -25, x, 0); for (const x of [-7, 7]) for (const v of [-20, -12, -4]) el(c, GOLD, x, v, 1);
    } else if (e === 3) { // ceglana twierdza z działami
      const S1 = '#b56a4c', S2 = '#87452f'; wall(c, -20, -48, 40, 48, '#a65c40', S2); wall(c, -58, -28, 116, 29, S1, S2); px(c, S1, -46, 1, -40, -20, -24, -20, -18, 1); px(c, S1, 46, 1, 40, -20, 24, -20, 18, 1); c.fillStyle = '#efe2cc'; c.fillRect(-58, -23, 116, 2.4); c.fillRect(-20, -40, 40, 2.4); el(c, '#fffdf7', 0, -33, 5.4); c.strokeStyle = GOLD; c.lineWidth = 1.4; c.beginPath(); c.arc(0, -33, 5.4, 0, 7); c.stroke(); ln(c, INK, 1.2, 0, -36.4, 0, -33, 2.6, -32);
      for (const k of [-1, 1]) { wall(c, k * 58 - 12, -42, 24, 44, '#c07a5b', S2); c.fillStyle = '#efe2cc'; c.fillRect(k * 58 - 13, -38, 26, 2.4); el(c, A, k * 58, -51, 12, 10); px(c, A, k * 58 - 7, -58, k * 58 + 7, -58, k * 58, -70); el(c, '#fffdf7', k * 58 - 2, -57.6, 6, 2.6); el(c, GOLD, k * 58, -70, 1.8); el(c, '#ffd45e', k * 58, -28, 3, 5); el(c, '#2b1d12', k * 32, -10, 5, 4.4); ln(c, '#4a515c', 5, k * 32, -10, k * 32 + k * 5, -9); el(c, '#23282e', k * 32 + k * 6.4, -8.8, 2.2); }
      c.fillStyle = '#4b2f1a'; c.beginPath(); c.arc(0, -13, 12, Math.PI, 0); c.lineTo(12, 1); c.lineTo(-12, 1); c.fill(); c.strokeStyle = '#efe2cc'; c.lineWidth = 2.6; c.beginPath(); c.arc(0, -13, 13, Math.PI, 0); c.stroke(); for (const i of [-6, 0, 6]) ln(c, '#2e1b0d', 1.2, i, -20, i, 0);
    } else if (e === 4) { // betonowa baza z radarem
      const S1 = '#a9b0b5', S2 = '#7f888f', G1 = '#8fd3f0'; c.fillStyle = '#bcc3c7'; c.fillRect(-22, -48, 44, 49); c.fillStyle = G1; for (const v of [-44, -36]) for (let i = 0; i < 5; i++) c.fillRect(-18.5 + i * 7.6, v, 6, 5.4); c.fillStyle = '#fffdf7'; c.fillRect(-23, -50.4, 46, 3); px(c, S1, -62, 1, -58, -28, 58, -28, 62, 1); c.fillStyle = '#fffdf7'; c.fillRect(-58, -30, 116, 3); c.fillStyle = A; c.fillRect(-59, -23, 118, 4.4);
      for (let i = 0; i < 5; i++) for (const k of [-1, 1]) ln(c, S2, 1, k * (18 + i * 8), -18, k * (18 + i * 8), 0);
      for (const k of [-1, 1]) { c.fillStyle = '#c5cbcf'; c.fillRect(k * 58 - 11, -50, 22, 51); c.fillStyle = A; c.fillRect(k * 58 - 14, -55, 28, 6); c.fillStyle = '#fffdf7'; c.fillRect(k * 58 - 14, -57, 28, 2.6); c.fillStyle = G1; c.fillRect(k * 58 - 12, -49, 24, 7); for (const v of [-34, -16]) { c.fillStyle = v === -34 ? '#ffd45e' : S2; c.fillRect(k * 58 - 6, v, 12, 4.4); } }
      ln(c, '#59616b', 1.6, 58, -57, 58, -70); el(c, '#e2492f', 58, -71, 1.8); ln(c, '#59616b', 2.4, -58, -57, -58, -62); c.fillStyle = '#eef1f3'; c.beginPath(); c.arc(-56, -65, 9, 0.6, 3.7); c.fill(); ln(c, '#59616b', 1.4, -59, -62, -51, -70);
      c.fillStyle = '#4a515c'; c.fillRect(-13, -21, 26, 22); for (let i = 0; i < 4; i++) px(c, i % 2 ? INK : GOLD, -13 + i * 6.5, -21, -6.5 + i * 6.5, -21, -8.5 + i * 6.5, -16.6, -13 + i * 6.5, -16.6); for (const v of [-13, -8, -3]) ln(c, '#30363e', 1.4, -11, v, 11, v);
    }
    if (e !== 2) { if (hp < 0.6) { ln(c, '#3b3434', 2.5, -36, -26, -30, -15, -36, -8, -31, 0); ln(c, '#3b3434', 2, 40, -26, 34, -14, 38, -6); } return; }
    const st = '#aaa3a0', dk = '#857d7c'; wall(c, -20, -46, 40, 46, '#98908f', dk);
    wall(c, -58, -28, 116, 29, st, dk);
    for (const k of [-1, 1]) { wall(c, k * 58 - 12, -42, 24, 44, '#b8b1ad', dk); px(c, TEAM[side][0], k * 58 - 15, -46, k * 58 + 15, -46, k * 58, -68); px(c, '#fffdf7', k * 58, -68, k * 58 + 8, -57, k * 58 + 1, -59, k * 58 - 8, -57); el(c, '#ffd45e', k * 58, -28, 3, 5); }
    c.fillStyle = '#4b2f1a'; c.beginPath(); c.arc(0, -13, 12, Math.PI, 0); c.lineTo(12, 1); c.lineTo(-12, 1); c.fill(); for (const i of [-6, 0, 6]) ln(c, '#2e1b0d', 1.2, i, -20, i, 0);
    if (hp < 0.6) { ln(c, '#4a4343', 2.5, -36, -26, -30, -15, -36, -8, -31, 0); ln(c, '#4a4343', 2, 40, -26, 34, -14, 38, -6); }
  }
  const STONE = [['#9a6a3c', '#6b4420'], ['#efdfb8', '#bfa574'], ['#b8b1ad', '#857d7c'], ['#c07a5b', '#87452f'], ['#bcc3c7', '#7f888f']];
  function tower(c, x, y, side, lv, hp, t, s, e = 2) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (!lv) { el(c, '#c9bfb2', 0, 0, 10, 4); for (const k of [-6, 0, 6]) el(c, '#978e88', k, -1 - (k ? 0 : 1.5), 3.4, 2.6); c.restore(); return; }
    const h = 20 + lv * 7; glow(c, 4, 1, 21, '57,69,104', 0.5); flag(c, 0, -h, side, t, 0.75);
    put(c, baked('tower' + [side, lv, e], 14, h + 9, 4, s * 1.1, q => { wall(q, -10, -h, 20, h, ...STONE[e]); q.fillStyle = TEAM[side][1]; q.fillRect(-10, -h + 9, 20, 5); for (let i = 0; i < lv; i++) el(q, '#ffc83d', (i - (lv - 1) / 2) * 6, -h + 11.5, 1.9); }));
    if (hp < 100) hpbar(c, 0, -h - 26, hp, side, 24); c.restore();
  }
  function hpbar(c, x, y, hp, side, w) { const q = w * Math.max(0, hp) / 100; c.fillStyle = INK; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 5); c.fillStyle = TEAM[side][0]; c.fillRect(x - w / 2, y, q, 3); c.fillStyle = '#ffffff66'; c.fillRect(x - w / 2, y, q, 1); }
  return { unit, sprite, warm, setRes, glow, hero, heroSprite, pine, castle, tower, hpbar, el, ln, px, TEAM };
})();
