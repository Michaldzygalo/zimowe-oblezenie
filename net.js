// Łączność. Na stronie gry telefony próbują dwóch dróg naraz:
//  1. PeerJS: bezpośrednio telefon z telefonem (najszybciej, ale nie każda sieć pozwala),
//  2. MQTT: przez publiczny serwer pośredni (działa też między Wi-Fi a danymi komórkowymi).
// Wewnątrz claude.ai działa kanał "room".
// host(code, onMsg) -> { send(stan) }   join(code, onState, onStatus) -> { send(wiadomość) }
const Net = (() => {
  const HOSTED = 'https://claude.ai/artifact/LQuS1rkfLmPrFmBJaRkkqJ';
  const inClaude = !!window.claude?.use, PRE = 'zimowe-oblezenie-4-';
  const opts = window.PEER_OPTS || {}, BROKERS = window.MQTT_URLS || ['wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const load = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('Nie udało się wczytać gry. Odśwież stronę.')); document.head.append(s); });
  const VER = 11; // podbij razem z ?v= w index.html: link z numerem omija starą stronę w pamięci telefonu
  const url = code => (inClaude ? HOSTED : location.origin + location.pathname + '?w=' + VER) + '#' + code;

  // Najmniejszy klient MQTT 3.1.1 (QoS 0), sam wznawia połączenie.
  function mqtt(address, sub, onData, onUp) {
    const enc = new TextEncoder(), dec = new TextDecoder();
    let ws, up = false, dead = false, buf = new Uint8Array(), ping, heard = 0, wait = 2000;
    const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    const packet = (type, body) => { const len = []; let n = body.length; do { len.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); const out = new Uint8Array(1 + len.length + body.length); out.set([type, ...len]); out.set(body, 1 + len.length); return out; };
    const read = () => {
      for (;;) {
        let len = 0, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i]; len += (b & 127) * 128 ** (i - 1); i++; } while (b & 128 && i < 5);
        if (buf.length < i + len) return;
        const type = buf[0] >> 4, body = buf.subarray(i, i + len); buf = buf.slice(i + len);
        if (type === 2) { if (body[1]) return ws.close(); ws.send(packet(0x82, [0, 1, ...str(sub), 0])); }
        if (type === 9) { up = true; wait = 2000; onUp?.(); }
        if (type === 3) { const t = 2 + (body[0] << 8 | body[1]); try { onData(JSON.parse(dec.decode(body.subarray(t)))); } catch {} }
      }
    };
    const open = () => {
      if (dead) return;
      let me; try { me = ws = new WebSocket(address, 'mqtt'); } catch { return; }
      me.binaryType = 'arraybuffer'; buf = new Uint8Array(); heard = Date.now();
      me.onopen = () => me.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('zo' + Math.random().toString(36).slice(2, 14))]));
      me.onmessage = e => { heard = Date.now(); const d = new Uint8Array(e.data), n = new Uint8Array(buf.length + d.length); n.set(buf); n.set(d, buf.length); buf = n; read(); };
      me.onclose = () => { if (me !== ws) return; up = false; if (!dead) { setTimeout(open, wait); wait = Math.min(30000, wait * 2); } };
    };
    const restart = () => { up = false; const old = ws; ws = null; try { old?.close(); } catch {} open(); };
    ping = setInterval(() => { if (Date.now() - heard > 25000) restart(); else if (up) ws.send(packet(0xC0, [])); }, 10000);
    open();
    return {
      send: (topic, d) => { if (up && ws.readyState === 1 && ws.bufferedAmount < 30000) ws.send(packet(0x30, new Uint8Array([...str(topic), ...enc.encode(JSON.stringify(d))]))); },
      restart, up: () => up, close: () => { dead = true; clearInterval(ping); setTimeout(() => { try { ws?.close(); } catch {} }, 200); },
    };
  }

  async function room(code) {
    const r = await claude.use('room');
    if (!r) throw Error('Tu nie można połączyć graczy. Zaloguj się na Claude albo zagraj w trening.');
    return r.join('gra-' + code);
  }
  async function host(code, onMsg) {
    if (inClaude) {
      const r = await room(code);
      r.onPeers(ch => { for (const p of ch.peers) if (!p.sameTab && p.presence.c) onMsg(p.presence.c); });
      return { send: s => r.presence({ h: s }).catch(() => {}), close: () => r.leave() };
    }
    const conns = new Set(), base = PRE + code; let peer, relays = [];
    const direct = load('peerjs.min.js').then(() => new Promise((ok, no) => {
      const p = peer = new Peer(base, opts);
      p.on('open', ok);
      p.on('error', e => no(e.type === 'unavailable-id' ? Object.assign(e, { taken: 1 }) : e));
      p.on('disconnected', () => setTimeout(() => p.destroyed || !p.disconnected || p.reconnect(), 700));
      p.on('connection', c => { c.on('open', () => conns.add(c)); c.on('data', onMsg); c.on('close', () => conns.delete(c)); });
    }));
    const relayed = new Promise(ok => {
      relays = BROKERS.map(b => { const r = { last: 0 }; r.link = mqtt(b, base + '/c', m => { r.last = Date.now(); onMsg(m); }, ok); return r; });
    });
    const close = () => { peer?.destroy(); relays.forEach(r => r.link.close()); };
    try {
      await Promise.race([
        direct.catch(e => { if (e.taken) throw e; return relayed; }), relayed.then(() => Promise.race([direct.catch(e => { if (e.taken) throw e; }), new Promise(ok => setTimeout(ok, 4000))])),
        new Promise((_, no) => setTimeout(() => no(Error('Brak połączenia z internetem.')), 14000)),
      ]);
    } catch (e) { close(); throw e; }
    return {
      send: s => {
        for (const c of conns) if (c.open && (c.dataChannel?.bufferedAmount || 0) < 60000) c.send(s);
        for (const r of relays) if (Date.now() - r.last < 10000) r.link.send(base + '/h', s); // tylko gdy ktoś z tej drogi korzysta
      },
      wake: () => { if (peer && !peer.destroyed && !peer.disconnected) peer.disconnect(); relays.forEach(r => r.link.restart()); }, close, info: () => [!!peer?.open, relays.some(r => r.link.up())],
    };
  }
  async function join(code, onState, onStatus) {
    if (inClaude) {
      const r = await room(code);
      r.onPeers(ch => { const h = ch.peers.find(p => !p.sameTab && p.presence.h); if (h) onState(h.presence.h); });
      return { send: m => r.presence({ c: m }).catch(() => {}), close: () => r.leave() };
    }
    const base = PRE + code; let peer, conn, dead = false, timer, relays = [], direct = false;
    const stopRelays = () => { relays.forEach(r => r.close()); relays = []; };
    const startRelays = () => { if (!dead && !relays.length) relays = BROKERS.map((b, k) => mqtt(b, base + '/h', s => {
      if (direct) return;
      if (relays.length > 1) { relays.forEach((r, i) => i === k || r.close()); relays = [relays[k]]; k = 0; } // zostaje pierwszy, który odpowiedział
      onState(s);
    })); };
    const open = () => {
      if (dead) return;
      clearTimeout(timer); direct = false; startRelays(); peer?.destroy(); peer = new Peer(undefined, opts);
      const me = peer, again = () => { if (me === peer && !dead) { direct = false; startRelays(); clearTimeout(timer); timer = setTimeout(open, 4000); } };
      timer = setTimeout(open, 20000);
      peer.on('open', () => {
        const c = conn = me.connect(base, { reliable: true, serialization: 'json' });
        c.on('open', () => clearTimeout(timer)); c.on('data', s => { if (!direct) { direct = true; stopRelays(); } onState(s); }); c.on('close', again); c.on('error', again);
      });
      peer.on('error', e => { if (e.type === 'peer-unavailable') onStatus('Szukam gry… Gospodarz musi mieć na ekranie stronę z kodem ' + code.toUpperCase() + '.'); again(); });
    };
    startRelays(); load('peerjs.min.js').then(open, () => {});
    return { send: m => { if (conn?.open) conn.send(m); if (!direct) relays.forEach(r => r.send(base + '/c', m)); }, poke: () => { stopRelays(); startRelays(); if (window.Peer) open(); }, close: () => { dead = true; clearTimeout(timer); stopRelays(); setTimeout(() => peer?.destroy(), 200); }, info: () => [!!peer?.open, relays.some(r => r.up())] };
  }
  return { host, join, url, inClaude };
})();
