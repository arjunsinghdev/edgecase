export default function slugify(string) {
  string = string.toLowerCase();

  // Drop the apostrophe from words like "Conway's" and "don't",
  // so the result is `conways-law` and not `conway-s-law`.
  string = string.replaceAll(/([a-z\d])['\u2019]([ts])(?![a-z\d])/g, '$1$2');

  string = string.replaceAll(/[^a-z\d]+/g, '-');
  return string.replaceAll(/^-|-$/g, '');
}
