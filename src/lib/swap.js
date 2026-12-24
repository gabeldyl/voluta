// Phrases with swappable words. swap.es is ['Una mesa para ', ['dos','tres'], ', por favor'].
const fill = (parts, picks) => { let k = 0; return parts.map((p, i) => i % 2 ? p[picks[k++]] : p).join(''); };
export const slots = item => item.swap.es.filter((_, i) => i % 2);
export const pick = (item, picks) => ({ es: fill(item.swap.es, picks), en: fill(item.swap.en, picks) });
export function variants(item) {
  if (!item.swap) return [item];
  let all = [[]];
  for (const o of slots(item)) all = all.flatMap(a => o.map((_, i) => [...a, i]));
  return all.map(p => ({ ...pick(item, p), picks: p }));
}
