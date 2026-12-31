// What the player has done so far, kept only in their own browser.

export const TRIES = 6;
const KEY = 'edgecase';

// Leaves out anything that does not look like a record, so that damaged data cannot stop the game.
const sound = (record) => Array.isArray(record?.tries) && record.tries.every((one) => Array.isArray(one?.args) && typeof one.got === 'string' && typeof one.right === 'string');

// Some browsers do not let a page save anything. Then the game remembers until the page is closed.
let memory = null;

export function load() {
  if (memory) return memory;
  try { return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(KEY)) ?? {}).filter(([, record]) => sound(record))); } catch { return {}; }
}
export function save(all) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
    memory = null;
  } catch { memory = all; }
}

// One puzzle's record: { tries: [{ args, got, right, broke }], shown: true if the player asked for the answer }
export const broke = (record) => Boolean(record?.tries.at(-1)?.broke);
export const over = (record) => broke(record) || Boolean(record?.shown) || (record?.tries.length ?? 0) >= TRIES;

export function total(all, puzzles) {
  const done = puzzles.filter((p) => over(all[p.id]));
  const won = done.filter((p) => broke(all[p.id]));
  return { done: done.length, won: won.length, tries: won.reduce((n, p) => n + all[p.id].tries.length, 0) };
}

export function shareText(all, puzzles, address) {
  const { won, tries } = total(all, puzzles);
  const marks = puzzles.map((p) => (broke(all[p.id]) ? '\u{1F4A5}' : over(all[p.id]) ? '\u2B1B' : '\u2B1C')).join('');
  return `Edgecase: I broke ${won} of ${puzzles.length} real npm functions${won ? ` in ${tries} ${tries === 1 ? 'try' : 'tries'}` : ''}\n${marks}\n${address}`;
}
