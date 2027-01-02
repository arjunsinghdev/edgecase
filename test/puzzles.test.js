// Every claim a puzzle makes has to be true, or the game is unfair.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { puzzles } from '../puzzles/index.js';
import { changedLines, highlight } from '../src/highlight.js';
import { compare, read, show } from '../src/judge.js';
import { broke, over, shareText, total } from '../src/score.js';

const source = (id, name) => readFileSync(new URL(`../puzzles/${id}/${name}.js`, import.meta.url), 'utf8');

for (const p of puzzles) {
  test(`${p.id}: works where it says it works and breaks where it says it breaks`, async () => {
    const [shipped, fixed] = await Promise.all(['shipped', 'fixed'].map(async (name) => (await import(`../puzzles/${p.id}/${name}.js`)).default));
    assert.equal(shipped.name, p.name);
    assert.ok(p.works.length >= 3 && p.breaks.length >= 1 && p.hints.length === 2 && p.promises.length >= 1);
    for (const args of [...p.works, ...p.breaks]) assert.deepEqual(read(p, args.map(String)), { args }, `${show(args)} can be typed in`);
    for (const args of p.works) assert.equal(compare(shipped, fixed, args).broke, false, `${show(args)} is right in both`);
    for (const args of p.breaks) assert.equal(compare(shipped, fixed, args).broke, true, `${show(args)} breaks it`);
    assert.match(p.fix, /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(pull|issues|commit)\/\w+$/);
  });
  test(`${p.id}: the code fits a phone and is coloured without losing a character`, () => {
    const code = source(p.id, 'shipped');
    assert.ok(code.split('\n').length <= 36, 'at most 35 lines');
    assert.equal(highlight(code).map((line) => line.map(([, text]) => text).join('')).join('\n'), code);
    const lines = changedLines(code, source(p.id, 'fixed'));
    assert.equal(lines.filter(([mark]) => mark !== '+').map(([, text]) => text).join('\n'), code);
    assert.ok(lines.some(([mark]) => mark !== ' '));
  });
}

test('no two puzzles share a name or an address', () => {
  assert.equal(new Set(puzzles.map((p) => p.id)).size, puzzles.length);
});

test('values are written as code, and close ones stay apart', () => {
  assert.equal(show({ a: [1, -0, NaN], b: undefined, c: "it's\n" }), "{ a: [1, -0, NaN], b: undefined, c: 'it\\'s\\n' }");
});

test('a long answer is cut, but never where the two answers differ', () => {
  const long = (end) => () => 'x'.repeat(5000) + end;
  const { got, right, broke: hit } = compare(long('1'), long('2'), []);
  assert.ok(hit && got !== right && got.length < 250);
  assert.equal(compare(long('1'), long('1'), []).got.length, 201);
});

test('numbers can be typed the way people write them', () => {
  const p = { fields: [{ kind: 'number' }] };
  for (const text of ['1,000,000', '1e6', '1 000 000', '1_000_000']) assert.deepEqual(read(p, [text]), { args: [1000000] });
  assert.deepEqual(read(p, ['-0']), { args: [0] }, 'it is saved as 0, so it has to count as the same try');
  assert.match(read(p, ['ten']).problem, /number/);
  assert.match(read(p, ['Infinity']).problem, /number/);
});

test('the score counts, and the shared text gives nothing away', () => {
  const set = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const all = { a: { tries: [{ broke: false }, { broke: true }] }, b: { tries: [{ broke: false }], shown: true } };
  assert.deepEqual([broke(all.a), over(all.b), over(all.c), over({ tries: Array(6).fill({ broke: false }) })], [true, true, false, true]);
  assert.deepEqual(total(all, set), { done: 2, won: 1, tries: 2 });
  assert.equal(shareText(all, set, 'x.io'), 'Edgecase: I broke 1 of 3 real npm functions in 2 tries\n\u{1F4A5}\u2B1B\u2B1C\nx.io');
});
