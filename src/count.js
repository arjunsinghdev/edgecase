// Counts visits, finished puzzles and presses of the share button with GoatCounter, without cookies.
// It sends fixed words such as "edgecase-ms-broke" and never anything that somebody typed.
const HOME = 'arjunsinghdev.github.io'; // nothing is counted anywhere else: not on your own computer and not in a copy
const COUNTER = 'https://arjunsingh.goatcounter.com/count';

const send = (what) => {
  if (location.hostname === HOME) new Image().src = `${COUNTER}?${new URLSearchParams({ ...what, rnd: Math.random() })}`;
};

export const countVisit = () => send({ p: '/edgecase/', t: 'Edgecase', r: document.referrer });
export const countEvent = (name) => send({ p: `edgecase-${name}`, e: true });
