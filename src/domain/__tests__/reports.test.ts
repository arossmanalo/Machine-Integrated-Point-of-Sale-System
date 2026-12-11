import { shopDayRange, shopDaysRange, shopMidnight } from '../dates';
import {
  busyTimes,
  ordersOverTime,
  periodFigures,
  periodRange,
  sumFigures,
  yearFigures,
  type ReportData,
  type ReportOrder,
} from '../reports';

const nov10 = shopMidnight(2026, 10, 10) + 3600000;
const nov17 = shopMidnight(2026, 10, 17) + 3600000;

const data: ReportData = {
  orders: [
    { id: 'T0001', placedAt: nov10, loadCount: 2, status: 'COMPLETED', voided: false },
    { id: 'T0002', placedAt: nov17, loadCount: 3, status: 'AUDITED', voided: false },
    { id: 'T0003', placedAt: nov17, loadCount: 1, status: 'PENDING', voided: true },
  ],
  payments: [
    { orderId: 'T0001', amount: 10000, receivedAt: nov10 },
    { orderId: 'T0001', amount: 34000, receivedAt: nov17 },
    { orderId: 'T0002', amount: 66000, receivedAt: nov17 },
    { orderId: 'T0003', amount: 22000, receivedAt: nov17 },
  ],
  expenses: [{ cost: 5000, incurredAt: nov17 }],
};

describe('periodFigures', () => {
  it('counts revenue on the payment day and flags payments for earlier orders', () => {
    const today = periodFigures(data, shopDayRange(nov17));
    expect(today).toEqual({
      orders: 1,
      loads: 3,
      audited: 1,
      revenue: 100000,
      revenueFromEarlierOrders: 34000,
      expenses: 5000,
      net: 95000,
    });
  });

  it('counts the down payment on the day it was taken', () => {
    const day = periodFigures(data, shopDayRange(nov10));
    expect(day.revenue).toBe(10000);
    expect(day.orders).toBe(1);
  });

  it('ignores voided orders and their payments', () => {
    const month = sumFigures(yearFigures(data, 2026));
    expect(month.orders).toBe(2);
    expect(month.revenue).toBe(110000);
  });
});

describe('ordersOverTime', () => {
  // Thursday, December 10, 2026, 3 PM in Manila.
  const now = shopMidnight(2026, 11, 10) + 15 * 3600000;
  const order = (id: string, placedAt: number, loadCount = 1, voided = false) => ({
    id,
    placedAt,
    loadCount,
    status: 'PENDING',
    voided,
  });
  const orders = [
    order('A', shopMidnight(2026, 11, 10) + 9 * 3600000, 2), // today 9 AM
    order('B', shopMidnight(2026, 11, 10) + 9 * 3600000 + 59 * 60000), // today 9:59 AM
    order('C', shopMidnight(2026, 11, 4) + 10 * 3600000, 3), // Dec 4, six days ago
    order('D', shopMidnight(2026, 11, 3) + 10 * 3600000), // Dec 3, outside the last 7 days
    order('E', shopMidnight(2026, 1, 14) + 10 * 3600000), // February
    order('F', shopMidnight(2026, 11, 10) + 9 * 3600000, 1, true), // voided
    order('G', shopMidnight(2025, 11, 31) + 10 * 3600000), // last year
  ];
  const counts = (view: Parameters<typeof ordersOverTime>[1]) =>
    ordersOverTime(orders, view, now).map((b) => b.orders);

  it('counts orders by the hour they were placed today', () => {
    const daily = ordersOverTime(orders, 'Daily', now);
    expect(daily).toHaveLength(24);
    expect(daily[9]).toMatchObject({ orders: 2, loads: 3 });
    expect(counts('Daily').reduce((a, b) => a + b, 0)).toBe(2);
  });

  it('counts the last 7 days, ending today', () => {
    const weekly = ordersOverTime(orders, 'Weekly', now);
    expect(weekly[0]?.start).toBe(shopMidnight(2026, 11, 4));
    expect(counts('Weekly')).toEqual([1, 0, 0, 0, 0, 0, 2]);
  });

  it('counts each day of this month and each month of this year', () => {
    expect(counts('Monthly')).toHaveLength(31);
    expect(counts('Monthly')[2]).toBe(1);
    expect(counts('Monthly').reduce((a, b) => a + b, 0)).toBe(4);
    expect(counts('Yearly')).toEqual([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4]);
  });
});

describe('periodRange', () => {
  it('builds today, last 7 days and this month in shop time', () => {
    expect(periodRange('Today', nov17)).toEqual(shopDayRange(nov17));
    expect(periodRange('Last 7 days', nov17).start).toBe(shopMidnight(2026, 10, 11));
    expect(periodRange('This month', nov17).start).toBe(shopMidnight(2026, 10, 1));
  });
});

describe('busyTimes', () => {
  // November 2026: the 1st is a Sunday, and the month has five Sundays and Mondays.
  const at = (day: number, hour: number) => shopMidnight(2026, 10, day) + hour * 3600000;
  const order = (id: string, placedAt: number, loadCount = 1, voided = false): ReportOrder => ({
    id,
    placedAt,
    loadCount,
    status: 'COMPLETED',
    voided,
  });
  const november = shopDaysRange(at(1, 0), at(30, 0));

  it('counts orders and loads by weekday and hour, leaving out voided orders and other days', () => {
    const busy = busyTimes(
      [
        order('A', at(7, 9), 2), // Saturday 9 AM
        order('B', at(14, 9), 1), // Saturday 9 AM
        order('C', at(14, 17), 3), // Saturday 5 PM
        order('D', at(2, 17), 1), // Monday 5 PM
        order('E', at(2, 17), 1, true), // voided
        order('F', shopMidnight(2026, 11, 5) + 9 * 3600000), // December
      ],
      november,
    );
    expect(busy.byWeekday[6]).toEqual({ orders: 3, loads: 6, days: 4, ordersPerDay: 0.75 });
    expect(busy.byWeekday[1]).toEqual({ orders: 1, loads: 1, days: 5, ordersPerDay: 0.2 });
    expect(busy.byWeekday.reduce((sum, w) => sum + w.days, 0)).toBe(30);
    expect(busy.byHour[9]).toEqual({ orders: 2, loads: 3 });
    expect(busy.byHour[17]).toEqual({ orders: 2, loads: 4 });
    expect(busy.busiestWeekday).toBe(6);
    expect(busy.busiestHour).toBe(9);
  });

  it('ranks weekdays per day, so an extra Monday does not win on its own', () => {
    // Five Monday orders (one each Monday) against four Saturday orders (one each Saturday)
    // are level per day; one more Saturday order puts Saturday ahead.
    const mondays = [2, 9, 16, 23, 30].map((day, i) => order(`M${i}`, at(day, 10)));
    const saturdays = [7, 14, 21, 28, 28].map((day, i) => order(`S${i}`, at(day, 10)));
    expect(busyTimes([...mondays, ...saturdays], november).busiestWeekday).toBe(6);
  });

  it('names no busiest time without orders', () => {
    const busy = busyTimes([order('V', at(3, 10), 1, true)], november);
    expect(busy.busiestWeekday).toBeNull();
    expect(busy.busiestHour).toBeNull();
  });
});
