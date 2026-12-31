// Opens the real page in Chrome and plays it the way people do.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { puzzles } from '../puzzles/index.js';
import { openBrowser } from '../tools/browser.js';
import { serve } from '../tools/serve.js';

let browser;
let server;
let home;
before(async () => {
  [server, browser] = await Promise.all([serve(), openBrowser()]);
  home = `http://127.0.0.1:${server.address().port}/`;
});
after(async () => {
  await browser.close();
  server.close();
});

// Small helpers that run inside the page.
const TOOLS = `
  const get = (id) => document.getElementById(id);
  const text = (id) => get(id).innerText.replace(/\\s+/g, ' ').trim();
  const until = async (ready) => { for (let i = 0; i < 400; i += 1) { if (ready()) return; await new Promise((resolve) => setTimeout(resolve, 10)); } throw new Error('waited too long for ' + ready); };
  const { load } = await import('./src/score.js');
  const tried = () => Object.values(load()).reduce((n, one) => n + one.tries.length, 0);
  const type = (...values) => { [...get('fields').querySelectorAll('input')].forEach((input, i) => { input.value = values[i]; }); get('form').requestSubmit(); };
  const play = async (...values) => { const before = tried(); type(...values); await until(() => tried() > before && document.querySelector('.line') && (get('form').hidden ? get('result').innerText : true)); };
  const go = async (where, name) => { location.hash = where; await until(() => document.title.includes(name) && document.querySelector('.line')); };
  await until(() => !get('score').hidden || document.querySelector('.line') && document.querySelectorAll('#right .gives').length >= 3);
`;
async function visitor(hash = '', options) {
  const one = await browser.newPhone(options);
  await one.open(home + hash);
  return { ...one, use: (code) => one.run(TOOLS + code) };
}

// Each test is another visitor, so they can run at the same time.
describe('the page', { concurrency: 4 }, () => {
test('opens on the first puzzle, and a right input breaks it', async () => {
  const me = await visitor();
  assert.match(await me.use(`return document.title + '|' + text('intro')`), /^Break isJWT \| Edgecase\|Ten functions/);
  assert.match(await me.use(`return text('right')`), /isJWT\('abc\.def\.ghi'\) gives true isJWT\('abc'\) gives false/);
  await me.use(`await play('hello')`);
  assert.match(await me.use(`return text('message')`), /^It held: .* 5 tries left\.$/);
  assert.match(await me.use(`return text('right')`), /^isJWT\('hello'\) gives false try 1/);
  // None of these is a try.
  assert.match(await me.use(`type('hello'); return text('message')`), /already in|already tried/);
  assert.match(await me.use(`type('abc'); return text('message')`), /already in the list/);
  assert.equal(await me.use(`type(''); return text('message')`), 'Type something first.');
  assert.equal(await me.use('return tried()'), 1);

  await me.use(`await play('abc.def')`);
  assert.match(await me.use(`return text('result')`), /^You broke it on try 2 Input isJWT\('abc\.def'\) Shipped true Fixed false The check allowed/);
  assert.deepEqual(await me.use(`return [get('form').hidden, document.querySelectorAll('.line.gone').length > 0, document.querySelectorAll('.line.new').length > 0, document.querySelector('#progress a').getAttribute('aria-label'), document.activeElement.id]`), [true, true, true, '1. isJWT, you broke it', 'result']);
  await me.use(`document.querySelector('#result .main').click(); await until(() => document.title.startsWith('Break isDayOfYear'))`);
  await me.open(home); // coming back later goes on where they stopped
  assert.match(await me.use(`return document.title + get('intro').hidden`), /^Break isDayOfYear .*true$/);
  assert.deepEqual(me.problems, []);
});

test('gives hints after three and five tries, and the answer after six', async () => {
  const me = await visitor('#ms');
  const hints = [];
  for (const n of [1, 2, 3, 4, 5]) hints.push(await me.use(`await play('${n}00h'); return get('hints').children.length`));
  assert.deepEqual(hints, [0, 0, 1, 1, 2]);
  assert.match(await me.use(`await play('600h'); return text('result')`), /^It survived\. This breaks it: Input ms\('-10\.5h'\) Shipped undefined Fixed -37800000 /);
  assert.equal(await me.use(`return document.querySelectorAll('#progress .missed').length`), 1);
  assert.deepEqual(me.problems, []);
});

test('shows the answer to someone who gives up', async () => {
  const me = await visitor('#yargs-parser');
  await me.use(`get('give-up').click(); await until(() => get('result').innerText)`);
  assert.match(await me.use(`return text('result')`), /^It survived\. This breaks it: .* 22\.0\.1 still has the bug\. See the real fix/);
  await me.reload();
  assert.match(await me.use(`return document.querySelector('#progress .missed') ? document.title : 'forgotten'`), /^Break parseValue/);
  assert.deepEqual(me.problems, []);
});

test('every puzzle can be won on the page, and the score can be shared', async () => {
  const me = await visitor('', { width: 1280, height: 800, scale: 1 });
  for (const p of puzzles) {
    await me.use(`await go(${JSON.stringify(p.id)}, ${JSON.stringify(`Break ${p.name} `)}); await play(...${JSON.stringify(p.breaks[0].map(String))})`);
    assert.match(await me.use(`return text('result')`), /^You broke it on the first try/, p.id);
  }
  await me.use(`document.querySelector('#result .main').click(); await until(() => !get('score').hidden)`);
  assert.equal(await me.use(`return text('score-title') + ' ' + text('score-text')`), 'You broke 10 of 10 It took 10 tries.');
  const copied = await me.use(`let copy; navigator.clipboard.writeText = async (text) => { copy = text; }; get('share').click(); await until(() => text('shared')); return copy + '|' + text('shared')`);
  assert.equal(copied, `Edgecase: I broke 10 of 10 real npm functions in 10 tries\n${'\u{1F4A5}'.repeat(10)}\nhttps://arjunsinghdev.github.io/edgecase/|Copied. Paste it anywhere.`);
  await me.use(`get('again').click()`);
  assert.equal(await me.use('return tried()'), 10); // one tap only asks
  await me.use(`get('again').click(); await until(() => document.title.startsWith('Break isJWT'))`);
  assert.equal(await me.use('return tried()'), 0);
  assert.ok(me.requests.every((url) => url.startsWith(home) || url.startsWith('about:')), 'talks only to its own address');
  assert.deepEqual(me.problems, []);
});

test('what people type is only ever text', async () => {
  const me = await visitor('#unescape');
  assert.equal(await me.use(`await play('<img src=x onerror=alert(1)>&amp;lt;'); return document.querySelectorAll('main img').length`), 0);
  assert.match(await me.use(`return text('result')`), /<img src=x onerror=alert\(1\)>&lt;/);
  assert.deepEqual(me.problems, []);
});

test('fits small screens, before and after', async () => {
  await Promise.all([320, 360, 412, 800].map(async (width) => {
    const me = await visitor('', { width, height: 700 });
    for (const p of puzzles) {
      const wide = `
        const over = [...document.querySelectorAll('body *')].filter((one) => one.getClientRects().length && one.getBoundingClientRect().right > innerWidth + 0.5).map((one) => one.id || one.className || one.tagName);
        return document.documentElement.scrollWidth + ' ' + over.join()`;
      await me.use(`await go(${JSON.stringify(p.id)}, ${JSON.stringify(`Break ${p.name} `)})`);
      assert.equal(await me.use(wide), `${width} `, `${p.id} at ${width}`);
      await me.use(`get('give-up').click(); await until(() => get('result').innerText.includes('Input'))`);
      assert.equal(await me.use(wide), `${width} `, `the end of ${p.id} at ${width}`);
    }
    assert.equal(await me.use(`location.hash = 'score'; await until(() => !get('score').hidden); return document.documentElement.scrollWidth`), width);
  }));
});

test('stops code that runs too long, and goes on afterwards', async () => {
  const me = await visitor();
  assert.deepEqual(await me.use(`
    const { run } = await import('./src/runner.js');
    const stopped = await run('ms', ['1h'], 0);
    return [stopped, (await run('ms', ['1h'])).got];
  `), [null, '3600000']);
});

test('still works when what it saved is damaged', async () => {
  const me = await visitor();
  for (const saved of ['{', '5', 'null', '[]', '{"jwt":7}', '{"jwt":{"tries":"x"}}', '{"jwt":{"tries":[null]}}']) {
    await me.use(`localStorage.setItem('edgecase', ${JSON.stringify(saved)})`);
    await me.open(home);
    assert.match(await me.use(`await play('abc.def'); return text('result')`), /^You broke it/, saved);
  }
  assert.deepEqual(me.problems, []);
});
});
