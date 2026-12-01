import { z } from 'zod';

import { CloudError, type CloudClient, type CloudRow, type CloudSession } from './CloudClient';

/**
 * Supabase through its plain HTTP API (Auth and PostgREST) with `fetch`, so the app needs no
 * native package or polyfill and this ships in an over-the-air update.
 */

export interface SupabaseConfig {
  /** e.g. https://abcd.supabase.co */
  url: string;
  /** The project's anon (or publishable) key. Public by design: Row Level Security guards the data. */
  anonKey: string;
}

/** Read from `.env` when the app is bundled; null when cloud upload is not set up. */
function readConfig(): SupabaseConfig | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '') ?? '';
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
  return url !== '' && anonKey !== '' ? { url, anonKey } : null;
}

export const SUPABASE_CONFIG = readConfig();

const REQUEST_TIMEOUT_MS = 20_000;
/** Keys per delete request: 100 quoted ids stay around 2 KB of URL. */
export const DELETE_CHUNK = 100;

const tokenReply = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
});

const errorReply = z
  .object({
    error_description: z.string().optional(),
    msg: z.string().optional(),
    message: z.string().optional(),
  })
  .loose();

async function readError(response: Response): Promise<string> {
  let text = '';
  try {
    text = await response.text();
    const parsed = errorReply.safeParse(JSON.parse(text));
    if (parsed.success) {
      const message = parsed.data.error_description ?? parsed.data.msg ?? parsed.data.message;
      if (message) return message;
    }
  } catch {
    // Not JSON: fall back to the raw text (or the status) below.
  }
  return text.slice(0, 200) || `HTTP ${response.status}`;
}

/** PostgREST `in` list; values are double-quoted so ids with letters or commas stay whole. */
function inList(keys: readonly (string | number)[]): string {
  const quoted = keys.map((key) => (typeof key === 'number' ? String(key) : `"${key.replaceAll('"', '\\"')}"`));
  return `in.(${quoted.join(',')})`;
}

export class SupabaseCloudClient implements CloudClient {
  constructor(
    private readonly config: SupabaseConfig,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  private async request(path: string, init: RequestInit): Promise<Response> {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await this.fetcher(`${this.config.url}${path}`, { ...init, signal: abort.signal });
    } catch {
      throw new CloudError('network', 'The cloud could not be reached. Check the Wi-Fi or mobile data.');
    } finally {
      clearTimeout(timer);
    }
  }

  private async token(grant: 'password' | 'refresh_token', body: object, now: number): Promise<CloudSession> {
    const response = await this.request(`/auth/v1/token?grant_type=${grant}`, {
      method: 'POST',
      headers: { apikey: this.config.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      const reason = await readError(response);
      throw new CloudError(
        'auth',
        grant === 'password'
          ? `The cloud did not accept that email and password (${reason}).`
          : 'The cloud sign-in on this tablet has expired. Sign in to the cloud again.',
      );
    }
    if (!response.ok) throw new CloudError('server', `The cloud sign-in failed: ${await readError(response)}`);
    const parsed = tokenReply.safeParse(await response.json());
    if (!parsed.success) throw new CloudError('server', 'The cloud sent a sign-in reply this app does not understand.');
    return {
      accessToken: parsed.data.access_token,
      refreshToken: parsed.data.refresh_token,
      expiresAt: now + parsed.data.expires_in * 1000,
    };
  }

  signIn(email: string, password: string, now: number): Promise<CloudSession> {
    return this.token('password', { email, password }, now);
  }

  refresh(refreshToken: string, now: number): Promise<CloudSession> {
    return this.token('refresh_token', { refresh_token: refreshToken }, now);
  }

  private headers(accessToken: string): Record<string, string> {
    return {
      apikey: this.config.anonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };
  }

  private async check(response: Response, table: string): Promise<void> {
    if (response.ok) return;
    if (response.status === 401) {
      throw new CloudError('auth', 'The cloud sign-in on this tablet has expired. Sign in to the cloud again.');
    }
    throw new CloudError('server', `The cloud refused the ${table} upload: ${await readError(response)}`);
  }

  async upsert(accessToken: string, table: string, keyColumn: string, rows: readonly CloudRow[]): Promise<void> {
    if (rows.length === 0) return;
    const response = await this.request(`/rest/v1/${table}?on_conflict=${keyColumn}`, {
      method: 'POST',
      headers: { ...this.headers(accessToken), Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows),
    });
    await this.check(response, table);
  }

  async remove(accessToken: string, table: string, keyColumn: string, keys: readonly (string | number)[]): Promise<void> {
    // The keys go in the URL, so a long list is sent in parts to stay under URL length limits.
    for (let start = 0; start < keys.length; start += DELETE_CHUNK) {
      const filter = encodeURIComponent(inList(keys.slice(start, start + DELETE_CHUNK)));
      const response = await this.request(`/rest/v1/${table}?${keyColumn}=${filter}`, {
        method: 'DELETE',
        headers: { ...this.headers(accessToken), Prefer: 'return=minimal' },
      });
      await this.check(response, table);
    }
  }
}
