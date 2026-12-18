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
});
