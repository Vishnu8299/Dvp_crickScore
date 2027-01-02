import { describe, expect, it } from 'vitest';
import {
  createInitialFlashTracker,
  evaluateLiveFlashEvent,
} from './flashEvent';
import type { BallEvent, Innings, Match } from '../types';

function makeBall(overrides: Partial<BallEvent> = {}): BallEvent {
  return {
    id: 'ball-1',
    over: 1,
    ballInOver: 1,
    overLabel: '0.1',
    runsOffBat: 1,
    extraRuns: 0,
    totalRuns: 1,
    isWicket: false,
    batterId: 'p1',
    batterName: 'Batter 1',
    bowlerId: 'b1',
    bowlerName: 'Bowler 1',
    chipLabel: '1',
    commentary: '1 run',
    timestamp: 1000,
    ...overrides,
  };
}

function makeSnapshot(
  recentBalls: BallEvent[],
  overrides: Partial<Innings> = {},
): { match: Match; innings: Innings } {
  const innings: Innings = {
    inningsNumber: 1,
    battingTeamId: 't1',
    battingTeamName: 'Team A',
    battingTeamShort: 'TMA',
    bowlingTeamId: 't2',
    bowlingTeamName: 'Team B',
    bowlingTeamShort: 'TMB',
    runs: 10,
    wickets: 0,
    balls: recentBalls.length,
    maxOvers: 10,
    extras: { wides: 0, noBalls: 0, byes: 0, total: 0 },
    batters: [],
    strikerId: 'p1',
    nonStrikerId: 'p2',
    bowlers: [],
    currentBowlerId: 'b1',
    nextBatterIndex: 2,
    battingOrder: [],
    bowlingOrder: [],
    recentBalls,
    isComplete: false,
    ...overrides,
  };
  const match: Match = {
    id: 'm1',
    matchNumber: 1,
    stage: 'League',
    status: 'live',
    teamAId: 't1',
    teamAName: 'Team A',
    teamAShort: 'TMA',
    teamBId: 't2',
    teamBName: 'Team B',
    teamBShort: 'TMB',
    venue: 'DVPPL Ground',
    startTime: '2027-01-02T10:00:00+05:30',
    innings: [innings],
    currentInningsIndex: 0,
  };
  return { match, innings };
}

describe('evaluateLiveFlashEvent', () => {
  it('never animates on initial load or page reload even if latest ball is SIX, FOUR, or WICKET', () => {
    const sixBall = makeBall({
      id: 'ball-six-existing',
      runsOffBat: 6,
      totalRuns: 6,
      chipLabel: '6',
      timestamp: 5000,
    });
    const { match, innings } = makeSnapshot([sixBall], { runs: 16, balls: 4 });

    const r1 = evaluateLiveFlashEvent(createInitialFlashTracker(), {
      match,
      innings,
      reconnecting: false,
    });
    expect(r1.flash).toBeNull();

    // Subsequent render with exact same ball (reload/re-emit) stays null
    const r2 = evaluateLiveFlashEvent(r1.nextState, {
      match,
      innings,
      reconnecting: false,
    });
    expect(r2.flash).toBeNull();
  });

  it('triggers FOUR, SIX, WICKET, and RUN OUT only on genuinely new live deliveries', () => {
    const b1 = makeBall({ id: 'b1', overLabel: '0.1', timestamp: 1000 });
    const s0 = makeSnapshot([b1], { runs: 1, balls: 1 });
    let state = evaluateLiveFlashEvent(createInitialFlashTracker(), {
      ...s0,
      reconnecting: false,
    }).nextState;

    const b2 = makeBall({
      id: 'b2',
      overLabel: '0.2',
      runsOffBat: 4,
      totalRuns: 4,
      chipLabel: '4',
      timestamp: 2000,
    });
    const s2 = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, b2], { runs: 5, balls: 2 }),
      reconnecting: false,
    });
    expect(s2.flash).toEqual({ id: 'b2', label: 'FOUR!', tone: 'four' });
    state = s2.nextState;

    const b3 = makeBall({
      id: 'b3',
      overLabel: '0.3',
      runsOffBat: 6,
      totalRuns: 6,
      chipLabel: '6',
      timestamp: 3000,
    });
    const s3 = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, b2, b3], { runs: 11, balls: 3 }),
      reconnecting: false,
    });
    expect(s3.flash).toEqual({ id: 'b3', label: 'SIX!', tone: 'six' });
    state = s3.nextState;

    const b4 = makeBall({
      id: 'b4',
      overLabel: '0.4',
      runsOffBat: 0,
      totalRuns: 0,
      isWicket: true,
      wicketType: 'runout',
      chipLabel: 'W',
      timestamp: 4000,
    });
    const s4 = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, b2, b3, b4], { runs: 11, wickets: 1, balls: 4 }),
      reconnecting: false,
    });
    expect(s4.flash).toEqual({ id: 'b4', label: 'RUN OUT!', tone: 'wicket' });
  });

  it('never replays animation on undo (including undoing onto an earlier SIX), and animates a fresh boundary after undo', () => {
    const b1 = makeBall({
      id: 'b1',
      overLabel: '0.1',
      runsOffBat: 6,
      totalRuns: 6,
      chipLabel: '6',
      timestamp: 1000,
    });
    let state = evaluateLiveFlashEvent(createInitialFlashTracker(), {
      ...makeSnapshot([b1], { runs: 6, balls: 1 }),
      reconnecting: false,
    }).nextState;

    const b2 = makeBall({
      id: 'b2',
      overLabel: '0.2',
      runsOffBat: 1,
      totalRuns: 1,
      chipLabel: '1',
      timestamp: 2000,
    });
    state = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, b2], { runs: 7, balls: 2 }),
      reconnecting: false,
    }).nextState;

    // Undo removes b2 -> latestBall is now b1 (which was a SIX!). Must NOT animate!
    const afterUndo = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1], { runs: 6, balls: 1 }),
      reconnecting: false,
    });
    expect(afterUndo.flash).toBeNull();
    state = afterUndo.nextState;

    // Even if server recreated b1 with a brand-new ID on undo, rolled-back counts still block animation
    const afterUndoNewId = evaluateLiveFlashEvent(
      state,
      {
        ...makeSnapshot(
          [
            makeBall({
              id: 'b0-rewritten',
              overLabel: '0.1',
              runsOffBat: 4,
              totalRuns: 4,
              chipLabel: '4',
              timestamp: 900,
            }),
          ],
          { runs: 4, balls: 1 },
        ),
        reconnecting: false,
      },
    );
    expect(afterUndoNewId.flash).toBeNull();

    // Subsequent fresh live SIX after undo DOES animate normally
    const bNext = makeBall({
      id: 'b3-fresh',
      overLabel: '0.2',
      runsOffBat: 6,
      totalRuns: 6,
      chipLabel: '6',
      timestamp: 3000,
    });
    const afterRescore = evaluateLiveFlashEvent(afterUndo.nextState, {
      ...makeSnapshot([b1, bNext], { runs: 12, balls: 2 }),
      reconnecting: false,
    });
    expect(afterRescore.flash).toEqual({
      id: 'b3-fresh',
      label: 'SIX!',
      tone: 'six',
    });
  });

  it('never animates during SSE disconnect or on SSE reconnect init snapshot', () => {
    const b1 = makeBall({ id: 'b1', overLabel: '0.1', timestamp: 1000 });
    let state = evaluateLiveFlashEvent(createInitialFlashTracker(), {
      ...makeSnapshot([b1], { runs: 1, balls: 1 }),
      reconnecting: false,
    }).nextState;

    // Connection drops (reconnecting = true), even if latest payload contains a SIX
    const b2DuringDrop = makeBall({
      id: 'b2-missed',
      overLabel: '0.2',
      runsOffBat: 6,
      totalRuns: 6,
      chipLabel: '6',
      timestamp: 2000,
    });
    const whileDropping = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, b2DuringDrop], { runs: 7, balls: 2 }),
      reconnecting: true,
    });
    expect(whileDropping.flash).toBeNull();
    state = whileDropping.nextState;

    // Connection briefly has null match/innings while reconnecting
    const whileNull = evaluateLiveFlashEvent(state, {
      match: null,
      innings: null,
      reconnecting: true,
    });
    expect(whileNull.flash).toBeNull();
    state = whileNull.nextState;

    // SSE reconnects (reconnecting -> false) and delivers init state containing a WICKET
    const b3Init = makeBall({
      id: 'b3-init-after-reconnect',
      overLabel: '0.3',
      runsOffBat: 0,
      totalRuns: 0,
      isWicket: true,
      chipLabel: 'W',
      timestamp: 3000,
    });
    const onReconnectInit = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, b2DuringDrop, b3Init], {
        runs: 7,
        wickets: 1,
        balls: 3,
      }),
      reconnecting: false,
    });
    expect(onReconnectInit.flash).toBeNull();
    state = onReconnectInit.nextState;

    // Next genuine live ball AFTER reconnect settled animates normally
    const b4Live = makeBall({
      id: 'b4-live',
      overLabel: '0.4',
      runsOffBat: 4,
      totalRuns: 4,
      chipLabel: '4',
      timestamp: 4000,
    });
    const liveAfterReconnect = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, b2DuringDrop, b3Init, b4Live], {
        runs: 11,
        wickets: 1,
        balls: 4,
      }),
      reconnecting: false,
    });
    expect(liveAfterReconnect.flash).toEqual({
      id: 'b4-live',
      label: 'FOUR!',
      tone: 'four',
    });
  });
});
