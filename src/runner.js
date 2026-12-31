// Asks the worker, and gives up on it after a while.
let worker;
let last = 0;
const waiting = new Map();

function start() {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => waiting.get(data.id)?.(data);
  worker.onerror = () => { for (const done of waiting.values()) done(null); };
}

// Answers { got, right, broke }, or null when the code could not be run.
export function run(puzzle, args, limit = 5000) {
  if (!worker) start();
  const id = ++last;
  return new Promise((resolve) => {
    const done = (result) => { clearTimeout(timer); waiting.delete(id); resolve(result); };
    const timer = setTimeout(() => { worker.terminate(); worker = null; done(null); }, limit);
    waiting.set(id, done);
    worker.postMessage({ id, puzzle, args });
  });
}
