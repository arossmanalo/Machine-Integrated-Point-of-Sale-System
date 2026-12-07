import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { COMMON_SHOP_NETWORKS, CONTROLLER_HOST, controllerCandidates, findController } from '../discovery';
import { DEVICE_NAME, signStart } from '../protocol';
import {
  WifiMachineController,
  type ControllerFinder,
  type HttpReply,
  type HttpRequest,
} from '../WifiMachineController';

const KEY = 'correct horse battery';
const timings = { requestTimeoutMs: 100, healthIntervalMs: 60000 };
const ONE_COIN = { count: 1, onMs: 500, offMs: 500 };

/** A shop network: each address either answers like the ESP32, like some other device, or not at all. */
class FakeNetwork {
  controllerAt: string | null = null;
  /** Answers /status with a web page, like a router or a printer. */
  otherDeviceAt: string | null = null;
  /** Probes wait this long before answering, to keep a search running. */
  delayMs = 0;
  requests: string[] = [];
  starts: string[] = [];
  private challenge = '';

  readonly http = async ({ method, url, body }: HttpRequest): Promise<HttpReply> => {
    this.requests.push(`${method} ${url}`);
    if (this.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    const { host, pathname } = new URL(url);
    if (host === this.otherDeviceAt) return { status: 200, json: null };
    if (host !== this.controllerAt) throw new Error('Network request failed');
    if (pathname === '/status') {
      return { status: 200, json: { device: DEVICE_NAME, channels: 11, busy: [], running: [], lastAccepted: '' } };
    }
    if (pathname === '/challenge') {
      this.challenge = 'ab'.repeat(16);
      return { status: 200, json: { challenge: this.challenge } };
    }
    const form = new URLSearchParams(body);
    const channel = Number(form.get('channel'));
    if (form.get('signature') !== signStart(KEY, channel, ONE_COIN, this.challenge)) {
      return { status: 401, json: { ok: false, error: 'bad-signature' } };
    }
    this.starts.push(`${host} channel ${channel}`);
    return { status: 200, json: { ok: true, channel } };
  };

  probesOf(address: string): number {
    return this.requests.filter((line) => line === `GET http://${address}/status`).length;
  }
}

async function waitFor(check: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !check(); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  expect(check()).toBe(true);
}

const made: WifiMachineController[] = [];

function setup(baseUrl: string | null, overrides: Partial<ControllerFinder> = {}) {
  const network = new FakeNetwork();
  const found: string[] = [];
  const finder: ControllerFinder = {
    onFound: (url) => found.push(url),
    retryMs: 0,
    probeTimeoutMs: 50,
    ...overrides,
  };
  const controller = new WifiMachineController({ baseUrl, key: KEY }, network.http, timings, finder);
  made.push(controller);
  return { network, controller, found };
}

afterEach(async () => {
  await Promise.all(made.splice(0).map((controller) => controller.disconnect()));
});

describe('controllerCandidates', () => {
  it('tries .200 on the saved network first, then on each common shop network', () => {
    const candidates = controllerCandidates('http://192.168.123.50');
    expect(candidates[0]).toBe('http://192.168.123.200');
    expect(candidates).toContain('http://192.168.1.200');
    expect(candidates).toContain('http://192.168.254.200');
    expect(new Set(candidates).size).toBe(candidates.length);
    expect(candidates).toHaveLength(COMMON_SHOP_NETWORKS.length);
  });

  it('never retries the saved address that just failed', () => {
    expect(controllerCandidates('http://192.168.1.200')).not.toContain('http://192.168.1.200');
  });

  it('uses only the common networks when nothing usable was saved', () => {
    expect(controllerCandidates(null)[0]).toBe('http://192.168.1.200');
    expect(controllerCandidates('http://laundry-locks.local')[0]).toBe('http://192.168.1.200');
    expect(controllerCandidates(null)).toHaveLength(COMMON_SHOP_NETWORKS.length);
  });

  it('uses the same last number as the sketch', () => {
    const config = readFileSync(join(__dirname, '../../../lock_controller/config.example.h'), 'utf8');
    expect(config).toContain(`#define STATIC_HOST ${CONTROLLER_HOST}
`);
  });
});

describe('findController', () => {
  it('finds it at .200 on another common network', async () => {
    const network = new FakeNetwork();
    network.controllerAt = '192.168.0.200';
    await expect(findController(network.http, 'http://192.168.1.50', 50)).resolves.toBe('http://192.168.0.200');
    expect(network.requests).toHaveLength(COMMON_SHOP_NETWORKS.length);
  });

  it('ignores devices that answer with something else', async () => {
    const network = new FakeNetwork();
    network.otherDeviceAt = '192.168.1.200';
    await expect(findController(network.http, null, 50)).resolves.toBeNull();
  });

  it('cannot find a controller that is not at .200', async () => {
    const network = new FakeNetwork();
    network.controllerAt = '192.168.1.14';
    await expect(findController(network.http, null, 50)).resolves.toBeNull();
  });
});

describe('WifiMachineController with a finder', () => {
  it('moves to where the controller is when the saved address no longer answers', async () => {
    const { network, controller, found } = setup('http://192.168.1.50');
    network.controllerAt = '192.168.1.200';
    await expect(controller.connect()).resolves.toBe('unreachable');
    await waitFor(() => controller.state().status === 'ready');
    expect(found).toEqual(['http://192.168.1.200']);
    await expect(controller.start(3, ONE_COIN)).resolves.toBe('acked');
    expect(network.starts).toEqual(['192.168.1.200 channel 3']);
  });

  it('finds the controller when no address was entered', async () => {
    const { network, controller, found } = setup(null);
    network.controllerAt = '192.168.1.200';
    await controller.connect();
    await waitFor(() => controller.state().status === 'ready');
    expect(found).toEqual(['http://192.168.1.200']);
  });

  it('still needs the key', async () => {
    const network = new FakeNetwork();
    const finder: ControllerFinder = {
      onFound: () => {},
      retryMs: 0,
      probeTimeoutMs: 50,
    };
    const controller = new WifiMachineController({ baseUrl: null, key: '' }, network.http, timings, finder);
    made.push(controller);
    await expect(controller.connect()).resolves.toBe('not-configured');
    expect(network.requests).toEqual([]);
  });

  it('does not make a start wait for the search', async () => {
    const { network, controller } = setup('http://192.168.1.50');
    network.controllerAt = '192.168.1.200';
    network.delayMs = 200;
    void controller.connect();
    await waitFor(() => controller.state().detail === 'Looking for the machine controller on this Wi-Fi.');
    const startedAt = Date.now();
    await expect(controller.start(3, ONE_COIN)).resolves.toBe('not-connected');
    expect(Date.now() - startedAt).toBeLessThan(100);
    expect(network.starts).toEqual([]);
  });

  it('drops a search that ends after the controller was replaced', async () => {
    const { network, controller, found } = setup('http://192.168.1.50');
    network.controllerAt = '192.168.1.200';
    network.delayMs = 30;
    void controller.connect();
    await waitFor(() => controller.state().status === 'connecting');
    await controller.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(found).toEqual([]);
  });

  it('searches at most once per retry period', async () => {
    const { network, controller } = setup('http://192.168.1.50', { retryMs: 60000 });
    await controller.connect();
    await waitFor(() => controller.state().detail !== 'Looking for the machine controller on this Wi-Fi.');
    const probes = network.probesOf('192.168.1.200');
    expect(probes).toBe(1);
    await controller.connect();
    expect(network.probesOf('192.168.1.200')).toBe(probes);
  });
});
