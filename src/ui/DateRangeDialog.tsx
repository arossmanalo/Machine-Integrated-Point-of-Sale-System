import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  formatShopDayRange,
  MONTH_NAMES,
  shopDaysRange,
  shopMonthGrid,
  startOfShopDay,
  toShopDate,
  type TimeRange,
} from '@/domain/dates';
import { Button } from './Button';
import { Dialog } from './controls';
import { Text } from './Text';
import { colors, MIN_TOUCH, radius, space } from './theme';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/**
 * A month calendar for picking one day or a range of days. The first tap picks a day, a second tap
 * makes it a range (in either order), and a third starts over; with `singleDay` every tap picks
 * one day. Days after today cannot be picked.
 */
export function DateRangeDialog({
  title,
  applyLabel,
  initial,
  now,
  singleDay = false,
  onApply,
  onClose,
}: {
  title: string;
  applyLabel: string;
  initial: TimeRange | null;
  now: number;
  singleDay?: boolean;
  onApply: (range: TimeRange) => void;
  onClose: () => void;
}) {
  const today = startOfShopDay(now);
  const [first, setFirst] = useState<number | null>(initial?.start ?? null);
  const [last, setLast] = useState<number | null>(initial === null ? null : startOfShopDay(initial.end - 1));
  const shown = toShopDate(initial?.start ?? now);
  const [month, setMonth] = useState({ year: shown.year, month: shown.month });

  const current = toShopDate(now);
  const atCurrentMonth = month.year === current.year && month.month === current.month;
  const range = first === null ? null : shopDaysRange(first, last ?? first);

  function moveMonth(by: number) {
    const next = new Date(Date.UTC(month.year, month.month + by, 1));
    setMonth({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  }

  function pick(day: number) {
    if (singleDay || first === null || last !== null) {
      setFirst(day);
      setLast(null);
    } else {
      setLast(day);
    }
  }

  const cells = shopMonthGrid(month.year, month.month);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  return (
    <Dialog
      visible
      title={title}
      onClose={onClose}
      actions={
        <>
          <Button label="Cancel" kind="secondary" onPress={onClose} />
          <Button
            label={applyLabel}
            disabled={range === null}
            onPress={() => {
              if (range !== null) onApply(range);
            }}
          />
        </>
      }
    >
      <View style={styles.monthBar}>
        <MonthButton icon="chevron-left" label="Previous month" onPress={() => moveMonth(-1)} />
        <Text variant="bodyStrong" style={styles.monthName} accessibilityRole="header">
          {MONTH_NAMES[month.month]} {month.year}
        </Text>
        <MonthButton
          icon="chevron-right"
          label="Next month"
          disabled={atCurrentMonth}
          onPress={() => moveMonth(1)}
        />
      </View>

      <View>
        <View style={styles.week}>
          {WEEKDAYS.map((name) => (
            <Text key={name} variant="caption" tone="muted" style={styles.weekday}>
              {name}
            </Text>
          ))}
        </View>
        {weeks.map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((day, d) => {
              if (day === null) return <View key={`blank-${d}`} style={styles.cell} />;
              const future = day > today;
              const inside = range !== null && day >= range.start && day < range.end;
              const end = day === first || day === last;
              const label = toShopDate(day).day;
              return (
                <Pressable
                  key={day}
                  accessibilityRole="button"
                  accessibilityLabel={`${MONTH_NAMES[month.month]} ${label}`}
                  accessibilityState={{ selected: inside, disabled: future }}
                  disabled={future}
                  onPress={() => pick(day)}
                  style={({ pressed }) => [
                    styles.cell,
                    inside && styles.inRange,
                    end && styles.rangeEnd,
                    pressed && !end && styles.pressed,
                  ]}
                >
                  <Text
                    numeric
                    tone={end ? 'onAccent' : future ? 'muted' : day === today ? 'accent' : 'default'}
                    variant={day === today || end ? 'bodyStrong' : 'body'}
                    style={future && styles.future}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Text tone="muted">
        {range === null
          ? singleDay
            ? 'Tap a day.'
            : 'Tap a day. Tap a second day to show a range.'
          : last === null && !singleDay
            ? `${formatShopDayRange(range)}. Tap another day to make it a range.`
            : formatShopDayRange(range)}
      </Text>
    </Dialog>
  );
}

/** The calendar button beside a filter: "Pick dates" until a range is picked, then that range. */
export function PickDatesButton({ picked, onPress }: { picked: TimeRange | null; onPress: () => void }) {
  const active = picked !== null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        picked === null ? 'Pick a date or a range of dates' : `Showing ${formatShopDayRange(picked)}. Pick other dates`
      }
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pickDates,
        active && styles.pickDatesActive,
        pressed && !active && styles.pressed,
      ]}
    >
      <MaterialCommunityIcons name="calendar-month-outline" size={22} color={active ? colors.accent : colors.text} />
      <Text variant="label" tone={active ? 'accent' : 'default'}>
        {picked === null ? 'Pick dates' : formatShopDayRange(picked)}
      </Text>
    </Pressable>
  );
}

/** A Choice row with the calendar button after it, wrapping onto the next line when narrow. */
export function WithPickDates({ children, button }: { children: ReactNode; button: ReactNode }) {
  return (
    <View style={styles.withPick}>
      <View style={styles.withPickChoice}>{children}</View>
      {button}
    </View>
  );
}

function MonthButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: 'chevron-left' | 'chevron-right';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.monthButton, pressed && styles.pressed, disabled && styles.future]}
    >
      <MaterialCommunityIcons name={icon} size={26} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  monthBar: { flexDirection: 'row', alignItems: 'center' },
  monthName: { flex: 1, textAlign: 'center' },
  monthButton: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingBottom: space.xs },
  cell: {
    flex: 1,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  inRange: { backgroundColor: colors.accentSoft, borderRadius: 0 },
  rangeEnd: { backgroundColor: colors.accent, borderRadius: radius.sm },
  pressed: { backgroundColor: colors.surfaceSunken },
  future: { opacity: 0.4 },
  withPick: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: space.sm },
  withPickChoice: { flexShrink: 1, maxWidth: '100%' },
  pickDates: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.lg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pickDatesActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
});
