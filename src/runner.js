// Asks the worker one question at a time, and stops it when it takes too long. The next question gets a new worker.
let worker = null;
let line = Promise.resolve();

// Answers { got, right, broke }, or null when the code ran for too long or could not be loaded.
// The time to download the code does not count towards the limit, which is in milliseconds.
export function run(puzzle, args, limit = 3000) {
  line = line.then(() => ask(puzzle, args, limit));
  return line;
}

function ask(puzzle, args, limit) {
  worker ??= new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  return new Promise((resolve) => {
    let timer;
    const finish = (result) => {
      clearTimeout(timer);
      if (!result) {
        worker.terminate();
        worker = null;
      }
      resolve(result);
    };
    const wait = (time) => {
      clearTimeout(timer);
      timer = setTimeout(finish, time, null);
    };
    worker.onmessage = ({ data }) => (data === 'loaded' ? wait(limit) : finish(data));
    worker.onerror = () => finish(null);
    wait(30_000);
    worker.postMessage({ puzzle, args });
  });
}
