// Runs both versions of a function away from the page, so that a stuck one can be stopped.
import { compare } from './judge.js';

onmessage = async ({ data: { id, puzzle, args } }) => {
  const [shipped, fixed] = await Promise.all(['shipped', 'fixed'].map((name) => import(`../puzzles/${puzzle}/${name}.js`)));
  postMessage({ id, ...compare(shipped.default, fixed.default, args) });
};
