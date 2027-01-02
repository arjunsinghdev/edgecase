// Decides whether an input breaks a puzzle: does the shipped version answer differently from the fixed one?

export function answer(work, args) {
  try { return show(work(...args)); } catch (error) { return `throws ${error.name}: ${error.message}`; }
}

export function compare(shipped, fixed, args) {
  const got = answer(shipped, args);
  const right = answer(fixed, args);
  let same = 0; // how far the two are alike
  if (got !== right) while (got[same] === right[same]) same += 1;
  return { got: part(got, same), right: part(right, same), broke: got !== right };
}

// Cuts a very long answer, but never the place where the two answers start to differ.
function part(text, at) {
  const from = at > 150 ? at - 50 : 0;
  return `${from ? '\u2026' : ''}${text.slice(from, from + 200)}${text.length > from + 200 ? '\u2026' : ''}`;
}

// Writes a value the way it would look in code. Unlike JSON it keeps undefined, NaN and -0 apart from the rest.
export function show(value) {
  if (Object.is(value, -0)) return '-0';
  if (typeof value === 'string') return `'${value.replace(/[\\']/g, '\\$&').replace(/\n/g, '\\n')}'`;
  if (Array.isArray(value)) return `[${value.map(show).join(', ')}]`;
  if (value && typeof value === 'object') return `{ ${Object.entries(value).map(([key, inner]) => `${key}: ${show(inner)}`).join(', ')} }`;
  return String(value);
}

export const call = (puzzle, args) => `${puzzle.name}(${args.map(show).join(', ')})`;

// Turns what is in the boxes into arguments, or says what is wrong with it.
export function read(puzzle, texts) {
  const args = [];
  for (const [i, field] of puzzle.fields.entries()) {
    if (field.kind === 'number') {
      const text = texts[i].trim().replace(/[_,\s]/g, '');
      const number = Number(text);
      if (text === '' || !Number.isFinite(number)) return { problem: 'Type a number, such as 1337 or 1e6.' };
      args.push(number + 0); // -0 becomes 0, as it does when it is saved
    } else args.push(texts[i]);
  }
  if (args.every((a) => a === '')) return { problem: 'Type something first.' };
  const problem = puzzle.refuse?.(args);
  return problem ? { problem } : { args };
}
