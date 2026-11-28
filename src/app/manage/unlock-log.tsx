import { router } from 'expo-router';
import { useState } from 'react';

import type { MachineUnlockRow } from '@/db/schema';
import { formatShopDateTime, formatShopTime } from '@/domain/dates';
import { formatRunLength, loggedRunTime, type LoggedRunTime } from '@/domain/machinePolicy';
import { can } from '@/domain/permissions';
import { ALL_TIME, periodRange, type ReportPeriod } from '@/domain/reports';
import { listMachineLog, listMachines, markMachineAlertChecked } from '@/services/machines';
import { listOrderSummaries } from '@/services/orders';
import { useActor, useApp } from '@/state/AppProvider';
import { useAction, useData, useNow } from '@/state/hooks';
import { Button } from '@/ui/Button';
import { Badge, Choice } from '@/ui/controls';
import { EmptyState, ListRow, Notice, Panel, Row, Screen, Section } from '@/ui/layout';
import { StartResultBadge } from '@/ui/machines/StartResultBadge';
import { ManageScreen } from '@/ui/ManagerGate';
import { Text } from '@/ui/Text';

type Show = 'all' | 'flagged' | 'overrides';

interface Flags {
  unpaid: boolean;
  voided: boolean;
}

/** Things the owner should look at: runs without an order, overrides, wrong PINs, failed starts and money questions. */
function needsReview(row: MachineUnlockRow, flags: Flags | undefined): boolean {
  if (row.kind === 'NO_ORDER' || row.kind === 'OVERRIDE' || row.kind === 'OVERRIDE_DENIED') return true;
  if (row.result !== 'ACKED') return true;
  return flags !== undefined && (flags.unpaid || flags.voided);
}

const KIND_LABELS: Record<MachineUnlockRow['kind'], string> = {
  ORDER: 'Order',
  OVERRIDE: 'Override',
  OVERRIDE_DENIED: 'Override refused',
  TEST: 'Test start',
  TOP_UP: 'Dryer top-up',
  NO_ORDER: 'Ran without an order',
};

/** How long the machine ran, by its running signal (real-time sync); nothing when not measured. */
function runTimeText(time: LoggedRunTime | null, row: MachineUnlockRow): string | null {
  if (time === null || row.runStartedAt === null) return null;
  const from = formatShopTime(row.runStartedAt);
  if (time.state === 'running') return `Running for ${formatRunLength(time.ms)}, since ${from}`;
  if (time.state === 'ran') return `Ran ${formatRunLength(time.ms)}, ${from} to ${formatShopTime(row.runEndedAt ?? row.runStartedAt)}`;
  return `Started running ${from}; its end was not seen`;
}

export default function MachineLog() {
  const { ctx } = useApp();
  const actor = useActor();
  const action = useAction();
  const now = useNow(15000);
  const [period, setPeriod] = useState<ReportPeriod | 'All'>('Today');
  const [show, setShow] = useState<Show>('all');
  const range = period === 'All' ? ALL_TIME : periodRange(period, ctx.now());
  const data = useData(
    (c) => {
      const flags = new Map<string, Flags>();
      for (const s of listOrderSummaries(c)) {
        flags.set(s.order.id, { unpaid: s.balance > 0, voided: s.order.voidedAt !== null });
      }
      return { rows: listMachineLog(c, range), flags, machines: new Map(listMachines(c).map((m) => [m.id, m])) };
    },
    [range.start, range.end],
  );

  const rows = data.rows.filter((row) => {
    if (show === 'overrides') return row.kind === 'OVERRIDE' || row.kind === 'OVERRIDE_DENIED';
    if (show === 'flagged') return needsReview(row, row.orderId ? data.flags.get(row.orderId) : undefined);
    return true;
  });

  return (
    <ManageScreen title="Machine log" allowed={can.viewUnlockLog}>
      <Screen>
        <Choice
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'Today', label: 'Today' },
            { value: 'Last 7 days', label: 'Last 7 days' },
            { value: 'This month', label: 'This month' },
            { value: 'All', label: 'All' },
          ]}
        />
        <Choice
          value={show}
          onChange={setShow}
          options={[
            { value: 'all', label: 'Everything' },
            { value: 'flagged', label: 'Needs a look' },
            { value: 'overrides', label: 'Overrides only' },
          ]}
        />
        {action.error && <Notice tone="danger">{action.error}</Notice>}
        <Section title={`${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}`}>
          <Panel>
            {rows.length === 0 ? (
              <EmptyState
                icon="history"
                title="Nothing here"
                body="Machine starts, runs without an order, overrides and wrong PINs for this period appear here."
              />
            ) : (
              rows.map((row, index) => {
                const flags = row.orderId ? data.flags.get(row.orderId) : undefined;
                const noOrder = row.kind === 'NO_ORDER';
                const machine = row.machineId === null ? undefined : data.machines.get(row.machineId);
                const runTime = runTimeText(loggedRunTime(row, machine, now), row);
                return (
                  <ListRow
                    key={row.id}
                    tone={noOrder ? 'danger' : undefined}
                    title={`${row.machineName} · ${KIND_LABELS[row.kind]}`}
                    subtitle={`${formatShopDateTime(row.at)} · ${row.employeeName}${row.orderId ? ` · ${row.orderId}` : ''}${
                      row.cycle ? ` · ${row.cycle} cycle` : ''
                    }`}
                    meta={
                      <Row wrap>
                        {noOrder && (
                          <Text variant="caption" tone="danger">
                            The machine ran but the app sent it no coins: no order, override or test started it.
                          </Text>
                        )}
                        {runTime && (
                          <Text variant="caption" tone={noOrder ? 'danger' : 'muted'}>
                            {runTime}
                          </Text>
                        )}
                        {noOrder && row.checkedAt !== null && (
                          <Text variant="caption" tone="muted">
                            {`Checked by ${row.checkedByName ?? 'the owner'}, ${formatShopDateTime(row.checkedAt)}`}
                          </Text>
                        )}
                        {row.overrideReason && (
                          <Text variant="caption" tone="muted">
                            {`Reason: ${row.overrideReason}${row.overrideNote ? ` (${row.overrideNote})` : ''}`}
                          </Text>
                        )}
                        {!row.overrideReason && row.overrideNote && (
                          <Text variant="caption" tone="muted">
                            {row.overrideNote}
                          </Text>
                        )}
                        {flags?.unpaid && !flags.voided && <Badge label="Order unpaid" tone="warning" />}
                        {flags?.voided && <Badge label="Order voided" tone="danger" />}
                      </Row>
                    }
                    right={noOrder ? <Badge label="No order" tone="danger" /> : <StartResultBadge result={row.result} />}
                    trailing={
                      noOrder && row.checkedAt === null ? (
                        <Button
                          label="Mark as checked"
                          kind="secondary"
                          onPress={() => void action.run((c) => markMachineAlertChecked(c, actor, row.id))}
                          busy={action.busy}
                        />
                      ) : undefined
                    }
                    onPress={row.orderId ? () => router.push(`/orders/${row.orderId}`) : undefined}
                    last={index === rows.length - 1}
                  />
                );
              })
            )}
          </Panel>
        </Section>
      </Screen>
    </ManageScreen>
  );
}
