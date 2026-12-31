const dayOfYear = /^(00[1-9]|0[1-9]\d|[12]\d{2}|3([0-5]\d|6[0-6]))$/;

export default function isDayOfYear(day) {
  return dayOfYear.test(day);
}
