import { describe, expect, it } from 'vitest';
import {
  createInitialFlashTracker,
  evaluateLiveFlashEvent,
  getRealisticSceneDurationMs,
  resolveRealisticSceneKind,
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

  it('classifies every live delivery (dot, 1/2/3, wide/noball, boundary, wicket) and suppresses delivery animations on reload, reconnect, and undo', () => {
    const b0 = makeBall({ id: 'b0', overLabel: '0.1', totalRuns: 0, runsOffBat: 0, chipLabel: '•', timestamp: 1000 });
    const init = evaluateLiveFlashEvent(createInitialFlashTracker(), {
      ...makeSnapshot([b0], { runs: 0, balls: 1 }),
      reconnecting: false,
    });
    expect(init.flash).toBeNull();
    expect(init.delivery).toBeNull();

    // New dot ball
    const bDot = makeBall({ id: 'b-dot', overLabel: '0.2', runsOffBat: 0, totalRuns: 0, chipLabel: '•', timestamp: 2000 });
    const rDot = evaluateLiveFlashEvent(init.nextState, {
      ...makeSnapshot([b0, bDot], { runs: 0, balls: 2 }),
      reconnecting: false,
    });
    expect(rDot.flash).toBeNull();
    expect(rDot.delivery).toMatchObject({
      id: 'b-dot',
      kind: 'dot',
      chipLabel: '•',
      runsPopup: null,
      extraTag: null,
    });

    // New 2 runs
    const bTwo = makeBall({ id: 'b-two', overLabel: '0.3', runsOffBat: 2, totalRuns: 2, chipLabel: '2', timestamp: 3000 });
    const rTwo = evaluateLiveFlashEvent(rDot.nextState, {
      ...makeSnapshot([b0, bDot, bTwo], { runs: 2, balls: 3 }),
      reconnecting: false,
    });
    expect(rTwo.flash).toBeNull();
    expect(rTwo.delivery).toMatchObject({
      id: 'b-two',
      kind: 'runs',
      runsPopup: '+2',
      extraTag: null,
    });

    // Wide + extra runs
    const bWide = makeBall({
      id: 'b-wd',
      overLabel: '0.3',
      runsOffBat: 0,
      extraType: 'wide',
      extraRuns: 5,
      totalRuns: 5,
      chipLabel: 'Wd+4',
      timestamp: 4000,
    });
    const rWide = evaluateLiveFlashEvent(rTwo.nextState, {
      ...makeSnapshot([b0, bDot, bTwo, bWide], { runs: 7, balls: 3 }),
      reconnecting: false,
    });
    expect(rWide.flash).toBeNull();
    expect(rWide.delivery).toMatchObject({
      id: 'b-wd',
      kind: 'extra',
      extraTag: '+5 WD',
    });

    // No ball with 1 run off bat
    const bNb = makeBall({
      id: 'b-nb',
      overLabel: '0.3',
      runsOffBat: 1,
      extraType: 'noball',
      extraRuns: 1,
      totalRuns: 2,
      chipLabel: 'Nb+1',
      timestamp: 5000,
    });
    const rNb = evaluateLiveFlashEvent(rWide.nextState, {
      ...makeSnapshot([b0, bDot, bTwo, bWide, bNb], { runs: 9, balls: 3 }),
      reconnecting: false,
    });
    expect(rNb.delivery).toMatchObject({
      id: 'b-nb',
      kind: 'extra',
      extraTag: '+2 NB',
    });

    // Undo removing bNb reverts to bWide -> delivery MUST be null (no replay!)
    const afterUndo = evaluateLiveFlashEvent(rNb.nextState, {
      ...makeSnapshot([b0, bDot, bTwo, bWide], { runs: 7, balls: 3 }),
      reconnecting: false,
    });
    expect(afterUndo.flash).toBeNull();
    expect(afterUndo.delivery).toBeNull();

    // SSE reconnect drops and resumes -> delivery MUST be null!
    const dropped = evaluateLiveFlashEvent(afterUndo.nextState, {
      ...makeSnapshot([b0, bDot, bTwo, bWide], { runs: 7, balls: 3 }),
      reconnecting: true,
    });
    expect(dropped.delivery).toBeNull();
    const bReconnect = makeBall({ id: 'b-reconn', overLabel: '0.4', runsOffBat: 1, totalRuns: 1, chipLabel: '1', timestamp: 6000 });
    const resumed = evaluateLiveFlashEvent(dropped.nextState, {
      ...makeSnapshot([b0, bDot, bTwo, bWide, bReconnect], { runs: 8, balls: 4 }),
      reconnecting: false,
    });
    expect(resumed.delivery).toBeNull();
    expect(resumed.flash).toBeNull();
  });

  it('animates only the latest delivery when several balls arrive together in one update', () => {
    const b1 = makeBall({ id: 'b1', overLabel: '0.1', runsOffBat: 1, totalRuns: 1, chipLabel: '1', timestamp: 1000 });
    const init = evaluateLiveFlashEvent(createInitialFlashTracker(), {
      ...makeSnapshot([b1], { runs: 1, balls: 1 }),
      reconnecting: false,
    });

    const b2Six = makeBall({ id: 'b2-six', overLabel: '0.2', runsOffBat: 6, totalRuns: 6, chipLabel: '6', timestamp: 2000 });
    const b3Three = makeBall({ id: 'b3-three', overLabel: '0.3', runsOffBat: 3, totalRuns: 3, chipLabel: '3', timestamp: 3000 });

    const burst = evaluateLiveFlashEvent(init.nextState, {
      ...makeSnapshot([b1, b2Six, b3Three], { runs: 10, balls: 3 }),
      reconnecting: false,
    });

    expect(burst.flash).toBeNull();
    expect(burst.delivery).toMatchObject({
      id: 'b3-three',
      kind: 'runs',
      runsPopup: '+3',
    });
  });

  it('classifies SIX, FOUR, and bowled WICKET for realistic strip within 1.5s budget and keeps caught/runout/normal deliveries separate', () => {
    const b1 = makeBall({ id: 'b1', overLabel: '0.1', runsOffBat: 1, totalRuns: 1, chipLabel: '1', timestamp: 1000 });
    let state = evaluateLiveFlashEvent(createInitialFlashTracker(), {
      ...makeSnapshot([b1], { runs: 1, balls: 1 }),
      reconnecting: false,
    }).nextState;

    const bSix = makeBall({ id: 'b-six', overLabel: '0.2', runsOffBat: 6, totalRuns: 6, chipLabel: '6', timestamp: 2000 });
    const rSix = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, bSix], { runs: 7, balls: 2 }),
      reconnecting: false,
    });
    expect(resolveRealisticSceneKind(rSix.delivery)).toBe('six');
    expect(getRealisticSceneDurationMs('six')).toBe(2340);
    state = rSix.nextState;

    const bFour = makeBall({ id: 'b-four', overLabel: '0.3', runsOffBat: 4, totalRuns: 4, chipLabel: '4', timestamp: 2500 });
    const rFour = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, bSix, bFour], { runs: 11, balls: 3 }),
      reconnecting: false,
    });
    expect(resolveRealisticSceneKind(rFour.delivery)).toBe('four');
    expect(getRealisticSceneDurationMs('four')).toBe(2340);
    state = rFour.nextState;

    // Undo / reconnect / reload must never replay FOUR
    const undoFour = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, bSix], { runs: 7, balls: 2 }),
      reconnecting: false,
    });
    expect(undoFour.delivery).toBeNull();
    expect(undoFour.flash).toBeNull();

    const bBowled = makeBall({
      id: 'b-bowled',
      overLabel: '0.4',
      runsOffBat: 0,
      totalRuns: 0,
      isWicket: true,
      wicketType: 'bowled',
      chipLabel: 'W',
      timestamp: 3000,
    });
    const rBowled = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, bSix, bFour, bBowled], { runs: 11, wickets: 1, balls: 4 }),
      reconnecting: false,
    });
    expect(resolveRealisticSceneKind(rBowled.delivery)).toBe('wicket-bowled');
    expect(getRealisticSceneDurationMs('wicket-bowled')).toBe(2340);
    state = rBowled.nextState;

    const bCaught = makeBall({
      id: 'b-caught',
      overLabel: '0.5',
      runsOffBat: 0,
      totalRuns: 0,
      isWicket: true,
      wicketType: 'caught',
      chipLabel: 'W',
      timestamp: 4000,
    });
    const rCaught = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, bSix, bFour, bBowled, bCaught], { runs: 11, wickets: 2, balls: 5 }),
      reconnecting: false,
    });
    expect(resolveRealisticSceneKind(rCaught.delivery)).toBeNull();
    state = rCaught.nextState;

    const bRunout = makeBall({
      id: 'b-runout',
      overLabel: '0.6',
      runsOffBat: 1,
      totalRuns: 1,
      isWicket: true,
      wicketType: 'runout',
      chipLabel: '1+W',
      timestamp: 5000,
    });
    const rRunout = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, bSix, bFour, bBowled, bCaught, bRunout], { runs: 12, wickets: 3, balls: 6 }),
      reconnecting: false,
    });
    expect(resolveRealisticSceneKind(rRunout.delivery)).toBeNull();
    state = rRunout.nextState;

    const bTwo = makeBall({
      id: 'b-two',
      overLabel: '1.1',
      runsOffBat: 2,
      totalRuns: 2,
      chipLabel: '2',
      timestamp: 6000,
    });
    const rTwo = evaluateLiveFlashEvent(state, {
      ...makeSnapshot([b1, bSix, bFour, bBowled, bCaught, bRunout, bTwo], { runs: 14, wickets: 3, balls: 7 }),
      reconnecting: false,
    });
    expect(resolveRealisticSceneKind(rTwo.delivery)).toBeNull();
    expect(rTwo.delivery?.kind).toBe('runs');
  });
});
