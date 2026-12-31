const UNITS = ['B', 'kB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

export default function prettyBytes(number) {
  const isNegative = number < 0;
  const prefix = isNegative ? '-' : '';

  if (isNegative) {
    number = -number;
  }

  let exponent = 0;
  if (number >= 1) {
    exponent = Math.min(Math.floor(Math.log10(number) / 3), UNITS.length - 1);
  }

  number /= 1000 ** exponent;

  const minPrecision = Math.max(3, Math.floor(number).toString().length);
  number = Number(number.toPrecision(minPrecision));

  if (number >= 1000 && exponent < UNITS.length - 1) {
    number /= 1000;
    exponent += 1;
  }

  return `${prefix}${number} ${UNITS[exponent]}`;
}
