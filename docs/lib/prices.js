// Prices for the ear training, and how they are said.
const U = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte'.split(' ');
const T = { 2: 'veinti', 3: 'treinta', 4: 'cuarenta', 5: 'cincuenta', 6: 'sesenta', 7: 'setenta', 8: 'ochenta', 9: 'noventa' };
const C = { 1: 'ciento', 5: 'quinientos', 7: 'setecientos', 9: 'novecientos' };
export function words(n) {
  if (n <= 20) return U[n];
  if (n < 30) return T[2] + ({ 2: 'dós', 3: 'trés', 6: 'séis' }[n - 20] || U[n - 20]);
  if (n < 100) return T[Math.floor(n / 10)] + (n % 10 ? ' y ' + U[n % 10] : '');
  if (n === 100) return 'cien';
  if (n < 1000) { const h = Math.floor(n / 100); return (C[h] || U[h] + 'cientos') + (n % 100 ? ' ' + words(n % 100) : ''); }
  const k = Math.floor(n / 1000); return (k > 1 ? words(k) + ' ' : '') + 'mil' + (n % 1000 ? ' ' + words(n % 1000) : '');
}
const frames = [n => `Son ${n} pesos`, n => `${n[0].toUpperCase() + n.slice(1)} pesos`, n => `Serían ${n} pesos`];
const make = list => list.map((n, i) => ({ n, es: frames[i % 3](words(n)) }));
export const LEVELS = [
  { id: 'easy', name: 'Tacos and coffee', hint: 'Under 100 pesos', items: make([12, 15, 18, 20, 25, 28, 30, 35, 38, 40, 45, 48, 50, 55, 60, 65, 70, 75, 78, 80, 85, 90, 95]) },
  { id: 'market', name: 'Market and taxi', hint: '100 to 999 pesos', items: make([100, 110, 115, 120, 130, 135, 140, 150, 160, 165, 170, 175, 180, 185, 190, 200, 215, 220, 240, 250, 260, 270, 280, 300, 320, 350, 360, 370, 380, 400, 420, 450, 460, 480, 500, 520, 550, 560, 580, 600, 620, 650, 670, 680, 700, 720, 750, 760, 780, 800, 850, 870, 900, 920, 950, 960, 980]) },
  { id: 'big', name: 'Dinner and tours', hint: 'Up to 5,000 pesos', items: make([1000, 1100, 1150, 1200, 1250, 1350, 1400, 1500, 1600, 1700, 1750, 1800, 1900, 2000, 2200, 2300, 2500, 2600, 2700, 3000, 3200, 3500, 3700, 4000, 4500, 5000]) },
];
// Wrong answers people really mix up: 60 and 70, 500 and 700, a swapped or dropped digit.
export function choices(n, level) {
  const s = String(n), out = new Set([n]), all = level.items.map(i => i.n), cand = [];
  const swap = { 6: '7', 7: '6', 2: '3', 3: '2', 4: '5', 5: '7', 8: '9', 9: '8', 1: '2' };
  for (let i = 0; i < s.length; i++) if (swap[s[i]]) cand.push(+(s.slice(0, i) + swap[s[i]] + s.slice(i + 1)));
  if (n > 100) cand.push(n + (n % 100 >= 50 ? -50 : 50), n + 10, n - 100); else cand.push(n + 10, n - 10, n + 5);
  cand.push(...all);
  cand.slice(0, 5).sort(() => Math.random() - .5).concat(cand.slice(5)).forEach(c => { if (out.size < 4 && c > 5) out.add(c); });
  return [...out].sort((a, b) => a - b);
}
