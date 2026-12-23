// Rysowanie: tło, zamki, wieże i postacie. Wszystko z kształtów, bez obrazków.
const Draw = (() => {
  const TEAM = [['#3f83e6', '#1f4f9d'], ['#e2492f', '#96281a']], INK = '#1b2430';
  const px = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); p.forEach((v, i) => i % 2 || (i ? c.lineTo(v, p[i + 1]) : c.moveTo(v, p[1]))); c.closePath(); c.fill(); };
  const el = (c, f, x, y, a, b = a, r = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); };
  const ln = (c, s, w, ...p) => { c.strokeStyle = s; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); p.forEach((v, i) => i % 2 || (i ? c.lineTo(v, p[i + 1]) : c.moveTo(v, p[1]))); c.stroke(); };

  // Postać o wysokości ok. 26 jednostek, stopy w (0,0), patrzy w prawo.
  function unit(c, t, side, time, atk, moving = true) {
    const [A, B] = TEAM[side], w = moving ? Math.sin(time * 11) : 0, bob = Math.abs(w) * 1.2, s = atk ? 1 : 0;
    if (t === 5) {
      const f = Math.sin(time * 8) * 7;
      el(c, '#0003', 0, 0, 11, 3.5);
      c.save(); c.translate(0, -17 + f * 0.2);
      ln(c, B, 5, -7, 2, -15, 6, -21, 1); px(c, B, -20, 4, -25, -3, -18, -2);
      px(c, B, 1, -1, -5, -15 - f, -19, -13 - f, -11, 0);
      el(c, A, 0, 2, 11, 7); el(c, '#ffe2a0', 2, 5, 7, 3.5);
      ln(c, A, 6, 7, -1, 12, -9); el(c, A, 15, -11, 7, 5); el(c, A, 20, -9, 4, 3);
      px(c, '#fff3d0', 10, -14, 7, -21, 13, -16); el(c, '#fff', 16, -13, 2); el(c, INK, 16.7, -13, 1);
      px(c, A, 3, 0, 3, -18 - f, 17, -17 - f, 11, -1);
      if (s) { el(c, '#ff8a1f', 27, -8, 5, 3); el(c, '#ffe14d', 26, -8, 3, 1.8); }
      c.restore(); return;
    }
    el(c, '#0003', 0, 0, t === 3 || t === 4 ? 13 : 7, 3);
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
      ln(c, '#3c2616', 3, -10, -12 + y, -14, -5 + y); px(c, A, -7, -15 + y, 5, -15 + y, 6, -7 + y, -8, -7 + y); y -= 11;
    } else { ln(c, INK, 3.4, -2.5, -5, -2.5 + w * 3, -0.8); ln(c, INK, 3.4, 2.5, -5, 2.5 - w * 3, -0.8); }
    px(c, A, -5, -13 + y, 5, -13 + y, 6.5, -3.5 + y, -6.5, -3.5 + y); px(c, B, -6.3, -6 + y, 6.3, -6 + y, 6.5, -3.5 + y, -6.5, -3.5 + y);
    el(c, '#f3c49b', 0.5, -17 + y, 5.6); el(c, INK, 2.6, -17 + y, 0.9); el(c, INK, 5, -17 + y, 0.9);
    if (t === 1) { px(c, B, -6.5, -15 + y, -5.5, -22 + y, 1, -25 + y, 7, -20 + y, 1, -20 + y, -3, -14 + y); }
    else {
      const m = t === 3 ? '#e3e7ec' : '#aeb7c2';
      c.fillStyle = m; c.beginPath(); c.arc(0.3, -18 + y, 6.4, Math.PI, 0); c.fill(); c.fillRect(-6.5, -19 + y, 13.5, 2);
      if (t === 3) px(c, B, -1, -24 + y, -9, -30 + y, -7, -22 + y); if (t === 2) px(c, m, -3, -23 + y, 0.3, -29 + y, 3.5, -23 + y);
    }
    if (t === 0) { c.save(); c.translate(6, -9 + y); c.rotate(s ? 1.5 : 0.3); ln(c, '#f4f7fa', 2.8, 0, -2, 0, -14); ln(c, '#7a4a25', 2.4, -3, -2, 3, -2); c.restore(); el(c, B, -4, -8 + y, 4.8, 5.6); el(c, '#ffc83d', -4, -8 + y, 1.8); }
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
    el(c, '#3e4a6428', x + 3 * s, y, 9 * s, 3 * s); c.fillStyle = '#5b3519'; c.fillRect(x - 1.5 * s, y - 5 * s, 3 * s, 5 * s);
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
    c.save(); c.translate(x, y); c.scale(s, s); const st = '#aaa3a0', dk = '#857d7c';
    el(c, '#3e4a6433', 0, 2, 76, 9); flag(c, 0, -44, side, t, 1.2); wall(c, -20, -46, 40, 46, '#98908f', dk);
    wall(c, -58, -28, 116, 29, st, dk);
    for (const k of [-1, 1]) { wall(c, k * 58 - 12, -42, 24, 44, '#b8b1ad', dk); px(c, TEAM[side][0], k * 58 - 15, -46, k * 58 + 15, -46, k * 58, -68); px(c, '#fffdf7', k * 58, -68, k * 58 + 8, -57, k * 58 + 1, -59, k * 58 - 8, -57); el(c, '#ffd45e', k * 58, -28, 3, 5); }
    c.fillStyle = '#4b2f1a'; c.beginPath(); c.arc(0, -13, 12, Math.PI, 0); c.lineTo(12, 1); c.lineTo(-12, 1); c.fill(); for (const i of [-6, 0, 6]) ln(c, '#2e1b0d', 1.2, i, -20, i, 0);
    if (hp < 0.6) { ln(c, '#4a4343', 2.5, -36, -26, -30, -15, -36, -8, -31, 0); ln(c, '#4a4343', 2, 40, -26, 34, -14, 38, -6); }
    if (hp < 0.35) for (const k of [-40, 30]) { const f = Math.sin(t * 13 + k) * 3; px(c, '#ff7a1a', k - 8, -26, k - 3, -44 - f, k + 2, -36, k + 6, -48 + f, k + 10, -26); px(c, '#ffdf4d', k - 4, -26, k + 1, -36 + f, k + 6, -26); }
    c.restore();
  }
  function tower(c, x, y, side, lv, hp, t, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (!lv) { el(c, '#c9bfb2', 0, 0, 10, 4); for (const k of [-6, 0, 6]) el(c, '#978e88', k, -1 - (k ? 0 : 1.5), 3.4, 2.6); c.restore(); return; }
    const h = 20 + lv * 7; el(c, '#3e4a6433', 0, 1, 15, 5); flag(c, 0, -h, side, t, 0.75); wall(c, -10, -h, 20, h, '#b8b1ad', '#857d7c');
    c.fillStyle = TEAM[side][1]; c.fillRect(-10, -h + 9, 20, 5); for (let i = 0; i < lv; i++) el(c, '#ffc83d', (i - (lv - 1) / 2) * 6, -h + 11.5, 1.9);
    if (hp < 100) hpbar(c, 0, -h - 26, hp, side, 24); c.restore();
  }
  function hpbar(c, x, y, hp, side, w) { c.fillStyle = INK; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 5); c.fillStyle = TEAM[side][0]; c.fillRect(x - w / 2, y, w * Math.max(0, hp) / 100, 3); }
  return { unit, hero, pine, castle, tower, hpbar, el, ln, px, TEAM };
})();
