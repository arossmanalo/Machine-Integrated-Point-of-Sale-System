import { StyleSheet, View } from 'react-native';

import type { Centavos } from '@/domain/money';
import { formatPeso } from '@/domain/money';
import { Text } from '@/ui/Text';
import { space } from '@/ui/theme';

import { BarChart } from './BarChart';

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

/** Money received per hour of one day, as bars. `hours` has 24 entries in shop time. */
export function HourlyRevenueChart({ hours, currentHour }: { hours: readonly Centavos[]; currentHour: number }) {
  const shown = shownHours(hours);
  const most = Math.max(...hours);
  const busiest = hours.indexOf(most);
  return (
    <View style={styles.chart}>
      {most > 0 && (
        <Text variant="caption" tone="muted">
          Busiest hour: {hourLabel(busiest)}, {formatPeso(hours[busiest] ?? 0)}
        </Text>
      )}
      <BarChart
        bars={shown.map((hour) => ({
          key: hour,
          value: hours[hour] ?? 0,
          accessibilityLabel: `${hourLabel(hour)}: ${formatPeso(hours[hour] ?? 0)}`,
          tick: (hour - (shown[0] ?? 0)) % 3 === 0 ? hourLabel(hour) : undefined,
          highlight: hour === currentHour,
        }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: space.xs },
});
