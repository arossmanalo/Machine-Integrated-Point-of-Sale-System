import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import type { CloudClient } from '@/cloud/CloudClient';
import { SUPABASE_CONFIG, SupabaseCloudClient } from '@/cloud/SupabaseCloudClient';
import { errorMessage, type Actor } from '@/db/types';
import {
  getCloudStatus,
  signInToCloud,
  signOutOfCloud,
  uploadToCloud,
  type CloudSessionCache,
} from '@/services/cloudUpload';

import { useApp } from './AppProvider';

/**
 * How often the tablet looks for changes to upload, besides right after each change. Looking is a
 * local query; nothing is sent when nothing changed.
 */
const CHECK_EVERY_MS = 30_000;
const FIRST_CHECK_AFTER_MS = 5_000;
/** After a change, wait this long so a burst of writes (an order with its items) goes in one upload. */
const AFTER_CHANGE_MS = 2_000;
/** After a failed automatic upload, wait this long before trying again by itself. */
const RETRY_AFTER_MS = 60_000;

interface CloudUploadState {
  /** False when this app version was built without the cloud address and key. */
  available: boolean;
  uploading: boolean;
  /** Why the last upload failed; cleared by the next one that works. */
  lastError: string | null;
  uploadNow: () => Promise<void>;
  signIn: (actor: Actor, email: string, password: string) => Promise<void>;
  signOut: (actor: Actor) => void;
}

const CloudUploadContext = createContext<CloudUploadState | null>(null);

const client: CloudClient | null = SUPABASE_CONFIG ? new SupabaseCloudClient(SUPABASE_CONFIG) : null;

/**
 * Uploads the tablet's changes to the cloud by itself while it is signed in: a couple of seconds
 * after each change, every 30 seconds as a fallback, and when the app comes back to the front.
 * One upload at a time.
 */
export function CloudUploadProvider({ children }: { children: ReactNode }) {
  const { ctx, refresh, version } = useApp();
  const cache = useRef<CloudSessionCache>({ session: null });
  const running = useRef(false);
  const retryAt = useRef(0);
  const [uploading, setUploading] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const upload = useCallback(
    async (automatic: boolean) => {
      if (!client || running.current) return;
      if (automatic) {
        if (ctx.now() < retryAt.current) return;
        const status = getCloudStatus(ctx.db, true);
        if (status.email === null || status.pending === 0) return;
      }
      running.current = true;
      setUploading(true);
      try {
        await uploadToCloud(ctx, client, cache.current);
        retryAt.current = 0;
        setLastError(null);
      } catch (caught: unknown) {
        retryAt.current = ctx.now() + RETRY_AFTER_MS;
        setLastError(errorMessage(caught));
      } finally {
        running.current = false;
        setUploading(false);
        refresh();
      }
    },
    [ctx, refresh],
  );

  useEffect(() => {
    if (!client) return;
    // The first look waits a few seconds, so opening the app is not slowed by an upload.
    const first = setTimeout(() => void upload(true), FIRST_CHECK_AFTER_MS);
    const timer = setInterval(() => void upload(true), CHECK_EVERY_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void upload(true);
    });
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      subscription.remove();
    };
  }, [upload]);

  // Every write in the app bumps `version`, so the change reaches the cloud within seconds.
  useEffect(() => {
    if (!client || version === 0) return;
    const soon = setTimeout(() => void upload(true), AFTER_CHANGE_MS);
    return () => clearTimeout(soon);
  }, [version, upload]);

  const uploadNow = useCallback(() => upload(false), [upload]);

  const signIn = useCallback(
    async (actor: Actor, email: string, password: string) => {
      if (!client) return;
      await signInToCloud(ctx, actor, client, cache.current, email, password);
      setLastError(null);
      retryAt.current = 0;
      refresh();
      void upload(false);
    },
    [ctx, refresh, upload],
  );

  const signOut = useCallback(
    (actor: Actor) => {
      signOutOfCloud(ctx, actor, cache.current);
      setLastError(null);
      refresh();
    },
    [ctx, refresh],
  );

  const value = useMemo<CloudUploadState>(
    () => ({ available: client !== null, uploading, lastError, uploadNow, signIn, signOut }),
    [uploading, lastError, uploadNow, signIn, signOut],
  );
  return <CloudUploadContext.Provider value={value}>{children}</CloudUploadContext.Provider>;
}

export function useCloudUpload(): CloudUploadState {
  const state = useContext(CloudUploadContext);
  if (!state) throw new Error('useCloudUpload must be used inside CloudUploadProvider');
  return state;
}
