// Runs both versions of a function away from the page, so that a stuck one can be stopped.
import { compare } from './judge.js';

onmessage = async ({ data: { puzzle, args } }) => {
  try {
    const [shipped, fixed] = await Promise.all(['shipped', 'fixed'].map((name) => import(`../puzzles/${puzzle}/${name}.js`)));
    postMessage('loaded');
    postMessage(compare(shipped.default, fixed.default, args));
  } catch {
    postMessage(null); // the code could not be loaded
  }
};
