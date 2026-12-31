// Colours JavaScript just well enough to read it. Returns lines, each a list of [kind, text].

const PIECES = [
  ['comment', /\/\/[^\n]*/y],
  ['string', /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/y],
  ['pattern', /\/(?![/*\s])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[a-z]*/y],
  ['word', /\b(?:const|let|return|function|if|else|for|switch|case|default|true|false|undefined|null|throw|new)\b/y],
  ['number', /\b\d[\w.]*/y],
  ['', /[A-Za-z_$][\w$]*|\s+|[^\s\w]/y],
];

export function highlight(code) {
  const lines = [[]];
  let at = 0;
  let before = '';
  while (at < code.length) {
    for (const [kind, piece] of PIECES) {
      // A "/" after a name, a number or a closing bracket divides. Anywhere else it starts a pattern.
      if (kind === 'pattern' && /[\w)\]]$/.test(before)) continue;
      piece.lastIndex = at;
      const found = piece.exec(code)?.[0];
      if (!found) continue;
      at += found.length;
      if (found.trim()) before = kind === 'word' ? '' : found;
      found.split('\n').forEach((part, i) => {
        if (i > 0) lines.push([]);
        if (part) lines.at(-1).push([kind, part]);
      });
      break;
    }
  }
  return lines;
}

// Which lines are different, for showing the fix. Long texts never come here, so the simple way is fine.
export function changedLines(before, after) {
  const a = before.split('\n');
  const b = after.split('\n');
  const best = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) for (let j = b.length - 1; j >= 0; j -= 1) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const out = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { out.push([' ', a[i]]); i += 1; j += 1; }
    else if (j >= b.length || (i < a.length && best[i + 1][j] >= best[i][j + 1])) { out.push(['-', a[i]]); i += 1; }
    else { out.push(['+', b[j]]); j += 1; }
  }
  return out;
}
