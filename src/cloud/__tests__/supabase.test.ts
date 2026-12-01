import { CloudError } from '../CloudClient';
import { DELETE_CHUNK, SupabaseCloudClient } from '../SupabaseCloudClient';

interface Sent {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

function fakeFetch(replies: (() => Response)[]) {
  const sent: Sent[] = [];
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    sent.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const reply = replies.shift();
    if (!reply) throw new Error('no reply queued');
    return reply();
  };
  return { sent, fetcher: fetcher as typeof fetch };
}

const json = (status: number, body: unknown) => () => new Response(JSON.stringify(body), { status });
const empty = (status: number) => () => new Response(null, { status });
const config = { url: 'https://shop.supabase.co', anonKey: 'anon-key' };

describe('SupabaseCloudClient', () => {
  it('signs in with email and password and works out when the token runs out', async () => {
    const { sent, fetcher } = fakeFetch([json(200, { access_token: 'a1', refresh_token: 'r1', expires_in: 3600, user: {} })]);
    const session = await new SupabaseCloudClient(config, fetcher).signIn('shop@example.com', 'pw', 1000);
    expect(session).toEqual({ accessToken: 'a1', refreshToken: 'r1', expiresAt: 1000 + 3600 * 1000 });
    expect(sent[0]).toMatchObject({
      url: 'https://shop.supabase.co/auth/v1/token?grant_type=password',
      method: 'POST',
      headers: { apikey: 'anon-key' },
      body: { email: 'shop@example.com', password: 'pw' },
    });
  });

  it('turns a refused sign-in or renewal into an auth error', async () => {
    const { sent, fetcher } = fakeFetch([
      json(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' }),
      json(400, { error_description: 'Invalid Refresh Token' }),
    ]);
    const client = new SupabaseCloudClient(config, fetcher);
    await expect(client.signIn('a@b.c', 'bad', 0)).rejects.toMatchObject({
      kind: 'auth',
      message: expect.stringContaining('Invalid login credentials'),
    });
    await expect(client.refresh('old', 0)).rejects.toMatchObject({ kind: 'auth' });
    expect(sent[1]).toMatchObject({
      url: 'https://shop.supabase.co/auth/v1/token?grant_type=refresh_token',
      body: { refresh_token: 'old' },
    });
  });

  it('upserts on the key column with the user token', async () => {
    const { sent, fetcher } = fakeFetch([empty(201)]);
    await new SupabaseCloudClient(config, fetcher).upsert('a1', 'orders', 'id', [{ id: 'T0001', total: 18000 }]);
    expect(sent[0]).toEqual({
      url: 'https://shop.supabase.co/rest/v1/orders?on_conflict=id',
      method: 'POST',
      headers: {
        apikey: 'anon-key',
        Authorization: 'Bearer a1',
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: [{ id: 'T0001', total: 18000 }],
    });
  });

  it('deletes by a quoted key list, in parts small enough for a URL', async () => {
    const keys = Array.from({ length: DELETE_CHUNK + 1 }, (_, i) => `T${i}`);
    const { sent, fetcher } = fakeFetch([empty(204), empty(204)]);
    await new SupabaseCloudClient(config, fetcher).remove('a1', 'expenses', 'id', keys);
    expect(sent).toHaveLength(2);
    expect(sent[0].method).toBe('DELETE');
    expect(decodeURIComponent(sent[1].url)).toBe(`https://shop.supabase.co/rest/v1/expenses?id=in.("T${DELETE_CHUNK}")`);
    expect(sent[0].url.length).toBeLessThan(4000);

    const numeric = fakeFetch([empty(204)]);
    await new SupabaseCloudClient(config, numeric.fetcher).remove('a1', 'payments', 'id', [3, 4]);
    expect(decodeURIComponent(numeric.sent[0].url)).toBe('https://shop.supabase.co/rest/v1/payments?id=in.(3,4)');
  });

  it('reports an expired token, a refused upload and no connection apart', async () => {
    const offline = async (): Promise<Response> => {
      throw new TypeError('Network request failed');
    };
    const { fetcher } = fakeFetch([json(401, { message: 'JWT expired' }), json(404, { message: 'relation "public.orders" does not exist' })]);
    const client = new SupabaseCloudClient(config, fetcher);
    await expect(client.upsert('a1', 'orders', 'id', [{ id: 'T1' }])).rejects.toMatchObject({ kind: 'auth' });
    await expect(client.upsert('a1', 'orders', 'id', [{ id: 'T1' }])).rejects.toMatchObject({
      kind: 'server',
      message: expect.stringContaining('does not exist'),
    });
    const noNetwork = new SupabaseCloudClient(config, offline as typeof fetch);
    await expect(noNetwork.upsert('a1', 'orders', 'id', [{ id: 'T1' }])).rejects.toBeInstanceOf(CloudError);
    await expect(noNetwork.upsert('a1', 'orders', 'id', [{ id: 'T1' }])).rejects.toMatchObject({ kind: 'network' });
  });

  it('sends nothing for an empty list', async () => {
    const { sent, fetcher } = fakeFetch([]);
    const client = new SupabaseCloudClient(config, fetcher);
    await client.upsert('a1', 'orders', 'id', []);
    await client.remove('a1', 'orders', 'id', []);
    expect(sent).toEqual([]);
  });
});
