import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Match } from '../types';

vi.mock('../lib/firebase', () => ({
  auth: {
    currentUser: {
      getIdToken: vi.fn().mockResolvedValue('mock-token'),
    },
  },
  googleProvider: {},
  isFirebaseConfigured: true,
}));

function makeMatch(version = 1): Match & { version: number } {
  return {
    id: 'm-offline',
    matchNumber: 1,
    stage: 'Group Stage',
    status: 'live',
    teamAId: 't1',
    teamAName: 'Team A',
    teamAShort: 'TMA',
    teamBId: 't2',
    teamBName: 'Team B',
    teamBShort: 'TMB',
    venue: 'Ground',
    startTime: '2026-12-17T09:30:00+05:30',
    version,
    currentInningsIndex: 0,
    innings: [
      {
        inningsNumber: 1,
        battingTeamId: 't1',
        battingTeamName: 'Team A',
        battingTeamShort: 'TMA',
        bowlingTeamId: 't2',
        bowlingTeamName: 'Team B',
        bowlingTeamShort: 'TMB',
        runs: 0,
        wickets: 0,
        balls: 0,
        maxOvers: 10,
        extras: { wides: 0, noBalls: 0, byes: 0, total: 0 },
        batters: [
          {
            playerId: 'p1',
            name: 'P1',
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            isOut: false,
          },
          {
            playerId: 'p2',
            name: 'P2',
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            isOut: false,
          },
        ],
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlers: [
          {
            playerId: 'b1',
            name: 'B1',
            balls: 0,
            maidens: 0,
            runsConceded: 0,
            wickets: 0,
            wides: 0,
            noBalls: 0,
          },
        ],
        currentBowlerId: 'b1',
        nextBatterIndex: 2,
        battingOrder: [
          { playerId: 'p1', name: 'P1' },
          { playerId: 'p2', name: 'P2' },
        ],
        bowlingOrder: [{ playerId: 'b1', name: 'B1' }],
        recentBalls: [],
        isComplete: false,
      },
    ],
  };
}

describe('Offline scorer queue with wide + additional runs', () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    vi.resetModules();
    storage.clear();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: {
          getItem: (k: string) => storage.get(k) ?? null,
          setItem: (k: string, v: string) => storage.set(k, v),
          removeItem: (k: string) => storage.delete(k),
        },
        addEventListener: vi.fn(),
      },
      configurable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: false },
      configurable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('queues wide deliveries with additionalRuns while offline and replays them in order on reconnect', async () => {
    const api = await import('./api');

    // Queue wide, leg-bye, and overthrow deliveries while offline
    await api.recordBall('m-offline', { extraType: 'wide', additionalRuns: 2 });
    await api.recordBall('m-offline', {
      deliveryType: 'legbye',
      extraType: 'legbye',
      completedRuns: 1,
      overthrowRuns: 2,
    });

    const savedRaw = storage.get('dvppl-scorer-queue');
    expect(savedRaw).toBeTruthy();
    const saved = JSON.parse(savedRaw!);
    expect(saved).toHaveLength(2);
    expect(saved[0].ballInput).toEqual({ extraType: 'wide', additionalRuns: 2 });
    expect(saved[1].ballInput).toEqual({
      deliveryType: 'legbye',
      extraType: 'legbye',
      completedRuns: 1,
      overthrowRuns: 2,
    });
    await api.recordBall('m-offline', {
      deliveryType: 'normal',
      completedRuns: 1,
      overthrowRuns: 1,
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: 'lga-p2',
      crossedAtWicket: true,
      nextBatterId: 'lga-p3',
    });

    // Restore network and mock fetch for replay
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true,
    });

    const sentBodies: Array<Record<string, unknown>> = [];
    let currentVersion = 1;

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/api/matches/m-offline') && (!init || !init.method || init.method === 'GET')) {
        return new Response(JSON.stringify(makeMatch(currentVersion)), { status: 200 });
      }
      if (url.endsWith('/api/matches/m-offline/ball') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        sentBodies.push(body);
        expect(body.version).toBe(currentVersion);
        currentVersion += 1;
        return new Response(JSON.stringify(makeMatch(currentVersion)), { status: 200 });
      }
      return new Response('[]', { status: 200 });
    });

    vi.stubGlobal('fetch', fetchMock);

    await api.flushOfflineQueue();

    expect(sentBodies).toEqual([
      { extraType: 'wide', additionalRuns: 2, version: 1 },
      {
        deliveryType: 'legbye',
        extraType: 'legbye',
        completedRuns: 1,
        overthrowRuns: 2,
        version: 2,
      },
      {
        deliveryType: 'normal',
        completedRuns: 1,
        overthrowRuns: 1,
        isWicket: true,
        wicketType: 'runout',
        dismissedBatterId: 'lga-p2',
        crossedAtWicket: true,
        nextBatterId: 'lga-p3',
        version: 3,
      },
    ]);
    expect(JSON.parse(storage.get('dvppl-scorer-queue')!)).toEqual([]);
  });

  it('serializes recordBall before immediate changeBowler and retries changeBowler on 409 conflict', async () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true,
    });

    const api = await import('./api');

    let serverVersion = 5;
    let bowlerAttempts = 0;
    const observedCalls: Array<{ endpoint: string; version?: number }> = [];

    let releaseBall!: () => void;
    const ballGate = new Promise<void>((resolve) => {
      releaseBall = resolve;
    });

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/api/matches') && (!init || !init.method || init.method === 'GET')) {
        return new Response(JSON.stringify([makeMatch(serverVersion)]), { status: 200 });
      }
      if (url.endsWith('/api/matches/m-offline') && (!init || !init.method || init.method === 'GET')) {
        return new Response(JSON.stringify(makeMatch(serverVersion)), { status: 200 });
      }
      if (url.endsWith('/api/matches/m-offline/ball')) {
        await ballGate;
        const body = JSON.parse(String(init?.body));
        observedCalls.push({ endpoint: 'ball', version: body.version });
        serverVersion += 1;
        return new Response(JSON.stringify(makeMatch(serverVersion)), { status: 200 });
      }
      if (url.endsWith('/api/matches/m-offline/bowler')) {
        const body = JSON.parse(String(init?.body));
        observedCalls.push({ endpoint: 'bowler', version: body.version });
        bowlerAttempts += 1;
        if (bowlerAttempts === 1 && body.version !== serverVersion) {
          return new Response(
            JSON.stringify({ detail: 'Stale match version' }),
            { status: 409 },
          );
        }
        serverVersion += 1;
        return new Response(JSON.stringify(makeMatch(serverVersion)), { status: 200 });
      }
      return new Response('[]', { status: 200 });
    });

    vi.stubGlobal('fetch', fetchMock);

    // Seed matchesCache via public changeBowler -> returns version 5
    await api.changeBowler('m-offline', 'b1');
    observedCalls.length = 0;
    bowlerAttempts = 0;

    // Trigger ball + immediate changeBowler before ball resolves
    const ballPromise = api.recordBall('m-offline', { runsOffBat: 1 });
    const bowlerPromise = api.changeBowler('m-offline', 'b2');

    releaseBall();
    await Promise.all([ballPromise, bowlerPromise]);

    expect(observedCalls).toEqual([
      { endpoint: 'ball', version: 6 },
      { endpoint: 'bowler', version: 7 },
    ]);

    // Simulate external version bump (8 -> 9) without client knowing: 409 triggers refresh + retry
    serverVersion = 9;
    bowlerAttempts = 0;
    observedCalls.length = 0;

    await api.changeBowler('m-offline', 'b3');
    expect(observedCalls).toEqual([
      { endpoint: 'bowler', version: 8 },
      { endpoint: 'bowler', version: 9 },
    ]);
  });
});

describe('Cold-start limited retry with backoff', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: {
          getItem: () => null,
          setItem: () => {},
          removeItem: () => {},
        },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      },
      configurable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('retries transient 503 responses with backoff and recovers without manual refresh', async () => {
    const api = await import('./api');
    let attempts = 0;

    const fetchMock = vi.fn(async () => {
      attempts += 1;
      if (attempts < 3) {
        return new Response('Waking up', { status: 503 });
      }
      return new Response(JSON.stringify([{ id: 'm1' }]), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const promise = api.fetchResponseWithRetry(
      'http://localhost:8001/api/matches',
      'matches',
    );

    await vi.advanceTimersByTimeAsync(api.COLD_START_RETRY_DELAYS_MS[0]);
    await vi.advanceTimersByTimeAsync(api.COLD_START_RETRY_DELAYS_MS[1]);

    const res = await promise;
    expect(res.status).toBe(200);
    expect(attempts).toBe(3);
  });

  it('stops retrying after the bounded backoff schedule and does not retry 404', async () => {
    const api = await import('./api');
    let attempts = 0;

    const fetchMock = vi.fn(async () => {
      attempts += 1;
      return new Response('Service Unavailable', { status: 503 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const promise = api.fetchResponseWithRetry(
      'http://localhost:8001/api/teams',
      'teams',
    );
    const assertion = expect(promise).rejects.toThrow(
      'Server error (503) loading teams.',
    );

    for (const delay of api.COLD_START_RETRY_DELAYS_MS) {
      await vi.advanceTimersByTimeAsync(delay);
    }

    await assertion;
    expect(attempts).toBe(1 + api.COLD_START_RETRY_DELAYS_MS.length);

    // 404 should return immediately without retries
    fetchMock.mockClear();
    fetchMock.mockImplementationOnce(
      async () => new Response('Not Found', { status: 404 }),
    );
    const notFoundRes = await api.fetchResponseWithRetry(
      'http://localhost:8001/api/players/missing/history',
      'player history',
    );
    expect(notFoundRes.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
