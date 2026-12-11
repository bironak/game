/* Hidden Bonding games add-on: Tic-Tac-Toe, Hand Cricket, Battleship.
   Needs the one-line hook in poll() (see instructions). No backend changes. */
(function () {
  const GP = '@@G';
  const NAMES = { ttt: 'Tic-Tac-Toe', cri: 'Hand Cricket', bs: 'Battleship',
    c4: 'Connect 4', rps: 'Rock-Paper-Scissors', mem: 'Memory Match', snl: 'Snakes & Ladders' };
  let G = null;   // {type, peerId, peerName, me, phase: menu|wait|invited|play|end, st, msg}
  const GM = {};

  /* ---------- UI ---------- */
  const css = document.createElement('style');
  css.textContent =
    '#gm{position:fixed;inset:0;background:rgba(0,0,0,.45);display:grid;place-items:center;padding:16px;z-index:6}' +
    '#gB>button{display:block;width:100%;margin:4px 0}' +
    '.gg{display:grid;gap:4px;justify-content:center;margin:6px 0}' +
    '.gg button{width:46px;height:46px;padding:0;font-size:1.2rem}' +
    '.gg.t button{width:74px;height:74px;font-size:2.2rem}' +
    '.gg.s{gap:2px}.gg.s button{width:30px;height:30px;font-size:.6rem;border-radius:6px}' +
    '.gg.c button{width:40px;height:40px;font-size:1.3rem;border-radius:50%}' +
    '.gn{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0}' +
    '.gn button{width:48px;height:48px;padding:0;font-size:1.2rem}' +
    '#gStat{text-align:center;font-weight:600}' +
    '.gl{text-align:center;font-size:.85rem;color:var(--soft)}';
  document.head.append(css);

  const gm = document.createElement('div');
  gm.id = 'gm'; gm.hidden = true;
  gm.innerHTML = '<div class="box"><h2 id="gT"></h2><div id="gStat"></div><div id="gB"></div><div class="row" id="gF"></div></div>';
  document.body.append(gm);

  const btn = document.createElement('button');
  btn.id = 'gameBtn'; btn.className = 'tool'; btn.textContent = '🎮'; btn.title = 'Play a game';
  btn.setAttribute('aria-label', 'Play a game');
  $('clip').after(btn);

  const el = (t, x, f, c) => {
    const e = document.createElement(t);
    if (x != null) e.textContent = x;
    if (f) e.onclick = f;
    if (c) e.className = c;
    return e;
  };
  const peerOf = n => users.find(u => u.name === n);
  const raw = (id, o) => call('send', S.code, S.id, id, GP + JSON.stringify(o), null)
    .catch(e => { $('err').textContent = clean(e); });
  const tx = o => raw(G.peerId, o);
  const nm = i => i === G.me ? 'You' : G.peerName;

  function init() { G.phase = 'play'; G.st = GM[G.type].init(); }

  function show() {
    if (!G) return;
    gm.hidden = false;
    const B = $('gB'), F = $('gF');
    B.textContent = ''; F.textContent = '';
    $('gT').textContent = G.type ? NAMES[G.type] : 'Play with ' + G.peerName;
    let stat = '';
    if (G.phase === 'menu') {
      Object.keys(NAMES).forEach(k => B.append(el('button', NAMES[k], () => {
        G.type = k; G.phase = 'wait'; G.seed = Math.floor(Math.random() * 2147483647); tx({ a: 'inv', t: k, sd: G.seed }); show();
      })));
    } else if (G.phase === 'wait') {
      stat = 'Waiting for ' + G.peerName + ' to accept…';
    } else if (G.phase === 'invited') {
      stat = G.peerName + ' invites you to play ' + NAMES[G.type];
      F.append(el('button', 'Decline', () => { tx({ a: 'dec' }); G = null; gm.hidden = true; }),
        el('button', 'Accept', () => { tx({ a: 'acc' }); init(); show(); }, 'main'));
      return $('gStat').textContent = stat;
    } else if (G.phase === 'end') {
      stat = G.msg;
    } else {
      stat = GM[G.type].draw(B);
      if (G.st.w !== null) F.append(el('button', 'Play again', () => { G.seed = Math.floor(Math.random() * 2147483647); init(); tx({ a: 'rs', sd: G.seed }); show(); }, 'main'));
    }
    $('gStat').textContent = stat;
    F.append(el('button', G.phase === 'play' ? 'Leave game' : 'Close', () => {
      if (G.phase === 'wait' || G.phase === 'play') tx({ a: 'quit' });
      G = null; gm.hidden = true;
    }));
  }

  btn.onclick = () => {
    if (G && G.phase !== 'menu') { show(); return; }
    const u = S && S.sel && !isGroupKey(S.sel) && userOf(S.sel);
    if (!u) { $('err').textContent = 'Open a private chat with someone who is in the room to play a game.'; return; }
    G = { peerId: u.id, peerName: u.name, me: 0, phase: 'menu' };
    show();
  };

  // Called from poll() for every game message
  window.gameRecv = function (m) {
    const d = JSON.parse(m.text.slice(GP.length)), peer = peerOf(m.fromName);
    if (d.a === 'inv') {
      if (!peer || !NAMES[d.t]) return;
      if (G && G.phase === 'play' && G.peerName !== m.fromName) { raw(peer.id, { a: 'dec' }); return; }
      G = { peerId: peer.id, peerName: m.fromName, me: 1, type: d.t, phase: 'invited', seed: d.sd };
      show(); toast(m.fromName + ' invited you to ' + NAMES[d.t]);
      return;
    }
    if (!G || G.peerName !== m.fromName) return;
    if (d.a === 'acc' && G.phase === 'wait') { init(); show(); }
    else if (d.a === 'dec') { G.phase = 'end'; G.msg = G.peerName + ' declined.'; show(); }
    else if (d.a === 'quit') { G.phase = 'end'; G.msg = G.peerName + ' left the game.'; show(); }
    else if (d.a === 'rs' && G.phase === 'play') { G.seed = d.sd; init(); show(); }
    else if (G.phase === 'play') { GM[G.type].recv(d); show(); }
  };

  const result = s => s.w === 'd' ? "It's a draw!" : s.w === G.me ? 'You win! 🎉' : G.peerName + ' wins';

  /* ---------- Tic-Tac-Toe (host = X, moves first) ---------- */
  const L = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  GM.ttt = {
    init: () => ({ b: Array(9).fill(''), t: 0, w: null }),
    move(i) {
      const s = G.st;
      if (s.w !== null || s.b[i]) return;
      s.b[i] = s.t ? 'O' : 'X';
      if (L.some(l => l.every(k => s.b[k] === s.b[i]))) s.w = s.t;
      else if (s.b.every(Boolean)) s.w = 'd';
      else s.t = 1 - s.t;
    },
    recv(d) { if (d.a === 'm') this.move(d.i); },
    draw(B) {
      const s = G.st, g = el('div', null, null, 'gg t');
      g.style.gridTemplateColumns = 'repeat(3,auto)';
      s.b.forEach((v, i) => g.append(el('button', v, () => {
        if (s.t === G.me && s.w === null && !s.b[i]) { this.move(i); tx({ a: 'm', i }); show(); }
      })));
      B.append(g);
      if (s.w !== null) return result(s);
      return s.t === G.me ? 'Your turn (' + (G.me ? 'O' : 'X') + ')' : G.peerName + "'s turn";
    }
  };

  /* ---------- Hand Cricket (host bats first; same number = OUT) ---------- */
  GM.cri = {
    init: () => ({ inn: 1, bat: 0, runs: [0, 0], p: [null, null], target: 0, log: 'Pick 1–6. Same number = OUT!', w: null }),
    pick(who, n) {
      const s = G.st;
      s.p[who] = n;
      if (s.p[0] === null || s.p[1] === null) return;
      const bt = s.bat, bw = 1 - bt, a = s.p[bt], b = s.p[bw];
      s.p = [null, null];
      if (a === b) {
        s.log = 'Both chose ' + a + ' — OUT! ' + nm(bt) + ' scored ' + s.runs[bt];
        if (s.inn === 1) { s.inn = 2; s.bat = bw; s.target = s.runs[bt] + 1; }
        else s.w = s.runs[bt] === s.target - 1 ? 'd' : bw;
      } else {
        s.runs[bt] += a;
        s.log = nm(bt) + ' hit ' + a + ' (bowler chose ' + b + ')';
        if (s.inn === 2 && s.runs[bt] >= s.target) s.w = bt;
      }
    },
    recv(d) { if (d.a === 'p') this.pick(1 - G.me, d.n); },
    draw(B) {
      const s = G.st;
      B.append(el('div', 'You ' + s.runs[G.me] + '  –  ' + s.runs[1 - G.me] + ' ' + G.peerName +
        (s.inn === 2 ? '   (target ' + s.target + ')' : ''), null, 'gl'), el('div', s.log, null, 'gl'));
      const row = el('div', null, null, 'gn');
      for (let n = 1; n <= 6; n++) {
        const b = el('button', n, () => { this.pick(G.me, n); tx({ a: 'p', n }); show(); });
        b.disabled = s.w !== null || s.p[G.me] !== null;
        row.append(b);
      }
      B.append(row);
      if (s.w !== null) return result(s);
      const role = s.bat === G.me ? '🏏 You are batting' : '⚾ You are bowling';
      return role + (s.p[G.me] !== null ? ' — waiting for ' + G.peerName + '…' : ' — choose a number');
    }
  };

  /* ---------- Battleship (6x6, ships placed randomly, host shoots first) ---------- */
  const N = 6;
  function place() {
    const sh = new Set();
    [3, 3, 2, 2].forEach(len => {
      for (;;) {
        const h = Math.random() < .5;
        const r = Math.floor(Math.random() * (h ? N : N - len + 1));
        const c = Math.floor(Math.random() * (h ? N - len + 1 : N));
        const cells = [];
        for (let k = 0; k < len; k++) cells.push(h ? r * N + c + k : (r + k) * N + c);
        if (!cells.some(x => sh.has(x))) { cells.forEach(x => sh.add(x)); break; }
      }
    });
    return sh;
  }
  GM.bs = {
    init: () => ({ ships: place(), hit: new Set(), shots: {}, t: 0, w: null }),
    recv(d) {
      const s = G.st;
      if (d.a === 's') {
        const h = s.ships.has(d.i);
        s.hit.add(d.i);
        const lost = [...s.ships].every(x => s.hit.has(x));
        tx({ a: 'r', i: d.i, h, l: lost });
        if (lost) s.w = 1 - G.me; else s.t = G.me;
      } else if (d.a === 'r') {
        s.shots[d.i] = d.h;
        if (d.l) s.w = G.me;
      }
    },
    draw(B) {
      const s = G.st;
      const grid = (label, cell, click) => {
        B.append(el('div', label, null, 'gl'));
        const g = el('div', null, null, 'gg');
        g.style.gridTemplateColumns = 'repeat(' + N + ',auto)';
        for (let i = 0; i < N * N; i++) {
          const b = el('button', cell(i), click ? () => click(i) : null);
          if (!click) b.disabled = true;
          g.append(b);
        }
        B.append(g);
      };
      grid('Enemy waters (tap to fire)',
        i => s.shots[i] === undefined ? '' : s.shots[i] ? '💥' : '•',
        i => {
          if (s.t === G.me && s.w === null && s.shots[i] === undefined) { s.t = 1 - G.me; tx({ a: 's', i }); show(); }
        });
      grid('Your fleet',
        i => s.ships.has(i) ? (s.hit.has(i) ? '💥' : '🚢') : (s.hit.has(i) ? '•' : ''), null);
      if (s.w !== null) return s.w === G.me ? 'You sank the whole fleet! 🎉' : G.peerName + ' sank your fleet';
      return s.t === G.me ? 'Your turn: fire!' : G.peerName + ' is aiming…';
    }
  };

  const rng = a => () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const dot = i => i ? '🟡' : '🔴';   // host = red, guest = yellow

  /* ---------- Connect 4 (host = red, moves first) ---------- */
  GM.c4 = {
    init: () => ({ b: Array(42).fill(-1), t: 0, w: null }),
    move(c) {
      const s = G.st;
      if (s.w !== null) return;
      let r = 5;
      while (r >= 0 && s.b[r * 7 + c] !== -1) r--;
      if (r < 0) return;
      s.b[r * 7 + c] = s.t;
      const win = [[0, 1], [1, 0], [1, 1], [1, -1]].some(([dr, dc]) => {
        let n = 1;
        [1, -1].forEach(sg => {
          let rr = r + dr * sg, cc = c + dc * sg;
          while (rr >= 0 && rr < 6 && cc >= 0 && cc < 7 && s.b[rr * 7 + cc] === s.t) { n++; rr += dr * sg; cc += dc * sg; }
        });
        return n >= 4;
      });
      if (win) s.w = s.t;
      else if (s.b.every(x => x !== -1)) s.w = 'd';
      else s.t = 1 - s.t;
    },
    recv(d) { if (d.a === 'm') this.move(d.c); },
    draw(B) {
      const s = G.st, g = el('div', null, null, 'gg c');
      g.style.gridTemplateColumns = 'repeat(7,auto)';
      s.b.forEach((v, i) => g.append(el('button', v === -1 ? '' : dot(v), () => {
        const c = i % 7;
        if (s.t === G.me && s.w === null) { this.move(c); tx({ a: 'm', c }); show(); }
      })));
      B.append(g);
      if (s.w !== null) return result(s);
      return s.t === G.me ? 'Your turn ' + dot(G.me) : G.peerName + "'s turn";
    }
  };

  /* ---------- Rock-Paper-Scissors (first to 3) ---------- */
  const HAND = ['✊', '✋', '✌️'];
  GM.rps = {
    init: () => ({ p: [null, null], sc: [0, 0], log: 'First to 3 wins. Pick one!', w: null }),
    pick(who, n) {
      const s = G.st;
      s.p[who] = n;
      if (s.p[0] === null || s.p[1] === null) return;
      const a = s.p[0], b = s.p[1];
      s.p = [null, null];
      const mine = G.me ? b : a, theirs = G.me ? a : b;
      if (a === b) { s.log = HAND[mine] + ' vs ' + HAND[theirs] + ' — tie, go again'; return; }
      const win = (a - b + 3) % 3 === 1 ? 0 : 1;
      s.sc[win]++;
      s.log = HAND[mine] + ' vs ' + HAND[theirs] + ' — ' + nm(win) + ' won the round';
      if (s.sc[win] >= 3) s.w = win;
    },
    recv(d) { if (d.a === 'p') this.pick(1 - G.me, d.n); },
    draw(B) {
      const s = G.st;
      B.append(el('div', 'You ' + s.sc[G.me] + '  –  ' + s.sc[1 - G.me] + ' ' + G.peerName, null, 'gl'), el('div', s.log, null, 'gl'));
      const row = el('div', null, null, 'gn');
      HAND.forEach((h, n) => {
        const b = el('button', h, () => { this.pick(G.me, n); tx({ a: 'p', n }); show(); });
        b.disabled = s.w !== null || s.p[G.me] !== null;
        b.style.fontSize = '1.8rem'; b.style.width = b.style.height = '64px';
        row.append(b);
      });
      B.append(row);
      if (s.w !== null) return result(s);
      return s.p[G.me] !== null ? 'Waiting for ' + G.peerName + '…' : 'Choose your hand';
    }
  };

  /* ---------- Memory Match (same shuffled cards on both sides via shared seed) ---------- */
  const FACES = ['🐶', '🐱', '🦊', '🐼', '🐸', '🦁', '🐙', '🦄'];
  GM.mem = {
    init() {
      const r = rng(G.seed || 1), deck = FACES.concat(FACES);
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      return { deck, done: Array(16).fill(-1), open: [], t: 0, sc: [0, 0], w: null };
    },
    flip(i) {
      const s = G.st;
      if (s.w !== null || s.done[i] !== -1 || s.open.includes(i) || s.open.length >= 2) return;
      s.open.push(i);
      if (s.open.length < 2) return;
      const [a, b] = s.open;
      if (s.deck[a] === s.deck[b]) {
        s.done[a] = s.done[b] = s.t; s.sc[s.t]++; s.open = [];
        if (s.done.every(x => x !== -1)) s.w = s.sc[0] === s.sc[1] ? 'd' : s.sc[0] > s.sc[1] ? 0 : 1;
      } else {
        setTimeout(() => { if (G && G.st === s) { s.open = []; s.t = 1 - s.t; show(); } }, 1000);
      }
    },
    recv(d) { if (d.a === 'f') this.flip(d.i); },
    draw(B) {
      const s = G.st, g = el('div', null, null, 'gg');
      g.style.gridTemplateColumns = 'repeat(4,auto)';
      s.deck.forEach((f, i) => {
        const up = s.open.includes(i) || s.done[i] !== -1;
        const b = el('button', up ? f : '❓', () => {
          if (s.t === G.me && s.w === null && s.open.length < 2) { this.flip(i); tx({ a: 'f', i }); show(); }
        });
        b.style.width = b.style.height = '58px'; b.style.fontSize = '1.6rem';
        if (s.done[i] !== -1) b.className = 'me';
        g.append(b);
      });
      B.append(el('div', 'You ' + s.sc[G.me] + '  –  ' + s.sc[1 - G.me] + ' ' + G.peerName, null, 'gl'), g);
      if (s.w !== null) return result(s);
      return s.t === G.me ? 'Your turn: flip two cards' : G.peerName + ' is flipping…';
    }
  };

  /* ---------- Snakes & Ladders (reach 100; a 6 gives another roll) ---------- */
  const LAD = { 4: 25, 13: 46, 27: 55, 40: 62, 50: 69, 71: 91 };
  const SNK = { 17: 7, 34: 12, 54: 36, 62: 19, 87: 24, 95: 75, 98: 79 };
  GM.snl = {
    init: () => ({ pos: [0, 0], t: 0, log: 'Roll the dice! Reach 100 to win.', w: null }),
    roll(r) {
      const s = G.st, who = s.t;
      if (s.w !== null) return;
      let np = s.pos[who] + r, note = '';
      if (np > 100) np = s.pos[who];
      else if (LAD[np]) { note = ' 🪜 ladder to ' + LAD[np]; np = LAD[np]; }
      else if (SNK[np]) { note = ' 🐍 snake to ' + SNK[np]; np = SNK[np]; }
      s.pos[who] = np;
      s.log = nm(who) + ' rolled ' + r + ' → ' + np + note;
      if (np === 100) s.w = who;
      else if (r !== 6) s.t = 1 - s.t;
    },
    recv(d) { if (d.a === 'd') this.roll(d.r); },
    draw(B) {
      const s = G.st, g = el('div', null, null, 'gg s');
      g.style.gridTemplateColumns = 'repeat(10,auto)';
      for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
        const row = 9 - r, n = row * 10 + (row % 2 === 0 ? c + 1 : 10 - c);
        const here = [0, 1].filter(k => s.pos[k] === n).map(dot).join('');
        const b = el('button', here || n + (LAD[n] ? '↑' : SNK[n] ? '↓' : ''));
        b.disabled = true;
        if (here) b.className = 'me';
        g.append(b);
      }
      B.append(g, el('div', s.log, null, 'gl'));
      const roll = el('button', '🎲 Roll dice', () => {
        const r = 1 + Math.floor(Math.random() * 6);
        this.roll(r); tx({ a: 'd', r }); show();
      }, 'main');
      roll.disabled = s.t !== G.me || s.w !== null;
      B.append(roll);
      if (s.w !== null) return result(s);
      return s.t === G.me ? 'Your turn ' + dot(G.me) : G.peerName + ' is rolling…';
    }
  };
})();
