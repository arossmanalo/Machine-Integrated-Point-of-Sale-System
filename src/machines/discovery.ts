import { normalizeAddress, statusResponse } from './protocol';
import type { HttpClient } from './WifiMachineController';

/**
 * The last number of the machine controller's address on any shop router. The sketch moves to
 * <network>.CONTROLLER_HOST after joining (STATIC_HOST in lock_controller/config.example.h).
 */
export const CONTROLLER_HOST = 200;

/**
 * The networks shop routers usually hand out, most common first. The app cannot read the
 * tablet's own address without a native module, so it tries .200 on each of these.
 */
export const COMMON_SHOP_NETWORKS: readonly string[] = [
  '192.168.1', // PLDT, Converge, ZTE and most fibre modems
  '192.168.0', // TP-Link, Tenda, D-Link
  '192.168.254', // Globe At Home
  '192.168.8', // Smart and Huawei pocket Wi-Fi
  '192.168.100', // Huawei fibre modems
  '192.168.3', // Huawei home routers
  '192.168.31', // Xiaomi
  '192.168.50', // ASUS
  '192.168.88', // MikroTik
  '192.168.123', // this shop's earlier router
  '10.0.0',
];

/**
 * The base URLs to try, best guess first: .200 on the network of the address saved last (the
 * shop's own router), then .200 on each common network. Never the saved address itself, which
 * has just failed to answer.
 */
export function controllerCandidates(savedBaseUrl: string | null): string[] {
  const saved = /^http:\/\/(\d{1,3}\.\d{1,3}\.\d{1,3})\.\d{1,3}$/.exec(savedBaseUrl ?? '');
  const networks = saved ? [saved[1], ...COMMON_SHOP_NETWORKS] : [...COMMON_SHOP_NETWORKS];
  const urls = [...new Set(networks)]
    .map((network) => normalizeAddress(`${network}.${CONTROLLER_HOST}`))
    .filter((url): url is string => url !== null);
  return urls.filter((url) => url !== savedBaseUrl);
}

/** Whether the machine controller answers at this base URL. */
async function answersAsController(http: HttpClient, baseUrl: string, timeoutMs: number): Promise<boolean> {
  try {
    const reply = await http({ method: 'GET', url: `${baseUrl}/status`, timeoutMs });
    return reply.status === 200 && statusResponse.safeParse(reply.json).success;
  } catch {
    // Nothing at this address (refused, no route or timed out).
    return false;
  }
}

/**
 * Asks every candidate at once and returns the best-placed one that answers like the machine
 * controller, or null. The reply does not prove it holds the key; only a start shows that.
 */
export async function findController(
  http: HttpClient,
  savedBaseUrl: string | null,
  timeoutMs: number,
): Promise<string | null> {
  const candidates = controllerCandidates(savedBaseUrl);
  const answers = await Promise.all(candidates.map((url) => answersAsController(http, url, timeoutMs)));
  return candidates[answers.indexOf(true)] ?? null;
}
