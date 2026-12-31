const urlSafeBase64 = /^[A-Z0-9_\-]*$/i;

export default function isJWT(str) {
  const dotSplit = str.split('.');
  const len = dotSplit.length;

  if (len > 3 || len < 2) {
    return false;
  }

  return dotSplit.every((part) => urlSafeBase64.test(part));
}
