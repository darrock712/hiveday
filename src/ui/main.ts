import '@fontsource-variable/fredoka';
import './style.css';
import {
  type Card, type Day, type Medal, type Puzzle, type State, type Weather,
  SEASON_DAYS, medalFor, percentOfBest, playDay, startState,
} from '../engine.ts';
import { dayName, localDate, neighbours, pickDate } from '../puzzles.ts';
import { type MeadowFlower, hint, hintReason, meadow, nextGoal, review, streak } from '../meta.ts';

// All puzzles are bundled (about 1 KB each).
const files = import.meta.glob<Puzzle>('../../puzzles/*.json', { eager: true, import: 'default' });
const puzzles = new Map<string, Puzzle>();
for (const p of Object.values(files)) puzzles.set(p.date, p);
const dates = [...puzzles.keys()].sort();

const app = document.getElementById('app')!;
const today = localDate();

interface Submitted { honey: number; picks: number[] }

let date = '';
let puzzle!: Puzzle;
let picks: number[] = [];
let showHelp = !localStorage.getItem('hiveday:seen-help');
let showResult = false;
let showMeadow = false;
let lastGain: { day: number; honey: number } | null = null;

const SUBMITTED = 'hiveday:submitted:';
const submittedKey = (d: string) => `${SUBMITTED}${d}`;
function loadSubmitted(d: string): Submitted | null {
  try { return JSON.parse(localStorage.getItem(submittedKey(d)) ?? 'null'); } catch { return null; }
}

/** Every day this player has submitted, as meadow flowers. */
function myMeadow(): MeadowFlower[] {
  const results = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!;
    if (!key.startsWith(SUBMITTED)) continue;
    const d = key.slice(SUBMITTED.length);
    const p = puzzles.get(d);
    const s = loadSubmitted(d);
    if (p && s) results.push({ date: d, number: p.number, honey: s.honey, best: p.best });
  }
  return meadow(results);
}

function open(wanted: string) {
  date = pickDate(dates, wanted, today);
  puzzle = puzzles.get(date)!;
  const done = loadSubmitted(date);
  picks = done ? [...done.picks] : [];
  showResult = !!done;
  lastGain = null;
  const url = new URL(location.href);
  if (date === pickDate(dates, today, today)) url.searchParams.delete('d'); else url.searchParams.set('d', date);
  history.replaceState(null, '', url);
  render();
}

interface Played { state: State; gains: number[]; fed: number; sleeping: number }
function played(): Played {
  let s = startState();
  const gains: number[] = [];
  let fed = Math.min(s.bees, s.flowers * 3);
  let sleeping = s.bees - fed;
  picks.forEach((c, i) => {
    const r = playDay(s, puzzle.days[i], c);
    s = r.state; gains.push(r.honeyToday); fed = r.fed; sleeping = r.sleeping;
  });
  return { state: s, gains, fed, sleeping };
}

// ---------- small view helpers ----------

const WEATHER: Record<Weather, { icon: string; label: string; note: string }> = {
  sun: { icon: '☀️', label: 'Sun', note: 'Normal day' },
  rain: { icon: '🌧️', label: 'Rain', note: 'No honey today' },
  bloom: { icon: '🌸', label: 'Bloom', note: 'Honey ×2 today' },
};

const CARD_ICON: Record<Card['kind'], string> = { hatch: '🐝', plant: '🌼', queen: '👑', harvest: '🍯' };

function cardText(c: Card): { name: string; effect: string } {
  switch (c.kind) {
    case 'hatch': return { name: 'Hatch', effect: `+${c.bees} bees` };
    case 'plant': return { name: 'Plant', effect: `+${c.flowers} flower${c.flowers > 1 ? 's' : ''}` };
    case 'queen': return { name: 'Queen', effect: '+1 bee every morning' };
    case 'harvest': return { name: 'Harvest', effect: `Honey ×${c.mult} today` };
  }
}

const MEDAL: Record<Medal, { icon: string; name: string }> = {
  bronze: { icon: '🥉', name: 'Bronze' },
  silver: { icon: '🥈', name: 'Silver' },
  gold: { icon: '🥇', name: 'Gold' },
  diamond: { icon: '💎', name: 'Diamond' },
};

const BEE_SVG = `<svg class="bee" viewBox="0 0 40 32" aria-hidden="true">
  <ellipse cx="15" cy="9" rx="7" ry="6" class="wing"/><ellipse cx="24" cy="8" rx="6" ry="5" class="wing"/>
  <ellipse cx="20" cy="19" rx="13" ry="10" class="body"/>
  <path d="M15 10v18M22 9.5v19" class="stripe"/>
  <circle cx="30" cy="17" r="1.8" class="eye"/>
</svg>`;

function hive(s: State, fed: number): string {
  const cells = Math.max(15, Math.ceil(s.flowers / 5) * 5);
  let beesLeft = fed;
  const items: string[] = [];
  for (let i = 0; i < cells; i++) {
    if (i < s.flowers) {
      const here = Math.min(3, beesLeft);
      beesLeft -= here;
      items.push(`<div class="cell flower" title="Flower: feeds 3 bees">
        <span class="bloom">🌼</span>
        <span class="slots">${Array.from({ length: 3 }, (_, k) => k < here ? BEE_SVG : '<i class="slot"></i>').join('')}</span>
      </div>`);
    } else {
      items.push('<div class="cell wax"></div>');
    }
  }
  const rows: string[] = [];
  for (let r = 0; r * 5 < items.length; r++) {
    rows.push(`<div class="row ${r % 2 ? 'odd' : ''}">${items.slice(r * 5, r * 5 + 5).join('')}</div>`);
  }
  return `<div class="hive" aria-label="${s.flowers} flowers, ${fed} bees working">${rows.join('')}</div>`;
}

function strip(gains: number[]): string {
  return `<ol class="strip" aria-label="The season's weather">${puzzle.days.map((d: Day, i) => {
    const w = WEATHER[d.weather];
    const state = i < picks.length ? 'done' : i === picks.length ? 'now' : 'later';
    const tip = `Day ${i + 1}: ${w.label}. ${w.note}${i < gains.length ? ` (made ${gains[i]} honey)` : ''}`;
    const pick = i < picks.length ? CARD_ICON[d.cards[picks[i]].kind] : '';
    return `<li class="${state} ${d.weather}" title="${tip}"><b>${i + 1}</b><span>${w.icon}</span><em>${pick}</em></li>`;
  }).join('')}</ol>`;
}

const FLOWER: Record<Medal, string> = { bronze: '🌼', silver: '🌸', gold: '🌻', diamond: '🌺' };

function shareText(honey: number, pct: number, medal: Medal, days: number): string {
  const row = picks.map((c, i) => CARD_ICON[puzzle.days[i].cards[c].kind]).join('');
  const fire = days >= 2 ? ` · 🔥${days}` : '';
  return `Hiveday #${puzzle.number} ${MEDAL[medal].icon} ${pct}% of the best hive · 🍯 ${honey.toLocaleString()}${fire}\n${row}\nBeat me: ${location.origin}${location.pathname}`;
}

function meadowGrid(flowers: MeadowFlower[], highlight?: string): string {
  if (!flowers.length) return '<p class="small">No flowers yet. Submit a day to plant your first one.</p>';
  return `<div class="meadow">${flowers.map(f =>
    `<span class="${f.date === highlight ? 'new' : ''}" title="#${f.number} · ${MEDAL[f.medal].name} ${f.pct}%">${FLOWER[f.medal]}</span>`).join('')}</div>`;
}

// ---------- render ----------

function render() {
  const { state: s, gains, fed, sleeping } = played();
  const over = picks.length >= SEASON_DAYS;
  const submitted = loadSubmitted(date);
  const nb = neighbours(dates, date, today);
  const day = over ? null : puzzle.days[picks.length];
  const pct = percentOfBest(s.honey, puzzle.best);
  const medal = medalFor(pct);
  const preview = date > today;
  const flowers = myMeadow();
  const days = streak(flowers.map(f => f.date), today);
  // Brand-new players get a suggested card on their first two days.
  const tip = day && !submitted && flowers.length === 0 && picks.length < 2 ? hint(s, day) : null;

  const cards = day ? day.cards.map((c, i) => {
    const t = cardText(c);
    const r = playDay(s, day, i);
    return `<button class="card ${c.kind} ${tip === i ? 'tip' : ''}" data-pick="${i}">
      ${tip === i ? '<span class="tip-badge">Try this</span>' : ''}
      <span class="icon">${CARD_ICON[c.kind]}</span>
      <span class="name">${t.name}</span>
      <span class="effect">${t.effect}</span>
      <span class="gain">+${r.honeyToday} 🍯 today</span>
    </button>`;
  }).join('') : '';

  app.innerHTML = `
  <header class="top">
    <button class="icon-btn" data-act="help" aria-label="How to play" title="How to play">?</button>
    <h1>Hiveday</h1>
    <button class="icon-btn meadow-btn" data-act="meadow" aria-label="Your meadow" title="Your meadow">🌼${flowers.length ? `<i>${flowers.length}</i>` : ''}</button>
  </header>
  <nav class="days">
    ${nb.prev ? `<a href="?d=${nb.prev}" data-go="${nb.prev}">‹ Prev</a>` : '<span></span>'}
    <span class="title">#${puzzle.number} · ${dayName(puzzle.number)}${preview ? ' <small>(preview)</small>' : ''}</span>
    ${nb.next ? `<a href="?d=${nb.next}" data-go="${nb.next}">Next ›</a>` : '<span></span>'}
  </nav>

  <main>
    ${strip(gains)}

    <div class="stats">
      <span title="Bees">🐝 <b>${s.bees}</b></span>
      <span title="Flowers">🌼 <b>${s.flowers}</b></span>
      ${s.queens ? `<span title="Queens: +${s.queens} bee${s.queens > 1 ? 's' : ''} every morning">👑 <b>+${s.queens}</b><small>/morning</small></span>` : ''}
      <span class="honey" title="Honey (your score)">🍯 <b>${s.honey.toLocaleString()}</b>
        ${lastGain && lastGain.day === picks.length ? `<i class="pop">+${lastGain.honey}</i>` : ''}</span>
    </div>

    ${hive(s, fed)}
    <p class="sleepers ${sleeping ? '' : 'none'}">${sleeping
      ? `💤 ${sleeping} bee${sleeping > 1 ? 's are' : ' is'} sleeping: plant flowers to put them to work`
      : 'Every bee has a flower'}</p>

    ${day ? `
      <p class="today"><b>Day ${picks.length + 1} of ${SEASON_DAYS}</b> · ${WEATHER[day.weather].icon} ${WEATHER[day.weather].note}${s.queens ? ` · 👑 +${s.queens} bee${s.queens > 1 ? 's' : ''} this morning` : ''}</p>
      ${tip !== null ? `<p class="tip-text">💡 ${hintReason(day.cards[tip].kind)} Harvest pays more later.</p>` : ''}
      <div class="cards">${cards}</div>` : `
      <p class="today"><b>Season over!</b> You made ${s.honey.toLocaleString()} honey.</p>`}

    <div class="actions">
      <button class="btn" data-act="undo" ${picks.length && !submitted ? '' : 'disabled'}>Undo</button>
      <button class="btn" data-act="restart" ${picks.length && !submitted ? '' : 'disabled'}>Restart</button>
      ${submitted
        ? '<button class="btn primary" data-act="result">Result</button>'
        : `<button class="btn primary" data-act="submit" ${over ? '' : 'disabled'}>Submit</button>`}
    </div>
  </main>

  ${showResult && over ? `
  <div class="overlay" data-act="close">
    <div class="panel" role="dialog" aria-label="Today's result">
      <h2 class="grew">${FLOWER[medal]} Flower planted!</h2>
      ${meadowGrid(flowers.slice(-14), date)}
      <p class="small">${flowers.length === 1 ? 'Your meadow has its first flower' : `${flowers.length} flowers in your meadow`}${days >= 2 ? ` · 🔥 ${days} days in a row` : ''}</p>
      <div class="score">
        <span class="medal">${MEDAL[medal].icon}</span>
        <span><b>${s.honey.toLocaleString()} honey</b> · ${MEDAL[medal].name} · ${pct}% of the best hive<br>
        <small>${nextGoal(pct)}${pct >= 70 ? ` · best possible ${puzzle.best.toLocaleString()}` : ''}</small></span>
      </div>
      ${(() => { const r = review(puzzle.days, picks, pct); return `
      <p class="why">${r.why}</p>
      <p class="try">💡 <b>Try tomorrow:</b> ${r.tip}</p>`; })()}
      <p class="row" title="The cards you played">${picks.map((c, i) => CARD_ICON[puzzle.days[i].cards[c].kind]).join('')}</p>
      <div class="actions">
        <button class="btn primary" data-act="share">Share result</button>
        <button class="btn" data-act="close">Close</button>
      </div>
      <p class="small">A new season starts at midnight.</p>
    </div>
  </div>` : ''}

  ${showMeadow ? `
  <div class="overlay" data-act="close-meadow">
    <div class="panel" role="dialog" aria-label="Your meadow">
      <h2>Your meadow</h2>
      <p>${flowers.length} flower${flowers.length === 1 ? '' : 's'} · 🔥 ${days} day${days === 1 ? '' : 's'} in a row</p>
      ${meadowGrid(flowers)}
      <p class="small">Every day you submit grows a flower:<br>🌼 Bronze · 🌸 Silver · 🌻 Gold · 🌺 Diamond</p>
      <button class="btn primary" data-act="close-meadow">Back to the hive</button>
    </div>
  </div>` : ''}

  ${showHelp ? `
  <div class="overlay" data-act="close-help">
    <div class="panel help" role="dialog" aria-label="How to play">
      ${BEE_SVG}
      <h2>How to play</h2>
      <p>🌼 Each flower feeds 3 bees. <b>No flower = bee sleeps 💤</b></p>
      <p>🐝 Each fed bee makes 1 honey a day.</p>
      <p>🃏 Every day, pick 1 of 3 cards. Make the most 🍯 in ${SEASON_DAYS} days.</p>
      <p>🌧️ Rain: no honey that day. 🌸 Bloom: honey ×2.</p>
      <p><b>Grow early, Harvest late.</b> Undo is free; you submit once.</p>
      <button class="btn primary" data-act="close-help">Let's buzz</button>
    </div>
  </div>` : ''}`;
}

// ---------- events ----------

app.addEventListener('click', async e => {
  const t = e.target as HTMLElement;
  const go = t.closest<HTMLElement>('[data-go]');
  if (go) { e.preventDefault(); open(go.dataset.go!); return; }

  const pickEl = t.closest<HTMLElement>('[data-pick]');
  if (pickEl && picks.length < SEASON_DAYS && !loadSubmitted(date)) {
    const { state } = played();
    const r = playDay(state, puzzle.days[picks.length], Number(pickEl.dataset.pick));
    picks.push(Number(pickEl.dataset.pick));
    lastGain = { day: picks.length, honey: r.honeyToday };
    render();
    return;
  }

  const actEl = t.closest<HTMLElement>('[data-act]');
  if (!actEl) return;
  const act = actEl.dataset.act;
  // Clicking the dark backdrop closes; clicks inside the panel don't.
  if (act?.startsWith('close') && actEl.classList.contains('overlay') && t !== actEl) return;

  switch (act) {
    case 'help': showHelp = true; break;
    case 'meadow': showMeadow = true; break;
    case 'close-meadow': showMeadow = false; break;
    case 'close-help': showHelp = false; localStorage.setItem('hiveday:seen-help', '1'); break;
    case 'undo': picks.pop(); lastGain = null; break;
    case 'restart': picks = []; lastGain = null; break;
    case 'submit': {
      const { state } = played();
      localStorage.setItem(submittedKey(date), JSON.stringify({ honey: state.honey, picks } satisfies Submitted));
      showResult = true;
      break;
    }
    case 'result': showResult = true; break;
    case 'close': showResult = false; break;
    case 'share': {
      const { state } = played();
      const pct = percentOfBest(state.honey, puzzle.best);
      const text = shareText(state.honey, pct, medalFor(pct), streak(myMeadow().map(f => f.date), today));
      // Phones get the system share sheet; desktops copy to the clipboard.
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

open(new URL(location.href).searchParams.get('d') ?? today);
