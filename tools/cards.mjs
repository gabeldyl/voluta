// Flashcard pictures. src/card-shapes.json holds the shapes traced from Fluent Emoji (MIT); the few below are drawn here on the same 32-unit grid.
// A picture is { p: [[path, 0 for ink or a palette color, share of the picture's area], …], accent, ground }.
import fs from 'node:fs';
const root = new URL('../src/', import.meta.url);
const own = {
  towel: ['marigold', 'chile', [['M5 3h22v26H5Z', 0, .5], ['M7 5h18v13H7Z', 'aqua', .22], ['M7 19.5h18v2H7Z', 'paper', .03], ['M7 23h18v4H7Z', 'aqua', .07], ['M9.500 5h1.300v13H9.500Z', 0, .01], ['M21.200 5h1.300v13h-1.300Z', 0, .01]]],
  table: ['orange', 'jade', [['M2 11h28v5h-3v13h-4V16H9v13H5V16H2Z', 0, .3], ['M4 12.500h24v2H4Z', 'marigold', .05], ['M12 3h8l-1.300 8h-5.400Z', 0, .05], ['M14 4.800h4l-.5 3h-3Z', 'aqua', .02]]],
  fridge: ['lilac', 'marigold', [['M7 2h18v28H7Z', 0, .5], ['M9 4h14v7H9Z', 'aqua', .1], ['M9 13h14v14H9Z', 'aqua', .2], ['M11 6h1.600v3H11Z', 0, .01], ['M11 15h1.600v6H11Z', 0, .01]]],
  rug: ['pink', 'aqua', [['M7 2h18v28H7Z', 0, .5], ['M9 4h14v2.500H9Z', 'marigold', .04], ['M9 25.500h14V28H9Z', 'marigold', .04], ['M9 8h14v16H9Z', 'chile', .22], ['M16 9l6 7-6 7-6-7Z', 0, .08], ['M16 12l3.500 4L16 20l-3.500-4Z', 'paper', .03], ['M7 0h1.500v2H7ZM11 0h1.500v2H11ZM15.200 0h1.500v2h-1.500ZM19.500 0H21v2h-1.500ZM23.500 0H25v2h-1.500ZM7 30h1.500v2H7ZM11 30h1.500v2H11ZM15.200 30h1.500v2h-1.500ZM19.500 30H21v2h-1.500ZM23.500 30H25v2h-1.500Z', 0, .01]]],
  hammock: ['jade', 'pink', [['M1 3h3.500v26H1ZM27.500 3H31v26h-3.500Z', 0, .15], ['M4 6L9 12Q16 16 23 12L28 6V9L26.500 13Q23 26 16 26Q9 26 5.500 13L4 9Z', 0, .3], ['M8 13.700Q16 18.500 24 13.700L23.300 16Q16 20 8.700 16Z', 'marigold', .05], ['M9.500 18Q16 21.500 22.500 18L21.200 20.300Q16 23 10.800 20.300Z', 'pink', .04]]],
  mushroom: ['lilac', 'marigold', [['M16 2C25 2 30.500 8 30.500 14C30.500 18 27 18.500 21.500 18.500C21.500 23 23 25 23 27.500C23 30 20 30.500 16 30.500S9 30 9 27.500C9 25 10.500 23 10.500 18.500C5 18.500 1.500 18 1.500 14C1.500 8 7 2 16 2Z', 0, .5], ['M16 4C23.500 4 28.500 9 28.500 14C28.500 16.300 25 16.500 16 16.500S3.500 16.300 3.500 14C3.500 9 8.500 4 16 4Z', 'orange', .25], ['M12.500 18.500H19.500C19.500 23 21 25.500 21 27.300C21 28.300 19 28.500 16 28.500S11 28.300 11 27.300C11 25.500 12.500 23 12.500 18.500Z', 'paper', .1], ['M10 8a2 2 0 1 1 0 4a2 2 0 1 1 0-4ZM18 6a1.600 1.600 0 1 1 0 3.200a1.600 1.600 0 1 1 0-3.200ZM22.500 10.500a1.800 1.800 0 1 1 0 3.600a1.800 1.800 0 1 1 0-3.600Z', 0, .02]]],
  skirt: ['marigold', 'jade', [['M9 3h14l6 25H3Z', 0, .5], ['M10.600 5h10.800l.5 2.500H10.100Z', 'marigold', .03], ['M9.700 9.500h12.600l1.700 7H8Z', 'pink', .1], ['M7.500 18.500h17l.7 3H6.800Z', 'paper', .05], ['M6.300 23.500h19.400l.6 2.500H5.700Z', 'pink', .05]]],
  surfboard: ['aqua', 'pink', [['M16 1C25 9 25 22 19.500 31H12.500C7 22 7 9 16 1Z', 0, .4], ['M15.200 5.200V29H13.600C9.500 21 9.800 11.500 15.200 5.200Z', 'marigold', .1], ['M16.800 5.200V29H18.400C22.500 21 22.200 11.500 16.800 5.200Z', 'chile', .1]]],
  pillow: ['lilac', 'jade', [['M4 7Q16 10 28 7Q31 7 29.500 10Q27.500 16 29.500 22Q31 25 28 25Q16 22 4 25Q1 25 2.500 22Q4.500 16 2.500 10Q1 7 4 7Z', 0, .45], ['M5.500 9.700Q16 12 26.500 9.700Q25 16 26.500 22.300Q16 20 5.500 22.300Q7 16 5.500 9.700Z', 'paper', .25]]],
  plate: ['chile', 'marigold', [['M16 2A14 14 0 1 1 16 30A14 14 0 1 1 16 2Z', 0, .6], ['M16 4A12 12 0 1 1 16 28A12 12 0 1 1 16 4Z', 'paper', .43], ['M16 8A8 8 0 1 1 16 24A8 8 0 1 1 16 8Z', 0, .2], ['M16 9.200A6.800 6.800 0 1 1 16 22.800A6.800 6.800 0 1 1 16 9.200Z', 'blue', .14]]],
  napkin: ['jade', 'marigold', [['M4 4H22L28 10V28H4Z', 0, .5], ['M6 6H20.500V11.500H26V26H6Z', 'paper', .35], ['M22.300 7L25 9.700H22.300Z', 'pink', .02], ['M8 8h2v2H8ZM12 8h2v2h-2ZM16 8h2v2h-2ZM8 12h2v2H8ZM8 16h2v2H8ZM8 20h2v2H8ZM12 22h2v2h-2ZM16 22h2v2h-2ZM20 22h2v2h-2ZM22 18h2v2h-2ZM22 14h2v2h-2Z', 'pink', .03]]],
  oval: ['marigold', 'pink', [['M16 6C26 6 31 11 31 16S26 26 16 26S1 21 1 16S6 6 16 6Z', 0, .5], ['M16 8C24.500 8 29 12 29 16S24.500 24 16 24S3 20 3 16S7.500 8 16 8Z', 'blue', .3], ['M9 13h6v3H9ZM18 11h5v3h-5ZM17 18h6v3h-6ZM10 19h4v2.500h-4Z', 0, .04], ['M10 14h4v1.200h-4ZM19 12h3v1.200h-3ZM18 19h4v1.200h-4Z', 'paper', .02]]],
  pod: ['aqua', 'marigold', [['M5 4C9 2 11 5 10.500 8C14 9 14.500 12 13.500 14.500C17 15 18.500 18 17.500 20C21 20 23 22 23 24C27 23 30 25 28 28C22 32 12 28 7 20C3 14 2 7 5 4Z', 0, .35], ['M6 6.500C8 6 8 8 7.700 10C11 11 11 13.500 10.500 16C14 17 14.500 19.500 14 22C17 22 19 24 20 26.300C15 26 11 23 8.500 18.500C6 14 5 10 6 6.500Z', 'orange', .1]]],
  totopo: ['blue', 'chile', [['M16 2Q18 2 19 4L30 25Q31 29 27 29H5Q1 29 2 25L13 4Q14 2 16 2Z', 0, .5], ['M16 5L27.500 26.500H4.500Z', 'marigold', .25], ['M14 13h2v2h-2ZM18 18h2.500v2H18ZM11 20h2.500v2H11ZM16 23h2v1.500h-2Z', 0, .02]]],
  fan: ['orange', 'jade', [['M16 1A11 11 0 1 1 16 23A11 11 0 1 1 16 1ZM14.500 23h3v4h5v3h-13v-3h5Z', 0, .5], ['M16 3A9 9 0 1 1 16 21A9 9 0 1 1 16 3Z', 'aqua', .25], ['M16 12C12 10 13 4 16.500 4.500C19 5 18.500 9 16 12ZM16 12C19.700 9.500 24.500 13 22.500 16C21 18 17.800 15.500 16 12ZM16 12C16.300 16.500 10.800 18.600 9.500 15.300C8.600 13 12 11.700 16 12Z', 0, .08]]],
};
const read = f => fs.readFileSync(new URL(f, root), 'utf8');
export function cardArt() {
  const shapes = JSON.parse(read('card-shapes.json')), pic = {}, used = {};
  for (const [n, [ground, accent, p]] of Object.entries(own)) shapes['*' + n] = { p, ground, accent };
  for (const l of read('card-art.txt').split('\n')) {
    if (!l || l.startsWith('# ') || l.startsWith('##')) continue;
    const [n, ...es] = l.split(' | '); if (n[0] !== '#' && !shapes[n]) throw new Error('No picture called ' + n);
    es.forEach(e => { pic[e] ??= n; }); if (n[0] !== '#') used[n] = shapes[n];
  }
  return { pic, shapes: used };
}
