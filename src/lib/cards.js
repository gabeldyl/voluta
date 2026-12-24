// Which flashcards come up, and where each one goes afterwards. A card's record is [pile, streak, misses, due, last seen].
// Piles: 1 needs work, 2 getting there, 3 learned. No record means it hasn't come up yet.
export const DAY = 864e5, SIZE = 12, REST = [1, 3, 7, 21];
export const pile = c => c ? c[0] : 0;
// Quick means turned over before you'd have had to work it out. Longer phrases get more time.
export const quick = (ms, es, en) => ms < 3500 + 45 * (es.length + en.length);

// Files the card away. Returns [new record, how many cards from now it comes back this round (0 = not again)].
export function grade(c, ok, fast, now, shown = 1) {
  const [p, streak, misses, due] = c || [0, 0, 0, 0], again = n => shown < 4 ? n : 0; // four times in a round is plenty
  if (!ok) return [[1, 0, misses + 1, 0, now], again(shown === 1 ? 3 : 4)];
  if (p === 1) return streak ? [[2, 1, misses, 0, now], 0] : [[1, 1, misses, 0, now], again(5)];  // a missed card needs two in a row to move on
  if (p === 3) { const s = now >= due ? Math.min(streak + 1, REST.length) : streak; return [[3, s, misses, now + REST[s - 1] * DAY, now], 0]; }
  if (fast || streak) return [[3, 1, misses, now + REST[0] * DAY, now], 0];                        // right and quick, or right twice
  return [[2, 1, misses, 0, now], again(6)];
}

// Twelve cards: up to five misses, up to three half-learned, up to two learned ones that are due, and new ones for the rest.
// With fifteen or more misses waiting, new cards stop until some are cleared.
export function round(keys, rec, now, only, random = Math.random) {
  const mix = a => a.map(x => [random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const by = [[], [], [], []]; keys.forEach(k => by[pile(rec[k])].push(k));
  const worst = by[1].sort((a, b) => rec[b][2] - rec[a][2] || rec[a][4] - rec[b][4]);
  if (only) return mix(worst.slice(0, SIZE));
  const old = by[2].sort((a, b) => rec[a][4] - rec[b][4]), due = by[3].filter(k => rec[k][3] <= now).sort((a, b) => rec[a][3] - rec[b][3]), fresh = mix(by[0]), heavy = by[1].length >= 15;
  const take = (a, n) => a.splice(0, Math.max(0, n)), hard = take(worst, heavy ? 7 : 5), rest = [...take(old, 3), ...take(due, 2)];
  const left = () => SIZE - hard.length - rest.length;
  if (!heavy) rest.push(...take(fresh, left()));
  rest.push(...take(old, left())); rest.push(...take(due, left())); hard.push(...take(worst, left())); rest.push(...take(fresh, heavy ? 0 : left()));
  if (!hard.length && !rest.length) rest.push(...by[3].sort((a, b) => rec[a][3] - rec[b][3]).slice(0, SIZE)); // all learned: a refresher
  // Spread the misses out so they never come in a row while there is something else to show.
  const a = mix(hard), b = mix(rest), out = [], step = (b.length + 1) / (a.length + 1); let next = step;
  while (a.length || b.length) { if (a.length && (!b.length || out.length >= next)) { out.push(a.shift()); next += step + 1; } else out.push(b.shift()); }
  return out;
}
