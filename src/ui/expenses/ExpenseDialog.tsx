import { useState } from 'react';
import { View } from 'react-native';

import type { ExpenseRow } from '@/db/schema';
import { formatShopDate } from '@/domain/dates';
import { centavosToInput, parsePesoInput } from '@/domain/money';
import { can } from '@/domain/permissions';
import { addExpense, addExpenseCategory, listExpenseCategories, updateExpense } from '@/services/expenses';
import { useActor, useApp } from '@/state/AppProvider';
import { useAction, useData } from '@/state/hooks';

import { Button } from '../Button';
import { Choice, Dialog, Stepper } from '../controls';
import { Notice, Row } from '../layout';
import { Text } from '../Text';
import { TextField } from '../TextField';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS_BACK = 365;

/**
 * Records a new expense, or with `expense` corrects one (owner only). Managers can date an
 * expense up to a year back; employees only record today's.
 */
export function ExpenseDialog({
  expense,
  onClose,
  onSaved,
}: {
  expense?: ExpenseRow;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const actor = useActor();
  const { ctx } = useApp();
  const action = useAction();
  const listed = useData(listExpenseCategories);
  // An older expense may carry a category that is no longer listed; keep it pickable.
  const categories = expense && !listed.includes(expense.category) ? [expense.category, ...listed] : listed;
  const [name, setName] = useState(expense?.name ?? '');
  const [category, setCategory] = useState<string>(expense?.category ?? listed[0] ?? '');
  const [costText, setCostText] = useState(expense ? centavosToInput(expense.cost) : '');
  // Editing moves the expense by whole days, so it keeps its time of day.
  const [startDaysBack] = useState(() =>
    expense ? Math.max(0, Math.floor((ctx.now() - expense.incurredAt) / DAY_MS)) : 0,
  );
  const [daysBack, setDaysBack] = useState(startDaysBack);
  const cost = parsePesoInput(costText);
  const incurredAt = expense
    ? expense.incurredAt - (daysBack - startDaysBack) * DAY_MS
    : ctx.now() - daysBack * DAY_MS;
  const canBackdate = can.manageExpenses(actor.role);

  async function save() {
    const input = { name, category, cost: cost ?? 0, incurredAt };
    const result = await action.run((c) =>
      expense ? updateExpense(c, actor, expense.id, input) : addExpense(c, actor, input),
    );
    if (result.ok) {
      onSaved?.();
      onClose();
    }
  }

  return (
    <Dialog
      visible
      title={expense ? 'Edit expense' : 'Record expense'}
      onClose={onClose}
      actions={
        <>
          <Button label="Cancel" kind="secondary" onPress={onClose} />
          <Button
            label={expense ? 'Save changes' : 'Save expense'}
            busy={action.busy}
            disabled={cost === null || !name.trim()}
            onPress={() => void save()}
          />
        </>
      }
    >
      <TextField label="What for" value={name} onChangeText={setName} placeholder="For example: Meralco bill" />
      <Choice
        label="Category"
        value={category}
        onChange={setCategory}
        options={categories.map((c) => ({ value: c, label: c }))}
      />
      <TextField label="Cost" value={costText} onChangeText={setCostText} keyboardType="decimal-pad" prefix="₱" />
      {canBackdate ? (
        <Row>
          <View style={{ flex: 1 }}>
            <Text variant="label">Date</Text>
            <Text tone="muted">{daysBack === 0 && !expense ? 'Today' : formatShopDate(incurredAt)}</Text>
          </View>
          <Stepper
            label="days back"
            value={daysBack}
            min={0}
            max={Math.max(MAX_DAYS_BACK, startDaysBack)}
            onChange={setDaysBack}
          />
        </Row>
      ) : (
        <Text tone="muted">{`Recorded for today under your name, ${actor.username}.`}</Text>
      )}
      {expense?.recordedByName && <Text tone="muted">{`Recorded by ${expense.recordedByName}.`}</Text>}
      {action.error && <Notice tone="danger">{action.error}</Notice>}
    </Dialog>
  );
}

/** Adds a category that is then offered when recording an expense and as a filter. */
export function ExpenseCategoryDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (name: string) => void }) {
  const actor = useActor();
  const action = useAction();
  const [name, setName] = useState('');
  return (
    <Dialog
      visible
      title="Add category"
      onClose={onClose}
      actions={
        <>
          <Button label="Cancel" kind="secondary" onPress={onClose} />
          <Button
            label="Add category"
            busy={action.busy}
            disabled={!name.trim()}
            onPress={async () => {
              const result = await action.run((c) => addExpenseCategory(c, actor, name));
              if (result.ok) {
                onAdded(result.value);
                onClose();
              }
            }}
          />
        </>
      }
    >
      <TextField label="Name" value={name} onChangeText={setName} placeholder="For example: Water refill" />
      {action.error && <Notice tone="danger">{action.error}</Notice>}
    </Dialog>
  );
}
