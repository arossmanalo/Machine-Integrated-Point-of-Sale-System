import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import type { Actor, Db, ServiceContext } from '@/db/types';
import type { ControllerState, MachineController } from '@/machines/MachineController';
import { MockMachineController } from '@/machines/MockMachineController';
import { normalizeAddress } from '@/machines/protocol';
import { DEFAULT_TIMINGS, REAL_TIME_TIMINGS, WifiMachineController } from '@/machines/WifiMachineController';
import type { ReceiptPrinter } from '@/printing/ReceiptPrinter';
import { restoreSession } from '@/services/auth';
import { applyRunningSignals, rememberFoundController } from '@/services/machines';
import { getSetting } from '@/services/settings';

interface AppState {
  ctx: ServiceContext;
  printer: ReceiptPrinter;
  controller: MachineController;
  controllerState: ControllerState;
  user: Actor | null;
  setUser: (user: Actor | null) => void;
  /** Bumped after every write so screens re-read the database. */
  version: number;
  refresh: () => void;
  /** Rebuild the machine controller after its settings (simulate, address, key, real-time sync) change. */
  reloadLockController: () => void;
}

const AppContext = createContext<AppState | null>(null);

/** When the saved address stops answering, look for the controller at most once a minute. */
const FIND_RETRY_MS = 60_000;
const FIND_PROBE_TIMEOUT_MS = 2500;

function makeController(db: Db, onFound: (baseUrl: string) => void): MachineController {
  if (getSetting(db, 'simulateMachines')) return new MockMachineController();
  return new WifiMachineController(
    {
      baseUrl: normalizeAddress(getSetting(db, 'lockControllerAddress')),
      key: getSetting(db, 'lockControllerKey'),
    },
    undefined,
    getSetting(db, 'realTimeSync') ? REAL_TIME_TIMINGS : DEFAULT_TIMINGS,
    { onFound, retryMs: FIND_RETRY_MS, probeTimeoutMs: FIND_PROBE_TIMEOUT_MS },
  );
}

export function AppProvider({
  ctx,
  printer,
  children,
}: {
  ctx: ServiceContext;
  printer: ReceiptPrinter;
  children: ReactNode;
}) {
  const [user, setUser] = useState<Actor | null>(() => restoreSession(ctx));
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const rememberFound = useCallback(
    (baseUrl: string) => {
      rememberFoundController(ctx, baseUrl);
      refresh();
    },
    [ctx, refresh],
  );
  const [controller, setController] = useState<MachineController>(() => makeController(ctx.db, rememberFound));
  const subscribe = useCallback(
    (onChange: () => void) => controller.onStateChange(onChange),
    [controller],
  );
  const controllerState = useSyncExternalStore(subscribe, () => controller.state());

  useEffect(() => {
    void controller.connect();
    return () => {
      void controller.disconnect();
    };
  }, [controller]);

  useEffect(
    () =>
      controller.onRunningSignals((signals) => {
        if (applyRunningSignals(ctx, signals)) refresh();
      }),
    [controller, ctx, refresh],
  );

  const reloadLockController = useCallback(
    () => setController(makeController(ctx.db, rememberFound)),
    [ctx.db, rememberFound],
  );

  const value = useMemo<AppState>(
    () => ({
      ctx,
      printer,
      controller,
      controllerState,
      user,
      setUser,
      version,
      refresh,
      reloadLockController,
    }),
    [ctx, printer, controller, controllerState, user, version, refresh, reloadLockController],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const state = useContext(AppContext);
  if (!state) throw new Error('useApp must be used inside AppProvider');
  return state;
}

/** The logged-in user. Only use on screens behind the login guard. */
export function useActor(): Actor {
  const { user } = useApp();
  if (!user) throw new Error('No one is logged in');
  return user;
}
