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
    if (cache.size > 700) cache.clear();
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
  function sprite(c, t, side, time, atk, moving = true, big = false, rank = 0, shade = 0.42, flash = 0) {
    const f = moving || t > 3 ? Math.floor(time / CYCLE[t] * 8 % 8 + 8) % 8 : 0, w = t > 2 ? 32 : 24, sw = t === 5 ? 14 : t > 2 ? 14 : 8;
    const e = baked([t, side, f, atk ? 1 : 0, moving ? 1 : 0, big, rank, shade ? 1 : 0].join(), w, t === 5 ? 48 : t === 3 ? 46 : 36, t === 5 ? 4 : 5, big ? 2.2 : 1.05, q => unit(q, t, side, f * CYCLE[t] / 8, atk, moving, rank), big ? 0.7 : 1, shade ? sw + 4 : 0); put(c, e);
    if (flash > 0.4) { // biały błysk trafienia
      if (!e.white) { const v = e.white = document.createElement('canvas'); v.width = e.v.width; v.height = e.v.height; const q = v.getContext('2d'); q.drawImage(e.v, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, v.width, v.height); }
      const o = c.globalAlpha; c.globalAlpha = o * Math.min(0.85, flash); c.drawImage(e.white, e.x, e.y, e.w, e.h); c.globalAlpha = o;
    }
  }
  // Przygotowuje obrazki zawczasu, po trochu (najwyżej ms na klatkę), żeby pierwsza duża bitwa nie haczyła.
  let todo = 0;
  function warm(ms) {
    const end = performance.now() + ms, q = document.createElement('canvas').getContext('2d');
    while (todo < 384 && performance.now() < end) { const i = todo++, t = (i >> 5) % 6; sprite(q, t, i & 1, ((i >> 1 & 7) + 0.5) * CYCLE[t] / 8, i >> 4 & 1, i < 192); }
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
  function castle(c, x, y, side, hp, t, s) {
    c.save(); c.translate(x, y); c.scale(s, s); glow(c, 6, 3, 92, '57,69,104', 0.35);
    flag(c, 0, -44, side, t, 1.2); put(c, baked('castle' + side + (hp < 0.6), 78, 72, 6, s, q => keep(q, side, hp), 1));
    for (const k of [-1, 1]) glow(c, k * 58, -28, 13 + Math.sin(t * 5 + k) * 1.5, '255,190,70', 0.55);
    if (hp < 0.35) for (const k of [-40, 30]) { const f = Math.sin(t * 13 + k) * 3; glow(c, k, -36, 34, '255,120,30', 0.6); for (let i = 0; i < 4; i++) { const q = (t * 0.5 + i / 4) % 1; glow(c, k + Math.sin(i * 9 + t) * 6 + q * 14, -46 - q * 46, 8 + q * 14, '60,56,64', 0.5 * (1 - q)); } px(c, '#ff7a1a', k - 8, -26, k - 3, -44 - f, k + 2, -36, k + 6, -48 + f, k + 10, -26); px(c, '#ffdf4d', k - 4, -26, k + 1, -36 + f, k + 6, -26); }
    c.restore();
  }
  function keep(c, side, hp) {
    const st = '#aaa3a0', dk = '#857d7c'; wall(c, -20, -46, 40, 46, '#98908f', dk);
    wall(c, -58, -28, 116, 29, st, dk);
    for (const k of [-1, 1]) { wall(c, k * 58 - 12, -42, 24, 44, '#b8b1ad', dk); px(c, TEAM[side][0], k * 58 - 15, -46, k * 58 + 15, -46, k * 58, -68); px(c, '#fffdf7', k * 58, -68, k * 58 + 8, -57, k * 58 + 1, -59, k * 58 - 8, -57); el(c, '#ffd45e', k * 58, -28, 3, 5); }
    c.fillStyle = '#4b2f1a'; c.beginPath(); c.arc(0, -13, 12, Math.PI, 0); c.lineTo(12, 1); c.lineTo(-12, 1); c.fill(); for (const i of [-6, 0, 6]) ln(c, '#2e1b0d', 1.2, i, -20, i, 0);
    if (hp < 0.6) { ln(c, '#4a4343', 2.5, -36, -26, -30, -15, -36, -8, -31, 0); ln(c, '#4a4343', 2, 40, -26, 34, -14, 38, -6); }
  }
  function tower(c, x, y, side, lv, hp, t, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (!lv) { el(c, '#c9bfb2', 0, 0, 10, 4); for (const k of [-6, 0, 6]) el(c, '#978e88', k, -1 - (k ? 0 : 1.5), 3.4, 2.6); c.restore(); return; }
    const h = 20 + lv * 7; glow(c, 4, 1, 21, '57,69,104', 0.5); flag(c, 0, -h, side, t, 0.75);
    put(c, baked('tower' + side + lv, 14, h + 9, 4, s * 1.1, q => { wall(q, -10, -h, 20, h, '#b8b1ad', '#857d7c'); q.fillStyle = TEAM[side][1]; q.fillRect(-10, -h + 9, 20, 5); for (let i = 0; i < lv; i++) el(q, '#ffc83d', (i - (lv - 1) / 2) * 6, -h + 11.5, 1.9); }));
    if (hp < 100) hpbar(c, 0, -h - 26, hp, side, 24); c.restore();
  }
  function hpbar(c, x, y, hp, side, w) { const q = w * Math.max(0, hp) / 100; c.fillStyle = INK; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 5); c.fillStyle = TEAM[side][0]; c.fillRect(x - w / 2, y, q, 3); c.fillStyle = '#ffffff66'; c.fillRect(x - w / 2, y, q, 1); }
  return { unit, sprite, warm, setRes, glow, hero, heroSprite, pine, castle, tower, hpbar, el, ln, px, TEAM };
})();
