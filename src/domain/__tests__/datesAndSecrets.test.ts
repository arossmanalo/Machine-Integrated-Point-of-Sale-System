import {
  formatReceiptDateTime,
  formatShopDayRange,
  formatShopDateTime,
  formatShopWeekdayDate,
  shopDayRange,
  shopDaysRange,
  shopHour,
  shopMonthGrid,
  shopMonthRange,
  startOfShopDay,
  toShopDate,
} from '../dates';
import {
  afterPinFailure,
  hashSecret,
  isPinLocked,
  PIN_LOCKOUT_MS,
  PIN_UNLOCKED,
  pinProblem,
  verifySecret,
} from '../secrets';

describe('shop dates use Philippine time regardless of device zone', () => {
  // 2026-11-17 23:30 in Manila is 15:30 UTC the same day.
  const lateEvening = Date.UTC(2026, 10, 17, 15, 30);
  // 2026-11-18 00:30 in Manila is 16:30 UTC on the 17th.
  const afterMidnight = Date.UTC(2026, 10, 17, 16, 30);

  it('splits days at Manila midnight', () => {
    expect(toShopDate(lateEvening)).toEqual({ year: 2026, month: 10, day: 17 });
    expect(toShopDate(afterMidnight)).toEqual({ year: 2026, month: 10, day: 18 });
    expect(startOfShopDay(afterMidnight)).toBe(Date.UTC(2026, 10, 17, 16, 0));
  });

  it('builds half-open day and month ranges', () => {
    const day = shopDayRange(lateEvening);
    expect(day.end - day.start).toBe(24 * 60 * 60 * 1000);
    expect(lateEvening >= day.start && lateEvening < day.end).toBe(true);
    const december = shopMonthRange(2026, 11);
    expect(december.end).toBe(Date.UTC(2026, 11, 31, 16, 0));
  });

  it('formats times', () => {
    expect(formatShopDateTime(lateEvening)).toBe('Nov 17, 2026 · 11:30 PM');
    expect(formatReceiptDateTime(afterMidnight)).toBe('11/18/2026 00:30');
    expect(formatShopWeekdayDate(lateEvening)).toBe('Tue, Nov 17, 2026');
    expect(formatShopWeekdayDate(afterMidnight)).toBe('Wed, Nov 18, 2026');
    expect(shopHour(lateEvening)).toBe(23);
    expect(shopHour(afterMidnight)).toBe(0);
  });
});

describe('calendar ranges', () => {
  const day = (month: number, d: number, year = 2026) => Date.UTC(year, month, d) - 8 * 60 * 60 * 1000;

  it('lays out a month Sunday first, padded to whole weeks', () => {
    // December 2026 starts on a Tuesday and has 31 days.
    const grid = shopMonthGrid(2026, 11);
    expect(grid.length % 7).toBe(0);
    expect(grid.slice(0, 2)).toEqual([null, null]);
    expect(grid[2]).toBe(day(11, 1));
    expect(grid.filter((cell) => cell !== null)).toHaveLength(31);
    expect(grid.at(-1)).toBeNull();
    // February 2026 starts on a Sunday and fills exactly four weeks.
    const february = shopMonthGrid(2026, 1);
    expect(february).toHaveLength(28);
    expect(february[0]).toBe(day(1, 1));
  });

  it('covers whole days from either end, in either order', () => {
    const range = shopDaysRange(day(11, 9) + 1000, day(11, 3) + 5000);
    expect(range).toEqual({ start: day(11, 3), end: day(11, 10) });
  });

  it('names one day or a range', () => {
    expect(formatShopDayRange(shopDaysRange(day(11, 3), day(11, 3)))).toBe('Dec 3, 2026');
    expect(formatShopDayRange(shopDaysRange(day(11, 3), day(11, 9)))).toBe('Dec 3 – 9, 2026');
    expect(formatShopDayRange(shopDaysRange(day(10, 28), day(11, 2)))).toBe('Nov 28 – Dec 2, 2026');
    expect(formatShopDayRange(shopDaysRange(day(11, 30), day(0, 2, 2027)))).toBe('Dec 30, 2026 – Jan 2, 2027');
  });
});

describe('secrets', () => {
  const salt = new Uint8Array(16).fill(7);

  it('verifies the right secret and rejects a wrong one', async () => {
    const stored = await hashSecret('1234', salt, 1000);
    expect(stored.startsWith('pbkdf2-sha256$1000$')).toBe(true);
    await expect(verifySecret('1234', stored)).resolves.toBe(true);
    await expect(verifySecret('1235', stored)).resolves.toBe(false);
    await expect(verifySecret('1234', 'garbage')).resolves.toBe(false);
  });

  it('checks PIN shape', () => {
    expect(pinProblem('1234')).toBeNull();
    expect(pinProblem('123')).not.toBeNull();
    expect(pinProblem('12a4')).not.toBeNull();
  });

  it('locks overrides after five wrong PINs, then unlocks after five minutes', () => {
    let state = PIN_UNLOCKED;
    for (let i = 0; i < 4; i += 1) state = afterPinFailure(state, 1000);
    expect(isPinLocked(state, 1000)).toBe(false);
    state = afterPinFailure(state, 1000);
    expect(isPinLocked(state, 1000)).toBe(true);
    expect(isPinLocked(state, 1000 + PIN_LOCKOUT_MS)).toBe(false);
  });
});
