const isPadded = (el) => /^-?0\d/.test(el);

// sequence('1', '9', '2') is {1..9..2}
export default function sequence(from, to, step) {
  const n = step === '' ? [from, to] : [from, to, step];
  const x = parseInt(from, 10);
  const y = parseInt(to, 10);
  const width = Math.max(from.length, to.length);
  let incr = n.length === 3 ? Math.max(Math.abs(parseInt(step, 10)), 1) : 1;
  const reverse = y < x;
  if (reverse) incr *= -1;
  const pad = isPadded(from) || isPadded(to);

  const N = [];
  for (let i = x; reverse ? i >= y : i <= y; i += incr) {
    let c = String(i);
    if (pad) {
      const need = width - c.length;
      if (need > 0) {
        const z = '0'.repeat(need);
        c = i < 0 ? '-' + z + c.slice(1) : z + c;
      }
    }
    N.push(c);
  }
  return N;
}
