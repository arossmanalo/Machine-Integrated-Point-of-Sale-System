import { StyleSheet, View } from 'react-native';

import { Text } from '@/ui/Text';
import { colors, radius, space } from '@/ui/theme';

const BAR_AREA = 120;

export interface Bar {
  key: string | number;
  value: number;
  /** Read aloud for the bar, with its value. */
  accessibilityLabel: string;
  /** Shown under the bar; leave out to keep a crowded axis readable. */
  tick?: string;
  /** Drawn darker, for the bar the reader should find first. */
  highlight?: boolean;
}

/** Plain vertical bars scaled to the largest value, with an empty bar drawn as a thin line. */
export function BarChart({ bars }: { bars: readonly Bar[] }) {
  const most = Math.max(...bars.map((bar) => bar.value), 1);
  return (
    <View style={styles.chart}>
      <View style={styles.bars}>
        {bars.map((bar) => {
          const height = bar.value === 0 ? 2 : Math.max(6, Math.round((bar.value / most) * BAR_AREA));
          return (
            <View key={bar.key} style={styles.slot} accessible accessibilityLabel={bar.accessibilityLabel}>
              <View
                style={[
                  styles.bar,
                  { height },
                  bar.value === 0 && styles.barEmpty,
                  bar.highlight === true && bar.value > 0 && styles.barHighlight,
                ]}
              />
            </View>
          );
        })}
      </View>
      <View style={styles.axis}>
        {bars.map((bar) => (
          <View key={bar.key} style={styles.slot}>
            {bar.tick !== undefined && (
              <Text variant="caption" tone="muted" numberOfLines={1} style={styles.tick}>
                {bar.tick}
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
  barHighlight: { backgroundColor: colors.accentPressed },
  tick: { width: 48, textAlign: 'center' },
});
