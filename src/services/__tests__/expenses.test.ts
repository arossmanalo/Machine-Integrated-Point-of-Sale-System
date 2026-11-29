import { eq } from 'drizzle-orm';

import { expenses } from '@/db/schema';
import { createTestContext, testEmployee, testOwner } from '@/db/testing';
import type { Actor } from '@/db/types';

import {
  addExpense,
  addExpenseCategory,
  canRecordExpenses,
  deleteExpense,
  listExpenseCategories,
  listExpenses,
  setEmployeesRecordExpenses,
  updateExpense,
} from '../expenses';

const admin: Actor = { id: 'U0003', username: 'ben', role: 'ADMIN' };
const DAY = 24 * 60 * 60 * 1000;

function bill(incurredAt: number) {
  return { name: 'Meralco', category: 'Utilities', cost: 150000, incurredAt };
}

describe('recording expenses', () => {
  it('employees can record only after the owner allows it', () => {
    const ctx = createTestContext();
    expect(canRecordExpenses(ctx, 'EMPLOYEE')).toBe(false);
    expect(() => addExpense(ctx, testEmployee, bill(ctx.now()))).toThrow('Only the owner or an admin');

    expect(() => setEmployeesRecordExpenses(ctx, admin, true)).toThrow('Only the owner');
    expect(() => setEmployeesRecordExpenses(ctx, testEmployee, true)).toThrow('Only the owner');
    setEmployeesRecordExpenses(ctx, testOwner, true);
    expect(canRecordExpenses(ctx, 'EMPLOYEE')).toBe(true);
    addExpense(ctx, testEmployee, bill(ctx.now()));
    expect(listExpenses(ctx)).toHaveLength(1);

    setEmployeesRecordExpenses(ctx, testOwner, false);
    expect(() => addExpense(ctx, testEmployee, bill(ctx.now()))).toThrow('Only the owner or an admin');
  });

  it("saves who entered it, and dates an employee's expense today", () => {
    const ctx = createTestContext();
    setEmployeesRecordExpenses(ctx, testOwner, true);
    addExpense(ctx, testEmployee, bill(ctx.now() - 5 * DAY));
    addExpense(ctx, admin, bill(ctx.now() - 5 * DAY));
    const [employeeRow, adminRow] = [...listExpenses(ctx)].sort((a, b) => b.incurredAt - a.incurredAt);
    expect(employeeRow).toMatchObject({ recordedByName: 'ana', incurredAt: ctx.now() });
    expect(adminRow).toMatchObject({ recordedByName: 'ben', incurredAt: ctx.now() - 5 * DAY });
  });

  it('employees can never delete expenses', () => {
    const ctx = createTestContext();
    setEmployeesRecordExpenses(ctx, testOwner, true);
    const id = addExpense(ctx, testEmployee, bill(ctx.now()));
    expect(() => deleteExpense(ctx, testEmployee, id)).toThrow('Only the owner or an admin');
    deleteExpense(ctx, admin, id);
    expect(listExpenses(ctx)).toEqual([]);
  });
});

describe('expense categories', () => {
  it('adds a category after the built-in ones, once, and lets expenses use it', () => {
    const ctx = createTestContext();
    expect(() => addExpenseCategory(ctx, testEmployee, 'Water')).toThrow('Only the owner or an admin');
    expect(addExpenseCategory(ctx, admin, '  Water   refill ')).toBe('Water refill');
    expect(listExpenseCategories(ctx).slice(-2)).toEqual(['Others', 'Water refill']);
    expect(() => addExpenseCategory(ctx, testOwner, 'water REFILL')).toThrow('Water refill is already a category');
    expect(() => addExpenseCategory(ctx, testOwner, 'rent')).toThrow('Rent is already a category');
    expect(() => addExpenseCategory(ctx, testOwner, '  ')).toThrow('Enter a name');
    expect(() => addExpenseCategory(ctx, testOwner, 'x'.repeat(31))).toThrow('30 characters');

    addExpense(ctx, admin, { ...bill(ctx.now()), category: 'Water refill' });
    expect(listExpenses(ctx)[0].category).toBe('Water refill');
    expect(() => addExpense(ctx, admin, { ...bill(ctx.now()), category: 'Snacks' })).toThrow('Pick one of the categories');
  });
});

describe('editing expenses', () => {
  it('lets only the owner correct an expense, keeping who recorded it', () => {
    const ctx = createTestContext();
    const id = addExpense(ctx, admin, bill(ctx.now()));
    const fixed = { name: 'Meralco (October)', category: 'Rent', cost: 152050, incurredAt: ctx.now() - 2 * DAY };
    expect(() => updateExpense(ctx, admin, id, fixed)).toThrow('Only the owner can edit');
    expect(() => updateExpense(ctx, testEmployee, id, fixed)).toThrow('Only the owner can edit');
    updateExpense(ctx, testOwner, id, fixed);
    expect(listExpenses(ctx)[0]).toMatchObject({ ...fixed, id, recordedByName: 'ben' });

    expect(() => updateExpense(ctx, testOwner, id, { ...fixed, cost: 0 })).toThrow('above zero');
    expect(() => updateExpense(ctx, testOwner, id, { ...fixed, name: ' ' })).toThrow('what the expense was for');
    expect(() => updateExpense(ctx, testOwner, 'E9999', fixed)).toThrow('deleted');
  });

  it('keeps a category from before that is no longer listed', () => {
    const ctx = createTestContext();
    const id = addExpense(ctx, admin, bill(ctx.now()));
    ctx.db.update(expenses).set({ category: 'Old app category' }).where(eq(expenses.id, id)).run();
    updateExpense(ctx, testOwner, id, { ...bill(ctx.now()), category: 'Old app category', cost: 1000 });
    expect(listExpenses(ctx)[0]).toMatchObject({ category: 'Old app category', cost: 1000 });
  });
});
