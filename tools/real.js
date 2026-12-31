// Checks the puzzles against the packages as they were really published on npm.
//
//   node tools/real.js            all puzzles
//   node tools/real.js ms jwt     only these
//
// Installs the versions named in puzzles/index.js into the folder "real", without running their install scripts.
// Then it gives thousands of made-up inputs to our short code and to the real package. Any difference is an error.
// It also runs the first version with the bug and the last one before it, and compares the months with npm.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { puzzles } from '../puzzles/index.js';
import { answer, call, read } from '../src/judge.js';

const HOW_MANY = 5000;

// How to ask the real package the same question, and the pieces that inputs are made of.
const REAL = {
  jwt: { ask: (lib) => (text) => lib.default.isJWT(text), pieces: ['abc', 'Z', '9', '-', '_', '.', '.', '.', '+', ' ', '='] },
  'day-of-year': { ask: (lib) => (day) => lib.default.isISO8601(`2024-${day}`), inputs: (pick) => [String(Math.floor(pick() * 400)).padStart(3, '0')] },
  slugify: { ask: (lib) => (title) => lib.default(title), pieces: ['a', 'don', 'it', "'", '\u2019', "'", 's', 't', 's', 't', ' ', ' ', '?', ',', '-', '7'] },
  locale: { ask: (lib) => (text) => lib.default.isLocale(text), pieces: ['e', 'n', 'en', 'US', 'Hans', '419', '_', '-', '_', '^', '[', '1'] },
  'pretty-bytes': { ask: (lib) => (bytes) => lib.default(bytes), inputs: (pick) => {
    const kind = pick();
    if (kind < 0.2) return [Math.round(pick() * 1e6) / 1000];
    if (kind < 0.6) return [Math.round(pick() * 10 ** (pick() * 28)) * (pick() < 0.2 ? -1 : 1)];
    return [10 ** Math.floor(pick() * 21) - Math.floor(pick() * 9)];
  } },
  unescape: { ask: (lib) => (text) => lib.default.unescape(text), pieces: ['&amp;', '&amp;', 'amp;', 'lt;', '&lt;', '&gt;', 'quot;', '&quot;', '&#x27;', '#x2F;', '&#x5C;', '#96;', '&', 'a', ' '] },
  login: {
    // The real fix also writes special signs as codes such as %40. We leave that out, so it is undone here.
    ask: (lib) => (url) => { const { username, password } = new lib.default(url); return { username: decodeURIComponent(username), password: decodeURIComponent(password) }; },
    inputs: (pick, join) => [`http://${join(['ann', 'b', ':', ':', '@', '@', 'se', 'cret', '.', '1', '/', '?', '#'])}@site.com/${join(['a', '@', ':', '/'])}`],
  },
  ms: { ask: (lib) => (text) => lib.default(text), pieces: ['-', '1', '0', '5', '12', '.', '.', ' ', 'h', 's', 'ms', 'd', 'm'] },
  'brace-expansion': {
    ask: (lib) => (from, to, step) => (lib.expand ?? lib.default)(`{${from}..${to}${step && `..${step}`}}`),
    inputs: (pick) => [0, 1, 2].map((i) => (i === 2 && pick() < 0.3 ? '' : (pick() < 0.2 ? '-' : '') + (pick() < 0.3 ? '0' : '') + Math.floor(pick() * 10 ** (1 + pick() * 1.5)))),
  },
  'yargs-parser': { ask: (lib) => (value) => lib.default([`--id=${value}`]).id, pieces: ['0x', '0', '1', 'F', 'a', '9007199254740991', '9', '.', '-', 'e', '5'] },
};

// Always the same "random" numbers, so that a mistake shows up again on the next run.
function numbers(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

const wanted = process.argv.slice(2);
const chosen = puzzles.filter((p) => !wanted.length || wanted.includes(p.id));
const root = new URL('../real/', import.meta.url);
const packages = {};
for (const p of chosen) for (const [side, version] of Object.entries(p.versions)) packages[`${p.id}-${side}`] = `npm:${p.library}@${version}`;
mkdirSync(root, { recursive: true });
writeFileSync(new URL('package.json', root), JSON.stringify({ private: true, type: 'module', dependencies: packages }, null, 2));
execSync('npm install --ignore-scripts --no-audit --no-fund --no-package-lock --loglevel=error', { cwd: root, stdio: 'inherit' });
writeFileSync(new URL('load.js', root), 'export default (name) => import(name);\n'); // finds packages from inside that folder
const { default: load } = await import(pathToFileURL(createRequire(root).resolve('./load.js')));

const published = {};
await Promise.all([...new Set(chosen.map((p) => p.library))].map(async (name) => {
  published[name] = (await (await fetch(`https://registry.npmjs.org/${name.replace('/', '%2f')}`)).json()).time;
}));
const month = (time) => new Date(time).toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

let mistakes = 0;
for (const p of chosen) {
  const { ask, pieces, inputs } = REAL[p.id];
  const ours = {};
  for (const side of ['shipped', 'fixed']) ours[side] = (await import(`../puzzles/${p.id}/${side}.js`)).default;
  const theirs = {};
  for (const side of Object.keys(p.versions)) theirs[side] = ask(await load(`${p.id}-${side}`));

  const pick = numbers(2027);
  const join = (from) => Array.from({ length: Math.floor(pick() * 8) }, () => from[Math.floor(pick() * from.length)]).join('');
  const made = Array.from({ length: HOW_MANY }, () => (inputs ? inputs(pick, join) : [join(pieces)])).filter((args) => read(p, args.map(String)).args);

  let broken = 0;
  const wrong = [];
  const right = answer(ours.fixed, p.breaks[0]);
  if (answer(theirs.first, p.breaks[0]) === right) wrong.push(`   version ${p.versions.first} does not have the bug yet`);
  if (theirs.before && answer(theirs.before, p.breaks[0]) !== right) wrong.push(`   version ${p.versions.before} has the bug already`);
  const times = published[p.library];
  if (month(times[p.versions.first]) !== p.since) wrong.push(`   ${p.versions.first} was published in ${month(times[p.versions.first])}, not ${p.since}`);
  if (p.versions.fixed && month(times[p.versions.fixed]) !== p.fixed) wrong.push(`   ${p.versions.fixed} was published in ${month(times[p.versions.fixed])}, not ${p.fixed}`);
  for (const args of [...p.works, ...p.breaks, ...made]) {
    for (const side of ['shipped', 'fixed']) {
      if (!theirs[side]) continue; // the fix is not published yet
      const [our, their] = [answer(ours[side], args), answer(theirs[side], args)];
      if (our !== their) wrong.push(`   ${side} ${call(p, args)}: ours ${our}, real ${their}`);
    }
  }
  for (const args of made) if (answer(ours.shipped, args) !== answer(ours.fixed, args)) broken += 1;
  mistakes += wrong.length;
  console.log(`${wrong.length ? 'WRONG' : 'same '} ${p.id}: ${made.length} inputs, against ${p.library} ${Object.values(p.versions).join(', ')}. ${((broken / made.length) * 100).toFixed(1)}% of them break it`);
  for (const line of wrong.slice(0, 8)) console.log(line);
}
process.exitCode = mistakes ? 1 : 0;
