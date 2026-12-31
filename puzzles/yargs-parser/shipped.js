function looksLikeNumber(x) {
  // Hexadecimal, such as 0x1F.
  if (/^0x[0-9a-f]+$/i.test(x)) return true;
  // Don't treat 0123 as a number: that would drop the 0.
  if (/^0[^.]/.test(x)) return false;
  return /^[-]?(?:\d+(?:\.\d*)?|\.\d+)(e[-+]?\d+)?$/.test(x);
}

export default function parseValue(value) {
  const shouldCoerceNumber =
    looksLikeNumber(value) &&
    Number.isSafeInteger(Math.floor(parseFloat(value)));

  return shouldCoerceNumber ? Number(value) : value;
}
