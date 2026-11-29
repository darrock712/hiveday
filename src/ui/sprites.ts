// Hand-drawn 16x16 pixel sprites. Each letter is one pixel; '.' is see-through.
// Rendered as crisp SVG rectangles, so they stay sharp at any size.

export const PALETTE: Record<string, string> = {
  k: '#2b1a05', // outline
  y: '#f6c95b', Y: '#d8962c', h: '#5a3510', // hive straw, straw band, entrance
  w: '#fffaf0', p: '#f7b8cf', c: '#ffd23f', o: '#e39b1b', // flower petals, petal shade, centre
  g: '#3f8f3a', G: '#6cc25a', // stem, leaf
  b: '#5aaee0', B: '#2f7fb8', l: '#b8e4f8', L: '#4f9e44', // pond water, deep, ripple, lily pad
  u: '#93d65a', U: '#5fa83a', r: '#e0553d', // bug body, bug shade, bug cheek
  s: '#aaa396', S: '#7f786c', t: '#dcd5c8', // rock, rock shade, rock light
  a: '#ffd23f', A: '#2b1a05', i: '#ffffff', // bee
};

export const SPRITES: Record<string, string[]> = {
  hive: [
    '................',
    '................',
    '......kkkk......',
    '....kkyyyykk....',
    '...kyyyyyyyyk...',
    '...kYYYYYYYYk...',
    '..kyyyyyyyyyyk..',
    '..kYYYYYYYYYYk..',
    '.kyyyyyyyyyyyyk.',
    '.kYYYYYYYYYYYYk.',
    '.kyyyyyhhhyyyyk.',
    '.kYYYYhhhhhYYYk.',
    'kyyyyyhhhhhyyyyk',
    'kkkkkkkkkkkkkkkk',
    '................',
    '................',
  ],
  flower: [
    '................',
    '.....kk..kk.....',
    '....kwwkkwwk....',
    '....kwwwwwwk....',
    '..kkkwwccwwkkk..',
    '.kwpwwcoocwwpwk.',
    '.kwwwwcoocwwwwk.',
    '..kkkwwccwwkkk..',
    '....kwwwwwwk....',
    '....kwpkkpwk....',
    '.....kkgkkk.....',
    '.......g........',
    '...GG..g..GG....',
    '....GG.g.GG.....',
    '.....GGgG.......',
    '................',
  ],
  pond: [
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '...kkbbbbbbkk...',
    '..kbbllbbbbbbk..',
    '.kbbbbbbbLLbbbk.',
    '.kbBBbbbLLLLbbk.',
    '.kbbBBbbbLLbbbk.',
    '..kbbbbllbbbbk..',
    '...kkbbbbbbkk...',
    '.....kkkkkk.....',
    '................',
    '................',
    '................',
    '................',
  ],
  bug: [
    '................',
    '................',
    '................',
    '...........k..k.',
    '..........kkkkkk',
    '..........kuuuuk',
    '.kkk.kkk..kukuuk',
    'kuuuukuuuukuuuuk',
    'kuUUukuUUukuurrk',
    'kuuuukuuuukuuuuk',
    '.kkkk.kkkk.kkkk.',
    '..k.k..k.k..k.k.',
    '................',
    '................',
    '................',
    '................',
  ],
  rock: [
    '................',
    '................',
    '................',
    '................',
    '......kkkkk.....',
    '....kksstssk....',
    '...ksstttsssSk..',
    '..ksssssssssSk..',
    '..kssssssssSSk..',
    '.kssssssssSSSSk.',
    '.kSSSSSSSSSSSSk.',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
    '................',
    '................',
  ],
  drop: [
    '................',
    '.......k........',
    '......kbk.......',
    '......kbk.......',
    '.....kbbbk......',
    '....kblbbbk.....',
    '....kblbbbk.....',
    '....kbbbbBk.....',
    '.....kbbBk......',
    '......kkk.......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  bee: [
    '................',
    '................',
    '.....ii..ii.....',
    '....iiii.iiii...',
    '.....ii..ii.....',
    '....kkkkkkk.....',
    '...kaaAaaAak....',
    '..kaaaAaaAaAk...',
    '..kaaaAaaAaaak..',
    '...kaaAaaAaak...',
    '....kkkkkkk.....',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
};

const cache = new Map<string, string>();

/** The sprite's pixels as SVG rects (runs of the same colour are merged into one rect). */
export function spriteRects(name: string): string {
  const hit = cache.get(name);
  if (hit) return hit;
  const rows = SPRITES[name];
  let out = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== '.' && PALETTE[ch]) out += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${PALETTE[ch]}"/>`;
      x = end;
    }
  });
  cache.set(name, out);
  return out;
}

/** A sprite as a standalone inline SVG icon (for buttons, text and the tray). */
export function icon(name: string, size = 24, label = ''): string {
  return `<svg class="px" width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges"${label ? ` role="img" aria-label="${label}"` : ' aria-hidden="true"'}>${spriteRects(name)}</svg>`;
}
