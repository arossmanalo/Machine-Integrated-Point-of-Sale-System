import {
  decideAssignment,
  decideStart,
  decideTopUp,
  endAfterTopUp,
  formatRunLength,
  isRunning,
  loggedRunTime,
  machineAllowance,
  minutesLeft,
  minutesRunning,
  shopPriceFor,
  type AssignCheck,
} from '../machinePolicy';

const NOW = 1_000_000_000;
const MIN = 60 * 1000;

const openOrder = { id: 'T0001', service: 'WASH_DRY_FOLD', loadCount: 2, status: 'PENDING', voided: false };
const washer = {
  name: 'Washer 1',
  type: 'WASHER' as const,
  enabled: true,
  assignedOrderId: null,
  runOrderId: null,
  runEndsAt: null,
  signalSince: null,
  awaitingStartAt: null,
};

function check(overrides: Partial<AssignCheck>): AssignCheck {
  return { order: openOrder, machine: washer, usedOfType: 0, washedLoads: 0, washingLoads: 0, now: NOW, ...overrides };
}

describe('machine allowance', () => {
  it('gives one washer and one dryer per load of wash-dry-fold', () => {
    expect(machineAllowance(openOrder, 'WASHER')).toBe(2);
    expect(machineAllowance(openOrder, 'DRYER')).toBe(2);
  });

  it('gives a dry-only order dryers and no washers', () => {
    const dryOnly = { service: 'DRY_ONLY', loadCount: 3 };
    expect(machineAllowance(dryOnly, 'DRYER')).toBe(3);
    expect(machineAllowance(dryOnly, 'WASHER')).toBe(0);
  });

  it('gives imported old-service orders nothing', () => {
    expect(machineAllowance({ service: 'WASH', loadCount: 3 }, 'WASHER')).toBe(0);
    expect(machineAllowance({ service: 'WASH_DRY', loadCount: 3 }, 'DRYER')).toBe(0);
  });
});

describe('decideAssignment', () => {
  it('allows while allowance remains', () => {
    expect(decideAssignment(check({ usedOfType: 1 }))).toEqual({ allowed: true });
  });

  it.each([
    [{ order: null }, 'no-order'],
    [{ order: { ...openOrder, voided: true } }, 'voided'],
    [{ order: { ...openOrder, status: 'COMPLETED' } }, 'closed'],
    [{ order: { ...openOrder, status: 'audited' } }, 'closed'],
    [{ machine: { ...washer, enabled: false } }, 'machine-disabled'],
    [{ machine: { ...washer, assignedOrderId: 'T0009' } }, 'machine-taken'],
    [{ machine: { ...washer, runOrderId: 'T0009', runEndsAt: NOW + MIN } }, 'machine-running'],
    [{ usedOfType: 2 }, 'allowance-used'],
    [{ order: { ...openOrder, service: 'WASH' } }, 'allowance-used'],
  ] as const)('denies %o with %s', (overrides, reason) => {
    const decision = decideAssignment(check(overrides));
    expect(decision.allowed).toBe(false);
    if (!decision.allowed) {
      expect(decision.reason).toBe(reason);
      expect(decision.message.length).toBeGreaterThan(0);
    }
  });

  it('a third washer on a 2-load order is refused, the first dryer is not', () => {
    expect(decideAssignment(check({ usedOfType: 2 })).allowed).toBe(false);
    expect(decideAssignment(check({ machine: { ...washer, type: 'DRYER' }, usedOfType: 0, washedLoads: 1 })).allowed).toBe(
      true,
    );
  });

  it("a dryer waits for the load's washer, except on dry-only orders", () => {
    const dryer = { ...washer, type: 'DRYER' as const };
    expect(decideAssignment(check({ machine: dryer, usedOfType: 0, washedLoads: 0 }))).toMatchObject({
      allowed: false,
      reason: 'washer-first',
    });
    expect(decideAssignment(check({ machine: dryer, usedOfType: 1, washedLoads: 1 }))).toMatchObject({
      reason: 'washer-first',
    });
    expect(decideAssignment(check({ machine: dryer, usedOfType: 1, washedLoads: 2 })).allowed).toBe(true);
    expect(decideAssignment(check({ machine: dryer, usedOfType: 0, washedLoads: 0, washingLoads: 1 }))).toMatchObject({
      reason: 'washer-first',
      message: expect.stringContaining('still in the washer'),
    });
    const dryOnly = { ...openOrder, service: 'DRY_ONLY' };
    expect(decideAssignment(check({ order: dryOnly, machine: dryer, washedLoads: 0 })).allowed).toBe(true);
    expect(decideAssignment(check({ order: dryOnly, machine: washer })).allowed).toBe(false);
  });
});

describe('decideStart', () => {
  const assigned = { ...washer, assignedOrderId: 'T0001' };

  it('starts only a machine with an open order on it', () => {
    expect(decideStart(assigned, openOrder, NOW)).toEqual({ allowed: true });
    expect(decideStart(washer, null, NOW)).toMatchObject({ allowed: false, reason: 'not-assigned' });
    expect(decideStart(assigned, { ...openOrder, voided: true }, NOW)).toMatchObject({ allowed: false, reason: 'voided' });
    expect(decideStart(assigned, { ...openOrder, status: 'COMPLETED' }, NOW)).toMatchObject({ allowed: false, reason: 'closed' });
    expect(decideStart({ ...assigned, enabled: false }, openOrder, NOW)).toMatchObject({
      allowed: false,
      reason: 'machine-disabled',
    });
  });
});

describe('machine runs', () => {
  it('is in use until the run ends, and a finished run frees the machine', () => {
    const running = { ...washer, assignedOrderId: 'T0001', runOrderId: 'T0002', runEndsAt: NOW + 90 * 1000 };
    expect(isRunning(running, NOW)).toBe(true);
    expect(minutesLeft(running, NOW)).toBe(2);
    expect(decideStart(running, openOrder, NOW)).toMatchObject({ allowed: false, reason: 'machine-running' });
    expect(isRunning(running, NOW + 90 * 1000)).toBe(false);
    expect(decideStart(running, openOrder, NOW + 90 * 1000)).toEqual({ allowed: true });
  });

  it('with a running signal, is in use while the signal is on, whatever the countdown says', () => {
    const signalled = { ...washer, runOrderId: 'T0002', runEndsAt: NOW - MIN, signalSince: NOW - 12 * MIN - 5000 };
    expect(isRunning(signalled, NOW)).toBe(true);
    expect(minutesRunning(signalled, NOW)).toBe(12);
    expect(decideStart({ ...signalled, assignedOrderId: 'T0001' }, openOrder, NOW)).toMatchObject({
      allowed: false,
      message: expect.stringContaining('for 12 min'),
    });
    expect(isRunning({ ...signalled, signalSince: null }, NOW)).toBe(false);
  });

  it('a top-up adds its minutes to the end of the run', () => {
    expect(endAfterTopUp({ runEndsAt: NOW + 10 * MIN }, NOW, 5)).toBe(NOW + 15 * MIN);
    expect(endAfterTopUp({ runEndsAt: NOW + 10 * MIN }, NOW, 20)).toBe(NOW + 30 * MIN);
  });

  it("reads the shop's new-order top-up price by minutes, 0 when the length is not listed", () => {
    const list = [
      { minutes: 5, price: 2000 },
      { minutes: 30, price: 9000 },
    ];
    expect(shopPriceFor(list, 30)).toBe(9000);
    expect(shopPriceFor(list, 10)).toBe(0);
    expect(endAfterTopUp({ runEndsAt: NOW + 10 * MIN }, NOW, 30)).toBe(NOW + 40 * MIN);
  });
});

describe('decideTopUp', () => {
  const dryer = { ...washer, name: 'Dryer 1', type: 'DRYER' as const, runOrderId: 'T0001', runEndsAt: NOW + MIN };

  it('tops up a dryer only while it is still drying an open order', () => {
    expect(decideTopUp(dryer, openOrder, 2000, NOW)).toEqual({ allowed: true });
  });

  it.each([
    [{ ...washer, runOrderId: 'T0001' }, openOrder, 2000, 'not-a-dryer'],
    [dryer, openOrder, 0, 'no-top-up-price'],
    [{ ...dryer, runOrderId: null }, openOrder, 2000, 'no-run'],
    [{ ...dryer, runEndsAt: NOW }, openOrder, 2000, 'not-running'],
    [{ ...dryer, runEndsAt: null }, openOrder, 2000, 'not-running'],
    [{ ...dryer, enabled: false }, openOrder, 2000, 'machine-disabled'],
    [dryer, { ...openOrder, voided: true }, 2000, 'voided'],
    [dryer, { ...openOrder, status: 'COMPLETED' }, 2000, 'closed'],
  ] as const)('refuses %#: %s', (machine, order, price, reason) => {
    expect(decideTopUp(machine, order, price, NOW)).toMatchObject({ allowed: false, reason });
  });
});

describe('logged run time', () => {
  const row = { id: 7, runStartedAt: 1000, runEndedAt: null };

  it('is the measured length once the signal went off', () => {
    expect(loggedRunTime({ ...row, runEndedAt: 1000 + 12 * 60000 }, undefined, 0)).toEqual({ state: 'ran', ms: 12 * 60000 });
  });

  it('keeps counting only while the machine still runs this row', () => {
    const now = 1000 + 5 * 60000;
    expect(loggedRunTime(row, { runLogId: 7, signalSince: 1000 }, now)).toEqual({ state: 'running', ms: 5 * 60000 });
    expect(loggedRunTime(row, { runLogId: 8, signalSince: 1000 }, now)).toEqual({ state: 'end-not-seen' });
    expect(loggedRunTime(row, { runLogId: 7, signalSince: null }, now)).toEqual({ state: 'end-not-seen' });
    expect(loggedRunTime(row, undefined, now)).toEqual({ state: 'end-not-seen' });
  });

  it('is unknown when no running signal was seen', () => {
    expect(loggedRunTime({ ...row, runStartedAt: null }, { runLogId: 7, signalSince: 1000 }, 5000)).toBeNull();
  });

  it('reads in minutes and hours', () => {
    expect(formatRunLength(59000)).toBe('under 1 min');
    expect(formatRunLength(12 * 60000 + 59000)).toBe('12 min');
    expect(formatRunLength(60 * 60000)).toBe('1 h');
    expect(formatRunLength(65 * 60000)).toBe('1 h 5 min');
  });
});
