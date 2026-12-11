import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import type { IconName } from './Button';
import { Text } from './Text';
import { cardShadow, colors, MIN_TOUCH, radius, space } from './theme';

/** Scrollable page with a readable maximum width on wide tablets. */
export function Screen({
  children,
  onRefresh,
  refreshing = false,
}: {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.screenContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined
        }
      >
        <View style={styles.column}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Heading with optional action on the right, then content. Spacing, not boxes, groups things. */
export function Section({
  title,
  icon,
  action,
  children,
  description,
  boxed = false,
}: {
  title: string;
  /** Puts the contents in a padded panel: for fields, switches and buttons rather than a list. */
  boxed?: boolean;
  /** A small icon before the title, in the accent colour. */
  icon?: IconName;
  action?: ReactNode;
  description?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.flex}>
          <View style={styles.sectionTitle}>
            {icon !== undefined && <MaterialCommunityIcons name={icon} size={22} color={colors.accent} />}
            <Text variant="heading">{title}</Text>
          </View>
          {description !== undefined && <Text tone="muted">{description}</Text>}
        </View>
        {action}
      </View>
      {boxed ? <Panel padded>{children}</Panel> : children}
    </View>
  );
}

/** A white sheet for lists and forms, lifted off the canvas by a soft shadow. */
export function Panel({
  children,
  style,
  padded = false,
  inset = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** For a form or a group of fields rather than a list of rows. */
  padded?: boolean;
  /** For a list inside a padded panel: a border instead of a second shadow. */
  inset?: boolean;
}) {
  return <View style={[styles.panel, padded && styles.panelPadded, inset && styles.panelInset, style]}>{children}</View>;
}

export function Row({
  children,
  style,
  wrap = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  wrap?: boolean;
}) {
  return <View style={[styles.row, wrap && styles.wrap, style]}>{children}</View>;
}

/** A tappable line in a list. */
export function ListRow({
  icon,
  title,
  subtitle,
  meta,
  right,
  trailing,
  onPress,
  last = false,
  accessibilityLabel,
  tone,
}: {
  /** A tinted icon at the start of the row, for lists of places to go. */
  icon?: IconName;
  title: ReactNode;
  subtitle?: ReactNode;
  meta?: ReactNode;
  right?: ReactNode;
  /**
   * Buttons of their own at the end of the row. They sit outside the row's tap area, because on
   * Android a button nested inside the pressable row does not get the tap.
   */
  trailing?: ReactNode;
  onPress?: () => void;
  last?: boolean;
  accessibilityLabel?: string;
  /** danger: a red card for something the owner has to look at; pair it with a badge that says why. */
  tone?: 'danger';
}) {
  const body = (
    <>
      {icon !== undefined && (
        <View style={styles.rowIcon}>
          <MaterialCommunityIcons name={icon} size={24} color={colors.accent} />
        </View>
      )}
      <View style={styles.flex}>
        {typeof title === 'string' ? <Text variant="bodyStrong">{title}</Text> : title}
        {typeof subtitle === 'string' ? <Text tone="muted">{subtitle}</Text> : subtitle}
        {meta}
      </View>
      {right}
      {onPress && <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />}
    </>
  );
  const danger = tone === 'danger' && styles.listRowDanger;
  const rowStyle = [styles.listRow, !last && styles.divider, danger];
  if (!onPress) {
    return (
      <View style={rowStyle}>
        {body}
        {trailing}
      </View>
    );
  }
  const row = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        trailing ? styles.listRowMain : rowStyle,
        pressed && { backgroundColor: colors.surfaceSunken },
      ]}
    >
      {body}
    </Pressable>
  );
  if (!trailing) return row;
  return (
    <View style={[styles.listRowOuter, !last && styles.divider, danger]}>
      {row}
      {trailing}
    </View>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <MaterialCommunityIcons name={icon} size={32} color={colors.textMuted} />
      <Text variant="bodyStrong">{title}</Text>
      <Text tone="muted" style={styles.emptyBody}>
        {body}
      </Text>
      {action}
    </View>
  );
}

type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

const noticeColors: Record<NoticeTone, { bg: string; fg: string; icon: IconName }> = {
  info: { bg: colors.accentSoft, fg: colors.accent, icon: 'information-outline' },
  success: { bg: colors.successSoft, fg: colors.success, icon: 'check-circle-outline' },
  warning: { bg: colors.warningSoft, fg: colors.warning, icon: 'alert-outline' },
  danger: { bg: colors.dangerSoft, fg: colors.danger, icon: 'alert-circle-outline' },
};

/** An inline message. Colour is never the only signal: there is always an icon and text. */
export function Notice({ tone, children, action }: { tone: NoticeTone; children: ReactNode; action?: ReactNode }) {
  const look = noticeColors[tone];
  return (
    <View style={[styles.notice, { backgroundColor: look.bg }]} accessibilityRole="alert">
      <MaterialCommunityIcons name={look.icon} size={20} color={look.fg} />
      <View style={styles.flex}>{typeof children === 'string' ? <Text>{children}</Text> : children}</View>
      {action}
    </View>
  );
}

type StatTone = 'default' | 'success' | 'danger';

const statIconColors: Record<StatTone | 'accent', { bg: string; fg: string }> = {
  default: { bg: colors.accentSoft, fg: colors.accent },
  accent: { bg: colors.accentSoft, fg: colors.accent },
  success: { bg: colors.successSoft, fg: colors.success },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};

/**
 * A big number with its label. With an icon it is a tile of its own (a round icon beside the
 * figure), for rows of figures on the page; without one it is plain, for use inside a panel or
 * dialog.
 */
export function Stat({
  label,
  value,
  tone = 'default',
  note,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  tone?: StatTone;
  note?: string;
  icon?: IconName;
  /** Makes the tile a button, such as a way into the screen the figure comes from. */
  onPress?: () => void;
}) {
  const figure = (
    <View style={styles.flex}>
      <Text variant="figure" tone={tone} numeric fitOneLine>
        {value}
      </Text>
      <Text variant="label" tone="muted">
        {label}
      </Text>
      {note !== undefined && (
        <Text variant="caption" tone="muted">
          {note}
        </Text>
      )}
    </View>
  );
  if (icon === undefined) {
    return (
      <View style={styles.stat}>
        <Text variant="label" tone="muted">
          {label}
        </Text>
        <Text variant="figure" tone={tone} numeric>
          {value}
        </Text>
        {note !== undefined && (
          <Text variant="caption" tone="muted">
            {note}
          </Text>
        )}
      </View>
    );
  }
  const look = statIconColors[tone];
  const body = (
    <>
      <View style={[styles.statIcon, { backgroundColor: look.bg }]}>
        <MaterialCommunityIcons name={icon} size={28} color={look.fg} />
      </View>
      {figure}
      {onPress && <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textMuted} />}
    </>
  );
  if (!onPress) return <View style={styles.statTile}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.statTile, pressed && { backgroundColor: colors.surfaceSunken }]}
    >
      {body}
    </Pressable>
  );
}

/**
 * A panel folded to a short summary until it is opened. The summary row is the toggle, so the
 * whole row is a large target; `name` is what is shown or hidden, for screen readers.
 */
export function CollapsiblePanel({
  name,
  summary,
  expanded,
  onToggle,
  children,
}: {
  name: string;
  summary: ReactNode;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <Panel>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${expanded ? 'Hide' : 'Show'} ${name}`}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={({ pressed }) => [styles.collapsibleHeader, pressed && { backgroundColor: colors.surfaceSunken }]}
      >
        <View style={styles.flex}>{summary}</View>
        <View style={styles.collapsibleToggle}>
          <Text variant="label" tone="accent">
            {expanded ? 'Hide' : 'Show'}
          </Text>
          <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={22} color={colors.accent} />
        </View>
      </Pressable>
      {expanded && <View style={styles.collapsibleBody}>{children}</View>}
    </Panel>
  );
}

export function Divider() {
  return <View style={styles.dividerLine} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.background },
  screenContent: { padding: space.xl, paddingBottom: space.xxl * 2 },
  column: { width: '100%', gap: space.xl },
  section: { gap: space.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    // Android draws the elevation shadow outside the clip, so rows can still be clipped to the corners.
    overflow: 'hidden',
    ...cardShadow,
  },
  panelPadded: { padding: space.xl, gap: space.lg },
  panelInset: { borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, elevation: 0, shadowOpacity: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  collapsibleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: MIN_TOUCH + space.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  collapsibleToggle: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  collapsibleBody: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  wrap: { flexWrap: 'wrap' },
  listRow: {
    minHeight: MIN_TOUCH + space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  listRowMain: {
    flex: 1,
    minHeight: MIN_TOUCH + space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingVertical: space.md,
  },
  listRowOuter: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingRight: space.lg },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listRowDanger: { backgroundColor: colors.dangerSoft, borderLeftWidth: 4, borderLeftColor: colors.danger },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  dividerLine: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  empty: { alignItems: 'flex-start', gap: space.sm, padding: space.xl },
  emptyBody: { maxWidth: 480 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.sm,
  },
  stat: { gap: space.xs, minWidth: 150, flexGrow: 1 },
  statTile: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    flexGrow: 1,
    flexBasis: 220,
    minHeight: 96,
    padding: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    ...cardShadow,
  },
  statIcon: { width: 56, height: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
