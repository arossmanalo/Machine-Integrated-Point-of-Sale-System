import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MONTH_NAMES, shopHour, shopWeekday, toShopDate, WEEKDAY_NAMES } from '@/domain/dates';
import {
  ANALYTICS_VIEWS,
  ordersOverTime,
  type AnalyticsView,
  type OrderBucket,
  type ReportOrder,
} from '@/domain/reports';
import { Choice } from '@/ui/controls';
import { Text } from '@/ui/Text';
import { space } from '@/ui/theme';

import type { Bar } from './BarChart';
import { LineChart } from './LineChart';

/** The hours always shown, so a quiet morning still reads as a day. Activity outside widens it. */
const FIRST_HOUR = 8;
const LAST_HOUR = 20;

export function hourLabel(hour: number): string {
  const suffix = hour < 12 ? 'AM' : 'PM';
  return `${hour % 12 === 0 ? 12 : hour % 12}${suffix}`;
}

/** The hours to chart: shop hours, widened to take in any hour with a value. */
export function shownHours(values: readonly number[]): number[] {
  const active = values.flatMap((value, hour) => (value > 0 ? [hour] : []));
  const first = Math.min(FIRST_HOUR, ...active);
  const last = Math.max(LAST_HOUR, ...active);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

const DESCRIPTIONS: Record<AnalyticsView, string> = {
  Daily: 'Orders taken today, by hour',
  Weekly: 'Orders taken in the last 7 days',
  Monthly: 'Orders taken this month, by day',
  Yearly: 'Orders taken this year, by month',
};

function orders(count: number): string {
  return `${count} order${count === 1 ? '' : 's'}`;
}

/** What a slot is called: "9AM", "Thu, Dec 10", "Dec 10" or "December". */
function slotName(view: AnalyticsView, bucket: OrderBucket): string {
  const { month, day } = toShopDate(bucket.start);
  if (view === 'Daily') return hourLabel(shopHour(bucket.start));
  if (view === 'Weekly') {
    return `${WEEKDAY_NAMES[shopWeekday(bucket.start)]?.slice(0, 3)}, ${MONTH_NAMES[month]?.slice(0, 3)} ${day}`;
  }
  if (view === 'Monthly') return `${MONTH_NAMES[month]?.slice(0, 3)} ${day}`;
  return MONTH_NAMES[month] ?? '';
}

function tick(view: AnalyticsView, bucket: OrderBucket, index: number, firstHour: number): string | undefined {
  const { month, day } = toShopDate(bucket.start);
  if (view === 'Daily') return (index - firstHour) % 3 === 0 ? hourLabel(index) : undefined;
  if (view === 'Weekly') return WEEKDAY_NAMES[shopWeekday(bucket.start)]?.slice(0, 3);
  if (view === 'Monthly') return day === 1 || day % 5 === 0 ? String(day) : undefined;
  return MONTH_NAMES[month]?.slice(0, 3);
}

/**
 * When orders come in, counted when each order was taken (not when it was paid): today by hour,
 * the last 7 days, this month by day, or this year by month.
 */
export function OrderAnalytics({ data, now }: { data: readonly ReportOrder[]; now: number }) {
  const [view, setView] = useState<AnalyticsView>('Daily');
  const buckets = ordersOverTime(data, view, now);
  const total = buckets.reduce((sum, b) => sum + b.orders, 0);
  const loads = buckets.reduce((sum, b) => sum + b.loads, 0);
  const most = Math.max(...buckets.map((b) => b.orders));
  const busiest = buckets.find((b) => b.orders === most);

  const hours = shownHours(buckets.map((b) => b.orders));
  const firstHour = hours[0] ?? 0;
  const shown =
    view === 'Daily'
      ? hours.map((hour) => ({ bucket: buckets[hour], index: hour }))
      : buckets.map((bucket, index) => ({ bucket, index }));

  const points: Bar[] = shown.flatMap(({ bucket, index }) =>
    bucket === undefined
      ? []
      : [
          {
            key: bucket.start,
            value: bucket.orders,
            accessibilityLabel: `${slotName(view, bucket)}: ${orders(bucket.orders)}`,
            tick: tick(view, bucket, index, firstHour),
            highlight: now >= bucket.start && now < bucket.end,
          },
        ],
  );

  return (
    <View style={styles.wrap}>
      <Choice value={view} onChange={setView} options={ANALYTICS_VIEWS.map((v) => ({ value: v, label: v }))} />
      <View style={styles.summary}>
        <Text variant="bodyStrong">
          {orders(total)} · {loads} load{loads === 1 ? '' : 's'}
        </Text>
        <Text variant="caption" tone="muted">
          {DESCRIPTIONS[view]}
          {busiest !== undefined && most > 0 ? `. Busiest: ${slotName(view, busiest)}, ${orders(most)}` : ''}
        </Text>
      </View>
      {total === 0 && <Text tone="muted">No orders taken in this period yet.</Text>}
      <LineChart points={points} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  summary: { gap: 2 },
});
