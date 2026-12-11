import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { MachineRow } from '@/db/schema';
import { formatShopDate, formatShopDateTime, formatShopTime, inRange, shopDayRange } from '@/domain/dates';
import { isLowStock } from '@/domain/inventory';
import { formatRunLength, loggedRunTime } from '@/domain/machinePolicy';
import { formatPeso } from '@/domain/money';
import { can } from '@/domain/permissions';
import { periodFigures } from '@/domain/reports';
import { isClosedStatus } from '@/domain/statuses';
import { canRecordExpenses, listExpenses } from '@/services/expenses';
import { listInventory } from '@/services/inventory';
import { listMachineAlerts, listMachines, markMachineAlertChecked } from '@/services/machines';
import { listAllPayments, listOrderSummaries } from '@/services/orders';
import { useActor, useApp } from '@/state/AppProvider';
import { useAction, useData, useNow } from '@/state/hooks';
import { useToast } from '@/state/toast';
import { Button, type IconName } from '@/ui/Button';
import { Badge, Dialog } from '@/ui/controls';
import { ExpenseDialog } from '@/ui/expenses/ExpenseDialog';
import { CollapsiblePanel, EmptyState, ListRow, Notice, Panel, Row, Screen, Section, Stat } from '@/ui/layout';
import { MachineGlyph, machineStatus, type MachineStatus } from '@/ui/machines/machineStatus';
import { OrderAnalytics } from '@/ui/reports/OrderAnalytics';
import { BalanceBadge, StatusBadge } from '@/ui/StatusBadge';
import { Text } from '@/ui/Text';
import { cardShadow, colors, MIN_TOUCH, radius, space, WIDE_LAYOUT_MIN } from '@/ui/theme';

/** Same order as in the shop, where dryers are stacked on top of washers. */
const SHOP_ORDER: Record<string, number> = { DRYER: 0, WASHER: 1 };
const ACTIVE_ORDERS_SHOWN = 6;

export default function Today() {
  const actor = useActor();
  const { ctx, controllerState } = useApp();
  const [lowStockDismissed, setLowStockDismissed] = useState(false);
  const [recordingExpense, setRecordingExpense] = useState(false);
  const [machinesOpen, setMachinesOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const toast = useToast();
  const action = useAction();
  const now = useNow(15000);
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_LAYOUT_MIN + 200;
  const data = useData((c) => {
    const summaries = listOrderSummaries(c);
    return {
      // Managers record expenses in Reports and expenses; this is the employees' way in.
      employeeExpenses: !can.manageExpenses(actor.role) && canRecordExpenses(c, actor.role),
      summaries,
      payments: listAllPayments(c),
      expenses: listExpenses(c),
      lowStock: listInventory(c).filter(isLowStock),
      machineAlerts: can.seeMachineAlerts(actor.role) ? listMachineAlerts(c) : [],
      machineList: listMachines(c),
    };
  });
  const machines = new Map(data.machineList.map((m) => [m.id, m]));
  const shopMachines = [...data.machineList].sort((a, b) => (SHOP_ORDER[a.type] ?? 9) - (SHOP_ORDER[b.type] ?? 9));
  const inUse = shopMachines.filter((m) => machineStatus(m, now).running).length;
  const free = shopMachines.filter((m) => machineStatus(m, now).label === 'Free').length;
  const machineCounts = countStatuses(shopMachines.map((m) => machineStatus(m, now)));

  const today = shopDayRange(ctx.now());
  const todays = data.summaries.filter((s) => s.order.voidedAt === null && inRange(s.order.placedAt, today));
  const open = data.summaries
    .filter((s) => s.order.voidedAt === null && !isClosedStatus(s.order.status))
    .sort((a, b) => b.order.placedAt - a.order.placedAt);
  const reportData = {
    orders: data.summaries.map((s) => ({
      id: s.order.id,
      placedAt: s.order.placedAt,
      loadCount: s.order.loadCount,
      status: s.order.status,
      voided: s.order.voidedAt !== null,
    })),
    payments: data.payments,
    expenses: data.expenses,
  };
  const figures = periodFigures(reportData, today);
  const unpaidOpen = open.filter((s) => s.balance > 0).length;
  const oldestOpen = open.at(-1);

  return (
    <Screen>
      {controllerState.status !== 'ready' && (
        <Notice tone="warning">
          {controllerState.detail ?? 'The machine controller is not connected. Machines cannot be started.'}
        </Notice>
      )}

      {data.machineAlerts.length > 0 && (
        <Section
          title={`${data.machineAlerts.length} machine run${data.machineAlerts.length === 1 ? '' : 's'} without an order`}
          description="The machine ran but the app sent it no coins: no order, override or test started it. Check with the staff on duty."
          action={
            can.viewUnlockLog(actor.role) ? (
              <Button label="Machine log" kind="quiet" icon="history" onPress={() => router.push('/manage/unlock-log')} />
            ) : undefined
          }
        >
          <Panel>
            {data.machineAlerts.map((alert, index) => {
              const machine = alert.machineId === null ? undefined : machines.get(alert.machineId);
              const time = loggedRunTime(alert, machine, now);
              return (
                <ListRow
                  key={alert.id}
                  tone="danger"
                  title={`${alert.machineName} ran without an order`}
                  subtitle={`Started ${formatShopDateTime(alert.at)}${
                    time === null || time.state === 'end-not-seen'
                      ? ''
                      : time.state === 'running'
                        ? ` · running for ${formatRunLength(time.ms)}`
                        : ` · ran ${formatRunLength(time.ms)}`
                  }`}
                  right={<Badge label={time?.state === 'running' ? 'Running now' : 'No order'} tone="danger" />}
                  trailing={
                    can.checkMachineAlerts(actor.role) ? (
                      <Button
                        label="Mark as checked"
                        kind="secondary"
                        onPress={() => void action.run((c) => markMachineAlertChecked(c, actor, alert.id))}
                        busy={action.busy}
                      />
                    ) : undefined
                  }
                  last={index === data.machineAlerts.length - 1}
                />
              );
            })}
          </Panel>
          {!can.checkMachineAlerts(actor.role) && (
            <Text tone="muted">The owner marks these as checked once they have looked into them.</Text>
          )}
          {action.error && <Notice tone="danger">{action.error}</Notice>}
        </Section>
      )}

      <Row wrap style={styles.tiles}>
        <Stat
          icon="receipt-text-outline"
          label="Orders today"
          value={String(todays.length)}
          note={`${figures.loads} load${figures.loads === 1 ? '' : 's'}`}
          onPress={() => router.navigate('/orders')}
        />
        <Stat
          icon="washing-machine"
          tone={free > 0 ? 'success' : 'default'}
          label="Machines free"
          value={data.machineList.length === 0 ? '0' : `${free} of ${data.machineList.length}`}
          note={inUse > 0 ? `${inUse} in use` : undefined}
          onPress={() => router.navigate('/machines')}
        />
        <Stat
          icon="progress-clock"
          label="Open jobs"
          value={String(open.length)}
          note="All days, not yet completed"
        />
        {can.seeRevenue(actor.role) && (
          <Stat
            icon="cash-multiple"
            tone="success"
            label="Received today"
            value={formatPeso(figures.revenue)}
            note={
              figures.revenueFromEarlierOrders > 0
                ? `Includes ${formatPeso(figures.revenueFromEarlierOrders)} for orders placed earlier`
                : undefined
            }
          />
        )}
      </Row>

      <View style={wide ? styles.columns : styles.stack}>
        <View style={wide ? styles.main : styles.stack}>
          <Section
            title="Machines"
            icon="washing-machine"
            action={<Button label="All machines" kind="quiet" onPress={() => router.navigate('/machines')} />}
          >
            {shopMachines.length === 0 ? (
              <Panel>
                <EmptyState icon="washing-machine" title="No machines set up" body="Machines are added by support." />
              </Panel>
            ) : (
              <CollapsiblePanel
                name="machines"
                expanded={machinesOpen}
                onToggle={() => setMachinesOpen(!machinesOpen)}
                summary={
                  <Row wrap style={styles.summaryBadges}>
                    {machineCounts.map(({ label, tone, count }) => (
                      <Badge key={label} label={`${count} ${label}`} tone={tone} />
                    ))}
                  </Row>
                }
              >
                <View style={[styles.machineGrid, styles.machinePanel]}>
                  {shopMachines.map((machine) => (
                    <MachineCard key={machine.id} machine={machine} />
                  ))}
                </View>
              </CollapsiblePanel>
            )}
          </Section>

          {can.seeRevenue(actor.role) && (
            <Section title="Analytics" icon="chart-bar">
              <Panel style={styles.chartPanel}>
                <OrderAnalytics data={reportData.orders} now={now} />
              </Panel>
            </Section>
          )}

          <Section
            title="Today's orders"
            icon="clipboard-text-outline"
            action={<Button label="All orders" kind="quiet" onPress={() => router.navigate('/orders')} />}
          >
            <Panel>
              {todays.length === 0 ? (
                <EmptyState
                  icon="receipt-text-outline"
                  title="No orders yet today"
                  body="Orders taken today show up here. Start one with New order in the sidebar."
                />
              ) : (
                todays.slice(0, 8).map((s, index) => (
                  <ListRow
                    key={s.order.id}
                    title={s.customerName}
                    subtitle={`${s.order.id} · ${formatShopTime(s.order.placedAt)} · ${s.order.loadCount} load${s.order.loadCount === 1 ? '' : 's'}`}
                    right={
                      <Row>
                        <BalanceBadge balance={s.balance} />
                        <StatusBadge status={s.order.status} />
                      </Row>
                    }
                    onPress={() => router.push(`/orders/${s.order.id}`)}
                    last={index === Math.min(todays.length, 8) - 1}
                  />
                ))
              )}
            </Panel>
          </Section>
        </View>

        <View style={wide ? styles.side : styles.stack}>
          <Section
            title="Active orders"
            icon="clipboard-list-outline"
            action={<Button label="View all" kind="quiet" onPress={() => router.navigate('/orders')} />}
          >
            {open.length === 0 ? (
              <Panel>
                <EmptyState
                  icon="check-all"
                  title="No open jobs"
                  body="Every order is completed. New orders show here until they are picked up."
                />
              </Panel>
            ) : (
              <CollapsiblePanel
                name="active orders"
                expanded={ordersOpen}
                onToggle={() => setOrdersOpen(!ordersOpen)}
                summary={
                  <View style={styles.summaryText}>
                    <Row wrap style={styles.summaryBadges}>
                      <Text variant="bodyStrong">{open.length} open</Text>
                      {unpaidOpen > 0 && <Badge label={`${unpaidOpen} unpaid`} tone="danger" />}
                    </Row>
                    {oldestOpen !== undefined && (
                      <Text variant="caption" tone="muted">
                        Oldest from {formatShopDate(oldestOpen.order.placedAt)}
                      </Text>
                    )}
                  </View>
                }
              >
                {open.slice(0, ACTIVE_ORDERS_SHOWN).map((s, index) => (
                  <ListRow
                    key={s.order.id}
                    title={`${s.order.id} · ${s.customerName}`}
                    subtitle={`${formatShopDateTime(s.order.placedAt)}`}
                    meta={
                      <Row style={styles.badges}>
                        <StatusBadge status={s.order.status} />
                        <BalanceBadge balance={s.balance} />
                      </Row>
                    }
                    onPress={() => router.push(`/orders/${s.order.id}`)}
                    last={index === Math.min(open.length, ACTIVE_ORDERS_SHOWN) - 1}
                  />
                ))}
              </CollapsiblePanel>
            )}
          </Section>

          <Section title="Quick actions" icon="lightning-bolt-outline">
            <View style={styles.quickGrid}>
              <QuickAction icon="cart-plus" label="New order" href="/orders/new" />
              <QuickAction icon="magnify" label="Find an order" href="/orders" />
              <QuickAction icon="account-group-outline" label="Customers" href="/customers" />
              {can.viewReports(actor.role) ? (
                <QuickAction icon="chart-box-outline" label="Reports" href="/manage/reports" />
              ) : data.employeeExpenses ? (
                <QuickAction icon="cash-minus" label="Record expense" onPress={() => setRecordingExpense(true)} />
              ) : (
                <QuickAction icon="package-variant-closed" label="Stock" href="/stock" />
              )}
            </View>
          </Section>
        </View>
      </View>

      {recordingExpense && (
        <ExpenseDialog onClose={() => setRecordingExpense(false)} onSaved={() => toast('Expense recorded', 'success')} />
      )}

      <Dialog
        visible={data.lowStock.length > 0 && !lowStockDismissed}
        title="Low stock"
        onClose={() => setLowStockDismissed(true)}
        actions={
          <>
            <Button label="Dismiss" kind="secondary" onPress={() => setLowStockDismissed(true)} />
            <Button
              label="Open stock"
              onPress={() => {
                setLowStockDismissed(true);
                router.push('/stock');
              }}
            />
          </>
        }
      >
        <Text>These items are at or below their low-stock level:</Text>
        {data.lowStock.map((item) => (
          <Row key={item.id}>
            <Text style={{ flex: 1 }}>{item.name}</Text>
            <Text variant="bodyStrong" tone="danger" numeric>
              {item.currentStock} {item.unit} left
            </Text>
          </Row>
        ))}
      </Dialog>
    </Screen>
  );
}

const STATUS_ORDER = ['Free', 'In use', 'Press Start', 'Did not start', 'Switched off'];
const STATUS_COUNT_WORDS: Record<string, string> = { 'Press Start': 'waiting for Start' };

/** How many machines show each status, free first: "8 free", "2 in use", "1 waiting for Start". */
function countStatuses(statuses: readonly MachineStatus[]): { label: string; tone: MachineStatus['tone']; count: number }[] {
  const counts = new Map<string, { label: string; tone: MachineStatus['tone']; count: number }>();
  for (const { label, tone } of statuses) {
    const entry = counts.get(label);
    if (entry) entry.count += 1;
    else counts.set(label, { label, tone, count: 1 });
  }
  const rank = (label: string) => {
    const index = STATUS_ORDER.indexOf(label);
    return index === -1 ? STATUS_ORDER.length : index;
  };
  return [...counts.values()]
    .sort((a, b) => rank(a.label) - rank(b.label))
    .map((entry) => ({ ...entry, label: STATUS_COUNT_WORDS[entry.label] ?? entry.label.toLowerCase() }));
}

/** A machine at a glance; the Machines screen is where it is started. */
function MachineCard({ machine }: { machine: MachineRow }) {
  // Its own one-second clock, so the countdown ticks without recomputing the whole screen.
  const now = useNow(1000);
  const status = machineStatus(machine, now);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${machine.name}, ${status.label}${status.clock ? `, ${status.clock.value} ${status.clock.caption}` : ''}`}
      accessibilityHint="Opens the Machines screen."
      onPress={() => router.navigate('/machines')}
      style={({ pressed }) => [styles.machineCard, pressed && { backgroundColor: colors.surfaceSunken }, !machine.enabled && styles.off]}
    >
      <Text variant="bodyStrong" numberOfLines={1}>
        {machine.name}
      </Text>
      <Badge label={status.label} tone={status.tone} />
      <Row style={styles.machineBody}>
        <MachineGlyph type={machine.type} tone={status.tone} size={52} />
        {status.clock && (
          <View>
            <Text variant="heading" numeric>
              {status.clock.value}
            </Text>
            <Text variant="caption" tone="muted">
              {status.clock.caption}
            </Text>
          </View>
        )}
      </Row>
    </Pressable>
  );
}

function QuickAction({ icon, label, href, onPress }: { icon: IconName; label: string; href?: Href; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        if (onPress) onPress();
        else if (href) router.push(href);
      }}
      style={({ pressed }) => [styles.quick, pressed && { backgroundColor: colors.accentSoft }]}
    >
      <MaterialCommunityIcons name={icon} size={28} color={colors.accent} />
      <Text variant="label">{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tiles: { alignItems: 'stretch' },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xl },
  stack: { gap: space.xl },
  main: { flex: 2, gap: space.xl },
  side: { flex: 1, gap: space.xl, minWidth: 320 },
  machinePanel: { padding: space.md },
  summaryBadges: { gap: space.sm },
  summaryText: { gap: 2 },
  machineGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  machineCard: {
    flexGrow: 1,
    flexBasis: 160,
    maxWidth: 240,
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  machineBody: { minHeight: 52 },
  off: { opacity: 0.55 },
  chartPanel: { padding: space.lg, gap: space.md },
  badges: { gap: space.sm, marginTop: space.xs },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  quick: {
    flexGrow: 1,
    flexBasis: '40%',
    minHeight: MIN_TOUCH * 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    ...cardShadow,
  },
});
