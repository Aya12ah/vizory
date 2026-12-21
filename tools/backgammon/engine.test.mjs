// Tests af backgammon-reglerne i public/backgammon/engine.js. Kør: node --test tools/backgammon/engine.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../public/backgammon/engine.js', import.meta.url), 'utf8');
const box = { exports: {} };
vm.runInNewContext(src, { module: box });
const BG = box.exports;

// En stilling hvor hvid kun har de nævnte brikker tilbage (resten er sat ud), og sort står langt væk.
function whiteOnly(spots, extra = {}) {
  const pos = BG.newBoard();
  pos.board.fill(0);
  let n = 0;
  for (const [p, k] of spots) { pos.board[p] += k; n += k; }
  pos.off.w = 15 - n;
  // Sort: 15 brikker på sorts eget felt 1 (= hvids felt 24 regnet absolut), medmindre andet er sat.
  if (!extra.keepBlack) pos.board[24] -= 15;
  return pos;
}
const sig = (ms) => Array.from(ms, (m) => `${m.from}>${m.to}:${m.kind}`).sort();

test('startopstilling', () => {
  const pos = BG.newBoard();
  for (const c of ['w', 'b']) {
    let n = 0;
    for (let p = 1; p <= 24; p++) n += BG.mine(pos, c, p);
    assert.equal(n, 15);
    assert.equal(BG.pips(pos, c), 167);
  }
});

test('brik på 5, slår 1 og 3: skal rykke 4, kan ikke sætte ud', () => {
  const pos = whiteOnly([[5, 1]]);
  const ms = BG.legalMoves(pos, 'w', [1, 3]);
  assert.deepEqual(sig(ms), ['5>2:normal', '5>4:normal']);
  assert.equal(BG.canEndTurn(pos, 'w', [1, 3]), false);
});

test('brikker på 3 og 5, slår 3 og 5: begge sættes ud', () => {
  const pos = whiteOnly([[3, 1], [5, 1]]);
  const ms = BG.legalMoves(pos, 'w', [3, 5]);
  assert.ok(sig(ms).includes('3>0:off'));
  assert.ok(sig(ms).includes('5>0:off'));
});

test('brik på 4, slår 1 og 3: kan sættes ud ved at lægge sammen', () => {
  let pos = whiteOnly([[4, 1]]);
  pos = BG.applyMove(pos, 'w', { from: 4, to: 3, die: 1, kind: 'normal', hit: false });
  assert.ok(sig(BG.legalMoves(pos, 'w', [3])).includes('3>0:off'));
});

test('brik på 1, slår 1: sæt ud eller ekstra runde til 24 og slå hjem', () => {
  const pos = whiteOnly([[1, 1], [2, 1]], { keepBlack: true });
  pos.board[24] = -1; pos.board[18] = -14;
  const ms = BG.legalMoves(pos, 'w', [1, 6]);
  const s = sig(ms);
  assert.ok(s.includes('1>0:off'));
  assert.ok(s.includes('1>24:wrap'));
  const wrap = ms.find((m) => m.kind === 'wrap' && m.from === 1 && m.die === 1);
  assert.equal(wrap.hit, true);
  const after = BG.applyMove(pos, 'w', wrap);
  assert.equal(after.bar.b, 1);
  assert.equal(BG.mine(after, 'w', 24), 1);
  assert.equal(BG.allHome(after, 'w'), false);
});

test('for højt slag: kan ikke sætte ud, ekstra runde er frivillig', () => {
  const pos = whiteOnly([[5, 1]], { keepBlack: true });
  pos.board[12] = -15;
  const ms = BG.legalMoves(pos, 'w', [6]);
  assert.deepEqual(sig(ms), ['5>23:wrap']);
  assert.equal(BG.canEndTurn(pos, 'w', [6]), true);
});

test('ekstra runde kun når alle brikker er hjemme', () => {
  const pos = whiteOnly([[1, 1], [8, 1]]);
  const s = sig(BG.legalMoves(pos, 'w', [1, 2]));
  assert.ok(!s.some((x) => x.includes('wrap') || x.includes('off')));
});

test('blokeret felt stopper også ekstra runde', () => {
  const pos = whiteOnly([[1, 1]], { keepBlack: true });
  pos.board[24] = -2; pos.board[18] = -13;
  assert.deepEqual(sig(BG.legalMoves(pos, 'w', [1])), ['1>0:off']);
});

test('kan kun én terning bruges, skal det være den største', () => {
  // Hvid har én brik på 24; sort blokerer 18 og 21, så 6 og 3 ikke kan spilles fra 24 videre efter hinanden.
  const pos = BG.newBoard();
  pos.board.fill(0);
  pos.board[24] = 1; pos.off.w = 14;
  pos.board[22] = -2; pos.board[15] = -2; pos.board[14] = -2; pos.board[1] = -9;
  // 6: 24>18 åben, så 2: 18>16 åben; skal bruge begge. Tjek derfor et tilfælde med kun én mulig:
  pos.board[16] = -2; pos.board[1] = -7; // 24>18>16 blokeret, 24>22 blokeret
  const ms = BG.legalMoves(pos, 'w', [6, 2]);
  assert.deepEqual(sig(ms), ['24>18:normal']);
});

test('sort spiller spejlvendt', () => {
  const pos = BG.newBoard();
  const ms = BG.legalMoves(pos, 'b', [6, 5]);
  assert.ok(sig(ms).includes('24>18:normal') || sig(ms).includes('13>7:normal'));
  const m = ms.find((x) => x.from === 13 && x.die === 6);
  const after = BG.applyMove(pos, 'b', m);
  assert.equal(after.board[25 - 7], -1); // sorts felt 7 er hvids felt 18
});

test('point: enkelt, gammon, backgammon', () => {
  const pos = whiteOnly([]);
  pos.off.w = 15; pos.board.fill(0); pos.board[10] = -15;
  assert.equal(BG.points(pos, 'w'), 2);
  pos.board[10] = -14; pos.board[3] = -1;
  assert.equal(BG.points(pos, 'w'), 3);
  pos.off.b = 1; pos.board[3] = 0; pos.board[10] = -14;
  assert.equal(BG.points(pos, 'w'), 1);
});
