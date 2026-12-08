import type { Centavos } from './money';
import {
  addShopDays,
  inRange,
  shopHour,
  shopWeekday,
  shopMonthRange,
  startOfShopDay,
  startOfShopMonth,
  type TimeRange,
} from './dates';

/*
 * Revenue is counted on the day each payment was received. Order and load counts are counted
 * on the day the order was placed. Voided orders count for neither.
 */

export interface ReportOrder {
  id: string;
  placedAt: number;
  loadCount: number;
  status: string;
  voided: boolean;
}

export interface ReportPayment {
  orderId: string;
  amount: Centavos;
  receivedAt: number;
}

export interface ReportExpense {
  cost: Centavos;
  incurredAt: number;
}

export interface ReportData {
  orders: readonly ReportOrder[];
  payments: readonly ReportPayment[];
  expenses: readonly ReportExpense[];
}

export interface PeriodFigures {
  orders: number;
  loads: number;
  audited: number;
  revenue: Centavos;
  /** Part of revenue that paid for orders placed before this period started. */
  revenueFromEarlierOrders: Centavos;
  expenses: Centavos;
  net: Centavos;
}

export function periodFigures(data: ReportData, range: TimeRange): PeriodFigures {
  const placedAt = new Map<string, number>();
  const voided = new Set<string>();
  let orders = 0;
  let loads = 0;
  let audited = 0;
  for (const order of data.orders) {
    placedAt.set(order.id, order.placedAt);
    if (order.voided) {
      voided.add(order.id);
      continue;
    }
    if (!inRange(order.placedAt, range)) continue;
    orders += 1;
    loads += order.loadCount;
    if (order.status === 'AUDITED') audited += 1;
  }
  let revenue = 0;
  let revenueFromEarlierOrders = 0;
  for (const payment of data.payments) {
    if (voided.has(payment.orderId) || !inRange(payment.receivedAt, range)) continue;
    revenue += payment.amount;
    const placed = placedAt.get(payment.orderId);
    if (placed !== undefined && placed < range.start) revenueFromEarlierOrders += payment.amount;
  }
  const expenses = data.expenses
    .filter((expense) => inRange(expense.incurredAt, range))
    .reduce((sum, expense) => sum + expense.cost, 0);
  return { orders, loads, audited, revenue, revenueFromEarlierOrders, expenses, net: revenue - expenses };
}

/** Money received in each hour (0-23, shop time) of one day; voided orders' payments left out. */
export function revenueByHour(data: Pick<ReportData, 'orders' | 'payments'>, day: TimeRange): Centavos[] {
  const voided = new Set(data.orders.filter((order) => order.voided).map((order) => order.id));
  const hours: Centavos[] = Array.from({ length: 24 }, () => 0);
  for (const payment of data.payments) {
    if (voided.has(payment.orderId) || !inRange(payment.receivedAt, day)) continue;
    hours[shopHour(payment.receivedAt)] += payment.amount;
  }
  return hours;
}

export interface BusyCount {
  orders: number;
  loads: number;
}

export interface WeekdayCount extends BusyCount {
  /** How many of this weekday the range holds, so a month with five Saturdays is fair to the rest. */
  days: number;
  /** Orders on an average one of these days; 0 when the range holds none. */
  ordersPerDay: number;
}

export interface BusyTimes {
  /** Sunday first. */
  byWeekday: WeekdayCount[];
  /** Hours 0-23 in shop time. */
  byHour: BusyCount[];
  /** The weekday with the most orders per day, or null with no orders. Ties go to the earlier day. */
  busiestWeekday: number | null;
  /** The hour with the most orders, or null with no orders. Ties go to the earlier hour. */
  busiestHour: number | null;
}

/**
 * When customers come in: orders placed in the range by weekday and by hour of day. Voided orders
 * are left out. The range must be whole shop days.
 */
export function busyTimes(orders: readonly ReportOrder[], range: TimeRange): BusyTimes {
  const byWeekday: WeekdayCount[] = Array.from({ length: 7 }, () => ({ orders: 0, loads: 0, days: 0, ordersPerDay: 0 }));
  const byHour: BusyCount[] = Array.from({ length: 24 }, () => ({ orders: 0, loads: 0 }));
  for (let day = range.start; day < range.end; day = addShopDays(day, 1)) byWeekday[shopWeekday(day)].days += 1;
  for (const order of orders) {
    if (order.voided || !inRange(order.placedAt, range)) continue;
    const weekday = byWeekday[shopWeekday(order.placedAt)];
    weekday.orders += 1;
    weekday.loads += order.loadCount;
    const hour = byHour[shopHour(order.placedAt)];
    hour.orders += 1;
    hour.loads += order.loadCount;
  }
  for (const weekday of byWeekday) weekday.ordersPerDay = weekday.days === 0 ? 0 : weekday.orders / weekday.days;
  return {
    byWeekday,
    byHour,
    busiestWeekday: indexOfMost(byWeekday.map((w) => w.ordersPerDay)),
    busiestHour: indexOfMost(byHour.map((h) => h.orders)),
  };
}

function indexOfMost(values: readonly number[]): number | null {
  const most = Math.max(...values);
  return most > 0 ? values.indexOf(most) : null;
}

export const REPORT_PERIODS = ['Today', 'Last 7 days', 'This month'] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

export function periodRange(period: ReportPeriod, now: number): TimeRange {
  const todayStart = startOfShopDay(now);
  const end = addShopDays(todayStart, 1);
  if (period === 'Today') return { start: todayStart, end };
  if (period === 'Last 7 days') return { start: addShopDays(todayStart, -6), end };
  return { start: startOfShopMonth(now), end };
}

export function yearFigures(data: ReportData, year: number): PeriodFigures[] {
  return Array.from({ length: 12 }, (_, month) => periodFigures(data, shopMonthRange(year, month)));
}

export function sumFigures(rows: readonly PeriodFigures[]): PeriodFigures {
  return rows.reduce<PeriodFigures>(
    (total, row) => ({
      orders: total.orders + row.orders,
      loads: total.loads + row.loads,
      audited: total.audited + row.audited,
      revenue: total.revenue + row.revenue,
      revenueFromEarlierOrders: total.revenueFromEarlierOrders + row.revenueFromEarlierOrders,
      expenses: total.expenses + row.expenses,
      net: total.net + row.net,
    }),
    { orders: 0, loads: 0, audited: 0, revenue: 0, revenueFromEarlierOrders: 0, expenses: 0, net: 0 },
  );
}

export const ALL_TIME: TimeRange = { start: Number.MIN_SAFE_INTEGER, end: Number.MAX_SAFE_INTEGER };
