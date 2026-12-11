import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/ui/Text';
import { colors, space } from '@/ui/theme';

import type { Bar } from './BarChart';

const HEIGHT = 140;
/** Room around the line so the end dots and the top point are not clipped. */
const PAD = 8;
const LINE = 3;
const DOT = 8;
const DOT_NOW = 14;
const TICK_WIDTH = 48;

/**
 * Values joined by a line, scaled to the largest. Drawn with plain views (a rotated strip per
 * segment) because the app has no SVG library, and adding one would need a new APK.
 */
export function LineChart({ points }: { points: readonly Bar[] }) {
  const [width, setWidth] = useState(0);
  const most = Math.max(...points.map((p) => p.value), 1);
  const step = points.length > 1 ? (width - 2 * PAD) / (points.length - 1) : 0;
  const placed = points.map((point, i) => ({
    point,
    x: points.length > 1 ? PAD + i * step : width / 2,
    y: HEIGHT - PAD - (point.value / most) * (HEIGHT - 2 * PAD),
  }));

  return (
    <View style={styles.chart}>
      <View style={styles.plot} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <View style={[styles.gridLine, { top: PAD }]} />
        <View style={[styles.gridLine, { top: HEIGHT / 2 }]} />
        <View style={[styles.baseline, { top: HEIGHT - PAD }]} />
        {width > 0 &&
          placed.slice(1).map((end, i) => {
            const start = placed[i];
            if (start === undefined) return null;
            const dx = end.x - start.x;
            const dy = end.y - start.y;
            const length = Math.hypot(dx, dy);
            return (
              <View
                key={`line-${end.point.key}`}
                style={[
                  styles.segment,
                  {
                    width: length,
                    left: (start.x + end.x) / 2 - length / 2,
                    top: (start.y + end.y) / 2 - LINE / 2,
                    transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
                  },
                ]}
              />
            );
          })}
        {width > 0 &&
          placed.map(({ point, x, y }) => {
            const size = point.highlight === true ? DOT_NOW : DOT;
            return (
              <View
                key={`dot-${point.key}`}
                accessible
                accessibilityLabel={point.accessibilityLabel}
                style={[
                  styles.dot,
                  point.highlight === true && styles.dotNow,
                  { width: size, height: size, borderRadius: size / 2, left: x - size / 2, top: y - size / 2 },
                ]}
              />
            );
          })}
      </View>
      <View style={styles.axis}>
        {width > 0 &&
          placed.map(({ point, x }) =>
            point.tick === undefined ? null : (
              <Text
                key={`tick-${point.key}`}
                variant="caption"
                tone="muted"
                numberOfLines={1}
                style={[styles.tick, { left: x - TICK_WIDTH / 2 }]}
              >
                {point.tick}
              </Text>
            ),
          )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: space.xs },
  plot: { height: HEIGHT },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  baseline: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: colors.border },
  segment: { position: 'absolute', height: LINE, borderRadius: LINE / 2, backgroundColor: colors.accent },
  dot: {
    position: 'absolute',
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  dotNow: { backgroundColor: colors.accent, borderColor: colors.accentSoft, borderWidth: 3 },
  axis: { height: 18 },
  tick: { position: 'absolute', width: TICK_WIDTH, textAlign: 'center' },
});
