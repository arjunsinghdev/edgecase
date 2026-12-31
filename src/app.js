import { puzzles } from '../puzzles/index.js';
import { countEvent, countVisit } from './count.js';
import { changedLines, highlight } from './highlight.js';
import { call, read, show } from './judge.js';
import { run } from './runner.js';
import { TRIES, broke, load, over, save, shareText, total } from './score.js';

const ADDRESS = 'https://arjunsinghdev.github.io/edgecase/';
const ISSUES = 'https://github.com/arjunsinghdev/edgecase/issues/new';
const get = (id) => document.getElementById(id);

// Makes an element. Everything a player types goes through here, as text and never as HTML.
function el(tag, props = {}, ...children) {
  const one = Object.assign(document.createElement(tag), props);
  one.append(...children.filter((child) => child != null));
  return one;
}

let puzzle; // the one on the screen
let examples = []; // what its example inputs give
let busy = false;

const state = (record) => (broke(record) ? 'broke' : over(record) ? 'missed' : 'open');
const STATE = { broke: 'you broke it', missed: 'it survived', open: 'not done yet' };

function drawProgress() {
  const all = load();
  get('progress').replaceChildren(...puzzles.map((p, i) => {
    const link = el('a', { href: `#${p.id}`, title: p.name }, el('span', { className: `mark ${state(all[p.id])}` }));
    link.setAttribute('aria-label', `${i + 1}. ${p.name}, ${STATE[state(all[p.id])]}`);
    if (p === puzzle) link.setAttribute('aria-current', 'page');
    return el('li', {}, link);
  }));
}

const source = async (id, version) => {
  const response = await fetch(new URL(`../puzzles/${id}/${version}.js`, import.meta.url));
  if (!response.ok) throw new Error(`${version}.js: ${response.status}`);
  return (await response.text()).trimEnd();
};
const pieces = (line) => line.map(([kind, text]) => el('span', { className: kind }, text));
const codeLine = (line, mark = '') => el('span', { className: `line ${mark}` }, ...pieces(line), '\n');

// Before the end: the shipped code. After it: the same code with the fix drawn in.
let drawing = 0;
async function drawCode(p, record) {
  const mine = ++drawing; // a drawing that comes late must not replace a newer one
  let shipped;
  let fixed;
  try {
    [shipped, fixed] = await Promise.all([source(p.id, 'shipped'), over(record) && source(p.id, 'fixed')]);
  } catch {
    const again = el('button', { type: 'button', className: 'plain', onclick: () => openPuzzle(p) }, 'Try again');
    if (mine === drawing) get('code').replaceChildren(el('span', { className: 'line' }, 'The code could not be loaded. ', again));
    return;
  }
  if (mine !== drawing) return;
  if (!fixed) {
    get('code').replaceChildren(...highlight(shipped).map((line) => codeLine(line)));
    return;
  }
  // Both versions are coloured whole, so that a pattern or comment over several lines stays right.
  const before = highlight(shipped);
  const after = highlight(fixed);
  get('code').replaceChildren(...changedLines(shipped, fixed).map(([mark]) => {
    const line = mark === '-' ? before.shift() : after.shift();
    if (mark === ' ') before.shift();
    return codeLine(line, { '-': 'gone', '+': 'new' }[mark]);
  }));
}

// The player's own tries, newest first, and then the examples.
function drawRight(p, record) {
  const row = (args, got, mine) => el('li', {}, el('code', {}, call(p, args)),
    got && el('span', {}, el('span', { className: 'gives' }, 'gives '), el('code', {}, got)),
    mine && el('span', { className: 'mine' }, mine));
  const held = record.tries.map((one, i) => !one.broke && row(one.args, one.got, `try ${i + 1}`)).filter(Boolean).reverse();
  get('right').replaceChildren(...held, ...p.works.map((args, i) => row(args, examples[i]?.got)));
}

const history = ({ since, fixed, versions }) => (versions.fixed
  ? `The bug was in the published package from ${since} (version ${versions.first}) until ${fixed} (fixed in ${versions.fixed}).`
  : `The bug came in ${since}, with version ${versions.first}. It was fixed on GitHub in ${fixed}, but on 1 January 2027 no published version had the fix.`);

async function drawResult(p, all) {
  const record = all[p.id];
  const won = broke(record);
  const args = won ? record.tries.at(-1).args : p.breaks[0];
  const outcome = won ? record.tries.at(-1) : await run(p.id, args);
  if (p !== puzzle) return;
  const next = puzzles.find((other) => !over(all[other.id]));
  const count = record.tries.length;
  const title = won ? (count === 1 ? 'You broke it on the first try' : `You broke it on try ${count}`) : 'It survived. This breaks it:';
  get('result').replaceChildren(
    el('h2', {}, el('span', { className: `mark ${won ? 'broke' : 'missed'}`, ariaHidden: 'true' }), title),
    el('dl', {},
      el('dt', {}, 'Input'), el('dd', {}, el('code', {}, call(p, args))),
      el('dt', {}, 'Shipped'), el('dd', {}, el('code', { className: 'bad' }, outcome?.got ?? 'no answer')),
      el('dt', {}, 'Fixed'), el('dd', {}, el('code', {}, outcome?.right ?? 'no answer'))),
    el('p', {}, p.story, ' The yellow lines in the code are the fix.'),
    el('p', {}, history(p), ' ', el('a', { href: p.fix }, 'See the real fix')),
    el('a', { className: 'main', href: next ? `#${next.id}` : '#score' }, next ? 'Next function' : 'See my score'),
    el('p', { className: 'small' }, el('a', { href: `${ISSUES}?title=${encodeURIComponent(`${p.name}: something is wrong`)}` }, 'Is something here wrong? Tell me')),
  );
  get('result').hidden = false;
}

async function drawPlay(p) {
  const all = load();
  const record = all[p.id] ?? { tries: [] };
  const done = over(record);
  const left = TRIES - record.tries.length;
  get('form').hidden = done;
  if (!done) get('result').hidden = true;
  drawRight(p, record);
  get('intro').hidden = puzzles.some((other) => over(all[other.id]));
  const hints = done ? [] : p.hints.slice(0, Math.floor(record.tries.length / 2)); // after the second and the fourth try
  get('hints').replaceChildren(...hints.map((hint) => el('p', {}, el('b', {}, 'Hint: '), hint)));
  get('message').textContent = record.tries.length ? `It held: the fixed version gives the same answer. ${left} ${left === 1 ? 'try' : 'tries'} left.` : `You have ${TRIES} tries.`;
  drawProgress();
  await Promise.all([drawCode(p, record), done && drawResult(p, all)]);
}

async function openPuzzle(p) {
  puzzle = p;
  const at = puzzles.indexOf(p);
  get('place').textContent = `Function ${at + 1} of ${puzzles.length}`;
  get('name').textContent = p.name;
  get('job').textContent = p.job;
  get('promises').replaceChildren(...p.promises.map((promise) => el('li', {}, promise)));
  get('code-title').replaceChildren('From ', el('b', {}, p.library), `, downloaded ${p.downloads.toLocaleString('en')} million times a week`);
  get('code-note').textContent = [p.shortened && 'Shortened to the part that matters.', p.note].filter(Boolean).join(' ');
  get('fields').replaceChildren(...p.fields.map((field, i) => el('label', {}, field.label, el('input', {
    name: `field-${i}`, value: field.start ?? '', type: 'text', inputMode: 'text', spellcheck: false, autocapitalize: 'off', autocomplete: 'off', maxLength: 200,
  }))));
  for (const input of get('fields').querySelectorAll('input')) input.setAttribute('autocorrect', 'off');
  examples = [];
  get('result').hidden = true;
  get('result').replaceChildren();
  get('code').replaceChildren(el('span', { className: 'line' }, 'Loading\u2026'));
  await drawPlay(p);
  const answers = await Promise.all(p.works.map((args) => run(p.id, args)));
  if (p !== puzzle) return;
  examples = answers;
  drawRight(p, load()[p.id] ?? { tries: [] });
}

function openScore() {
  puzzle = null;
  const all = load();
  const { done, won, tries } = total(all, puzzles);
  get('score-title').textContent = done < puzzles.length ? `${won} broken so far` : `You broke ${won} of ${puzzles.length}`;
  get('score-text').textContent = done < puzzles.length ? `${puzzles.length - done} still to try.` : won ? `It took ${tries} ${tries === 1 ? 'try' : 'tries'}.` : 'They are tougher than they look.';
  get('shared').textContent = '';
  get('share').hidden = !done;
  get('list').replaceChildren(...puzzles.map((p) => el('li', {}, el('a', { href: `#${p.id}` },
    el('span', { className: `mark ${state(all[p.id])}`, ariaHidden: 'true' }), el('code', {}, p.name), el('span', { className: 'small' }, `${p.library}, ${STATE[state(all[p.id])]}`)))));
  drawProgress();
}

function route(event) {
  const name = location.hash.slice(1);
  const all = load();
  const wanted = puzzles.find((p) => p.id === name) ?? puzzles.find((p) => !over(all[p.id]));
  const toScore = name === 'score' || !wanted;
  get('puzzle').hidden = toScore;
  get('score').hidden = !toScore;
  document.title = toScore ? 'My score | Edgecase' : `Break ${wanted.name} | Edgecase`;
  if (toScore) openScore(); else openPuzzle(wanted);
  if (event) {
    scrollTo(0, 0);
    get(toScore ? 'score-title' : 'name').focus({ preventScroll: true });
  }
}

get('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  const p = puzzle;
  const say = (text) => { get('message').textContent = text; };
  const inputs = [...get('fields').querySelectorAll('input')];
  const { args, problem } = read(p, inputs.map((input) => input.value));
  if (problem) return say(problem);
  const same = (other) => show(other) === show(args);
  if (p.works.some(same)) return say('That one is already in the list below, so it did not count.');
  if (load()[p.id]?.tries.some((one) => same(one.args))) return say('You already tried that one, so it did not count.');
  busy = true;
  const outcome = await run(p.id, args);
  busy = false;
  if (!outcome) return p === puzzle && say('No answer: it ran for too long, or the connection is gone. It did not count.');
  const all = load(); // read again: another tab may have played in the meantime
  const record = all[p.id] ?? { tries: [] };
  if (!over(record)) {
    record.tries.push({ args, ...outcome });
    keep(p, record, all);
  }
  if (p !== puzzle) return;
  await drawPlay(p);
  if (over(record)) finish(); else inputs.at(0).select();
});

// Saves a record, and counts it when it is the end of that puzzle.
function keep(p, record, others) {
  const all = { ...others, [p.id]: record };
  save(all);
  if (!over(record)) return;
  countEvent(`${p.id}-${broke(record) ? 'broke' : 'survived'}`);
  if (puzzles.every((one) => over(all[one.id]))) countEvent('finished');
}

function finish() {
  const card = get('result');
  card.classList.add('fresh');
  card.addEventListener('animationend', () => card.classList.remove('fresh'), { once: true });
  card.focus({ preventScroll: true });
  card.scrollIntoView({ block: 'nearest' });
}

get('give-up').addEventListener('click', async () => {
  if (busy) return;
  const p = puzzle;
  const all = load();
  keep(p, { ...(all[p.id] ?? { tries: [] }), shown: true }, all);
  await drawPlay(p);
  if (p === puzzle) finish();
});

get('share').addEventListener('click', async () => {
  const text = shareText(load(), puzzles, ADDRESS);
  countEvent('shared');
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      get('shared').textContent = 'Copied. Paste it anywhere.';
    }
  } catch (error) {
    if (error.name !== 'AbortError') get('shared').textContent = 'Your browser did not allow that.';
  }
});

get('again').addEventListener('click', ({ target }) => {
  if (target.dataset.sure) {
    save({});
    location.hash = puzzles[0].id;
  }
  target.textContent = target.dataset.sure ? 'Clear my answers and start again' : 'Tap again to clear everything';
  if (target.dataset.sure) delete target.dataset.sure; else target.dataset.sure = 'yes';
});

addEventListener('hashchange', route);
addEventListener('storage', () => { if (puzzle) drawPlay(puzzle); else openScore(); });
route();
countVisit();
