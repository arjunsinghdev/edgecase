const s = 1000;
const m = s * 60;
const h = m * 60;
const d = h * 24;

export default function ms(str) {
  const match = /^((?:\d+)?\-?\d?\.?\d+) *(ms|s|m|h|d)?$/i.exec(str);
  if (!match) {
    return undefined;
  }
  const n = parseFloat(match[1]);
  const type = (match[2] || 'ms').toLowerCase();
  switch (type) {
    case 'd': return n * d;
    case 'h': return n * h;
    case 'm': return n * m;
    case 's': return n * s;
    default: return n;
  }
}
