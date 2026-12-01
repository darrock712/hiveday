// Which puzzle to show, and each day's name. Pure functions; the UI passes in the puzzle list.

/** Today's date as YYYY-MM-DD in the player's own time zone (puzzles roll over at local midnight). */
export function localDate(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * The puzzle date to open. Players can't open future days.
 * Before launch, or with no puzzle for today, it falls back to the nearest available day.
 */
export function pickDate(available: string[], wanted: string, today: string): string {
  const open = available.filter(d => d <= today);
  const list = open.length ? open : available.slice(0, 1); // before launch: preview puzzle #1
  if (list.includes(wanted)) return wanted;
  return wanted < list[0] ? list[0] : list[list.length - 1];
}

/** The playable neighbours of a date, for the Prev/Next links. */
export function neighbours(available: string[], date: string, today: string): { prev?: string; next?: string } {
  const i = available.indexOf(date);
  const prev = i > 0 ? available[i - 1] : undefined;
  const next = i >= 0 && i < available.length - 1 && available[i + 1] <= today ? available[i + 1] : undefined;
  return { prev, next };
}

const NAMES = [
  'Bee-ginnings', 'Hive Five', 'Sweet Spot', 'Pollen Position', 'Bee Line', 'Waggle Room',
  'Royal Jelly', 'Flower Hour', 'Honey Moon', 'Buzzword', 'Mind Your Beeswax', 'Swarm Welcome',
  'Nectar Level', 'Unbee-lievable', 'Drone Zone', 'Sticky Fingers', 'Busy Bee', 'Golden Hour',
  'Hum Along', 'Petal Pusher', 'Queen Bee', 'Sun Drop', 'Meadow Sweet', 'Honey Pot',
  'Buzz Off', 'Comb Together', 'Wild Flower', 'Bee Happy', 'Jar Full', 'Clover Patch',
];

/** A punny name for each puzzle number. Repeats after the list runs out. */
export function dayName(n: number): string {
  return NAMES[(((n - 1) % NAMES.length) + NAMES.length) % NAMES.length];
}

/** Sundays are Bug Sundays: more bugs on the board, double water for your tree. */
export function isBugSunday(date: string): boolean {
  return new Date(`${date}T00:00:00Z`).getUTCDay() === 0;
}

export type ThemeKey = 'plain' | 'bug' | 'twoPond' | 'windy' | 'tight' | 'flower';
export interface Theme { key: ThemeKey; name: string; note: string }

/**
 * Each weekday has its own twist, so no single recipe works every day.
 * The rules never change; only the board and the tray do.
 */
export function dayTheme(date: string): Theme {
  switch (new Date(`${date}T00:00:00Z`).getUTCDay()) {
    case 0: return { key: 'bug', name: 'Bug Sunday', note: 'extra bugs · ×2 water' };
    case 2: return { key: 'twoPond', name: 'Two-pond Tuesday', note: '2 ponds today' };
    case 3: return { key: 'windy', name: 'Windy Wednesday', note: 'no pond today' };
    case 4: return { key: 'tight', name: 'Tight Thursday', note: 'extra rocks' };
    case 5: return { key: 'flower', name: 'Flower Friday', note: 'more flowers than hives can fit' };
    default: return { key: 'plain', name: '', note: '' };
  }
}
