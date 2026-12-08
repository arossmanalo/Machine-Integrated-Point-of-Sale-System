import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, usePathname, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isManager, ROLE_LABELS, type Role } from '@/domain/permissions';
import { STATUS_LABELS } from '@/machines/MachineController';
import { logOut } from '@/services/auth';
import { useApp } from '@/state/AppProvider';
import { Button, type IconName } from '@/ui/Button';
import { Dialog } from '@/ui/controls';
import { Text } from '@/ui/Text';
import { colors, MIN_TOUCH, radius, space } from '@/ui/theme';

interface NavItem {
  href: Href;
  /** Paths that belong to this item, so it stays lit on its inner pages. */
  match: (path: string) => boolean;
  icon: IconName;
  label: (role: Role) => string;
  /** The counter's main job: drawn as a white button so it stands out from the other links. */
  primary?: boolean;
}

/**
 * The sidebar is top-level navigation: it clears any pages opened on top (an order, a Manage page)
 * so they do not pile up, and so none is left mounted under the login screen after a sign-out.
 */
function goTo(href: Href) {
  if (router.canDismiss()) router.dismissAll();
  router.navigate(href);
}

const NAV: NavItem[] = [
  { href: '/orders/new', match: (p) => p === '/orders/new', icon: 'plus', label: () => 'New order', primary: true },
  { href: '/today', match: (p) => p === '/today' || p === '/', icon: 'view-dashboard-outline', label: () => 'Today' },
  {
    href: '/orders',
    match: (p) => p === '/orders' || (p.startsWith('/orders/') && p !== '/orders/new'),
    icon: 'receipt-text-outline',
    label: () => 'Orders',
  },
  { href: '/machines', match: (p) => p === '/machines', icon: 'washing-machine', label: () => 'Machines' },
  { href: '/customers', match: (p) => p === '/customers', icon: 'account-group-outline', label: () => 'Customers' },
  { href: '/stock', match: (p) => p === '/stock', icon: 'package-variant-closed', label: () => 'Stock' },
  {
    href: '/manage',
    match: (p) => p === '/manage' || p.startsWith('/manage/'),
    icon: 'cog-outline',
    // Employees get it too, for app updates; the shop management links stay hidden.
    label: (role) => (isManager(role) ? 'Manage' : 'Settings'),
  },
];

/**
 * The deep-blue navigation down the left of every signed-in screen. On a narrow window it
 * shrinks to a rail of icons, which keep their names for screen readers.
 */
export function Sidebar({ compact }: { compact: boolean }) {
  const { user } = useApp();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  if (!user) return null;
  return (
    <View
      style={[
        styles.bar,
        compact ? styles.barCompact : styles.barWide,
        { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.lg, paddingLeft: insets.left },
      ]}
    >
      <Brand compact={compact} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.nav}>
        {NAV.map((item) => {
          const label = item.label(user.role);
          const active = item.match(path);
          const tint = item.primary ? colors.sidebar : active ? colors.sidebarText : colors.sidebarMuted;
          return (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: active }}
              onPress={() => goTo(item.href)}
              style={({ pressed }) => [
                styles.item,
                compact && styles.itemCompact,
                item.primary ? styles.itemPrimary : active && styles.itemActive,
                pressed && (item.primary ? styles.itemPrimaryPressed : !active && styles.itemPressed),
              ]}
            >
              <MaterialCommunityIcons name={item.icon} size={24} color={tint} />
              {!compact && (
                <Text variant={item.primary ? 'bodyStrong' : 'label'} style={{ color: tint }}>
                  {label}
                </Text>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      <ControllerStatus compact={compact} />
      <Account compact={compact} />
    </View>
  );
}

function Brand({ compact }: { compact: boolean }) {
  return (
    <View style={[styles.brand, compact && styles.brandCompact]}>
      <View style={styles.brandMark}>
        <MaterialCommunityIcons name="washing-machine" size={28} color={colors.sidebar} />
      </View>
      {!compact && (
        <View>
          <Text variant="heading" style={styles.onSidebar}>
            AR Laundry
          </Text>
          <Text variant="caption" style={styles.mutedOnSidebar}>
            Counter
          </Text>
        </View>
      )}
    </View>
  );
}

/** Whether the machine controller answers. Tap to reconnect. */
function ControllerStatus({ compact }: { compact: boolean }) {
  const { controller, controllerState } = useApp();
  const { status } = controllerState;
  const ok = status === 'ready';
  const label = controller.kind === 'mock' && ok ? 'Machines simulated' : STATUS_LABELS[status];
  const dot = ok ? colors.toastSuccess : status === 'connecting' ? colors.warningSoft : colors.toastDanger;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}.${ok ? '' : ' Tap to reconnect.'}`}
      onPress={() => {
        if (!ok) void controller.connect();
      }}
      style={({ pressed }) => [styles.status, compact && styles.itemCompact, pressed && styles.itemPressed]}
    >
      <View style={[styles.dot, { backgroundColor: dot }]} />
      {!compact && (
        <Text variant="caption" style={styles.onSidebar} numberOfLines={2}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

function Account({ compact }: { compact: boolean }) {
  const { ctx, user, setUser } = useApp();
  const [confirming, setConfirming] = useState(false);
  if (!user) return null;
  // Customer-facing text never says "developer".
  const role = user.role === 'DEVELOPER' ? 'Support' : ROLE_LABELS[user.role];
  return (
    <View style={[styles.account, compact && styles.accountCompact]}>
      {!compact && (
        <View style={styles.avatar}>
          <Text variant="label" style={styles.onSidebar}>
            {user.username.slice(0, 1).toUpperCase()}
          </Text>
        </View>
      )}
      {!compact && (
        <View style={styles.flex}>
          <Text variant="label" style={styles.onSidebar} numberOfLines={1}>
            {user.username}
          </Text>
          <Text variant="caption" style={styles.mutedOnSidebar}>
            {role}
          </Text>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        onPress={() => setConfirming(true)}
        style={({ pressed }) => [styles.signOut, pressed && styles.itemPressed]}
      >
        <MaterialCommunityIcons name="logout" size={22} color={colors.sidebarText} />
      </Pressable>
      <Dialog
        visible={confirming}
        title="Sign out?"
        onClose={() => setConfirming(false)}
        actions={
          <>
            <Button label="Stay signed in" kind="secondary" onPress={() => setConfirming(false)} />
            <Button
              label="Sign out"
              kind="danger"
              onPress={() => {
                logOut(ctx);
                setConfirming(false);
                setUser(null);
                router.replace('/login');
              }}
            />
          </>
        }
      >
        <Text>{`${user.username} will be signed out of this tablet.`}</Text>
      </Dialog>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: { backgroundColor: colors.sidebar, gap: space.lg },
  barWide: { width: 232 },
  barCompact: { width: 84 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl },
  brandCompact: { justifyContent: 'center', paddingHorizontal: 0 },
  brandMark: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.sidebarText,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nav: { gap: space.xs, paddingHorizontal: space.md, paddingTop: space.lg },
  item: {
    minHeight: MIN_TOUCH + space.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.sm,
  },
  itemCompact: { justifyContent: 'center', paddingHorizontal: 0 },
  itemActive: { backgroundColor: colors.sidebarRaised },
  itemPressed: { backgroundColor: colors.sidebarLine },
  itemPrimary: { backgroundColor: colors.surface },
  itemPrimaryPressed: { backgroundColor: colors.sidebarMuted },
  status: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.sidebarLine,
  },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.sm,
  },
  accountCompact: { justifyContent: 'center', paddingLeft: 0, paddingRight: 0 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.sidebarRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOut: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onSidebar: { color: colors.sidebarText },
  mutedOnSidebar: { color: colors.sidebarMuted },
});
