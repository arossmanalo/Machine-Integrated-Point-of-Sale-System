import { desc, eq } from 'drizzle-orm';

import { can, type Role } from '@/domain/permissions';
import { expenses, type ExpenseRow } from '@/db/schema';
import { UserFacingError, type Actor, type ServiceContext } from '@/db/types';

import { takeNextId } from './sequences';
import { getSetting, setSetting } from './settings';

export const EXPENSE_CATEGORIES = [
  'Utilities',
  'Supplies',
  'Rent',
  'Maintenance',
  'Marketing',
  'Others',
] as const;

export interface ExpenseInput {
  name: string;
  category: string;
  cost: number;
  incurredAt: number;
}

export function listExpenses(ctx: ServiceContext): ExpenseRow[] {
  return ctx.db.select().from(expenses).orderBy(desc(expenses.incurredAt)).all();
}

/** Managers always; employees only while the owner allows it in Shop settings. */
export function canRecordExpenses(ctx: ServiceContext, role: Role): boolean {
  return can.manageExpenses(role) || (role === 'EMPLOYEE' && getSetting(ctx.db, 'employeesRecordExpenses'));
}

/** Owner only: lets employees enter expenses, without seeing or changing the expense list. */
export function setEmployeesRecordExpenses(ctx: ServiceContext, actor: Actor, allowed: boolean): void {
  if (!can.changeOwnerSettings(actor.role)) throw new UserFacingError('Only the owner can change this.');
  setSetting(ctx.db, 'employeesRecordExpenses', allowed);
}

const MAX_CATEGORY_LENGTH = 30;

/** The built-in categories, then the ones the shop added, in the order they were added. */
export function listExpenseCategories(ctx: ServiceContext): string[] {
  return [...EXPENSE_CATEGORIES, ...getSetting(ctx.db, 'expenseCategories')];
}

/** Owner or admin: a new category, offered when recording an expense and as a filter. */
export function addExpenseCategory(ctx: ServiceContext, actor: Actor, name: string): string {
  if (!can.manageExpenses(actor.role)) {
    throw new UserFacingError('Only the owner or an admin can add expense categories.');
  }
  const category = name.trim().replace(/\s+/g, ' ');
  if (!category) throw new UserFacingError('Enter a name for the category.');
  if (category.length > MAX_CATEGORY_LENGTH) {
    throw new UserFacingError(`Keep the category name to ${MAX_CATEGORY_LENGTH} characters.`);
  }
  const existing = listExpenseCategories(ctx).find((c) => c.toLowerCase() === category.toLowerCase());
  if (existing) throw new UserFacingError(`${existing} is already a category.`);
  setSetting(ctx.db, 'expenseCategories', [...getSetting(ctx.db, 'expenseCategories'), category]);
  return category;
}

/** The checked name and category; `keepCategory` is one an older expense already has. */
function checkedInput(ctx: ServiceContext, input: ExpenseInput, keepCategory: string | null) {
  const name = input.name.trim();
  if (!name) throw new UserFacingError('Enter what the expense was for.');
  if (!Number.isInteger(input.cost) || input.cost <= 0) {
    throw new UserFacingError('Enter a cost above zero.');
  }
  if (input.category !== keepCategory && !listExpenseCategories(ctx).includes(input.category)) {
    throw new UserFacingError('Pick one of the categories.');
  }
  return { name, category: input.category, cost: input.cost };
}

/**
 * Records an expense under the name of whoever entered it. Employees can only enter today's
 * expenses: the date is set to now, so they cannot place one in an earlier day's report.
 */
export function addExpense(ctx: ServiceContext, actor: Actor, input: ExpenseInput): string {
  if (!canRecordExpenses(ctx, actor.role)) {
    throw new UserFacingError('Only the owner or an admin can record expenses.');
  }
  const checked = checkedInput(ctx, input, null);
  const incurredAt = can.manageExpenses(actor.role) ? input.incurredAt : ctx.now();
  return ctx.db.transaction((tx) => {
    const id = takeNextId(tx, 'expense');
    tx.insert(expenses).values({ id, ...checked, incurredAt, recordedByName: actor.username }).run();
    return id;
  });
}

/** Owner only: corrects an expense that was entered wrong. Who recorded it stays the same. */
export function updateExpense(ctx: ServiceContext, actor: Actor, id: string, input: ExpenseInput): void {
  if (!can.editExpenses(actor.role)) throw new UserFacingError('Only the owner can edit expenses.');
  const current = ctx.db.select().from(expenses).where(eq(expenses.id, id)).get();
  if (!current) throw new UserFacingError('That expense was deleted.');
  const checked = checkedInput(ctx, input, current.category);
  ctx.db.update(expenses).set({ ...checked, incurredAt: input.incurredAt }).where(eq(expenses.id, id)).run();
}

export function deleteExpense(ctx: ServiceContext, actor: Actor, id: string): void {
  if (!can.manageExpenses(actor.role)) throw new UserFacingError('Only the owner or an admin can delete expenses.');
  ctx.db.delete(expenses).where(eq(expenses.id, id)).run();
}
