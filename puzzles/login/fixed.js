export default function getLogin(url) {
  // Keep only the part between `//` and the next `/`, `?` or `#`.
  const address = url.replace(/^[a-z]+:\/{2,}/i, '').split(/[/?#]/)[0];

  const index = address.lastIndexOf('@');
  if (index === -1) return { username: '', password: '' };

  const auth = address.slice(0, index);
  const colon = auth.indexOf(':');
  if (colon === -1) return { username: auth, password: '' };

  return {
    username: auth.slice(0, colon),
    password: auth.slice(colon + 1),
  };
}
