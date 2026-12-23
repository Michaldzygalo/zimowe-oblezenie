// Łączność. Wszędzie działa PeerJS (telefon z telefonem); wewnątrz claude.ai kanał "room".
// host(code, onMsg) -> { send(stan) }   join(code, onState, onStatus) -> { send(wiadomość) }
const Net = (() => {
  const HOSTED = 'https://claude.ai/artifact/LQuS1rkfLmPrFmBJaRkkqJ';
  const inClaude = !!window.claude?.use, PRE = 'zimowe-oblezenie-2-';
  const opts = window.PEER_OPTS || {};
  const load = src => new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('Nie udało się wczytać gry. Odśwież stronę.')); document.head.append(s); });
  const url = code => (inClaude ? HOSTED : location.href.split('#')[0]) + '#' + code;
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
    await load('peerjs.min.js');
    const conns = new Set();
    const peer = await new Promise((ok, no) => {
      const p = new Peer(PRE + code, opts), to = setTimeout(() => no(Error('Brak połączenia z internetem.')), 12000);
      p.on('open', () => { clearTimeout(to); ok(p); });
      p.on('error', e => { clearTimeout(to); no(e.type === 'unavailable-id' ? Object.assign(e, { taken: 1 }) : Error('Brak połączenia z internetem.')); });
      p.on('disconnected', () => setTimeout(() => p.destroyed || p.reconnect(), 1500));
      p.on('connection', c => { c.on('open', () => conns.add(c)); c.on('data', onMsg); c.on('close', () => conns.delete(c)); });
    });
    return { send: s => { for (const c of conns) if (c.open && (c.dataChannel?.bufferedAmount || 0) < 60000) c.send(s); }, close: () => peer.destroy() };
  }
  async function join(code, onState, onStatus) {
    if (inClaude) {
      const r = await room(code);
      r.onPeers(ch => { const h = ch.peers.find(p => !p.sameTab && p.presence.h); if (h) onState(h.presence.h); });
      return { send: m => r.presence({ c: m }).catch(() => {}), close: () => r.leave() };
    }
    await load('peerjs.min.js');
    let peer, conn, dead = false, timer;
    const open = () => {
      if (dead) return;
      clearTimeout(timer); peer?.destroy(); peer = new Peer(undefined, opts);
      const me = peer, again = () => { if (me === peer && !dead) { clearTimeout(timer); timer = setTimeout(open, 2500); } };
      timer = setTimeout(open, 12000);
      peer.on('open', () => {
        const c = conn = me.connect(PRE + code, { reliable: true, serialization: 'json' });
        c.on('open', () => clearTimeout(timer)); c.on('data', onState); c.on('close', again); c.on('error', again);
      });
      peer.on('error', e => { onStatus(e.type === 'peer-unavailable' ? 'Nie ma gry o tym kodzie. Szukam dalej…' : 'Łączę ponownie…'); again(); });
    };
    open();
    return { send: m => { if (conn?.open) conn.send(m); }, poke: open, close: () => { dead = true; clearTimeout(timer); peer?.destroy(); } };
  }
  return { host, join, url, inClaude };
})();
