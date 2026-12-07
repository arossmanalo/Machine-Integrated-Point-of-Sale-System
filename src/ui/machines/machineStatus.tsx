import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import type { MachineRow } from '@/db/schema';
import { isRunning } from '@/domain/machinePolicy';
import type { BadgeTone } from '@/ui/controls';
import { Text } from '@/ui/Text';
import { colors, radius } from '@/ui/theme';

function minutesAndSeconds(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** "12:05" minutes and seconds left, rounded up so it never shows 0:00 while still running. */
export function countdown(endsAt: number, now: number): string {
  return minutesAndSeconds(Math.max(0, Math.ceil((endsAt - now) / 1000)));
}

/** "12:05" minutes and seconds the machine has been running, by its running signal. */
export function elapsed(since: number, now: number): string {
  return minutesAndSeconds(Math.max(0, Math.floor((now - since) / 1000)));
}

export interface MachineStatus {
  label: string;
  tone: BadgeTone;
  running: boolean;
  /** The clock to show while it runs: time left on the countdown, or time since Start was pressed. */
  clock: { value: string; caption: 'left' | 'running' } | null;
}

/** What a machine is doing now, in the words and colours the machine screens use. */
export function machineStatus(machine: MachineRow, now: number): MachineStatus {
  const running = isRunning(machine, now);
  if (machine.awaitingStartAt !== null) {
    return { label: 'Press Start', tone: 'accent', running, clock: null };
  }
  if (running && machine.signalSince !== null) {
    return { label: 'In use', tone: 'warning', running, clock: { value: elapsed(machine.signalSince, now), caption: 'running' } };
  }
  if (running && machine.runEndsAt !== null) {
    return { label: 'In use', tone: 'warning', running, clock: { value: countdown(machine.runEndsAt, now), caption: 'left' } };
  }
  if (running) return { label: 'In use', tone: 'warning', running, clock: null };
  if (machine.assignedOrderId !== null) return { label: 'Did not start', tone: 'danger', running, clock: null };
  if (!machine.enabled) return { label: 'Switched off', tone: 'neutral', running, clock: null };
  return { label: 'Free', tone: 'success', running, clock: null };
}

const glyphColors: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: colors.surfaceSunken, fg: colors.textMuted },
  accent: { bg: colors.accentSoft, fg: colors.accent },
  success: { bg: colors.accentSoft, fg: colors.accent },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};

/** The washer or dryer drawn in a tinted square, coloured by what it is doing. */
export function MachineGlyph({ type, tone, size = 64 }: { type: string; tone: BadgeTone; size?: number }) {
  const look = glyphColors[tone];
  return (
    <View style={[styles.glyph, { width: size, height: size, backgroundColor: look.bg }]}>
      <MaterialCommunityIcons
        name={type === 'WASHER' ? 'washing-machine' : 'tumble-dryer'}
        size={Math.round(size * 0.6)}
        color={look.fg}
      />
    </View>
  );
}

/** The run clock in a ring, as on the machines' own displays. */
export function TimeRing({ value, caption, size = 84 }: { value: string; caption: string; size?: number }) {
  return (
    <View style={[styles.ring, { width: size, height: size }]} accessibilityLabel={`${value} ${caption}`}>
      <Text variant="bodyStrong" numeric fitOneLine style={styles.ringValue}>
        {value}
      </Text>
      <Text variant="caption" tone="muted">
        {caption}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  glyph: { borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  ring: {
    borderRadius: radius.pill,
    borderWidth: 5,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringValue: { maxWidth: '80%' },
});
