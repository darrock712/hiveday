// The tree you grow: one SVG drawing per growth stage, scaled by progress within the stage.

const GREEN = ['#5fae4e', '#6dbb5a', '#7cc866'];
const BARK = '#7a4b22';

function canopy(blobs: [number, number, number][], extra = ''): string {
  return `<g class="canopy">${blobs.map(([x, y, r], i) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${GREEN[i % 3]}"/>`).join('')}${extra}</g>`;
}

function blossoms(points: [number, number][], colour: string): string {
  return points.map(([x, y]) =>
    `<g transform="translate(${x} ${y})"><circle r="4.2" fill="${colour}" stroke="#d9799f" stroke-width=".8"/><circle r="1.4" fill="#ffd24a"/></g>`).join('');
}

const BEE = (x: number, y: number, delay: number) => `<g transform="translate(${x} ${y})"><g class="buzz" style="animation-delay:${delay}s">
  <ellipse cx="-2" cy="-4" rx="3.5" ry="2.6" fill="#fff" opacity=".9"/><ellipse cx="2" cy="-4.5" rx="3" ry="2.3" fill="#fff" opacity=".9"/>
  <ellipse rx="5" ry="3.6" fill="#ffd24a" stroke="#2b1a05" stroke-width="1"/><path d="M-1.5 -3.4v6.8M1.8 -3.2v6.4" stroke="#2b1a05" stroke-width="1.3"/></g></g>`;

/** Golden fruit added after the Honey tree, one per 50 drops (drawn up to 12). */
function fruits(n: number, top: number): string {
  const spots: [number, number][] = [[72, top + 26], [128, top + 26], [96, top - 26], [60, top + 6], [140, top + 6], [108, top + 30],
    [84, top + 32], [118, top - 20], [80, top - 18], [146, top + 30], [54, top + 30], [100, top + 8]];
  return spots.slice(0, Math.min(n, spots.length)).map(([x, y]) =>
    `<g transform="translate(${x} ${y})"><circle r="5.5" fill="#ffb21f" stroke="#9a5a00" stroke-width="1"/><circle cx="-1.8" cy="-1.8" r="1.6" fill="#fff3c4"/><path d="M0 -5.5 q2 -3 4 -3" stroke="#5a8f3c" stroke-width="1.4" fill="none"/></g>`).join('');
}

function stage(index: number, p: number, colour: string, fruit = 0): string {
  const g = 180; // ground line
  switch (index) {
    case 0: // seed in a mound
      return `<ellipse cx="100" cy="${g}" rx="34" ry="9" fill="#8a5a2b"/>
        <ellipse cx="100" cy="${g - 6}" rx="${7 + 2 * p}" ry="${5 + 1.5 * p}" fill="#c98b3c" stroke="${BARK}" stroke-width="1.5"/>
        ${p > 0.4 ? `<path d="M100 ${g - 11} q2 -${8 * p} 6 -${10 * p}" stroke="${GREEN[1]}" stroke-width="2.5" fill="none" stroke-linecap="round"/>` : ''}`;
    case 1: { // sprout
      const h = 26 + 24 * p;
      return `<path d="M100 ${g} q-3 -${h / 2} 0 -${h}" stroke="${GREEN[0]}" stroke-width="4" fill="none" stroke-linecap="round"/>
        <g class="canopy"><path d="M100 ${g - h} q-18 -4 -22 -16 q16 0 22 16z" fill="${GREEN[1]}"/>
        <path d="M100 ${g - h + 4} q18 -6 24 -18 q-18 2 -24 18z" fill="${GREEN[2]}"/></g>`;
    }
    case 2: { // sapling: one small round crown
      const h = 52 + 20 * p;
      const top = g - h;
      return `<path d="M96 ${g} L98 ${top + 10} L102 ${top + 10} L104 ${g}z" fill="${BARK}"/>
        ${canopy([[100, top, 20 + 4 * p], [84, top + 10, 14 + 3 * p], [116, top + 10, 14 + 3 * p]])}`;
    }
    case 3: { // young tree: a forked trunk with two separate leafy crowns
      const h = 78 + 14 * p;
      const top = g - h;
      return `<path d="M94 ${g} L97 ${top + 46} L103 ${top + 46} L106 ${g}z" fill="${BARK}"/>
        <path d="M100 ${top + 50} Q90 ${top + 30} 72 ${top + 14} M100 ${top + 50} Q112 ${top + 30} 130 ${top + 10}" stroke="${BARK}" stroke-width="6" fill="none" stroke-linecap="round"/>
        ${canopy([[70, top + 6, 22 + 3 * p], [56, top + 18, 15 + 2 * p], [84, top - 6, 15 + 2 * p], [132, top, 23 + 3 * p], [146, top + 14, 15 + 2 * p], [118, top - 12, 15 + 2 * p]])}`;
    }
    case 4: { // blossom tree: one big crown covered in blossoms
      const h = 92 + 10 * p;
      const top = g - h;
      const flowers = blossoms(([[78, top + 6], [100, top - 22], [122, top + 4], [64, top + 22], [136, top + 22], [92, top + 18],
        [112, top - 6], [86, top - 10], [120, top + 26], [104, top + 12]] as [number, number][]).slice(0, 6 + Math.round(4 * p)), colour);
      return `<path d="M91 ${g} L95 ${top + 24} L105 ${top + 24} L109 ${g}z" fill="${BARK}"/>
        <path d="M100 ${top + 48} l-24 -20 M100 ${top + 40} l26 -18" stroke="${BARK}" stroke-width="5" stroke-linecap="round"/>
        ${canopy([[100, top, 32], [70, top + 18, 26], [130, top + 18, 26], [84, top - 16, 22], [118, top - 14, 22]], flowers)}`;
    }
    default: { // honey tree: the biggest crown, a dripping hive, bees, and golden fruit after that
      const top = g - 112;
      const gold = blossoms(([[70, top + 4], [100, top - 30], [130, top + 2], [56, top + 26], [144, top + 26], [90, top + 16],
        [112, top - 10], [82, top - 12], [124, top + 28], [100, top + 6]] as [number, number][]), colour);
      return `<path d="M88 ${g} L93 ${top + 30} L107 ${top + 30} L112 ${g}z" fill="${BARK}"/>
        <path d="M100 ${top + 58} l-30 -24 M100 ${top + 50} l32 -22" stroke="${BARK}" stroke-width="6" stroke-linecap="round"/>
        ${canopy([[100, top, 38], [64, top + 20, 30], [136, top + 20, 30], [80, top - 22, 26], [122, top - 20, 26], [100, top + 26, 26]], gold + fruits(fruit, top))}
        <g transform="translate(140 ${top + 60})">
          <path d="M0 -14 v8" stroke="${BARK}" stroke-width="2.4"/>
          <ellipse cx="0" cy="8" rx="15" ry="17" fill="#f2b33d" stroke="#2b1a05" stroke-width="2"/>
          <path d="M-13 2 h26 M-15 9 h30 M-12 16 h24" stroke="#2b1a05" stroke-width="1.4"/>
          <circle cx="0" cy="12" r="3.2" fill="#2b1a05"/>
          <path class="drip" d="M-6 24 q0 7 3 9 q3 -2 3 -9z" fill="#e8a020"/>
          <path class="drip" style="animation-delay:1.2s" d="M5 23 q0 5 2 7 q2 -2 2 -7z" fill="#e8a020"/></g>
        ${BEE(162, top + 30, 0)}${BEE(120, top + 76, 0.7)}${BEE(40, top + 54, 1.4)}`;
    }
  }
}

/**
 * The tree for a growth stage. The next stage is drawn faintly behind it, so players can see
 * what they're growing towards. `water` drops fall onto it when it has just been watered.
 */
export function treeSvg(opts: { index: number; progress: number; colour: string; showNext: boolean; water?: number; fruit?: number }): string {
  const { index, progress, colour, showNext, water = 0, fruit = 0 } = opts;
  // Drawn with inline styles (not CSS) so it also works when the SVG is turned into a pixelated image.
  const ghost = showNext && index < 5 ? `<g opacity=".28" filter="url(#shadow)">${stage(index + 1, 0.3, colour)}</g>` : '';
  const drops = Array.from({ length: water }, (_, i) =>
    `<text class="fall" x="${70 + ((i * 37) % 60)}" y="20" style="animation-delay:${0.15 * i}s">💧</text>`).join('');
  return `<svg class="tree" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="Your tree">
    <defs><filter id="shadow"><feColorMatrix type="matrix" values="0 0 0 0 .17  0 0 0 0 .1  0 0 0 0 .02  0 0 0 1 0"/></filter></defs>
    <ellipse cx="100" cy="182" rx="70" ry="10" fill="#8a5a2b" opacity=".35"/>
    ${ghost}
    <g class="grown">${stage(index, progress, colour, fruit)}</g>
    ${drops}
  </svg>`;
}
