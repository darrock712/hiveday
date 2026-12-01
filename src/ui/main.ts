import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import './style.css';
import {
  type Board, type Medal, type Puzzle, type Tile, CELLS, NEIGHBOURS, TILES,
  decode, eaten, emptyBoard, isFixed, medalFor, percentOfBest, remaining, score,
} from '../garden.ts';
import { dayName, dayTheme, isBugSunday, localDate, neighbours, pickDate } from '../puzzles.ts';
import {
  BLOSSOMS, DROPS_FOR, DROPS_PER_FRUIT, RAIN_EVERY, addDays, bestMove, blossomFor, cheer, compareTip, growth, liveHint, medalOf, streakInfo, targets, untilMidnight,
} from '../meta.ts';
import { treeSvg } from './tree.ts';
import { icon, spriteRects } from './sprites.ts';

// All puzzles are bundled (well under 1 KB each).
const files = import.meta.glob<Puzzle>('../../puzzles/*.json', { eager: true, import: 'default' });
const puzzles = new Map<string, Puzzle>();
for (const p of Object.values(files)) puzzles.set(p.date, p);
const dates = [...puzzles.keys()].sort();

const app = document.getElementById('app')!;
// Dev only: ?today=YYYY-MM-DD pretends it's another day, to test later puzzles before launch.
const today = (import.meta.env.DEV && new URL(location.href).searchParams.get('today')) || localDate();

interface Submitted { honey: number; board: Board }
const SUBMITTED = 'hiveday:garden:';
const key = (d: string) => `${SUBMITTED}${d}`;
function loadSubmitted(d: string): Submitted | null {
  try { return JSON.parse(localStorage.getItem(key(d)) ?? 'null'); } catch { return null; }
}

// An unfinished board survives a reload or closing the tab.
const draftKey = (d: string) => `hiveday:draft:${d}`;
function loadDraft(d: string): Board | null {
  try {
    const b = JSON.parse(localStorage.getItem(draftKey(d)) ?? 'null');
    return Array.isArray(b) && b.length === CELLS.length ? b : null;
  } catch { return null; }
}
const saveDraft = () => localStorage.setItem(draftKey(date), JSON.stringify(board));

let date = '';
let puzzle!: Puzzle;
let board: Board = [];
let hand: Tile = 'hive';
let showHelp = !localStorage.getItem('hiveday:seen-help-v3');
let showResult = false;
let showTree = false;
let showYesterday = false;
let watered = 0; // drops earned by the submit that just happened (for the watering animation)

const ICON: Record<Tile, string> = { hive: '🐝', flower: '🌼', pond: '💧' };
const NAME: Record<Tile, string> = { hive: 'Hive', flower: 'Flower', pond: 'Pond' };
const MEDAL: Record<Medal, { icon: string; name: string }> = {
  bronze: { icon: '🥉', name: 'Bronze' }, silver: { icon: '🥈', name: 'Silver' },
  gold: { icon: '🥇', name: 'Gold' }, diamond: { icon: '💎', name: 'Diamond' },
};

function open(wanted: string) {
  date = pickDate(dates, wanted, today);
  puzzle = puzzles.get(date)!;
  const done = loadSubmitted(date);
  board = done ? [...done.board] : loadDraft(date) ?? emptyBoard(puzzle);
  hand = 'hive';
  showResult = !!done;
  watered = 0;
  const url = new URL(location.href);
  if (date === pickDate(dates, today, today)) url.searchParams.delete('d'); else url.searchParams.set('d', date);
  history.replaceState(null, '', url);
  render();
}

/** Every submitted day, with its medal. */
/** Water a day gives: by medal, doubled on Bug Sundays. */
const dropsFor = (d: string, m: Medal) => DROPS_FOR[m] * (isBugSunday(d) ? 2 : 1);

const TREE_NAME = 'hiveday:tree-name';
const treeName = () => localStorage.getItem(TREE_NAME) ?? '';

function results(): { date: string; medal: Medal; pct: number }[] {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (!k.startsWith(SUBMITTED)) continue;
    const d = k.slice(SUBMITTED.length);
    const p = puzzles.get(d);
    const s = loadSubmitted(d);
    if (!p || !s) continue;
    const pct = percentOfBest(s.honey, p.best);
    out.push({ date: d, medal: medalOf(s.honey, p.best), pct });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- board drawing ----------

function hexSize(max = 33): number {
  const width = Math.min(app.clientWidth || 400, 460) - 12;
  return Math.max(16, Math.min(max, width / (7 * Math.sqrt(3))));
}

function boardHtml(b: Board, locked: boolean, s = hexSize()): string {
  const w = Math.sqrt(3) * s;
  const sc = score(b);
  const pad = 4;
  const centre = (i: number) => { const [q, r] = CELLS[i]; return [pad + w * (q + r / 2) + w * 3.5, pad + s + 1.5 * s * (r + 3)] as const; };
  const hex = (cx: number, cy: number, r: number) => [0, 1, 2, 3, 4, 5]
    .map(k => { const a = Math.PI / 180 * (60 * k - 90); return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
  const nearBug = (i: number) => NEIGHBOURS[i].some(n => b[n] === 'bug');
  const fs = (k: number) => (s * k).toFixed(1);

  const cells = CELLS.map((_, i) => {
    const [cx, cy] = centre(i);
    const t = b[i];
    let cls = nearBug(i) && t === null ? 'empty danger' : 'empty';
    let sprite = '';
    let label = nearBug(i) && t === null ? 'Empty cell next to a bug' : 'Empty cell';
    let extra = '';
    if (t === 'rock') { cls = 'rock'; sprite = 'rock'; label = 'Rock'; }
    else if (t === 'bug') { cls = 'bug'; sprite = 'bug'; label = 'Bug: flowers next to it make nothing'; }
    else if (t === 'hive') {
      const n = sc.perHive.get(i) ?? 0;
      cls = `hive ${n >= 3 ? 'full' : n ? '' : 'lonely'}`;
      sprite = 'hive';
      label = `Hive using ${n} of 3 flowers`;
      // three slots under the hive, filled by the flowers feeding it
      extra = [0, 1, 2].map(k => `<rect class="slot ${k < n ? 'on' : ''}" x="${(cx - s * 0.42 + k * s * 0.3).toFixed(1)}" y="${(cy + s * 0.52).toFixed(1)}" width="${fs(0.24)}" height="${fs(0.2)}"/>`).join('');
    } else if (t === 'flower') {
      const st = sc.state.get(i)!;
      const v = sc.value.get(i) ?? 0;
      cls = `flower ${st}`;
      sprite = 'flower';
      label = st === 'working' ? `Flower making ${v} honey` : st === 'eaten' ? 'Flower eaten by a bug: 0 honey'
        : st === 'full' ? 'Flower next to full hives: 0 honey' : 'Flower not next to a hive: 0 honey';
      if (st !== 'idle') extra = `<text class="badge ${st}" x="${(cx + s * 0.5).toFixed(1)}" y="${(cy + s * 0.62).toFixed(1)}" text-anchor="middle" font-size="${fs(0.5)}">${st === 'working' ? `+${v}` : '0'}</text>`;
    } else if (t === 'pond') { cls = 'pond'; sprite = 'pond'; label = 'Pond: flowers next to it are worth 2'; }
    const size = s * 1.2;
    const fixed = locked || isFixed(t);
    return `<g class="cell ${cls}" data-cell="${i}" ${fixed ? 'data-locked="1"' : 'tabindex="0"'} role="button" aria-label="${label}">
      <title>${label}</title>
      <polygon class="tile" points="${hex(cx, cy, s - 1)}"/>
      ${sprite ? `<svg x="${(cx - size / 2).toFixed(1)}" y="${(cy - size / 2 - (t === 'hive' || t === 'flower' ? s * 0.12 : 0)).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" viewBox="0 0 16 16" shape-rendering="crispEdges">${spriteRects(sprite)}</svg>` : ''}
      ${extra}</g>`;
  }).join('');

  // A short honey-coloured bridge across the edge between each flower and the hive it feeds.
  const links = [...sc.feeds.entries()].map(([f, h]) => {
    const [fx, fy] = centre(f);
    const [hx, hy] = centre(h);
    const at = (k: number) => `${(fx + (hx - fx) * k).toFixed(1)},${(fy + (hy - fy) * k).toFixed(1)}`;
    const [x1, y1] = at(0.3).split(',');
    const [x2, y2] = at(0.7).split(',');
    return `<line class="link" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }).join('');

  const W = w * 7 + pad * 2;
  const H = s * 2 + 1.5 * s * 6 + pad * 2;
  return `<svg class="board" width="${W.toFixed(0)}" height="${H.toFixed(0)}" viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}">${cells}<g class="links" aria-hidden="true">${links}</g></svg>`;
}

/** Spoiler-free, like Wordle: how well you did and how your tree is doing, never your layout. */
function shareText(honey: number, pct: number, medal: Medal, days: number, drops: number): string {
  const filled = Math.max(1, Math.min(10, Math.round(pct / 10)));
  const bar = '🟨'.repeat(filled) + '⬜'.repeat(10 - filled);
  const g = growth(drops);
  const tree = ['🌰', '🌱', '🌿', '🌳', '🌸', '🍯'][g.index];
  const fire = days >= 2 ? ` · 🔥${days}` : '';
  const theme = dayTheme(date).name ? ` · ${dayTheme(date).name}` : '';
  return `Hiveday #${puzzle.number}${theme}\n${MEDAL[medal].icon} ${honey}/${puzzle.best} honey\n${bar}\n${tree} ${g.stage.name}${fire}\nBeat me: ${location.origin}${location.pathname}`;
}

/** Just the medal you'd get right now: no thresholds, so it can't be used to hill-climb. Diamond stays a surprise. */
function medalSoFar(pct: number): string {
  const raw = medalOf(score(board).honey, puzzle.best);
  const m = raw === 'diamond' ? 'gold' : raw;
  void pct;
  return `<span class="medal-chip" title="Medal so far">${MEDAL[m].icon}</span>`;
}

function targetsHtml(honey: number): string {
  const t = targets(puzzle.best);
  const tier = (icon: string, n: number) => `<span class="${honey >= n ? 'on' : ''}">${icon} ${n}</span>`;
  return `<span class="targets">${tier('🥈', t.silver)}${tier('🥇', t.gold)}${tier('💎', t.diamond)}</span>`;
}

function growthText(drops: number): string {
  const g = growth(drops);
  if (!g.next) {
    const f = g.fruit ? ` · ${g.fruit} golden fruit so far` : '';
    return `${g.toNextFruit} more drop${g.toNextFruit === 1 ? '' : 's'} to grow a <b>golden fruit</b>${f}`;
  }
  const left = g.next.from - drops;
  return `${left} more drop${left === 1 ? '' : 's'} to grow into a <b>${g.next.name}</b>`;
}

/** The tree is drawn as SVG, then shrunk onto a tiny canvas and scaled back up, so it matches the pixel sprites. */
const TREE_PIXELS = 84;
function treeHtml(drops: number, colour: string, water = 0): string {
  const g = growth(drops);
  const svg = treeSvg({ index: g.index, progress: g.progress, colour, showNext: true, fruit: g.fruit });
  const rain = Array.from({ length: water }, (_, i) =>
    `<span class="drop" style="left:${60 + ((i * 37) % 70)}px;animation-delay:${0.18 * i}s">${icon('drop', 20)}</span>`).join('');
  return `<div class="tree-box"><canvas class="tree-px" width="${TREE_PIXELS}" height="${TREE_PIXELS}" role="img" aria-label="Your tree: ${g.stage.name}" data-svg="${encodeURIComponent(svg)}"></canvas>${rain}</div>
    <div class="bar"><i style="width:${Math.round(g.progress * 100)}%"></i></div>
    <p class="small">${growthText(drops)}</p>`;
}

// ---------- render ----------

function render() {
  const submitted = loadSubmitted(date);
  const locked = !!submitted;
  const sc = score(board);
  const left = remaining(puzzle, board);
  const placedAny = board.some(t => t && !isFixed(t));
  const allPlaced = TILES.every(t => left[t] === 0);
  const nb = neighbours(dates, date, today);
  const res = results();
  const drops = res.reduce((t, r) => t + dropsFor(r.date, r.medal), 0);
  const playedDates = res.map(r => r.date);
  const st = streakInfo(playedDates, today);
  const days = st.current;
  const best = st.best;
  const name = treeName();
  const g = growth(drops);
  const sunday = isBugSunday(date);
  const theme = dayTheme(date);
  const veteran = res.length > 0; // has played before: the rules card folds into the ? button
  const move = locked ? bestMove(board) : null;
  const blossom = BLOSSOMS[blossomFor(best)];
  const pct = percentOfBest(sc.honey, puzzle.best);
  const medal = medalOf(sc.honey, puzzle.best);
  const hint = locked ? null : liveHint(board);
  if (left[hand] === 0) hand = TILES.find(t => left[t] > 0) ?? hand;

  const yDate = addDays(date, -1);
  const yPuzzle = puzzles.get(yDate);
  const yMine = res.find(r => r.date === yDate);

  app.innerHTML = `
  <header class="top">
    <button class="icon-btn" data-act="help" aria-label="How to play" title="How to play">?</button>
    <h1>${icon('bee', 30)}Hiveday</h1>
    <button class="icon-btn tree-btn" data-act="tree" aria-label="Your tree" title="Your tree">🌳${drops ? `<i>${drops}</i>` : ''}</button>
  </header>
  <nav class="days">
    ${nb.prev ? `<a href="?d=${nb.prev}" data-go="${nb.prev}">‹ Prev</a>` : '<span></span>'}
    <span class="title">#${puzzle.number} · ${dayName(puzzle.number)}${days ? ` <span class="flame" title="Days in a row">🔥${days}</span>` : ''}${date > today ? ' <small>(preview)</small>' : ''}${theme.name ? `<small class="theme">${theme.key === 'bug' ? icon('bug', 16) : ''}${theme.name} · ${theme.note}</small>` : ''}</span>
    ${nb.next ? `<a href="?d=${nb.next}" data-go="${nb.next}">Next ›</a>` : '<span></span>'}
  </nav>
  ${yPuzzle && res.length ? `<button class="yesterday" data-act="yesterday">${yMine ? `Yesterday: ${MEDAL[yMine.medal].icon}` : 'Missed yesterday?'} · See the best garden ›</button>` : ''}

  <main>
    ${veteran ? '' : `<ol class="rules">
      <li>${icon('flower', 20)} Flowers next to a ${icon('hive', 20)} hive make honey. A hive fits 3.</li>
      ${puzzle.tray.pond ? `<li>${icon('pond', 20)} Flowers next to a pond are worth 2.</li>` : ''}
      <li>${icon('bug', 20)} Bugs eat the flowers next to them.</li>
    </ol>`}
    <div class="score-line"><span class="honey">🍯 ${sc.honey}</span>${locked ? `<span class="medal-chip">${MEDAL[medal].icon} ${sc.honey}/${puzzle.best}</span>` : placedAny ? medalSoFar(pct) : ''}</div>

    ${boardHtml(board, locked)}

    <p class="hint">${hint ?? (allPlaced && !locked ? 'All placed! Keep moving tiles, or submit.' : locked ? 'Submitted. A new garden comes at midnight.' : 'Place every tile, then submit. Pick one below and tap the honeycomb; tap a placed tile to pick it up.')}</p>

    ${locked ? '' : `<div class="tray">${TILES.filter(t => puzzle.tray[t] > 0).map(t => `
      <button class="tile ${hand === t ? 'on' : ''}" data-hand="${t}" ${left[t] ? '' : 'disabled'} aria-pressed="${hand === t}">
        ${hand === t && left[t] ? '<span class="check">✓</span>' : ''}<span class="i">${icon(t, 34)}</span>${NAME[t]}<b>×${left[t]}</b></button>`).join('')}</div>`}

    <div class="actions">
      ${locked
        ? '<button class="btn primary" data-act="result">Result</button>'
        : `<button class="btn" data-act="clear" ${placedAny ? '' : 'disabled'}>Clear</button>
           <button class="btn primary" data-act="submit" ${allPlaced ? '' : 'disabled'}>${allPlaced ? 'Submit' : 'Place every tile'}</button>`}
    </div>
  </main>

  ${showResult && locked ? `
  <div class="overlay" data-act="close">
    <div class="panel" role="dialog" aria-label="Today's result">
      <h2 class="cheer">${cheer({ bronze: 0, silver: 70, gold: 90, diamond: 100 }[medal])}</h2>
      ${watered ? `<p class="watered">+${watered} 💧 for ${name || 'your tree'}${sunday ? ' (Bug Sunday ×2!)' : ''}</p>` : ''}
      ${treeHtml(drops, blossom.colour, watered)}
      <div class="score">
        <span class="medal">${MEDAL[medal].icon}</span>
        <span><b>${sc.honey} honey</b> · ${MEDAL[medal].name}${days >= 2 ? ` · 🔥 ${days} days in a row` : ''}<br>
        ${targetsHtml(sc.honey)}</span>
      </div>
      <p class="tip">💡 ${move ? `Moving one ${icon(move.tile, 18)} ${NAME[move.tile].toLowerCase()} could have made <b>+${move.gain} honey</b>. ` : ''}${compareTip(board, decode(puzzle.layout), pct)}</p>
      <div class="actions">
        <button class="btn primary" data-act="share">Share result</button>
        <button class="btn" data-act="close">Close</button>
      </div>
      <p class="small">Next garden in <b>${untilMidnight()}</b>. Then you can see today's best one.</p>
    </div>
  </div>` : ''}

  ${showTree ? `
  <div class="overlay" data-act="close-tree">
    <div class="panel" role="dialog" aria-label="Your tree">
      <h2>${name ? `${name} the ${g.stage.name.toLowerCase()}` : `Your ${g.stage.name.toLowerCase()}`}</h2>
      <p>${drops} 💧 so far${days ? ` · 🔥 ${days} day${days === 1 ? '' : 's'} in a row` : ''}</p>
      ${treeHtml(drops, blossom.colour)}
      ${g.index >= 1 ? `<form class="name" data-form="name"><input name="n" maxlength="20" placeholder="Name your tree" value="${name.replace(/[<>"&]/g, '')}" aria-label="Tree name"><button class="btn">Save</button></form>` : ''}
      <p class="small">${st.rainReady ? '🌧️ Rain day ready: miss one day and your streak is safe.' : `🌧️ Play ${RAIN_EVERY} days in a row to earn a rain day: one missed day that keeps your streak.`}</p>
      <p class="small">Every day you play waters your tree. Better days water it more:<br>🥉 +${DROPS_FOR.bronze} · 🥈 +${DROPS_FOR.silver} · 🥇 +${DROPS_FOR.gold} · 💎 +${DROPS_FOR.diamond} · 🐛 Sundays ×2.<br>Once it's fully grown, a golden fruit every ${DROPS_PER_FRUIT} drops.</p>
      <p class="small">🌸 Blossom colour: <b>${blossom.name}</b>${blossomFor(best) < BLOSSOMS.length - 1 ? ` · play ${(blossomFor(best) + 1) * 7} days in a row to unlock ${BLOSSOMS[blossomFor(best) + 1].name}` : ' · all colours unlocked'}</p>
      <button class="btn primary" data-act="close-tree">Back to the hive</button>
    </div>
  </div>` : ''}

  ${showYesterday && yPuzzle ? `
  <div class="overlay" data-act="close-yesterday">
    <div class="panel" role="dialog" aria-label="Yesterday's best garden">
      <h2>Yesterday's best garden</h2>
      <p>#${yPuzzle.number} · ${dayName(yPuzzle.number)} · 🍯 ${yPuzzle.best}${yMine ? ` · you got ${MEDAL[yMine.medal].icon} ${yMine.pct}%` : ''}</p>
      ${boardHtml(decode(yPuzzle.layout), true, hexSize(22))}
      <button class="btn primary" data-act="close-yesterday">Back to today</button>
    </div>
  </div>` : ''}

  ${showHelp ? `
  <div class="overlay" data-act="close-help">
    <div class="panel help" role="dialog" aria-label="How to play">
      <h2>${icon('bee', 28)} How to play</h2>
      <p>Place all of today's tiles on the honeycomb.</p>
      <p>${icon('flower', 20)} Each flower next to a ${icon('hive', 20)} hive makes <b>1 honey</b>.</p>
      <p>${icon('hive', 20)} A hive uses up to <b>3 flowers</b>, and each flower feeds only <b>one</b> hive. The game links them for you.</p>
      <p>${icon('pond', 20)} Flowers next to a pond are worth <b>2</b>.</p>
      <p>${icon('bug', 20)} Bugs and ${icon('rock', 20)} rocks come with the board. Flowers next to a bug make <b>nothing</b>. Sundays have extra bugs.</p>
      <p>Move tiles as much as you like, then submit once. Everyone gets the same board!</p>
      <p class="small">Every day you play waters your tree 🌳. Better days water it more.</p>
      <button class="btn primary" data-act="close-help">Let's buzz</button>
    </div>
  </div>` : ''}`;
  drawTrees();
}

function drawTrees() {
  app.querySelectorAll<HTMLCanvasElement>('canvas[data-svg]').forEach(c => {
    const img = new Image();
    img.onload = () => {
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
    };
    img.src = `data:image/svg+xml;charset=utf-8,${c.dataset.svg}`;
  });
}

// ---------- events ----------

app.addEventListener('click', async e => {
  const t = e.target as HTMLElement;
  const go = t.closest<HTMLElement>('[data-go]');
  if (go) { e.preventDefault(); open(go.dataset.go!); return; }

  const handEl = t.closest<HTMLElement>('[data-hand]');
  if (handEl) { hand = handEl.dataset.hand as Tile; render(); return; }

  const cellEl = t.closest<SVGGElement>('[data-cell]');
  if (cellEl && cellEl.dataset.locked !== '1') {
    const i = Number(cellEl.dataset.cell);
    const here = board[i];
    if (here && !isFixed(here)) { board[i] = null; hand = here as Tile; } // pick it back up
    else if (here === null && remaining(puzzle, board)[hand] > 0) board[i] = hand;
    saveDraft();
    render();
    return;
  }

  const actEl = t.closest<HTMLElement>('[data-act]');
  if (!actEl) return;
  const act = actEl.dataset.act;
  if (act?.startsWith('close') && actEl.classList.contains('overlay') && t !== actEl) return;

  switch (act) {
    case 'help': showHelp = true; break;
    case 'close-help': showHelp = false; localStorage.setItem('hiveday:seen-help-v3', '1'); break;
    case 'tree': showTree = true; break;
    case 'close-tree': showTree = false; break;
    case 'yesterday': showYesterday = true; break;
    case 'close-yesterday': showYesterday = false; break;
    case 'clear': board = emptyBoard(puzzle); hand = 'hive'; saveDraft(); break;
    case 'submit': {
      const honey = score(board).honey;
      localStorage.setItem(key(date), JSON.stringify({ honey, board } satisfies Submitted));
      localStorage.removeItem(draftKey(date));
      watered = dropsFor(date, medalOf(honey, puzzle.best));
      showResult = true;
      break;
    }
    case 'result': showResult = true; break;
    case 'close': showResult = false; watered = 0; break;
    case 'share': {
      const pct = percentOfBest(score(board).honey, puzzle.best);
      const res = results();
      const text = shareText(score(board).honey, pct, medalOf(score(board).honey, puzzle.best), streakInfo(res.map(r => r.date), today).current,
        res.reduce((t, r) => t + dropsFor(r.date, r.medal), 0));
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ text }); } catch { /* closed the sheet */ }
        return;
      }
      try { await navigator.clipboard.writeText(text); actEl.textContent = 'Copied!'; } catch { prompt('Copy your result:', text); }
      return;
    }
  }
  render();
});

app.addEventListener('submit', e => {
  const form = (e.target as HTMLElement).closest<HTMLFormElement>('[data-form="name"]');
  if (!form) return;
  e.preventDefault();
  const n = String(new FormData(form).get('n') ?? '').trim().slice(0, 20);
  if (n) localStorage.setItem(TREE_NAME, n); else localStorage.removeItem(TREE_NAME);
  render();
});

app.addEventListener('keydown', e => {
  const cell = (e.target as Element).closest?.('[data-cell]');
  if (cell && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); (cell as SVGGElement).dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});

let resizeTimer = 0;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = window.setTimeout(render, 100); });

open(new URL(location.href).searchParams.get('d') ?? today);

// Dev only, for screenshots and reviews: ?nohelp=1 skips the how-to, ?board=<37 letters> loads a layout,
// &submit=1 submits it, ?panel=tree opens the tree.
if (import.meta.env.DEV) {
  const q = new URL(location.href).searchParams;
  if (q.get('nohelp')) showHelp = false;
  const layout = q.get('board');
  if (layout && layout.length === CELLS.length) board = decode(layout);
  if (q.get('panel') === 'tree') showTree = true;
  render();
  if (q.get('submit')) app.querySelector<HTMLElement>('[data-act="submit"]')?.click();
}
