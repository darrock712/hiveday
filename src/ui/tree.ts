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

function stage(index: number, p: number, colour: string): string {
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
    case 2: { // sapling
      const h = 52 + 20 * p;
      const top = g - h;
      return `<path d="M96 ${g} L98 ${top + 10} L102 ${top + 10} L104 ${g}z" fill="${BARK}"/>
        ${canopy([[100, top, 20 + 4 * p], [84, top + 10, 14 + 3 * p], [116, top + 10, 14 + 3 * p]])}`;
    }
    case 3: { // young tree
      const h = 74 + 16 * p;
      const top = g - h;
      return `<path d="M93 ${g} L96 ${top + 20} L104 ${top + 20} L107 ${g}z" fill="${BARK}"/>
        <path d="M100 ${top + 40} l-18 -16 M100 ${top + 34} l18 -14" stroke="${BARK}" stroke-width="4" stroke-linecap="round"/>
        ${canopy([[100, top, 28 + 4 * p], [74, top + 16, 22 + 3 * p], [126, top + 16, 22 + 3 * p], [88, top - 14, 18 + 2 * p], [114, top - 12, 18 + 2 * p]])}`;
    }
    default: { // blossom tree (4) and honey tree (5)
      const h = 92 + 10 * p;
      const top = g - h;
      const flowers = blossoms(([[78, top + 6], [100, top - 22], [122, top + 4], [64, top + 22], [136, top + 22], [92, top + 18],
        [112, top - 6], [86, top - 10], [120, top + 26], [104, top + 12]] as [number, number][]).slice(0, index === 4 ? 6 + Math.round(4 * p) : 10), colour);
      const hive = index === 5 ? `<g transform="translate(132 ${top + 44})">
          <path d="M0 -10 v6" stroke="${BARK}" stroke-width="2"/>
          <ellipse cx="0" cy="6" rx="11" ry="13" fill="#f2b33d" stroke="#2b1a05" stroke-width="1.6"/>
          <path d="M-10 2 h20 M-11 8 h22 M-9 14 h18" stroke="#2b1a05" stroke-width="1.2"/>
          <circle cx="0" cy="9" r="2.4" fill="#2b1a05"/>
          <path class="drip" d="M-4 18 q0 5 2 7 q2 -2 2 -7z" fill="#e8a020"/></g>` : '';
      return `<path d="M91 ${g} L95 ${top + 24} L105 ${top + 24} L109 ${g}z" fill="${BARK}"/>
        <path d="M100 ${top + 48} l-24 -20 M100 ${top + 40} l26 -18" stroke="${BARK}" stroke-width="5" stroke-linecap="round"/>
        ${canopy([[100, top, 32], [70, top + 18, 26], [130, top + 18, 26], [84, top - 16, 22], [118, top - 14, 22]], flowers)}
        ${hive}`;
    }
  }
}

/**
 * The tree for a growth stage. The next stage is drawn faintly behind it, so players can see
 * what they're growing towards. `water` drops fall onto it when it has just been watered.
 */
export function treeSvg(opts: { index: number; progress: number; colour: string; showNext: boolean; water?: number }): string {
  const { index, progress, colour, showNext, water = 0 } = opts;
  const ghost = showNext && index < 5 ? `<g class="ghost">${stage(index + 1, 0.3, colour)}</g>` : '';
  const drops = Array.from({ length: water }, (_, i) =>
    `<text class="fall" x="${70 + ((i * 37) % 60)}" y="20" style="animation-delay:${0.15 * i}s">💧</text>`).join('');
  return `<svg class="tree" viewBox="0 0 200 200" role="img" aria-label="Your tree">
    <ellipse cx="100" cy="182" rx="70" ry="10" fill="#8a5a2b" opacity=".35"/>
    ${ghost}
    <g class="grown">${stage(index, progress, colour)}</g>
    ${drops}
  </svg>`;
}
