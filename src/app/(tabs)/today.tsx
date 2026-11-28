import { router } from 'expo-router';
import { useState } from 'react';

import { formatShopDateTime, formatShopTime, inRange, shopDayRange } from '@/domain/dates';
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
import { Button } from '@/ui/Button';
import { Badge, Dialog } from '@/ui/controls';
import { ExpenseDialog } from '@/ui/expenses/ExpenseDialog';
import { EmptyState, ListRow, Notice, Panel, Row, Screen, Section, Stat } from '@/ui/layout';
import { BalanceBadge, StatusBadge } from '@/ui/StatusBadge';
import { Text } from '@/ui/Text';

export default function Today() {
  const actor = useActor();
  const { ctx, controllerState } = useApp();
  const [lowStockDismissed, setLowStockDismissed] = useState(false);
  const [recordingExpense, setRecordingExpense] = useState(false);
  const toast = useToast();
  const action = useAction();
  const now = useNow(15000);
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
      machines: new Map(listMachines(c).map((m) => [m.id, m])),
    };
  });

  const today = shopDayRange(ctx.now());
  const todays = data.summaries.filter((s) => s.order.voidedAt === null && inRange(s.order.placedAt, today));
  const open = data.summaries.filter((s) => s.order.voidedAt === null && !isClosedStatus(s.order.status));
  const figures = periodFigures(
    {
      orders: data.summaries.map((s) => ({
        id: s.order.id,
        placedAt: s.order.placedAt,
        loadCount: s.order.loadCount,
        status: s.order.status,
        voided: s.order.voidedAt !== null,
      })),
      payments: data.payments,
      expenses: data.expenses,
    },
    today,
  );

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
              const machine = alert.machineId === null ? undefined : data.machines.get(alert.machineId);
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

      <Row wrap style={{ alignItems: 'flex-start' }}>
        <Stat label="Orders today" value={String(todays.length)} />
        <Stat label="Loads today" value={String(figures.loads)} />
        <Stat label="Open jobs" value={String(open.length)} note="All days, not yet completed" />
        {can.seeRevenue(actor.role) && (
          <Stat
            label="Received today"
            value={formatPeso(figures.revenue)}
            tone="success"
            note={
              figures.revenueFromEarlierOrders > 0
                ? `Includes ${formatPeso(figures.revenueFromEarlierOrders)} for orders placed earlier`
                : undefined
            }
          />
        )}
      </Row>

      <Section
        title="Today's orders"
        action={<Button label="All orders" kind="quiet" onPress={() => router.push('/orders')} />}
      >
        <Panel>
          {todays.length === 0 ? (
            <EmptyState
              icon="receipt-text-outline"
              title="No orders yet today"
              body="Orders taken today show up here. Start one with New order at the top."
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

      {data.employeeExpenses && (
        <Section title="Expenses" description="Paid for something from the drawer today? Record it here.">
          <Row>
            <Button label="Record expense" kind="secondary" icon="cash-minus" onPress={() => setRecordingExpense(true)} />
          </Row>
        </Section>
      )}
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
