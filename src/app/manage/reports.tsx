import { useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';

import type { ExpenseRow } from '@/db/schema';
import {
  formatShopDate,
  formatShopDayRange,
  formatShopDayShort,
  MONTH_NAMES,
  toShopDate,
  type TimeRange,
} from '@/domain/dates';
import { formatPeso } from '@/domain/money';
import { can } from '@/domain/permissions';
import {
  ALL_TIME,
  periodFigures,
  periodRange,
  REPORT_PERIODS,
  sumFigures,
  yearFigures,
  type PeriodFigures,
  type ReportData,
  type ReportPeriod,
} from '@/domain/reports';
import { deleteExpense, listExpenseCategories, listExpenses } from '@/services/expenses';
import { listAllPayments, listOrderSummaries } from '@/services/orders';
import { useActor, useApp } from '@/state/AppProvider';
import { useAction, useData } from '@/state/hooks';
import { useToast } from '@/state/toast';
import { Button } from '@/ui/Button';
import { Choice, Stepper } from '@/ui/controls';
import { DateRangeDialog, PickDatesButton, WithPickDates } from '@/ui/DateRangeDialog';
import { ExpenseCategoryDialog, ExpenseDialog } from '@/ui/expenses/ExpenseDialog';
import { EmptyState, ListRow, Notice, Panel, Row, Screen, Section, Stat } from '@/ui/layout';
import { ManageScreen } from '@/ui/ManagerGate';
import { BusyTimesView } from '@/ui/reports/BusyTimesView';
import { DailyReportView } from '@/ui/reports/DailyReportView';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { colors, space } from '@/ui/theme';

type Tab = 'daily' | 'summary' | 'year' | 'expenses';

function figuresText(title: string, f: PeriodFigures): string {
  return [
    title,
    `Orders: ${f.orders} (${f.loads} loads, ${f.audited} audited)`,
    `Money received: ${formatPeso(f.revenue)}`,
    f.revenueFromEarlierOrders > 0 ? `  of which for orders placed earlier: ${formatPeso(f.revenueFromEarlierOrders)}` : null,
    `Expenses: ${formatPeso(f.expenses)}`,
    `Net: ${formatPeso(f.net)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export default function Reports() {
  const { ctx } = useApp();
  const [tab, setTab] = useState<Tab>('daily');
  const data = useData((c): ReportData & { expenseRows: ReturnType<typeof listExpenses> } => {
    const expenseRows = listExpenses(c);
    return {
      orders: listOrderSummaries(c).map((s) => ({
        id: s.order.id,
        placedAt: s.order.placedAt,
        loadCount: s.order.loadCount,
        status: s.order.status,
        voided: s.order.voidedAt !== null,
      })),
      payments: listAllPayments(c),
      expenses: expenseRows,
      expenseRows,
    };
  });

  return (
    <ManageScreen title="Reports" allowed={can.viewReports}>
      <Screen>
        <Choice
          value={tab}
          onChange={setTab}
          options={[
            { value: 'daily', label: 'Daily report' },
            { value: 'summary', label: 'Summary' },
            { value: 'year', label: 'By month' },
            { value: 'expenses', label: 'Expenses' },
          ]}
        />
        <Text variant="caption" tone="muted">
          Money is counted on the day it was paid. Orders and loads are counted on the day they were placed. Voided
          orders are left out.
        </Text>
        {tab === 'daily' && <DailyReportView now={ctx.now()} />}
        {tab === 'summary' && <Summary data={data} now={ctx.now()} />}
        {tab === 'year' && <YearTable data={data} now={ctx.now()} />}
        {tab === 'expenses' && <Expenses rows={data.expenseRows} />}
      </Screen>
    </ManageScreen>
  );
}

function Summary({ data, now }: { data: ReportData; now: number }) {
  const [period, setPeriod] = useState<ReportPeriod | 'picked'>('Today');
  const [pickedDays, setPickedDays] = useState<TimeRange | null>(null);
  const [picking, setPicking] = useState(false);
  const range = period !== 'picked' ? periodRange(period, now) : (pickedDays ?? periodRange('Today', now));
  const f = periodFigures(data, range);
  const allTime = periodFigures(data, ALL_TIME);
  const label =
    period === 'picked'
      ? formatShopDayRange(range)
      : `${period} (${formatShopDayShort(range.start)}${period === 'Today' ? '' : ` to ${formatShopDayShort(range.end - 1)}`})`;

  return (
    <>
      <WithPickDates
        button={<PickDatesButton picked={period === 'picked' ? pickedDays : null} onPress={() => setPicking(true)} />}
      >
        <Choice value={period} onChange={setPeriod} options={REPORT_PERIODS.map((p) => ({ value: p, label: p }))} />
      </WithPickDates>
      {picking && (
        <DateRangeDialog
          title="Summary for"
          applyLabel="Show summary"
          initial={period === 'picked' ? pickedDays : null}
          now={now}
          onApply={(days) => {
            setPickedDays(days);
            setPeriod('picked');
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
      <Section title={label}>
        <Row wrap>
          <Stat icon="receipt-text-outline" label="Orders" value={String(f.orders)} note={`${f.loads} loads · ${f.audited} audited`} />
          <Stat
            icon="cash-multiple"
            label="Money received"
            value={formatPeso(f.revenue)}
            tone="success"
            note={f.revenueFromEarlierOrders > 0 ? `${formatPeso(f.revenueFromEarlierOrders)} paid for orders placed earlier` : undefined}
          />
          <Stat icon="cash-minus" label="Expenses" value={formatPeso(f.expenses)} tone="danger" />
          <Stat icon="scale-balance" label="Net" value={formatPeso(f.net)} tone={f.net >= 0 ? 'success' : 'danger'} />
        </Row>
      </Section>
      <BusyTimesView data={data.orders} range={range} />
      <Section title="All time">
        <Row wrap>
          <Stat icon="cash-multiple" label="Money received" value={formatPeso(allTime.revenue)} />
          <Stat icon="cash-minus" label="Expenses" value={formatPeso(allTime.expenses)} />
          <Stat icon="scale-balance" label="Net" value={formatPeso(allTime.net)} tone={allTime.net >= 0 ? 'success' : 'danger'} />
        </Row>
      </Section>
      <Button
        label="Share this summary"
        kind="secondary"
        icon="share-variant-outline"
        onPress={() =>
          void Share.share({
            title: 'Laundry report',
            message: `${figuresText(`AR Laundry, ${label}`, f)}\n\n${figuresText('All time', allTime)}`,
          })
        }
      />
    </>
  );
}

function YearTable({ data, now }: { data: ReportData; now: number }) {
  const [year, setYear] = useState(toShopDate(now).year);
  const months = yearFigures(data, year);
  const total = sumFigures(months);
  const columns = ['Month', 'Orders', 'Loads', 'Received', 'Expenses', 'Net'];
  const rows = [
    ...months.map((m, i) => [MONTH_NAMES[i], m.orders, m.loads, formatPeso(m.revenue), formatPeso(m.expenses), formatPeso(m.net)]),
    ['Year', total.orders, total.loads, formatPeso(total.revenue), formatPeso(total.expenses), formatPeso(total.net)],
  ];
  return (
    <>
      <Row>
        <Text variant="heading" style={{ flex: 1 }}>
          {String(year)}
        </Text>
        <Stepper label="year" value={year} min={2020} max={toShopDate(now).year} onChange={setYear} />
      </Row>
      <Panel>
        <ScrollView horizontal contentContainerStyle={styles.tableScroll}>
          <View style={styles.table}>
            {[columns, ...rows].map((row, r) => (
              <View key={r} style={[styles.tableRow, r === 0 && styles.tableHead, r === rows.length && styles.tableTotal]}>
                {row.map((cell, c) => (
                  <Text
                    key={c}
                    variant={r === 0 || r === rows.length ? 'label' : 'body'}
                    numeric
                    style={[styles.cell, c === 0 ? styles.firstCell : styles.numberCell]}
                  >
                    {String(cell)}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </Panel>
    </>
  );
}

function Expenses({ rows }: { rows: ReturnType<typeof listExpenses> }) {
  const actor = useActor();
  const [adding, setAdding] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [editing, setEditing] = useState<ExpenseRow | null>(null);
  const [query, setQuery] = useState('');
  // '' shows every category.
  const [categoryFilter, setCategoryFilter] = useState('');
  const categories = useData(listExpenseCategories);
  const action = useAction();
  const toast = useToast();
  const canEdit = can.editExpenses(actor.role);
  const q = query.trim().toLowerCase();
  const filtered = rows.filter(
    (e) =>
      (categoryFilter === '' || e.category === categoryFilter) &&
      (!q || e.name.toLowerCase().includes(q) || e.category.toLowerCase().includes(q)),
  );
  return (
    <Section
      boxed
      title="Expenses"
      action={
        <Row wrap>
          <Button label="Add category" kind="secondary" icon="tag-plus-outline" onPress={() => setAddingCategory(true)} />
          <Button label="Record expense" icon="plus" onPress={() => setAdding(true)} />
        </Row>
      }
    >
      <TextField label="Search" value={query} onChangeText={setQuery} placeholder="Name or category" />
      <Choice
        label="Category"
        value={categoryFilter}
        onChange={setCategoryFilter}
        options={[{ value: '', label: 'All' }, ...categories.map((c) => ({ value: c, label: c }))]}
      />
      <Panel inset>
        {filtered.length === 0 ? (
          <EmptyState
            icon="cash-minus"
            title="No expenses"
            body={
              rows.length === 0
                ? "Record rent, utilities and supplies to see the shop's net."
                : 'None match the search or category. Clear the search or pick All.'
            }
          />
        ) : (
          filtered.map((expense, index) => (
            <ListRow
              key={expense.id}
              title={expense.name}
              subtitle={`${expense.category} · ${formatShopDate(expense.incurredAt)}${
                expense.recordedByName ? ` · by ${expense.recordedByName}` : ''
              }`}
              right={
                <Row>
                  <Text variant="bodyStrong" tone="danger" numeric>
                    {formatPeso(expense.cost)}
                  </Text>
                  {canEdit && <Button label="Edit" kind="quiet" onPress={() => setEditing(expense)} />}
                  <Button
                    label="Delete"
                    kind="quiet"
                    onPress={() => void action.run((c) => deleteExpense(c, actor, expense.id))}
                  />
                </Row>
              }
              last={index === filtered.length - 1}
            />
          ))
        )}
      </Panel>
      {action.error && <Notice tone="danger">{action.error}</Notice>}
      {adding && <ExpenseDialog onClose={() => setAdding(false)} />}
      {editing && (
        <ExpenseDialog expense={editing} onClose={() => setEditing(null)} onSaved={() => toast('Expense updated', 'success')} />
      )}
      {addingCategory && (
        <ExpenseCategoryDialog
          onClose={() => setAddingCategory(false)}
          onAdded={(name) => toast(`${name} added to the categories`, 'success')}
        />
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  tableScroll: { flexGrow: 1 },
  table: { flexGrow: 1 },
  tableRow: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  tableHead: { backgroundColor: colors.surfaceSunken },
  tableTotal: { backgroundColor: colors.accentSoft },
  cell: { paddingVertical: space.sm, paddingHorizontal: space.md },
  firstCell: { width: 130 },
  numberCell: { flex: 1, minWidth: 130, textAlign: 'right' },
});
