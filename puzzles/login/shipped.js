export default function getLogin(url) {
  // Keep only the part between `//` and the next `/`, `?` or `#`.
  const address = url.replace(/^[a-z]+:\/{2,}/i, '').split(/[/?#]/)[0];

  const index = address.indexOf('@');
  if (index === -1) return { username: '', password: '' };

  const instruction = address.slice(0, index).split(':');
  return {
    username: instruction[0],
    password: instruction[1] || '',
  };
}
