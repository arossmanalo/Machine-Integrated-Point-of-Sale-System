import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatShopTime, formatShopWeekdayDate, shopHour } from '@/domain/dates';
import { can } from '@/domain/permissions';
import { listMachineAlerts } from '@/services/machines';
import { useApp } from '@/state/AppProvider';
import { useData, useNow } from '@/state/hooks';
import { Text } from '@/ui/Text';
import { colors, MIN_TOUCH, radius, space } from '@/ui/theme';

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/**
 * The bar across the top of every signed-in screen: the page title (or, on Today, a greeting),
 * a back arrow on inner pages, the shop's date and time, and the machine-alert bell.
 */
export function TopBar({ title, canGoBack }: { title: string; canGoBack: boolean }) {
  const { user } = useApp();
  const insets = useSafeAreaInsets();
  const now = useNow(30000);
  const isToday = title === 'Today';
  return (
    <View style={[styles.bar, { paddingTop: insets.top + space.lg, paddingRight: insets.right + space.xl }]}>
      {canGoBack && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.back, pressed && { backgroundColor: colors.surfaceSunken }]}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
        </Pressable>
      )}
      <View style={styles.flex}>
        {isToday && user ? (
          <>
            <Text variant="title" numberOfLines={1}>{`${greeting(shopHour(now))}, ${user.username}`}</Text>
            <Text tone="muted">Here is what is happening at the shop today.</Text>
          </>
        ) : (
          <Text variant="title" numberOfLines={1}>
            {title}
          </Text>
        )}
      </View>
      <Text variant="label" tone="muted" numeric>
        {`${formatShopWeekdayDate(now)} · ${formatShopTime(now)}`}
      </Text>
      <AlertBell />
    </View>
  );
}

/** The count of machine runs without an order, for those who see them; it opens Today, where they are listed. */
function AlertBell() {
  const { user } = useApp();
  const allowed = user !== null && can.seeMachineAlerts(user.role);
  const count = useData((c) => (allowed ? listMachineAlerts(c).length : 0), [allowed]);
  if (!allowed) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        count === 0 ? 'No machine alerts' : `${count} machine run${count === 1 ? '' : 's'} without an order`
      }
      onPress={() => router.navigate('/today')}
      style={({ pressed }) => [styles.bell, pressed && { backgroundColor: colors.surfaceSunken }]}
    >
      <MaterialCommunityIcons
        name={count > 0 ? 'bell-ring-outline' : 'bell-outline'}
        size={24}
        color={count > 0 ? colors.danger : colors.textMuted}
      />
      {count > 0 && (
        <View style={styles.count}>
          <Text variant="caption" tone="onAccent" numeric>
            {count > 9 ? '9+' : String(count)}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingLeft: space.xl,
    paddingBottom: space.md,
    backgroundColor: colors.background,
  },
  back: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bell: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 20,
    paddingHorizontal: space.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.danger,
    alignItems: 'center',
  },
});
