import { and, asc, eq, inArray, ne, type SQL } from 'drizzle-orm';
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core';

import { CloudError, type CloudClient, type CloudRow, type CloudSession } from '@/cloud/CloudClient';
import { can } from '@/domain/permissions';
import {
  cloudOutbox,
  customers,
  dryerTopUps,
  expenses,
  inventoryItems,
  machineCycles,
  machines,
  machineUnlocks,
  orderItems,
  orders,
  payments,
  settings,
  users,
} from '@/db/schema';
import { UserFacingError, type Actor, type Db, type ServiceContext } from '@/db/types';

import { getSetting, setSetting, type SettingKey } from './settings';

/*
 * Cloud upload (2026-12-01): the counter tablet copies its data one way to Supabase, where the
 * owner's monitoring app reads it. Triggers (migration 0018) mark every changed row in
 * `cloud_outbox`; an upload sends those rows as they are now, or deletes them in the cloud when
 * they are gone. Only the columns listed here leave the tablet: no password or PIN hashes, no
 * receipt or override tokens, no machine controller key.
 */

/** Shop settings the cloud gets. Every other setting stays on the tablet (see the test). */
export const CLOUD_SETTINGS: readonly SettingKey[] = [
  'pricePerLoad',
  'dryOnlyPricePerLoad',
  'customStatuses',
  'hiddenStatuses',
  'receiptHeader',
  'receiptFooter',
  'simulateMachines',
  'requireReceiptScan',
  'employeesRecordExpenses',
  'loyaltyPromo',
  'expenseCategories',
  'multiCycle',
  'realTimeSync',
  'shopTopUps',
];

/** Settings kept off the cloud: secrets, this tablet's own devices, and the sign-ins. */
export const LOCAL_ONLY_SETTINGS: readonly SettingKey[] = [
  'ownerPinHash',
  'pinLock',
  'sessionUserId',
  'lockControllerAddress',
  'lockControllerKey',
  'printerAddress',
  'printerName',
  'gcashQrFile',
  'cloudAccount',
  'cloudLastUploadAt',
];

interface CloudTable {
  /** Same name locally and in the cloud. */
  name: string;
  table: SQLiteTable;
  key: SQLiteColumn;
  numericKey: boolean;
  columns: readonly SQLiteColumn[];
  /** Rows that exist but never go to the cloud (for example the built-in developer). */
  only?: SQL;
}

const cloudTable = (definition: CloudTable) => definition;

/** In upload order: a row's parents before the row. */
export const CLOUD_TABLES: readonly CloudTable[] = [
  cloudTable({
    name: 'users',
    table: users,
    key: users.id,
    numericKey: false,
    columns: [users.id, users.username, users.role, users.active, users.createdAt],
    only: ne(users.role, 'DEVELOPER'),
  }),
  cloudTable({
    name: 'customers',
    table: customers,
    key: customers.id,
    numericKey: false,
    columns: [
      customers.id,
      customers.name,
      customers.phone,
      customers.address,
      customers.notes,
      customers.loyaltyLoads,
      customers.createdAt,
      customers.archivedAt,
    ],
  }),
  cloudTable({
    name: 'inventory_items',
    table: inventoryItems,
    key: inventoryItems.id,
    numericKey: false,
    columns: [
      inventoryItems.id,
      inventoryItems.name,
      inventoryItems.currentStock,
      inventoryItems.lowStockThreshold,
      inventoryItems.unit,
      inventoryItems.autoConsume,
      inventoryItems.isAddOn,
      inventoryItems.addOnPrice,
      inventoryItems.archivedAt,
    ],
  }),
  cloudTable({
    name: 'orders',
    table: orders,
    key: orders.id,
    numericKey: false,
    columns: [
      orders.id,
      orders.customerId,
      orders.service,
      orders.placedAt,
      orders.weightKg,
      orders.loadCount,
      orders.promoApplied,
      orders.pricePerLoad,
      orders.total,
      orders.status,
      orders.initialPaymentMethod,
      orders.createdByUserId,
      orders.createdByName,
      orders.voidedAt,
      orders.voidedByName,
      orders.voidReason,
      orders.legacyNote,
      orders.prepaidTopUpMinutes,
      orders.prepaidTopUpLoads,
    ],
  }),
  cloudTable({
    name: 'order_items',
    table: orderItems,
    key: orderItems.id,
    numericKey: true,
    columns: [
      orderItems.id,
      orderItems.orderId,
      orderItems.inventoryItemId,
      orderItems.name,
      orderItems.quantity,
      orderItems.unitPrice,
    ],
  }),
  cloudTable({
    name: 'payments',
    table: payments,
    key: payments.id,
    numericKey: true,
    columns: [
      payments.id,
      payments.orderId,
      payments.amount,
      payments.channel,
      payments.gcashReference,
      payments.cashReceived,
      payments.receivedAt,
      payments.receivedByName,
    ],
  }),
  cloudTable({
    name: 'expenses',
    table: expenses,
    key: expenses.id,
    numericKey: false,
    columns: [expenses.id, expenses.name, expenses.category, expenses.cost, expenses.incurredAt, expenses.recordedByName],
  }),
  cloudTable({
    name: 'settings',
    table: settings,
    key: settings.key,
    numericKey: false,
    columns: [settings.key, settings.value],
    only: inArray(settings.key, [...CLOUD_SETTINGS]),
  }),
  cloudTable({
    name: 'machines',
    table: machines,
    key: machines.id,
    numericKey: true,
    columns: [
      machines.id,
      machines.name,
      machines.type,
      machines.hardwareChannel,
      machines.enabled,
      machines.sortOrder,
      machines.pulseCount,
      machines.pulseOnMs,
      machines.pulseOffMs,
      machines.assignedOrderId,
      machines.assignedAt,
      machines.assignedByName,
      machines.runMinutes,
      machines.assignedCycleId,
      machines.runOrderId,
      machines.runEndsAt,
      machines.signalSince,
      machines.awaitingStartAt,
      machines.runLogId,
    ],
  }),
  cloudTable({
    name: 'machine_cycles',
    table: machineCycles,
    key: machineCycles.id,
    numericKey: true,
    columns: [
      machineCycles.id,
      machineCycles.machineId,
      machineCycles.name,
      machineCycles.pulses,
      machineCycles.minutes,
      machineCycles.enabled,
      machineCycles.sortOrder,
    ],
  }),
  cloudTable({
    name: 'dryer_top_ups',
    table: dryerTopUps,
    key: dryerTopUps.id,
    numericKey: true,
    columns: [
      dryerTopUps.id,
      dryerTopUps.machineId,
      dryerTopUps.name,
      dryerTopUps.minutes,
      dryerTopUps.pulses,
      dryerTopUps.price,
      dryerTopUps.enabled,
      dryerTopUps.sortOrder,
    ],
  }),
  cloudTable({
    name: 'machine_unlocks',
    table: machineUnlocks,
    key: machineUnlocks.id,
    numericKey: true,
    columns: [
      machineUnlocks.id,
      machineUnlocks.at,
      machineUnlocks.machineId,
      machineUnlocks.machineName,
      machineUnlocks.machineType,
      machineUnlocks.hardwareChannel,
      machineUnlocks.orderId,
      machineUnlocks.employeeUserId,
      machineUnlocks.employeeName,
      machineUnlocks.kind,
      machineUnlocks.overrideReason,
      machineUnlocks.overrideNote,
      machineUnlocks.result,
      machineUnlocks.resolvedAt,
      machineUnlocks.charge,
      machineUnlocks.cycle,
      machineUnlocks.runStartedAt,
      machineUnlocks.runEndedAt,
      machineUnlocks.checkedAt,
      machineUnlocks.checkedByName,
    ],
  }),
];

/** Rows per request, so a first upload of a year of orders is several small requests. */
const CHUNK = 500;

const settingsKeptLocal = new Set<string>(LOCAL_ONLY_SETTINGS);

/** Outbox entries for a setting that never leaves the tablet; they are cleared without a request. */
function isLocalOnly(entry: { tableName: string; rowKey: string }): boolean {
  return entry.tableName === 'settings' && settingsKeptLocal.has(entry.rowKey);
}

export interface CloudStatus {
  /** False when this app version was built without the cloud address and key. */
  available: boolean;
  email: string | null;
  /** Changed rows not uploaded yet. */
  pending: number;
  lastUploadAt: number | null;
}

export function getCloudStatus(db: Db, available: boolean): CloudStatus {
  const account = getSetting(db, 'cloudAccount');
  const pending = db
    .select({ tableName: cloudOutbox.tableName, rowKey: cloudOutbox.rowKey })
    .from(cloudOutbox)
    .all()
    .filter((entry) => !isLocalOnly(entry)).length;
  return { available, email: account?.email ?? null, pending, lastUploadAt: getSetting(db, 'cloudLastUploadAt') };
}

function requireCloudRights(actor: Actor): void {
  if (!can.manageCloud(actor.role)) throw new UserFacingError('Only the owner can set up the cloud upload.');
}

/**
 * Holds the short-lived access token between uploads, in memory only; the refresh token that
 * renews it is saved in the `cloudAccount` setting.
 */
export interface CloudSessionCache {
  session: CloudSession | null;
}

/** Signs this tablet in; from then on it uploads by itself. */
export async function signInToCloud(
  ctx: ServiceContext,
  actor: Actor,
  client: CloudClient,
  cache: CloudSessionCache,
  email: string,
  password: string,
): Promise<void> {
  requireCloudRights(actor);
  const trimmed = email.trim();
  if (trimmed === '' || password === '') throw new UserFacingError('Enter the cloud account email and password.');
  try {
    cache.session = await client.signIn(trimmed, password, ctx.now());
  } catch (error: unknown) {
    if (error instanceof CloudError) throw new UserFacingError(error.message);
    throw error;
  }
  setSetting(ctx.db, 'cloudAccount', { email: trimmed, refreshToken: cache.session.refreshToken });
}

/** Stops uploading. Changes keep being noted, so signing in again uploads what was missed. */
export function signOutOfCloud(ctx: ServiceContext, actor: Actor, cache: CloudSessionCache): void {
  requireCloudRights(actor);
  cache.session = null;
  setSetting(ctx.db, 'cloudAccount', null);
}

/** Renew the access token a minute before it runs out. */
const RENEW_MARGIN_MS = 60_000;

async function accessToken(ctx: ServiceContext, client: CloudClient, cache: CloudSessionCache): Promise<string> {
  if (cache.session && cache.session.expiresAt - RENEW_MARGIN_MS > ctx.now()) return cache.session.accessToken;
  const account = getSetting(ctx.db, 'cloudAccount');
  if (!account) throw new UserFacingError('This tablet is not signed in to the cloud.');
  try {
    cache.session = await client.refresh(account.refreshToken, ctx.now());
  } catch (error: unknown) {
    if (error instanceof CloudError && error.kind === 'auth') {
      // The saved sign-in is dead; stop trying until the owner signs in again.
      cache.session = null;
      setSetting(ctx.db, 'cloudAccount', null);
    }
    throw error;
  }
  // Each renewal hands out a new refresh token and retires the old one.
  setSetting(ctx.db, 'cloudAccount', { email: account.email, refreshToken: cache.session.refreshToken });
  return cache.session.accessToken;
}

function toCloudRow(row: Record<string, unknown>): CloudRow {
  const out: CloudRow = {};
  for (const [column, value] of Object.entries(row)) {
    if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      out[column] = value;
    } else {
      throw new Error(`Column ${column} has a value the cloud upload cannot send.`);
    }
  }
  return out;
}

export interface UploadResult {
  sent: number;
  deleted: number;
}

/**
 * Sends every marked row to the cloud, table by table, and clears each mark once its request
 * succeeded and the row did not change in the meantime. If a request fails, what was sent stays
 * sent and the rest is tried on the next upload. Does nothing when the tablet is not signed in.
 */
export async function uploadToCloud(
  ctx: ServiceContext,
  client: CloudClient,
  cache: CloudSessionCache,
): Promise<UploadResult> {
  const result: UploadResult = { sent: 0, deleted: 0 };
  if (!getSetting(ctx.db, 'cloudAccount')) return result;
  try {
    for (const definition of CLOUD_TABLES) {
      const entries = ctx.db
        .select()
        .from(cloudOutbox)
        .where(eq(cloudOutbox.tableName, definition.name))
        .orderBy(asc(cloudOutbox.version))
        .all();
      for (let start = 0; start < entries.length; start += CHUNK) {
        const chunk = entries.slice(start, start + CHUNK);
        const sent = await uploadChunk(ctx, client, cache, definition, chunk);
        result.sent += sent.sent;
        result.deleted += sent.deleted;
      }
    }
  } catch (error: unknown) {
    if (error instanceof CloudError) {
      // A refused token is not tried again: the next upload renews it from the saved sign-in.
      if (error.kind === 'auth') cache.session = null;
      throw new UserFacingError(error.message);
    }
    throw error;
  }
  // Changes made while this upload ran are still marked; the next upload sends them.
  setSetting(ctx.db, 'cloudLastUploadAt', ctx.now());
  return result;
}

type OutboxEntry = typeof cloudOutbox.$inferSelect;

async function uploadChunk(
  ctx: ServiceContext,
  client: CloudClient,
  cache: CloudSessionCache,
  definition: CloudTable,
  chunk: readonly OutboxEntry[],
): Promise<UploadResult> {
  const keyOf = (rowKey: string): string | number => (definition.numericKey ? Number(rowKey) : rowKey);
  const keys = chunk.filter((entry) => !isLocalOnly(entry)).map((entry) => keyOf(entry.rowKey));
  const existing = new Set(
    keys.length === 0
      ? []
      : ctx.db
          .select({ key: definition.key })
          .from(definition.table)
          .where(inArray(definition.key, keys))
          .all()
          .map((row) => String(row.key)),
  );
  const fields = Object.fromEntries(definition.columns.map((column) => [column.name, column]));
  const rows =
    keys.length === 0
      ? []
      : ctx.db
          .select(fields)
          .from(definition.table)
          .where(definition.only ? and(inArray(definition.key, keys), definition.only) : inArray(definition.key, keys))
          .all()
          .map(toCloudRow);
  const gone = keys.filter((key) => !existing.has(String(key)));

  if (rows.length > 0 || gone.length > 0) {
    const token = await accessToken(ctx, client, cache);
    await client.upsert(token, definition.name, definition.key.name, rows);
    await client.remove(token, definition.name, definition.key.name, gone);
  }

  ctx.db.transaction((tx) => {
    for (const entry of chunk) {
      tx.delete(cloudOutbox)
        .where(
          and(
            eq(cloudOutbox.tableName, entry.tableName),
            eq(cloudOutbox.rowKey, entry.rowKey),
            eq(cloudOutbox.version, entry.version),
          ),
        )
        .run();
    }
  });
  return { sent: rows.length, deleted: gone.length };
}
