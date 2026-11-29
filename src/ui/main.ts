import '@fontsource-variable/fredoka';
import './style.css';
import {
  type Board, type Medal, type Puzzle, type Tile, CELLS, TILES,
  emptyBoard, medalFor, percentOfBest, remaining, score,
} from '../garden.ts';
import { dayName, localDate, neighbours, pickDate } from '../puzzles.ts';
import { PLANTS_FOR, gardenPlants, levelFor, liveHint, nextGoal, streak, totalPlants } from '../meta.ts';

// All puzzles are bundled (well under 1 KB each).
const files = import.meta.glob<Puzzle>('../../puzzles/*.json', { eager: true, import: 'default' });
const puzzles = new Map<string, Puzzle>();
for (const p of Object.values(files)) puzzles.set(p.date, p);
const dates = [...puzzles.keys()].sort();

const app = document.getElementById('app')!;
const today = localDate();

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
let showHelp = !localStorage.getItem('hiveday:seen-help-garden');
let showResult = false;
let showGarden = false;
let grew = 0; // plants earned by the submit that just happened (for the sprout animation)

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
  grew = 0;
  const url = new URL(location.href);
  if (date === pickDate(dates, today, today)) url.searchParams.delete('d'); else url.searchParams.set('d', date);
  history.replaceState(null, '', url);
  render();
}

/** Every submitted day, with its medal. */
function results(): { date: string; medal: Medal }[] {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (!k.startsWith(SUBMITTED)) continue;
    const d = k.slice(SUBMITTED.length);
    const p = puzzles.get(d);
    const s = loadSubmitted(d);
    if (p && s) out.push({ date: d, medal: medalFor(percentOfBest(s.honey, p.best)) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- board drawing ----------

function hexSize(): number {
  // Fit 7 cells across the screen, up to a comfortable size.
  const width = Math.min(app.clientWidth || 400, 440) - 8;
  return Math.max(18, Math.min(29, width / (7 * Math.sqrt(3))));
}

function boardHtml(b: Board, locked: boolean): string {
  const s = hexSize();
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
    else if (t === 'hive') {
      const h = sc.perHive.get(i) ?? 0;
      cls = `hive ${h ? '' : 'lonely'}`;
      inner = `🐝<span class="made">${h ? `+${h}` : ''}</span>`;
      label = `Hive making ${h} honey`;
    } else if (t === 'flower') {
      cls = `flower ${sc.working.has(i) ? 'working' : 'idle'}`; inner = '🌼'; label = 'Flower';
    } else if (t === 'pond') { cls = 'pond'; inner = '💧'; label = 'Pond'; }
    const disabled = locked || t === 'rock';
    return `<button class="cell ${cls}" data-cell="${i}" aria-label="${label}" ${disabled ? 'disabled' : ''}
      style="left:${x + 1.5}px;top:${y + 1.5}px;width:${w - 3}px;height:${2 * s - 3}px;font-size:${s * 0.85}px">${inner}</button>`;
  }).join('');
  return `<div class="board" style="width:${w * 7}px;height:${s * 2 + 1.5 * s * 6}px">${cells}</div>`;
}

function shareBoard(b: Board): string {
  const rows = new Map<number, string[]>();
  CELLS.forEach(([, r], i) => {
    const t = b[i];
    const e = t === 'rock' ? '🪨' : t ? ICON[t] : '🟨';
    rows.set(r, [...(rows.get(r) ?? []), e]);
  });
  return [...rows.entries()].sort((a, z) => a[0] - z[0])
    .map(([r, cells]) => ' '.repeat(Math.abs(r)).slice(0, Math.abs(r)) + cells.join('')).join('\n');
}

function shareText(honey: number, pct: number, medal: Medal, days: number): string {
  const fire = days >= 2 ? ` · 🔥${days}` : '';
  return `Hiveday #${puzzle.number} ${MEDAL[medal].icon} ${pct}% · 🍯 ${honey}${fire}\n${shareBoard(board)}\nBeat me: ${location.origin}${location.pathname}`;
}

function gardenHtml(plants: number, fresh = 0): string {
  const { level } = levelFor(plants);
  const list = gardenPlants(plants);
  const slots = Math.max(level.size, plants);
  return `<div class="garden" style="--cols:${Math.ceil(Math.sqrt(slots * 1.6))}">${Array.from({ length: slots }, (_, i) =>
    i < list.length ? `<span class="${i >= plants - fresh ? 'new' : ''}">${list[i]}</span>` : '<span class="soil"></span>').join('')}</div>`;
}

function progressHtml(plants: number): string {
  const { level, next } = levelFor(plants);
  if (!next) return `<p class="small">🏆 ${level.name}: the biggest garden there is.</p>`;
  const pct = Math.round(((plants - level.from) / (next.from - level.from)) * 100);
  return `<div class="bar"><i style="width:${pct}%"></i></div>
    <p class="small">${next.from - plants} more plant${next.from - plants === 1 ? '' : 's'} to grow into a <b>${next.name}</b></p>`;
}

// ---------- render ----------

function render() {
  const submitted = loadSubmitted(date);
  const locked = !!submitted;
  const sc = score(board);
  const left = remaining(puzzle, board);
  const allPlaced = TILES.every(t => left[t] === 0);
  const nb = neighbours(dates, date, today);
  const res = results();
  const plants = totalPlants(res.map(r => r.medal));
  const days = streak(res.map(r => r.date), today);
  const pct = percentOfBest(sc.honey, puzzle.best);
  const medal = medalFor(pct);
  const hint = locked ? null : liveHint(board);
  if (left[hand] === 0) hand = TILES.find(t => left[t] > 0) ?? hand;

  app.innerHTML = `
  <header class="top">
    <button class="icon-btn" data-act="help" aria-label="How to play" title="How to play">?</button>
    <h1>Hiveday</h1>
    <button class="icon-btn garden-btn" data-act="garden" aria-label="Your garden" title="Your garden">🌷${plants ? `<i>${plants}</i>` : ''}</button>
  </header>
  <nav class="days">
    ${nb.prev ? `<a href="?d=${nb.prev}" data-go="${nb.prev}">‹ Prev</a>` : '<span></span>'}
    <span class="title">#${puzzle.number} · ${dayName(puzzle.number)}${date > today ? ' <small>(preview)</small>' : ''}</span>
    ${nb.next ? `<a href="?d=${nb.next}" data-go="${nb.next}">Next ›</a>` : '<span></span>'}
  </nav>

  <main>
    <p class="rule">🌼 Flowers touching a 🐝 hive make honey. 💧 Ponds double them.</p>
    <div class="score-line"><span class="honey">🍯 ${sc.honey}</span>${locked ? `<span class="medal-chip">${MEDAL[medal].icon} ${pct}%</span>` : ''}</div>

    ${boardHtml(board, locked)}

    <p class="hint">${hint ?? (allPlaced && !locked ? 'All placed! Keep moving tiles, or submit.' : locked ? 'Submitted. A new board comes at midnight.' : 'Tap a tile below, then tap the honeycomb. Tap a placed tile to pick it up.')}</p>

    ${locked ? '' : `<div class="tray">${TILES.filter(t => puzzle.tray[t] > 0).map(t => `
      <button class="tile ${hand === t ? 'on' : ''}" data-hand="${t}" ${left[t] ? '' : 'disabled'}>
        <span class="i">${ICON[t]}</span>${NAME[t]}<b>×${left[t]}</b></button>`).join('')}</div>`}

    <div class="actions">
      ${locked
        ? '<button class="btn primary" data-act="result">Result</button>'
        : `<button class="btn" data-act="clear" ${board.some(t => t && t !== 'rock') ? '' : 'disabled'}>Clear</button>
           <button class="btn primary" data-act="submit" ${allPlaced ? '' : 'disabled'}>${allPlaced ? 'Submit' : `Place all tiles`}</button>`}
    </div>
  </main>

  ${showResult && locked ? `
  <div class="overlay" data-act="close">
    <div class="panel" role="dialog" aria-label="Today's result">
      <h2 class="grew">${grew ? `🌱 +${grew} plant${grew > 1 ? 's' : ''} for your garden!` : `${MEDAL[medal].icon} Your garden today`}</h2>
      ${gardenHtml(plants, grew)}
      ${progressHtml(plants)}
      <div class="score">
        <span class="medal">${MEDAL[medal].icon}</span>
        <span><b>${sc.honey} honey</b> · ${MEDAL[medal].name} · ${pct}% of the best<br>
        <small>${nextGoal(pct)}${pct >= 70 ? ` · best possible ${puzzle.best}` : ''}${days >= 2 ? ` · 🔥 ${days} days in a row` : ''}</small></span>
      </div>
      <p class="small">Better days grow more: 🥉 +1 · 🥈 +2 · 🥇 +3 · 💎 +5 plants</p>
      <div class="actions">
        <button class="btn primary" data-act="share">Share result</button>
        <button class="btn" data-act="close">Close</button>
      </div>
    </div>
  </div>` : ''}

  ${showGarden ? `
  <div class="overlay" data-act="close-garden">
    <div class="panel" role="dialog" aria-label="Your garden">
      <h2>Your ${levelFor(plants).level.name.toLowerCase()}</h2>
      <p>${plants} plant${plants === 1 ? '' : 's'}${days ? ` · 🔥 ${days} day${days === 1 ? '' : 's'} in a row` : ''}</p>
      ${gardenHtml(plants)}
      ${progressHtml(plants)}
      <p class="small">Every day you submit grows your garden. Better days grow it faster: 🥉 +${PLANTS_FOR.bronze} · 🥈 +${PLANTS_FOR.silver} · 🥇 +${PLANTS_FOR.gold} · 💎 +${PLANTS_FOR.diamond}</p>
      <button class="btn primary" data-act="close-garden">Back to the hive</button>
    </div>
  </div>` : ''}

  ${showHelp ? `
  <div class="overlay" data-act="close-help">
    <div class="panel help" role="dialog" aria-label="How to play">
      <h2>🐝 How to play</h2>
      <p>Place all of today's tiles on the honeycomb.</p>
      <p>🌼 Each flower touching a 🐝 hive makes <b>1 honey</b>. Touching two hives? <b>2 honey.</b></p>
      <p>💧 Flowers next to a pond make <b>double</b>.</p>
      <p>Move tiles as much as you like, then submit once. Everyone gets the same board, so compare with friends!</p>
      <p class="small">Better scores grow your garden faster. 🌷</p>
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
    if (here && here !== 'rock') { board[i] = null; hand = here; } // pick it back up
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
    case 'close-help': showHelp = false; localStorage.setItem('hiveday:seen-help-garden', '1'); break;
    case 'garden': showGarden = true; break;
    case 'close-garden': showGarden = false; break;
    case 'clear': board = emptyBoard(puzzle); hand = 'hive'; saveDraft(); break;
    case 'submit': {
      const honey = score(board).honey;
      localStorage.setItem(key(date), JSON.stringify({ honey, board } satisfies Submitted));
      localStorage.removeItem(draftKey(date));
      grew = PLANTS_FOR[medalFor(percentOfBest(honey, puzzle.best))];
      showResult = true;
      break;
    }
    case 'result': showResult = true; break;
    case 'close': showResult = false; grew = 0; break;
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
