// Brættet: tegning, animationer og træk med mus eller finger. Kender ikke reglerne; index.html fortæller
// hvad der står hvor (stillingen), hvad der kan vælges, og får besked når spilleren trykker eller trækker.
//
// Hver af de 30 brikker og hver terning er et fast element, der flyttes, så alt kan glide: en brik der
// flyttes, løftes og går i en bue til sin nye plads, en slået brik flyver til baren, en brik der sættes ud,
// lægger sig som en skive i bakken. Terninger kastes ind fra kanten, tumler og lander, og har spillerens
// farve: hvide terninger for den hvide spiller, sorte for den sorte.
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const W = 960, H = 760, PW = 64, L0 = 20, R0 = 454, BARX = 404, BARW = 50, TOP = 28, BOT = 732, PH = 300, CR = 29;
  const TRAYX = 852, TRAYW = 88, MID = (TOP + BOT) / 2;
  const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SPEED = reduce ? 0.3 : 1;

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const rand = (a, b) => a + Math.random() * (b - a);

  function ptX(p) {
    if (p <= 6) return R0 + (6 - p) * PW;
    if (p <= 12) return L0 + (12 - p) * PW;
    if (p <= 18) return L0 + (p - 13) * PW;
    return R0 + (p - 19) * PW;
  }
  const isTop = (p) => p >= 13;

  // ---------- én fælles animationsløkke ----------
  const anims = new Set();
  let looping = false;
  function loop(now) {
    for (const a of anims) if (a(now)) anims.delete(a);
    if (anims.size) requestAnimationFrame(loop);
    else looping = false;
  }
  function animate(fn) {
    anims.add(fn);
    if (!looping) { looping = true; requestAnimationFrame(loop); }
  }

  // ---------- grafik der ikke ændrer sig ----------
  function buildStatic(svg) {
    const defs = el('defs', null, svg);
    defs.innerHTML = `
      <linearGradient id="bgWood" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style="stop-color:var(--wood1)"/><stop offset=".5" style="stop-color:var(--wood2)"/><stop offset="1" style="stop-color:var(--wood3)"/>
      </linearGradient>
      <pattern id="bgGrain" width="240" height="38" patternUnits="userSpaceOnUse">
        <path d="M0 8 C60 3 120 13 240 7 M0 20 C80 25 150 15 240 21 M0 31 C70 28 170 35 240 30" fill="none" stroke="#000" stroke-opacity=".07" stroke-width="1.4"/>
      </pattern>
      <radialGradient id="bgFelt" cx=".5" cy=".5" r=".75">
        <stop offset="0" style="stop-color:var(--felt1)"/><stop offset="1" style="stop-color:var(--felt2)"/>
      </radialGradient>
      <linearGradient id="bgPtA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bf5a50"/><stop offset="1" stop-color="#8c3730"/></linearGradient>
      <linearGradient id="bgPtB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#557575"/><stop offset="1" stop-color="#33504f"/></linearGradient>
      <linearGradient id="bgPtAu" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#bf5a50"/><stop offset="1" stop-color="#8c3730"/></linearGradient>
      <linearGradient id="bgPtBu" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#557575"/><stop offset="1" stop-color="#33504f"/></linearGradient>
      <radialGradient id="bgCkW" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f2ece0"/><stop offset="1" stop-color="#cfc4ae"/></radialGradient>
      <radialGradient id="bgCkB" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#5f5a55"/><stop offset=".55" stop-color="#2f2c29"/><stop offset="1" stop-color="#141312"/></radialGradient>
      <linearGradient id="bgSlabW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#d8cfbc"/></linearGradient>
      <linearGradient id="bgSlabB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4d4945"/><stop offset="1" stop-color="#161514"/></linearGradient>
      <linearGradient id="bgDieW" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f6f1e6"/><stop offset="1" stop-color="#ddd3c0"/></linearGradient>
      <linearGradient id="bgDieB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#55504b"/><stop offset=".6" stop-color="#2b2826"/><stop offset="1" stop-color="#121110"/></linearGradient>
      <radialGradient id="bgShadow"><stop offset=".6" stop-color="#000" stop-opacity=".38"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="bgTray" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset=".15" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>`;

    const g = el('g', { class: 'static' }, svg);
    el('rect', { x: 0, y: 0, width: W, height: H, rx: 16, fill: 'url(#bgWood)' }, g);
    el('rect', { x: 0, y: 0, width: W, height: H, rx: 16, fill: 'url(#bgGrain)' }, g);
    el('rect', { x: 1.5, y: 1.5, width: W - 3, height: H - 3, rx: 15, fill: 'none', stroke: '#fff', 'stroke-opacity': '.12', 'stroke-width': 2 }, g);
    for (const x of [L0, R0]) {
      el('rect', { x, y: TOP, width: 6 * PW, height: BOT - TOP, fill: 'url(#bgFelt)' }, g);
    }
    // Felter
    for (let p = 1; p <= 24; p++) {
      const x = ptX(p), top = isTop(p), base = top ? TOP : BOT, apex = top ? TOP + PH : BOT - PH;
      const odd = p % 2 === 1;
      const fill = top ? (odd ? 'url(#bgPtA)' : 'url(#bgPtB)') : (odd ? 'url(#bgPtAu)' : 'url(#bgPtBu)');
      el('polygon', { class: 'pt', points: `${x + 3},${base} ${x + PW - 3},${base} ${x + PW / 2},${apex}`, fill }, g);
      el('text', { class: 'num', x: x + PW / 2, y: top ? 19 : 751 }, g).textContent = p;
    }
    // Indre skygge langs kanterne af filten
    for (const x of [L0, R0]) {
      el('rect', { x: x + 1, y: TOP + 1, width: 6 * PW - 2, height: BOT - TOP - 2, fill: 'none', stroke: '#000', 'stroke-opacity': '.28', 'stroke-width': 3 }, g);
    }
    // Baren og bakkerne
    el('rect', { x: BARX, y: TOP - 6, width: BARW, height: BOT - TOP + 12, fill: 'url(#bgWood)' }, g);
    el('rect', { x: BARX, y: TOP - 6, width: BARW, height: BOT - TOP + 12, fill: '#000', 'fill-opacity': '.18' }, g);
    el('line', { x1: BARX + 3, y1: TOP, x2: BARX + 3, y2: BOT, stroke: '#000', 'stroke-opacity': '.3', 'stroke-width': 2 }, g);
    el('line', { x1: BARX + BARW - 3, y1: TOP, x2: BARX + BARW - 3, y2: BOT, stroke: '#000', 'stroke-opacity': '.3', 'stroke-width': 2 }, g);
    for (const y of [TOP, MID + 10]) {
      el('rect', { x: TRAYX, y, width: TRAYW, height: (BOT - TOP) / 2 - 10, rx: 8, fill: 'url(#bgTray)' }, g);
    }
    el('text', { class: 'trayl', x: TRAYX + TRAYW / 2, y: MID + 4 }, g).textContent = 'ude';
  }

  // ---------- brættet ----------
  function create(svg, cb) {
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = '';
    buildStatic(svg);
    const layTargets = el('g', { class: 'targets' }, svg);
    const layCk = el('g', { class: 'checkers' }, svg);
    const layDice = el('g', { class: 'dice' }, svg);
    const layOver = el('g', { class: 'over' }, svg);
    const layFly = el('g', { class: 'fly' }, svg); // brikker i luften ligger over alt andet
    const layBanner = el('g', { class: 'banner' }, svg);

    let viewer = 'w';
    let assign = null; // {w: Map(key -> [brik]), b: ...}
    const all = { w: [], b: [] };

    // ----- brikker -----
    for (const c of ['w', 'b']) {
      for (let i = 0; i < 15; i++) {
        const g = el('g', { class: `ck ${c}` }, layCk);
        const shadow = el('ellipse', { class: 'shadow', cx: 2, cy: 5, rx: CR + 1, ry: CR, fill: 'url(#bgShadow)' }, g);
        const disc = el('g', { class: 'disc' }, g);
        el('circle', { r: CR, fill: c === 'w' ? 'url(#bgCkW)' : 'url(#bgCkB)', stroke: c === 'w' ? '#a99f8a' : '#050505', 'stroke-width': 1.5 }, disc);
        el('circle', { r: CR - 8, fill: 'none', stroke: c === 'w' ? '#cbbfa6' : '#4b4743', 'stroke-width': 1.6, 'stroke-opacity': '.9' }, disc);
        el('circle', { r: CR - 15, fill: 'none', stroke: c === 'w' ? '#fff' : '#000', 'stroke-opacity': '.35', 'stroke-width': 1.2 }, disc);
        el('rect', { class: 'slab', x: -(TRAYW - 22) / 2, y: -8, width: TRAYW - 22, height: 16, rx: 4, fill: c === 'w' ? 'url(#bgSlabW)' : 'url(#bgSlabB)', stroke: c === 'w' ? '#a99f8a' : '#000', 'stroke-width': 1 }, g);
        all[c].push({ c, g, shadow, x: W / 2, y: MID, s: 1, l: 0, a: 0, off: false, tw: null, dragging: false });
      }
    }

    function draw(k) {
      const h = Math.abs(k.a), lift = k.l + h / 70;
      k.g.setAttribute('transform', `translate(${k.x.toFixed(1)},${(k.y - k.a - k.l * 6).toFixed(1)}) scale(${(k.s * (1 + h / 700 + k.l * 0.06)).toFixed(3)})`);
      k.shadow.setAttribute('cx', (2 + lift * 7).toFixed(1));
      k.shadow.setAttribute('cy', (5 + k.a + k.l * 6 + lift * 10).toFixed(1));
      k.shadow.setAttribute('opacity', clamp(1 - lift * 0.35, 0.4, 1).toFixed(2));
    }
    function setOff(k, off) {
      if (k.off === off) return;
      k.off = off;
      k.g.classList.toggle('off', off);
    }

    // Hvor en brik står: key er et felt 1..24 regnet fra hvids side, 'bar' eller 'off'.
    function slot(c, key, i, n) {
      const mine = c === viewer;
      if (key === 'bar') {
        const room = BOT - CR - (MID + 46), sp = n <= 1 ? 0 : Math.min(46, room / (n - 1));
        return { x: BARX + BARW / 2, y: mine ? MID + 46 + i * sp : MID - 46 - i * sp, s: 0.8, off: false };
      }
      if (key === 'off') {
        return { x: TRAYX + TRAYW / 2, y: mine ? BOT - 18 - i * 19 : TOP + 18 + i * 19, s: 1, off: true };
      }
      const p = viewer === 'w' ? key : 25 - key;
      const sp = n <= 5 ? 2 * CR : (PH - 2 * CR) / (n - 1);
      return { x: ptX(p) + PW / 2, y: isTop(p) ? TOP + CR + i * sp : BOT - CR - i * sp, s: 1, off: false };
    }

    function wanted(pos, c) {
      const m = new Map(), sg = c === 'w' ? 1 : -1;
      for (let a = 1; a <= 24; a++) { const v = pos.board[a] * sg; if (v > 0) m.set(a, v); }
      if (pos.bar[c]) m.set('bar', pos.bar[c]);
      if (pos.off[c]) m.set('off', pos.off[c]);
      return m;
    }

    // Fordel brikkerne på den nye stilling, så kun de brikker der faktisk er flyttet, flytter sig: på hvert
    // felt bliver de nederste liggende, og de overskydende går til de felter, der mangler brikker.
    function reassign(pos) {
      const moved = [];
      const next = {};
      for (const c of ['w', 'b']) {
        const want = wanted(pos, c);
        let total = 0; for (const n of want.values()) total += n;
        const m = new Map();
        if (!assign || total !== 15) {
          let k = 0;
          for (const [key, n] of want) { m.set(key, all[c].slice(k, k + n)); k += n; }
          next[c] = m;
          continue;
        }
        const freed = [], needs = [];
        for (const [key, list] of assign[c]) {
          const n = Math.min(want.get(key) || 0, list.length);
          m.set(key, list.slice(0, n));
          freed.push(...list.slice(n));
        }
        for (const [key, n] of want) {
          if (!m.has(key)) m.set(key, []);
          for (let i = m.get(key).length; i < n; i++) needs.push([key, i, n]);
        }
        for (const [key, i, n] of needs) {
          const t = slot(c, key, i, n);
          let bi = 0, bd = Infinity;
          freed.forEach((k, j) => { const d = (k.x - t.x) ** 2 + (k.y - t.y) ** 2; if (d < bd) { bd = d; bi = j; } });
          const k = freed.splice(bi, 1)[0];
          m.get(key).push(k);
          moved.push(k);
        }
        for (const [key, list] of m) if (!list.length) m.delete(key);
        next[c] = m;
      }
      assign = next;
      return moved;
    }

    function tween(k, to, opt) {
      if (k.tw) anims.delete(k.tw);
      const from = { x: k.x, y: k.y, s: k.s, l: k.l };
      const dur = Math.max(1, opt.dur * SPEED);
      // Buen går altid ind mod midten af brættet, så brikken ikke løftes ud over kanten.
      const arc = (opt.arc || 0) * ((from.y + to.y) / 2 < MID ? -1 : 1);
      const start = performance.now() + (opt.delay || 0) * SPEED;
      if (to.off === false) setOff(k, false);
      const fn = (now) => {
        if (now < start) return false;
        const t = clamp((now - start) / dur, 0, 1), e = opt.ease ? opt.ease(t) : easeInOut(t);
        k.x = from.x + (to.x - from.x) * e;
        k.y = from.y + (to.y - from.y) * e;
        k.s = from.s + (to.s - from.s) * e;
        k.l = from.l + ((to.l || 0) - from.l) * e;
        k.a = arc * Math.sin(Math.PI * e);
        if (t >= 1) {
          k.a = 0; k.tw = null;
          if (to.off) setOff(k, true);
          if (k.g.parentNode === layFly) layCk.appendChild(k.g);
          draw(k);
          if (opt.done) opt.done();
          return true;
        }
        draw(k);
        return false;
      };
      k.tw = fn;
      animate(fn);
    }

    // Brikken øverst på et felt set fra seerens side (25 = baren).
    function topChecker(loc) {
      if (!assign) return null;
      const key = loc === 25 ? 'bar' : viewer === 'w' ? loc : 25 - loc;
      const list = assign[viewer].get(key);
      return list && list.length ? list[list.length - 1] : null;
    }

    let lifted = null;

    const same = (p, q) => p && q && Math.abs(p.x - q.x) < 0.5 && Math.abs(p.y - q.y) < 0.5 && Math.abs(p.s - q.s) < 0.01 && Math.abs((p.l || 0) - (q.l || 0)) < 0.01 && p.off === q.off;

    // Flyt hver brik hen hvor den skal stå. moved er de brikker, der har skiftet felt (de går i en bue).
    function apply(moved, animated) {
      const plan = [];
      for (const c of ['w', 'b']) {
        for (const [key, list] of assign[c]) list.forEach((k, i) => plan.push({ k, key, t: slot(c, key, i, list.length) }));
      }
      // Slåede brikker venter, til den brik der slår, er nået frem.
      let moverDur = 0;
      for (const { k, key, t } of plan) {
        if (moved.has(k) && key !== 'bar') moverDur = Math.max(moverDur, clamp(260 + Math.hypot(t.x - k.x, t.y - k.y) * 0.5, 320, 780));
      }
      for (const { k, key, t } of plan) {
        if (k.dragging) continue;
        const target = { x: t.x, y: t.y, s: t.s, off: t.off, l: k === lifted ? 1 : 0 };
        if (!animated) {
          if (k.tw) { anims.delete(k.tw); k.tw = null; }
          k.x = t.x; k.y = t.y; k.s = t.s; k.l = target.l; k.a = 0; k.target = target; setOff(k, t.off); draw(k);
          continue;
        }
        if (k.tw && same(k.target, target)) continue;
        const d = Math.hypot(t.x - k.x, t.y - k.y);
        const atRest = d < 0.5 && Math.abs(k.s - t.s) < 0.01 && Math.abs(k.l - target.l) < 0.01 && k.off === t.off;
        k.target = target;
        if (atRest) continue;
        if (k.dropped) {
          k.dropped = false;
          tween(k, target, { dur: 200 });
        } else if (moved.has(k)) {
          layFly.appendChild(k.g);
          tween(k, target, { dur: clamp(260 + d * 0.5, 320, 780), arc: clamp(18 + d * 0.13, 18, 80), delay: key === 'bar' && moverDur ? moverDur * 0.72 : 0 });
        } else {
          tween(k, target, { dur: d > 40 ? 360 : 190 });
        }
      }
    }

    // ----- markeringer: mulige mål, mulige brikker, tællere -----
    function overlays(ui) {
      let t = '';
      for (const m of ui.targets || []) {
        if (m.to === 0) {
          t += `<rect class="tgt" x="${TRAYX}" y="${MID + 10}" width="${TRAYW}" height="${(BOT - TOP) / 2 - 10}" rx="8"/>`;
          continue;
        }
        const x = ptX(m.to), top = isTop(m.to), base = top ? TOP : BOT, apex = top ? TOP + PH : BOT - PH;
        t += `<polygon class="tgt${m.kind === 'wrap' ? ' wrap' : ''}" points="${x + 3},${base} ${x + PW - 3},${base} ${x + PW / 2},${apex}"/>`;
      }
      layTargets.innerHTML = t;
      let o = '';
      for (const m of ui.targets || []) {
        if (m.kind === 'wrap') {
          const x = ptX(m.to), top = isTop(m.to);
          o += `<text class="tgtlabel" x="${x + PW / 2}" y="${top ? TOP + PH + 24 : BOT - PH - 12}">ekstra runde</text>`;
        }
      }
      for (const loc of ui.sources || []) {
        if (loc === ui.selected) continue;
        const k = topChecker(loc);
        if (!k) continue;
        const t2 = slotFor(k);
        o += `<circle class="src" cx="${t2.x}" cy="${t2.y}" r="${(CR + 5) * t2.s}"/>`;
      }
      // Tal på høje stakke
      for (const c of ['w', 'b']) {
        for (const [key, list] of assign[c]) {
          if (key === 'off' || list.length < (key === 'bar' ? 2 : 6)) continue;
          const t3 = slot(c, key, list.length - 1, list.length);
          o += `<text class="ckn ${c}" x="${t3.x}" y="${t3.y}" style="font-size:${key === 'bar' ? 17 : 20}px">${list.length}</text>`;
        }
      }
      layOver.innerHTML = o;
    }
    function slotFor(k) {
      for (const [key, list] of assign[k.c]) {
        const i = list.indexOf(k);
        if (i >= 0) return slot(k.c, key, i, list.length);
      }
      return { x: k.x, y: k.y, s: 1 };
    }

    let lastPos = null;
    function update(pos, me, ui) {
      const first = !assign || me !== viewer;
      viewer = me;
      const key = JSON.stringify(pos);
      let moved = new Set();
      if (first) { assign = null; reassign(pos); }
      else if (key !== lastPos) moved = new Set(reassign(pos));
      lastPos = key;
      lifted = ui.selected != null ? topChecker(ui.selected) : null;
      apply(moved, !first);
      overlays(ui);
    }

    // ----- terninger -----
    const PIPS = { 1: [6], 2: [0, 5], 3: [0, 6, 5], 4: [0, 1, 4, 5], 5: [0, 1, 6, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
    const SPOT = [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, 0]];
    function makeDie(color) {
      const g = el('g', { class: `die ${color}` }, layDice);
      el('rect', { class: 'dshadow', x: -25, y: -21, width: 56, height: 56, rx: 12, fill: '#000', 'fill-opacity': '.28' }, g);
      const body = el('g', null, g);
      el('rect', { x: -27, y: -27, width: 54, height: 54, rx: 11, fill: color === 'w' ? 'url(#bgDieW)' : 'url(#bgDieB)', stroke: color === 'w' ? '#a99f8a' : '#000', 'stroke-width': 1.5 }, body);
      el('rect', { x: -23, y: -23, width: 46, height: 46, rx: 8, fill: 'none', stroke: color === 'w' ? '#fff' : '#6a645e', 'stroke-opacity': '.55', 'stroke-width': 1.2 }, body);
      const pips = SPOT.map(([a, b]) => el('circle', { cx: a * 13.5, cy: b * 13.5, r: 5.3, fill: color === 'w' ? '#24211f' : '#f5f0e6' }, body));
      return { g, body, pips, color, x: 0, y: 0, r: 0, s: 1, v: 1 };
    }
    function face(d, v) {
      d.v = v;
      const on = PIPS[v];
      d.pips.forEach((p, i) => p.setAttribute('display', on.includes(i) ? 'inline' : 'none'));
    }
    function drawDie(d, hop) {
      d.g.setAttribute('transform', `translate(${d.x.toFixed(1)},${(d.y - (hop || 0)).toFixed(1)}) rotate(${d.r.toFixed(1)}) scale(${d.s.toFixed(3)})`);
    }

    let dice = [], diceKey = '', lastRoll = null, rolling = false;
    function clearDice() { layDice.innerHTML = ''; dice = []; }

    // spec: { side: 'me'|'them', items: [{v, c, used}], rollId, animate } eller { prompt: farve } eller null
    function setDice(spec) {
      if (!spec) { if (diceKey) { clearDice(); diceKey = ''; } return; }
      if (spec.prompt) {
        const key = 'prompt:' + spec.prompt;
        if (diceKey === key) return;
        clearDice(); diceKey = key;
        const g = el('g', { class: 'prompt', 'data-dice': '1' }, layDice);
        const cx = R0 + 3 * PW;
        el('rect', { x: cx - 92, y: MID - 44, width: 184, height: 88, rx: 16, class: 'promptbg' }, g);
        [[-36, 5], [36, 3]].forEach(([dx, v], i) => {
          const d = makeDie(spec.prompt); g.appendChild(d.g); d.x = cx + dx; d.y = MID - 4; d.r = i ? 8 : -6; face(d, v); drawDie(d);
        });
        el('text', { class: 'prompttext', x: cx, y: MID + 62 }, g).textContent = 'Tryk for at slå';
        return;
      }
      // Terningerne ligger i den halvdel, hvis tur det er. Ved åbningsslaget (side 'split') har hver spiller
      // sin egen terning i sin egen halvdel.
      const CXME = R0 + 3 * PW, CXTHEM = L0 + 3 * PW;
      const n = spec.items.length, gap = n > 2 ? 64 : 76;
      const fin = spec.side === 'split'
        ? spec.items.map((it) => ({ x: it.c === viewer ? CXME : CXTHEM, y: MID, me: it.c === viewer }))
        : spec.items.map((it, i) => ({ x: (spec.side === 'me' ? CXME : CXTHEM) + (i - (n - 1) / 2) * gap, y: MID, me: spec.side === 'me' }));
      const key = JSON.stringify([spec.side, spec.items.map((it) => [it.v, it.c]), spec.rollId]);
      const isNewRoll = spec.rollId !== lastRoll;
      if (key === diceKey) { // kun brugt/ubrugt har ændret sig
        spec.items.forEach((it, i) => dice[i] && dice[i].g.classList.toggle('used', !!it.used));
        return;
      }
      clearDice(); diceKey = key; lastRoll = spec.rollId;
      dice = spec.items.map((it) => makeDie(it.c));
      const doubles = n === 4;
      if (!spec.animate || !isNewRoll || reduce) {
        dice.forEach((d, i) => { d.x = fin[i].x; d.y = fin[i].y; d.r = (i % 2 ? 4 : -5); face(d, spec.items[i].v); drawDie(d); d.g.classList.toggle('used', !!spec.items[i].used); });
        return;
      }
      // Kast: to terninger tumler ind fra kanten og lander; ved dobbeltslag dukker to mere op bagefter.
      rolling = true;
      const thrown = doubles ? dice.slice(0, 2) : dice;
      const thrownFin = doubles ? [fin[1], fin[2]] : fin;
      if (doubles) { dice[0].g.setAttribute('opacity', '0'); dice[3].g.setAttribute('opacity', '0'); }
      const order = doubles ? [1, 2] : [0, 1];
      let landed = 0;
      order.forEach((di, j) => {
        const d = dice[di], f = thrownFin[j], v = spec.items[di].v;
        const edge = f.me ? R0 + 6 * PW - 20 : L0 + 20;
        const sx = edge + rand(-10, 10), sy = MID + rand(-150, 150), rEnd = rand(-8, 8), rStart = rEnd + (Math.random() < 0.5 ? -1 : 1) * rand(540, 900);
        const dur = 820 + j * 120, start = performance.now() + j * 60;
        let nextFace = 0;
        d.x = sx; d.y = sy; d.r = rStart; d.s = 1.15; face(d, 1 + Math.floor(Math.random() * 6)); drawDie(d);
        animate((now) => {
          if (now < start) return false;
          const t = clamp((now - start) / dur, 0, 1), e = easeOut(t);
          d.x = sx + (f.x - sx) * e;
          d.y = sy + (f.y - sy) * e;
          d.r = rStart + (rEnd - rStart) * e;
          d.s = 1.15 - 0.15 * e;
          const hop = 34 * (1 - t) * Math.abs(Math.sin(t * Math.PI * 3));
          if (t < 0.78 && now >= nextFace) { face(d, 1 + Math.floor(Math.random() * 6)); nextFace = now + 55 + t * 140; }
          if (t >= 0.78 && d.v !== v) face(d, v);
          drawDie(d, hop);
          if (t >= 1) {
            face(d, v); drawDie(d);
            if (++landed === thrown.length) afterLand();
            return true;
          }
          return false;
        });
      });
      function afterLand() {
        if (!doubles) { rolling = false; if (cb.onRollEnd) cb.onRollEnd(); return; }
        // De to ekstra terninger ved dobbeltslag
        [0, 3].forEach((di, j) => {
          const d = dice[di], f = fin[di];
          d.x = f.x; d.y = f.y; d.r = di ? 5 : -6; face(d, spec.items[di].v); d.s = 0.2; drawDie(d);
          d.g.setAttribute('opacity', '1');
          const start = performance.now() + j * 70;
          animate((now) => {
            if (now < start) return false;
            const t = clamp((now - start) / 240, 0, 1);
            d.s = 0.2 + 0.8 * (1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2));
            drawDie(d);
            if (t >= 1) { d.s = 1; drawDie(d); if (j === 1) { rolling = false; if (cb.onRollEnd) cb.onRollEnd(); } return true; }
            return false;
          });
        });
      }
    }

    // ----- banner ved rundens slutning -----
    let bannerKey = '';
    function banner(title, sub) {
      const key = title ? title + sub : '';
      if (key === bannerKey) return;
      bannerKey = key;
      layBanner.innerHTML = '';
      if (!title) return;
      const g = el('g', { class: 'bannerbox' }, layBanner);
      el('rect', { x: W / 2 - 230, y: MID - 70, width: 460, height: 140, rx: 20, class: 'bannerbg' }, g);
      el('text', { class: 'bannertitle', x: W / 2, y: MID - 8 }, g).textContent = title;
      el('text', { class: 'bannersub', x: W / 2, y: MID + 36 }, g).textContent = sub;
      const start = performance.now();
      animate((now) => {
        const t = clamp((now - start) / (450 * SPEED), 0, 1), e = 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
        g.setAttribute('transform', `translate(${W / 2},${MID}) scale(${(0.6 + 0.4 * e).toFixed(3)}) translate(${-W / 2},${-MID})`);
        g.setAttribute('opacity', Math.min(1, t * 1.6).toFixed(2));
        return t >= 1;
      });
    }

    // ----- tryk og træk -----
    function toSvg(e) {
      const p = svg.createSVGPoint();
      p.x = e.clientX; p.y = e.clientY;
      return p.matrixTransform(svg.getScreenCTM().inverse());
    }
    function locAt(x, y) {
      if (x >= TRAYX - 6 && x <= TRAYX + TRAYW + 10) return y > MID ? 0 : -1;
      if (x >= BARX && x < BARX + BARW) return 25;
      const top = y < MID;
      if (x >= L0 - 6 && x < L0 + 6 * PW) { const col = clamp(Math.floor((x - L0) / PW), 0, 5); return top ? 13 + col : 12 - col; }
      if (x >= R0 && x < R0 + 6 * PW + 8) { const col = clamp(Math.floor((x - R0) / PW), 0, 5); return top ? 19 + col : 6 - col; }
      return -1;
    }
    let press = null;
    svg.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      const pt = toSvg(e);
      if (e.target.closest && e.target.closest('[data-dice]')) { press = { dice: true, id: e.pointerId }; return; }
      const loc = locAt(pt.x, pt.y);
      press = { loc, x0: pt.x, y0: pt.y, id: e.pointerId, drag: false, k: null, touch: e.pointerType === 'touch' };
      if (!rolling && cb.canPick(loc)) {
        press.k = topChecker(loc);
        try { svg.setPointerCapture(e.pointerId); } catch {}
      }
    });
    svg.addEventListener('pointermove', (e) => {
      if (!press && e.pointerType === 'mouse') {
        const pt = toSvg(e), loc = locAt(pt.x, pt.y);
        const onDice = e.target.closest && e.target.closest('[data-dice]');
        svg.style.cursor = onDice || (!rolling && cb.isTarget && cb.isTarget(loc)) ? 'pointer' : !rolling && cb.canPick(loc) ? 'grab' : '';
      }
      if (!press || press.id !== e.pointerId || !press.k) return;
      const pt = toSvg(e);
      if (!press.drag) {
        if (Math.hypot(pt.x - press.x0, pt.y - press.y0) < 8) return;
        press.drag = true;
        const k = press.k;
        if (k.tw) { anims.delete(k.tw); k.tw = null; }
        k.dragging = true; setOff(k, false);
        layFly.appendChild(k.g);
        lifted = k;
        cb.onPick(press.loc);
      }
      const k = press.k;
      k.x = pt.x; k.y = pt.y - (press.touch ? 30 : 0); k.l = 1; k.a = 0; k.s = 1.06;
      draw(k);
      svg.classList.add('dragging');
    });
    function endPress(e, cancelled) {
      if (!press || press.id !== e.pointerId) return;
      const p = press; press = null;
      svg.classList.remove('dragging');
      if (p.dice) { if (!cancelled && cb.onDiceTap) cb.onDiceTap(); return; }
      if (p.drag) {
        p.k.dragging = false;
        p.k.dropped = true;
        const pt = toSvg(e);
        let to = cancelled ? -1 : locAt(p.k.x, p.k.y);
        if (to < 0 && !cancelled) to = locAt(pt.x, pt.y);
        cb.onDrop(p.loc, to);
        p.k.dropped = false;
        return;
      }
      if (!cancelled) cb.onTap(p.loc);
    }
    svg.addEventListener('pointerup', (e) => endPress(e, false));
    svg.addEventListener('pointercancel', (e) => endPress(e, true));

    return {
      update, setDice, banner,
      get rolling() { return rolling; },
    };
  }

  root.BoardView = { create };
})(self);
