/**
 * The only way the app reaches the cloud copy of the shop's data. The upload service uses this
 * interface, so tests use a fake and the app uses SupabaseCloudClient.
 */

/** A signed-in cloud account. The access token is short-lived; the refresh token renews it. */
export interface CloudSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms when the access token stops working. */
  expiresAt: number;
}

/** One row as the cloud stores it: snake_case column names, JSON values. */
export type CloudRow = Record<string, string | number | boolean | null>;

/**
 * - auth: the email, password or saved sign-in was refused; signing in again fixes it.
 * - network: the cloud could not be reached; trying later may work.
 * - server: the cloud answered with an error (for example a table missing from its setup).
 */
export type CloudErrorKind = 'auth' | 'network' | 'server';

export class CloudError extends Error {
  constructor(
    readonly kind: CloudErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'CloudError';
  }
}

export interface CloudClient {
  signIn(email: string, password: string, now: number): Promise<CloudSession>;
  refresh(refreshToken: string, now: number): Promise<CloudSession>;
  /** Inserts the rows, or replaces those whose key is already there. */
  upsert(accessToken: string, table: string, keyColumn: string, rows: readonly CloudRow[]): Promise<void>;
  /** Deletes the rows with these keys; keys that are not there are ignored. */
  remove(accessToken: string, table: string, keyColumn: string, keys: readonly (string | number)[]): Promise<void>;
}
