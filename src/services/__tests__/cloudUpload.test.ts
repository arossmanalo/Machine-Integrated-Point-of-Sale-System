import { readFileSync } from 'node:fs';
import path from 'node:path';

import Database from 'better-sqlite3';

import { CloudError, type CloudClient, type CloudRow, type CloudSession } from '@/cloud/CloudClient';
import { DEVELOPER_ID } from '@/services/developerAccount';
import { users } from '@/db/schema';
import { createTestContext, testEmployee } from '@/db/testing';

import { completeFirstRunSetup } from '../auth';
import { exportBackup, restoreBackup } from '../backup';
import {
  CLOUD_SETTINGS,
  CLOUD_TABLES,
  getCloudStatus,
  LOCAL_ONLY_SETTINGS,
  signInToCloud,
  signOutOfCloud,
  uploadToCloud,
  type CloudSessionCache,
} from '../cloudUpload';
import { createCustomer, updateCustomer } from '../customers';
import { addExpense, deleteExpense } from '../expenses';
import { createOrder, type NewOrderInput } from '../orders';
import { DEFAULT_SETTINGS, getSetting, setSetting, type SettingKey } from '../settings';

const HOUR = 60 * 60 * 1000;

/** An in-memory stand-in for the Supabase project. */
class FakeCloud implements CloudClient {
  readonly tables = new Map<string, Map<string, CloudRow>>();
  readonly requests: string[] = [];
  refreshes = 0;
  failOn: string | null = null;
  failKind: 'network' | 'auth' = 'network';
  refreshFails = false;
  onUpsert: ((table: string) => void) | null = null;
  private issued = 0;

  private session(now: number): CloudSession {
    this.issued += 1;
    return { accessToken: `access-${this.issued}`, refreshToken: `refresh-${this.issued}`, expiresAt: now + HOUR };
  }

  async signIn(email: string, password: string, now: number): Promise<CloudSession> {
    if (password !== 'cloud-pass') throw new CloudError('auth', 'The cloud did not accept that email and password.');
    return this.session(now);
  }

  async refresh(refreshToken: string, now: number): Promise<CloudSession> {
    this.refreshes += 1;
    if (this.refreshFails || refreshToken !== `refresh-${this.issued}`) {
      throw new CloudError('auth', 'The cloud sign-in on this tablet has expired. Sign in to the cloud again.');
    }
    return this.session(now);
  }

  table(name: string): Map<string, CloudRow> {
    const existing = this.tables.get(name);
    if (existing) return existing;
    const created = new Map<string, CloudRow>();
    this.tables.set(name, created);
    return created;
  }

  async upsert(accessToken: string, table: string, keyColumn: string, rows: readonly CloudRow[]): Promise<void> {
    if (rows.length === 0) return;
    this.requests.push(`upsert ${table}`);
    if (this.failOn === table) {
      throw new CloudError(this.failKind, this.failKind === 'auth' ? 'The cloud sign-in on this tablet has expired.' : 'The cloud could not be reached.');
    }
    expect(accessToken).toBe(`access-${this.issued}`);
    for (const row of rows) this.table(table).set(String(row[keyColumn]), row);
    this.onUpsert?.(table);
  }

  async remove(accessToken: string, table: string, keyColumn: string, keys: readonly (string | number)[]): Promise<void> {
    if (keys.length === 0) return;
    this.requests.push(`remove ${table}`);
    for (const key of keys) this.table(table).delete(String(key));
  }
}

const orderInput: NewOrderInput = {
  customerId: 'C0001',
  weightKg: 6,
  loads: 1,
  addOns: [],
  paymentMethod: 'FULL_PAYMENT',
  downPayment: 0,
  channel: 'CASH',
  gcashReference: '',
  cashReceived: null,
  placedAt: null,
};

async function shopWithData() {
  const ctx = createTestContext();
  const owner = await completeFirstRunSetup(ctx, { username: 'Aryl', password: 'secret123', pin: '2468' });
  setSetting(ctx.db, 'lockControllerKey', 'controller-secret');
  createCustomer(ctx, { name: 'Maria', phone: '0917', address: '', notes: '' });
  const order = createOrder(ctx, testEmployee, orderInput);
  const cloud = new FakeCloud();
  const cache: CloudSessionCache = { session: null };
  return { ctx, owner, order, cloud, cache };
}

describe('cloud sign-in', () => {
  it('is for the owner only, and keeps only the email and refresh token', async () => {
    const { ctx, owner, cloud, cache } = await shopWithData();
    await expect(signInToCloud(ctx, testEmployee, cloud, cache, 'shop@example.com', 'cloud-pass')).rejects.toThrow(
      'Only the owner',
    );
    await expect(signInToCloud(ctx, owner, cloud, cache, 'shop@example.com', 'wrong')).rejects.toThrow(
      'did not accept',
    );
    expect(getSetting(ctx.db, 'cloudAccount')).toBeNull();

    await signInToCloud(ctx, owner, cloud, cache, ' shop@example.com ', 'cloud-pass');
    expect(getSetting(ctx.db, 'cloudAccount')).toEqual({ email: 'shop@example.com', refreshToken: 'refresh-1' });
    expect(getCloudStatus(ctx.db, true).email).toBe('shop@example.com');
  });

  it('is left out of backups, and a restore keeps it', async () => {
    const { ctx, owner, cloud, cache } = await shopWithData();
    await signInToCloud(ctx, owner, cloud, cache, 'shop@example.com', 'cloud-pass');
    const backup = exportBackup(ctx, owner);
    expect(backup.tables.settings.map((row) => row.key)).not.toContain('cloudAccount');
    restoreBackup(ctx, owner, JSON.parse(JSON.stringify(backup)));
    expect(getSetting(ctx.db, 'cloudAccount')?.email).toBe('shop@example.com');
  });
});

describe('uploading to the cloud', () => {
  it('does nothing until the tablet is signed in', async () => {
    const { ctx, cloud, cache } = await shopWithData();
    expect(getCloudStatus(ctx.db, true).pending).toBeGreaterThan(0);
    expect(await uploadToCloud(ctx, cloud, cache)).toEqual({ sent: 0, deleted: 0 });
    expect(cloud.requests).toEqual([]);
  });

  it('sends the shop data without passwords, PINs, receipt codes or the controller key', async () => {
    const { ctx, owner, order, cloud, cache } = await shopWithData();
    ctx.db.insert(users).values({ id: DEVELOPER_ID, username: 'dev', passwordHash: 'x', role: 'DEVELOPER', createdAt: 1 }).run();
    await signInToCloud(ctx, owner, cloud, cache, 'shop@example.com', 'cloud-pass');
    await uploadToCloud(ctx, cloud, cache);

    const cloudUsers = [...cloud.table('users').values()];
    expect(cloudUsers.map((user) => user.username)).toEqual(['Aryl']);
    expect(cloudUsers[0]).not.toHaveProperty('password_hash');

    const cloudOrder = cloud.table('orders').get(order.id);
    expect(cloudOrder).toMatchObject({ id: order.id, customer_id: 'C0001', total: order.total, promo_applied: false });
    expect(cloudOrder).not.toHaveProperty('qr_token');
    expect(cloudOrder).not.toHaveProperty('override_token');
    expect([...cloud.table('payments').values()].map((payment) => payment.amount)).toEqual([order.total]);

    const settingKeys = [...cloud.table('settings').keys()];
    expect(settingKeys).not.toContain('ownerPinHash');
    expect(settingKeys).not.toContain('lockControllerKey');
    expect(settingKeys).not.toContain('cloudAccount');
    expect(JSON.stringify([...cloud.tables.values()].map((rows) => [...rows.values()]))).not.toContain('controller-secret');

    const status = getCloudStatus(ctx.db, true);
    expect(status.pending).toBe(0);
    expect(status.lastUploadAt).toBe(ctx.now());
  });

  it('sends only what changed since, and deletes what was removed', async () => {
    const { ctx, owner, cloud, cache } = await shopWithData();
    await signInToCloud(ctx, owner, cloud, cache, 'shop@example.com', 'cloud-pass');
    const expenseId = addExpense(ctx, owner, { name: 'Meralco', category: 'Utilities', cost: 150000, incurredAt: ctx.now() });
    await uploadToCloud(ctx, cloud, cache);
    expect(cloud.table('expenses').has(expenseId)).toBe(true);

    cloud.requests.length = 0;
    expect(await uploadToCloud(ctx, cloud, cache)).toEqual({ sent: 0, deleted: 0 });
    expect(cloud.requests).toEqual([]);

    deleteExpense(ctx, owner, expenseId);
    expect(await uploadToCloud(ctx, cloud, cache)).toEqual({ sent: 0, deleted: 1 });
    expect(cloud.requests).toEqual(['remove expenses']);
    expect(cloud.table('expenses').has(expenseId)).toBe(false);
  });

  it('keeps a row marked when it changes while its upload is on the way', async () => {
    const { ctx, owner, cloud, cache } = await shopWithData();
    await signInToCloud(ctx, owner, cloud, cache, 'shop@example.com', 'cloud-pass');
    cloud.onUpsert = (table) => {
      if (table !== 'customers') return;
      // Maria was read and is being sent when someone edits her.
      updateCustomer(ctx, 'C0001', { name: 'Maria Santos', phone: '0917', address: '', notes: '' });
      createCustomer(ctx, { name: 'Late', phone: '', address: '', notes: '' });
    };
    await uploadToCloud(ctx, cloud, cache);
    cloud.onUpsert = null;
    expect(cloud.table('customers').get('C0001')?.name).toBe('Maria');
    expect(getCloudStatus(ctx.db, true).pending).toBe(2);
    await uploadToCloud(ctx, cloud, cache);
    expect([...cloud.table('customers').values()].map((c) => c.name)).toEqual(['Maria Santos', 'Late']);
    expect(getCloudStatus(ctx.db, true).pending).toBe(0);
  });

  it('keeps what failed for the next upload', async () => {
    const { ctx, owner, cloud, cache } = await shopWithData();
    await signInToCloud(ctx, owner, cloud, cache, 'shop@example.com', 'cloud-pass');
    cloud.failOn = 'orders';
    await expect(uploadToCloud(ctx, cloud, cache)).rejects.toThrow('could not be reached');
    expect(cloud.table('customers').size).toBe(1);
    expect(getCloudStatus(ctx.db, true).lastUploadAt).toBeNull();

    cloud.failOn = null;
    cloud.requests.length = 0;
    await uploadToCloud(ctx, cloud, cache);
    expect(cloud.requests).not.toContain('upsert customers');
    expect(cloud.requests).toContain('upsert orders');
    expect(getCloudStatus(ctx.db, true).pending).toBe(0);
  });

  it('renews the sign-in when it runs out, and stops when the cloud refuses it', async () => {
    const { ctx, owner, cloud, cache } = await shopWithData();
    await signInToCloud(ctx, owner, cloud, cache, 'shop@example.com', 'cloud-pass');
    await uploadToCloud(ctx, cloud, cache);
    expect(cloud.refreshes).toBe(0);

    ctx.advance(2 * HOUR);
    createCustomer(ctx, { name: 'Next day', phone: '', address: '', notes: '' });
    await uploadToCloud(ctx, cloud, cache);
    expect(cloud.refreshes).toBe(1);
    expect(getSetting(ctx.db, 'cloudAccount')?.refreshToken).toBe('refresh-2');

    // A tablet that restarts has no access token in memory and renews from the saved one.
    const restarted: CloudSessionCache = { session: null };
    cloud.refreshFails = true;
    createCustomer(ctx, { name: 'Later', phone: '', address: '', notes: '' });
    await expect(uploadToCloud(ctx, cloud, restarted)).rejects.toThrow('Sign in to the cloud again');
    expect(getSetting(ctx.db, 'cloudAccount')).toBeNull();
    expect(getCloudStatus(ctx.db, true).pending).toBe(1);
  });

  it('drops an access token the cloud refused and renews it on the next upload', async () => {
    const { ctx, owner, cloud, cache } = await shopWithData();
    await signInToCloud(ctx, owner, cloud, cache, 'shop@example.com', 'cloud-pass');
    cloud.failOn = 'users';
    cloud.failKind = 'auth';
    await expect(uploadToCloud(ctx, cloud, cache)).rejects.toThrow('expired');
    expect(cache.session).toBeNull();
    cloud.failOn = null;
    await uploadToCloud(ctx, cloud, cache);
    expect(cloud.refreshes).toBe(1);
    expect(getCloudStatus(ctx.db, true).pending).toBe(0);
  });

  it('signing out stops uploads but keeps the changes marked', async () => {
    const { ctx, owner, cloud, cache } = await shopWithData();
    await signInToCloud(ctx, owner, cloud, cache, 'shop@example.com', 'cloud-pass');
    expect(() => signOutOfCloud(ctx, testEmployee, cache)).toThrow('Only the owner');
    signOutOfCloud(ctx, owner, cache);
    expect(await uploadToCloud(ctx, cloud, cache)).toEqual({ sent: 0, deleted: 0 });
    expect(getCloudStatus(ctx.db, true).pending).toBeGreaterThan(0);
  });

  it('a restore replaces the cloud copy too', async () => {
    const { ctx, owner, cloud, cache } = await shopWithData();
    const before = exportBackup(ctx, owner);
    await signInToCloud(ctx, owner, cloud, cache, 'shop@example.com', 'cloud-pass');
    createCustomer(ctx, { name: 'Not in the backup', phone: '', address: '', notes: '' });
    await uploadToCloud(ctx, cloud, cache);
    expect(cloud.table('customers').size).toBe(2);

    restoreBackup(ctx, owner, JSON.parse(JSON.stringify(before)));
    await uploadToCloud(ctx, cloud, cache);
    expect([...cloud.table('customers').values()].map((c) => c.name)).toEqual(['Maria']);
  });
});

describe('what goes to the cloud', () => {
  it('every setting is either uploaded or kept on the tablet, never both', () => {
    const all = Object.keys(DEFAULT_SETTINGS) as SettingKey[];
    const sorted = (keys: readonly string[]) => [...keys].sort();
    expect(sorted([...CLOUD_SETTINGS, ...LOCAL_ONLY_SETTINGS])).toEqual(sorted(all));
  });

  it('the Supabase setup has every uploaded column, and no others', () => {
    const sqlText = readFileSync(path.join(__dirname, '../../../supabase/schema.sql'), 'utf8');
    for (const definition of CLOUD_TABLES) {
      const block = new RegExp(`create table if not exists public\\.${definition.name} \\(([\\s\\S]*?)\\n\\);`).exec(sqlText);
      expect(block).not.toBeNull();
      const columns = (block?.[1] ?? '')
        .split('\n')
        .map((line) => line.trim().split(' ')[0])
        .filter((name) => name !== '');
      expect([...columns].sort()).toEqual(definition.columns.map((column) => column.name).sort());
    }
  });

  it('an existing install marks all of its rows for the first upload', () => {
    const client = new Database(':memory:');
    const folder = path.join(__dirname, '../../../drizzle');
    const journal: { entries: { tag: string }[] } = JSON.parse(readFileSync(path.join(folder, 'meta/_journal.json'), 'utf8'));
    const apply = (tag: string) => {
      for (const statement of readFileSync(path.join(folder, `${tag}.sql`), 'utf8').split('--> statement-breakpoint')) {
        if (statement.trim() !== '') client.exec(statement);
      }
    };
    const firstNew = journal.entries.findIndex((entry) => entry.tag === '0017_cloud_outbox');
    journal.entries.slice(0, firstNew).forEach((entry) => apply(entry.tag));
    client.exec(`INSERT INTO customers (id, name, created_at) VALUES ('C0001', 'Maria', 1)`);
    client.exec(`INSERT INTO settings (key, value) VALUES ('pricePerLoad', '18000')`);
    journal.entries.slice(firstNew).forEach((entry) => apply(entry.tag));

    expect(client.prepare('SELECT table_name, row_key FROM cloud_outbox ORDER BY table_name').all()).toEqual([
      { table_name: 'customers', row_key: 'C0001' },
      { table_name: 'settings', row_key: 'pricePerLoad' },
    ]);
    client.exec(`UPDATE customers SET name = 'Maria S.'`);
    client.exec(`DELETE FROM customers`);
    expect(client.prepare(`SELECT count(*) AS n FROM cloud_outbox WHERE table_name = 'customers'`).get()).toEqual({ n: 1 });
  });
});
