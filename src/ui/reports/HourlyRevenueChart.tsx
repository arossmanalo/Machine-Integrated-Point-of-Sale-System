import { StyleSheet, View } from 'react-native';

import type { Centavos } from '@/domain/money';
import { formatPeso } from '@/domain/money';
import { Text } from '@/ui/Text';
import { colors, radius, space } from '@/ui/theme';

/** The hours always shown, so a quiet morning still reads as a day. Payments outside widen it. */
const FIRST_HOUR = 8;
const LAST_HOUR = 20;
const BAR_AREA = 120;

function hourLabel(hour: number): string {
  const suffix = hour < 12 ? 'AM' : 'PM';
  return `${hour % 12 === 0 ? 12 : hour % 12}${suffix}`;
}

/** Money received per hour of one day, as bars. `hours` has 24 entries in shop time. */
export function HourlyRevenueChart({ hours, currentHour }: { hours: readonly Centavos[]; currentHour: number }) {
  const paidHours = hours.flatMap((amount, hour) => (amount > 0 ? [hour] : []));
  const first = Math.min(FIRST_HOUR, ...paidHours);
  const last = Math.max(LAST_HOUR, ...paidHours);
  const shown = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const most = Math.max(...hours, 1);
  const busiest = hours.indexOf(Math.max(...hours));
  return (
    <View style={styles.chart}>
      {paidHours.length > 0 && (
        <Text variant="caption" tone="muted">
          Busiest hour: {hourLabel(busiest)}, {formatPeso(hours[busiest] ?? 0)}
        </Text>
      )}
      <View style={styles.bars}>
        {shown.map((hour) => {
          const amount = hours[hour] ?? 0;
          const height = amount === 0 ? 2 : Math.max(6, Math.round((amount / most) * BAR_AREA));
          return (
            <View
              key={hour}
              style={styles.slot}
              accessible
              accessibilityLabel={`${hourLabel(hour)}: ${formatPeso(amount)}`}
            >
              <View
                style={[
                  styles.bar,
                  { height },
                  amount === 0 && styles.barEmpty,
                  hour === currentHour && amount > 0 && styles.barNow,
                ]}
              />
            </View>
          );
        })}
      </View>
      <View style={styles.axis}>
        {shown.map((hour) => (
          <View key={hour} style={styles.slot}>
            {(hour - first) % 3 === 0 && (
              <Text variant="caption" tone="muted" numberOfLines={1} style={styles.tick}>
                {hourLabel(hour)}
              </Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: space.xs },
  bars: { height: BAR_AREA, flexDirection: 'row', alignItems: 'flex-end', gap: space.xs },
  axis: { flexDirection: 'row', gap: space.xs },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '100%', maxWidth: 28, borderRadius: radius.sm / 2, backgroundColor: colors.accent },
  barEmpty: { backgroundColor: colors.border },
  barNow: { backgroundColor: colors.accentPressed },
  tick: { width: 48, textAlign: 'center' },
});
