import { describe, expect, it } from 'vitest';
import { dayName, dayTheme, localDate, neighbours, pickDate } from '../src/puzzles.ts';

const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];

describe('pickDate', () => {
  it('opens today when there is a puzzle for it', () => {
    expect(pickDate(days, '2026-12-02', '2026-12-02')).toBe('2026-12-02');
  });
  it('lets players open past days but never future ones', () => {
    expect(pickDate(days, '2026-12-01', '2026-12-03')).toBe('2026-12-01');
    expect(pickDate(days, '2026-12-04', '2026-12-03')).toBe('2026-12-03');
  });
  it('shows puzzle #1 as a preview before launch', () => {
    expect(pickDate(days, '2026-11-28', '2026-11-28')).toBe('2026-12-01');
  });
  it('falls back to the last puzzle when they run out', () => {
    expect(pickDate(days, '2027-05-01', '2027-05-01')).toBe('2026-12-04');
  });
});

describe('neighbours', () => {
  it('has no Next into the future', () => {
    expect(neighbours(days, '2026-12-02', '2026-12-02')).toEqual({ prev: '2026-12-01', next: undefined });
    expect(neighbours(days, '2026-12-02', '2026-12-04')).toEqual({ prev: '2026-12-01', next: '2026-12-03' });
  });
});

describe('names and dates', () => {
  it('gives every number a name and wraps around', () => {
    expect(dayName(1)).toBe('Bee-ginnings');
    expect(dayName(31)).toBe('Bee-ginnings');
  });
  it('formats local dates', () => {
    expect(localDate(new Date(2026, 11, 5))).toBe('2026-12-05');
  });
});

describe('weekday themes', () => {
  it('gives each weekday its twist', () => {
    expect(dayTheme('2026-11-29').key).toBe('bug'); // Sunday
    expect(dayTheme('2026-11-30').key).toBe('plain'); // Monday
    expect(dayTheme('2026-12-01').name).toBe('Two-pond Tuesday');
    expect(dayTheme('2026-12-02').key).toBe('windy');
    expect(dayTheme('2026-12-03').key).toBe('tight');
    expect(dayTheme('2026-12-04').key).toBe('flower');
    expect(dayTheme('2026-12-05').key).toBe('plain'); // Saturday
  });
});
