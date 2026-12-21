// Backgammon med Vizory-regler: reglerne alene, uden skærm og net, så de kan testes for sig.
//
// Ud over de almindelige regler gælder:
// 1. En ekstra runde. Når alle ens brikker er hjemme, må en brik i stedet for at blive sat ud fortsætte
//    rundt om brættet en runde til og slå modstanderens enlige brikker hjem. Fra felt 1 med en 1'er kan
//    brikken altså enten sættes ud eller rykkes til felt 24. Den skal så hele vejen rundt igen.
// 2. Man sætter kun ud med præcis det, man slår (én terning eller flere lagt sammen). Et for højt slag
//    sætter ikke ud; man må i stedet vælge at lade brikken gå en ekstra runde eller lade terningen ligge.
//    Ekstra runder er altid frivillige; alle andre træk følger de almindelige regler om at bruge flest
//    mulige terninger og den største, hvis kun én kan bruges.
//
// Stillingen gemmes fra hvids side: board[1..24] er antal brikker, positivt for hvid og negativt for sort.
// Hvid går fra 24 mod 1. Hvert træk regnes fra spillerens egen side, hvor felt 1 er det inderste
// hjemmefelt, 25 er baren og 0 er ude.
(function (root) {
  'use strict';
  const BAR = 25, OFF = 0;

  const other = (c) => (c === 'w' ? 'b' : 'w');
  const abs = (c, p) => (c === 'w' ? p : 25 - p);
  const sign = (c) => (c === 'w' ? 1 : -1);

  function newBoard() {
    const board = new Array(25).fill(0);
    for (const [p, n] of [[24, 2], [13, 5], [8, 3], [6, 5]]) {
      board[abs('w', p)] += n;
      board[abs('b', p)] -= n;
    }
    return { board, bar: { w: 0, b: 0 }, off: { w: 0, b: 0 } };
  }

  // Antal brikker af farven c på c's eget felt p (1..24).
  function mine(pos, c, p) {
    const v = pos.board[abs(c, p)] * sign(c);
    return v > 0 ? v : 0;
  }
  // Antal modstanderbrikker på c's eget felt p.
  function theirs(pos, c, p) {
    const v = pos.board[abs(c, p)] * sign(c);
    return v < 0 ? -v : 0;
  }

  function allHome(pos, c) {
    if (pos.bar[c] > 0) return false;
    for (let p = 7; p <= 24; p++) if (mine(pos, c, p) > 0) return false;
    return true;
  }

  // Alle træk med én terning. kind: 'enter' (fra baren), 'normal', 'off' (sæt ud) eller 'wrap' (ekstra runde).
  function movesForDie(pos, c, d) {
    const out = [];
    if (pos.bar[c] > 0) {
      const to = 25 - d;
      if (theirs(pos, c, to) < 2) out.push({ from: BAR, to, die: d, kind: 'enter', hit: theirs(pos, c, to) === 1 });
      return out;
    }
    const home = allHome(pos, c);
    for (let p = 24; p >= 1; p--) {
      if (mine(pos, c, p) === 0) continue;
      const t = p - d;
      if (t >= 1) {
        if (theirs(pos, c, t) < 2) out.push({ from: p, to: t, die: d, kind: 'normal', hit: theirs(pos, c, t) === 1 });
      } else if (home) {
        if (t === 0) out.push({ from: p, to: OFF, die: d, kind: 'off', hit: false });
        const w = t + 24;
        if (theirs(pos, c, w) < 2) out.push({ from: p, to: w, die: d, kind: 'wrap', hit: theirs(pos, c, w) === 1 });
      }
    }
    return out;
  }

  function clonePos(pos) {
    return { board: pos.board.slice(), bar: { ...pos.bar }, off: { ...pos.off } };
  }

  function applyMove(pos, c, m) {
    const n = clonePos(pos), s = sign(c), o = other(c);
    if (m.from === BAR) n.bar[c]--;
    else n.board[abs(c, m.from)] -= s;
    if (m.to === OFF) { n.off[c]++; return n; }
    const a = abs(c, m.to);
    if (m.hit) { n.board[a] = 0; n.bar[o]++; }
    n.board[a] += s;
    return n;
  }

  const isMandatory = (m) => m.kind !== 'wrap';

  function removeDie(dice, d) {
    const i = dice.indexOf(d), r = dice.slice();
    r.splice(i, 1);
    return r;
  }
  const uniq = (a) => [...new Set(a)];

  // Hvor mange terninger kan bruges med almindelige træk (ekstra runder tæller ikke)?
  function maxUse(pos, c, dice) {
    if (dice.length === 0) return 0;
    let best = 0;
    for (const d of uniq(dice)) {
      for (const m of movesForDie(pos, c, d)) {
        if (!isMandatory(m)) continue;
        const n = 1 + maxUse(applyMove(pos, c, m), c, removeDie(dice, d));
        if (n > best) best = n;
        if (best === dice.length) return best;
      }
    }
    return best;
  }

  // De træk spilleren må lave nu. Almindelige træk skal holde muligheden for at bruge flest terninger
  // åben (og den største, hvis kun én kan bruges); ekstra runder er altid tilladt.
  function legalMoves(pos, c, dice) {
    if (dice.length === 0) return [];
    const need = maxUse(pos, c, dice);
    const distinct = uniq(dice);
    let onlyBig = null;
    if (need === 1 && distinct.length === 2) {
      const big = Math.max(...distinct);
      if (movesForDie(pos, c, big).some(isMandatory)) onlyBig = big;
    }
    const out = [];
    for (const d of distinct) {
      for (const m of movesForDie(pos, c, d)) {
        if (!isMandatory(m)) { out.push(m); continue; }
        if (onlyBig !== null && d !== onlyBig) continue;
        if (1 + maxUse(applyMove(pos, c, m), c, removeDie(dice, d)) === need) out.push(m);
      }
    }
    return out;
  }

  // Turen må afsluttes, når der ikke er flere almindelige træk at lave.
  function canEndTurn(pos, c, dice) {
    return !legalMoves(pos, c, dice).some(isMandatory);
  }

  // Point for en vundet runde: 1, 2 hvis taberen intet har sat ud (gammon), 3 hvis taberen desuden har en
  // brik på baren eller i vinderens hjemmefelt (backgammon).
  function points(pos, winner) {
    const l = other(winner);
    if (pos.off[l] > 0) return 1;
    if (pos.bar[l] > 0) return 3;
    for (let p = 19; p <= 24; p++) if (mine(pos, l, p) > 0) return 3;
    return 2;
  }

  // Pip-tal: hvor langt hver spiller har igen.
  function pips(pos, c) {
    let n = pos.bar[c] * 25;
    for (let p = 1; p <= 24; p++) n += mine(pos, c, p) * p;
    return n;
  }

  const api = { BAR, OFF, other, abs, sign, newBoard, mine, theirs, allHome, movesForDie, applyMove, maxUse, legalMoves, canEndTurn, points, pips, removeDie };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BG = api;
})(typeof self !== 'undefined' ? self : this);
