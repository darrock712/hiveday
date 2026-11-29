import '@fontsource-variable/fredoka';
import './style.css';
import {
  type Board, type Medal, type Puzzle, type Tile, CELLS, TILES,
  decode, eaten, emptyBoard, isFixed, medalFor, percentOfBest, remaining, score,
} from '../garden.ts';
import { dayName, localDate, neighbours, pickDate } from '../puzzles.ts';
import {
  BLOSSOMS, DROPS_FOR, addDays, afterHint, bestStreak, blossomFor, cheer, growth, liveHint, nextGoal, streak, totalDrops,
} from '../meta.ts';
import { treeSvg } from './tree.ts';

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
    out.push({ date: d, medal: medalFor(pct), pct });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- board drawing ----------

function hexSize(max = 29): number {
  const width = Math.min(app.clientWidth || 400, 440) - 8;
  return Math.max(16, Math.min(max, width / (7 * Math.sqrt(3))));
}

function boardHtml(b: Board, locked: boolean, s = hexSize()): string {
  const w = Math.sqrt(3) * s;
  const sc = score(b);
  const cells = CELLS.map(([q, r], i) => {
    const x = w * (q + r / 2) + w * 3;
    const y = 1.5 * s * r + 1.5 * s * 3;
    const t = b[i];
    let cls = 'empty';
    let inner = '';
    let label = 'Empty cell';
    if (t === 'rock') { cls = 'rock'; inner = '🪨'; label = 'Rock'; }
    else if (t === 'bug') { cls = 'bug'; inner = '🐛'; label = 'Bug: flowers next to it make nothing'; }
    else if (t === 'hive') {
      const h = sc.perHive.get(i) ?? 0;
      cls = `hive ${h ? '' : 'lonely'}`;
      inner = `🐝<span class="made">${h ? `+${h}` : ''}</span>`;
      label = `Hive making ${h} honey`;
    } else if (t === 'flower') {
      cls = `flower ${eaten(b, i) ? 'eaten' : sc.working.has(i) ? 'working' : 'idle'}`;
      inner = '🌼';
      label = eaten(b, i) ? 'Flower being eaten by a bug' : 'Flower';
    } else if (t === 'pond') { cls = 'pond'; inner = '💧'; label = 'Pond'; }
    const disabled = locked || isFixed(t);
    return `<button class="cell ${cls}" data-cell="${i}" aria-label="${label}" title="${label}" ${disabled ? 'disabled' : ''}
      style="left:${x + 1.5}px;top:${y + 1.5}px;width:${w - 3}px;height:${2 * s - 3}px;font-size:${s * 0.85}px">${inner}</button>`;
  }).join('');
  return `<div class="board" style="width:${w * 7}px;height:${s * 2 + 1.5 * s * 6}px">${cells}</div>`;
}

function shareBoard(b: Board): string {
  const rows = new Map<number, string[]>();
  CELLS.forEach(([, r], i) => {
    const t = b[i];
    const e = t === 'rock' ? '🪨' : t === 'bug' ? '🐛' : t ? ICON[t] : '🟨';
    rows.set(r, [...(rows.get(r) ?? []), e]);
  });
  return [...rows.entries()].sort((a, z) => a[0] - z[0])
    .map(([r, cells]) => ' '.repeat(Math.abs(r)) + cells.join('')).join('\n');
}

function shareText(honey: number, pct: number, medal: Medal, days: number): string {
  const fire = days >= 2 ? ` · 🔥${days}` : '';
  return `Hiveday #${puzzle.number} ${MEDAL[medal].icon} ${pct}% · 🍯 ${honey}${fire}\n${shareBoard(board)}\nBeat me: ${location.origin}${location.pathname}`;
}

/** Live medal tiers while placing. Diamond stays a surprise until you submit. */
function tiersHtml(pct: number): string {
  const fill = Math.min(pct, 90) / 90 * 100;
  return `<div class="tiers" aria-label="Medal so far">
    <div class="track"><i style="width:${fill}%"></i></div>
    <span class="on">🥉</span><span class="${pct >= 70 ? 'on' : ''}">🥈 70%</span><span class="${pct >= 90 ? 'on' : ''}">🥇 90%+</span>
  </div>`;
}

function growthText(drops: number): string {
  const g = growth(drops);
  if (!g.next) return `🏆 Your ${g.stage.name.toLowerCase()} is fully grown.`;
  const left = g.next.from - drops;
  return `${left} more drop${left === 1 ? '' : 's'} to grow into a <b>${g.next.name}</b>`;
}

function treeHtml(drops: number, colour: string, water = 0): string {
  const g = growth(drops);
  return `${treeSvg({ index: g.index, progress: g.progress, colour, showNext: true, water })}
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
  const drops = totalDrops(res.map(r => r.medal));
  const playedDates = res.map(r => r.date);
  const days = streak(playedDates, today);
  const best = bestStreak(playedDates);
  const blossom = BLOSSOMS[blossomFor(best)];
  const pct = percentOfBest(sc.honey, puzzle.best);
  const medal = medalFor(pct);
  const hint = locked ? null : liveHint(board);
  if (left[hand] === 0) hand = TILES.find(t => left[t] > 0) ?? hand;

  const yDate = addDays(date, -1);
  const yPuzzle = puzzles.get(yDate);
  const yMine = res.find(r => r.date === yDate);

  app.innerHTML = `
  <header class="top">
    <button class="icon-btn" data-act="help" aria-label="How to play" title="How to play">?</button>
    <h1>Hiveday</h1>
    <button class="icon-btn tree-btn" data-act="tree" aria-label="Your tree" title="Your tree">🌳${drops ? `<i>${drops}</i>` : ''}</button>
  </header>
  <nav class="days">
    ${nb.prev ? `<a href="?d=${nb.prev}" data-go="${nb.prev}">‹ Prev</a>` : '<span></span>'}
    <span class="title">#${puzzle.number} · ${dayName(puzzle.number)}${date > today ? ' <small>(preview)</small>' : ''}</span>
    ${nb.next ? `<a href="?d=${nb.next}" data-go="${nb.next}">Next ›</a>` : '<span></span>'}
  </nav>
  ${yPuzzle ? `<button class="yesterday" data-act="yesterday">${yMine ? `Yesterday: ${MEDAL[yMine.medal].icon} ${yMine.pct}%` : 'Missed yesterday?'} · See the best garden ›</button>` : ''}

  <main>
    <ol class="rules">
      <li>🌼 Flowers next to a 🐝 hive make honey.</li>
      <li>💧 Ponds double the flowers next to them. 🐛 Bugs eat them.</li>
      <li>Place every tile, then submit.</li>
    </ol>
    <div class="score-line"><span class="honey">🍯 ${sc.honey}</span>${locked ? `<span class="medal-chip">${MEDAL[medal].icon} ${pct}%</span>` : ''}</div>
    ${!locked && placedAny ? tiersHtml(pct) : ''}

    ${boardHtml(board, locked)}

    <p class="hint">${hint ?? (allPlaced && !locked ? 'All placed! Keep moving tiles, or submit.' : locked ? 'Submitted. A new garden comes at midnight.' : 'Pick a tile below, then tap the honeycomb. Tap a placed tile to pick it up.')}</p>

    ${locked ? '' : `<div class="tray">${TILES.filter(t => puzzle.tray[t] > 0).map(t => `
      <button class="tile ${hand === t ? 'on' : ''}" data-hand="${t}" ${left[t] ? '' : 'disabled'} aria-pressed="${hand === t}">
        ${hand === t && left[t] ? '<span class="check">✓</span>' : ''}<span class="i">${ICON[t]}</span>${NAME[t]}<b>×${left[t]}</b></button>`).join('')}</div>`}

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
      <h2 class="cheer">${cheer(pct)}</h2>
      ${watered ? `<p class="watered">+${watered} 💧 for your tree</p>` : ''}
      ${treeHtml(drops, blossom.colour, watered)}
      <div class="score">
        <span class="medal">${MEDAL[medal].icon}</span>
        <span><b>${sc.honey} honey</b> · ${MEDAL[medal].name} · ${pct}% of the best<br>
        <small>${nextGoal(pct)}${days >= 2 ? ` · 🔥 ${days} days in a row` : ''}</small></span>
      </div>
      <p class="tip">💡 ${afterHint(board, pct)}</p>
      <div class="actions">
        <button class="btn primary" data-act="share">Share result</button>
        <button class="btn" data-act="close">Close</button>
      </div>
      <p class="small">Tomorrow you can see today's best garden.</p>
    </div>
  </div>` : ''}

  ${showTree ? `
  <div class="overlay" data-act="close-tree">
    <div class="panel" role="dialog" aria-label="Your tree">
      <h2>Your ${growth(drops).stage.name.toLowerCase()}</h2>
      <p>${drops} 💧 so far${days ? ` · 🔥 ${days} day${days === 1 ? '' : 's'} in a row` : ''}</p>
      ${treeHtml(drops, blossom.colour)}
      <p class="small">Every day you play waters your tree. Better days water it more:<br>🥉 +${DROPS_FOR.bronze} · 🥈 +${DROPS_FOR.silver} · 🥇 +${DROPS_FOR.gold} · 💎 +${DROPS_FOR.diamond}</p>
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
      <h2>🐝 How to play</h2>
      <p>Place all of today's tiles on the honeycomb.</p>
      <p>🌼 Each flower next to a 🐝 hive makes <b>1 honey</b>. Next to two hives? <b>2 honey.</b></p>
      <p>💧 Flowers next to a pond make <b>double</b>.</p>
      <p>🐛 Bugs and 🪨 rocks come with the board. Flowers next to a bug make <b>nothing</b>.</p>
      <p>Move tiles as much as you like, then submit once. Everyone gets the same board!</p>
      <p class="small">Every day you play waters your tree 🌳. Better days water it more.</p>
      <button class="btn primary" data-act="close-help">Let's buzz</button>
    </div>
  </div>` : ''}`;
}

// ---------- events ----------

app.addEventListener('click', async e => {
  const t = e.target as HTMLElement;
  const go = t.closest<HTMLElement>('[data-go]');
  if (go) { e.preventDefault(); open(go.dataset.go!); return; }

  const handEl = t.closest<HTMLElement>('[data-hand]');
  if (handEl) { hand = handEl.dataset.hand as Tile; render(); return; }

  const cellEl = t.closest<HTMLButtonElement>('[data-cell]');
  if (cellEl && !cellEl.disabled) {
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
      watered = DROPS_FOR[medalFor(percentOfBest(honey, puzzle.best))];
      showResult = true;
      break;
    }
    case 'result': showResult = true; break;
    case 'close': showResult = false; watered = 0; break;
    case 'share': {
      const honey = score(board).honey;
      const pct = percentOfBest(honey, puzzle.best);
      const text = shareText(honey, pct, medalFor(pct), streak(results().map(r => r.date), today));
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

let resizeTimer = 0;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = window.setTimeout(render, 100); });

open(new URL(location.href).searchParams.get('d') ?? today);
