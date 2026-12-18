import { describe, expect, it } from 'vitest';
import type { Innings } from '../types';
import {
  applyBall,
  canBowlerBowl,
  getEligibleBowlers,
  MAX_OVERS_PER_INNINGS,
} from './scoring';

function createTestInnings(overrides: Partial<Innings> = {}): Innings {
  const battingOrder = Array.from({ length: 11 }, (_, i) => ({
    playerId: `bat-${i + 1}`,
    name: `Batter ${i + 1}`,
  }));
  const bowlingOrder = Array.from({ length: 5 }, (_, i) => ({
    playerId: `bowl-${i + 1}`,
    name: `Bowler ${i + 1}`,
  }));

  return {
    inningsNumber: 1,
    battingTeamId: 'team-a',
    battingTeamName: 'Team A',
    battingTeamShort: 'TMA',
    bowlingTeamId: 'team-b',
    bowlingTeamName: 'Team B',
    bowlingTeamShort: 'TMB',
    runs: 0,
    wickets: 0,
    balls: 0,
    maxOvers: MAX_OVERS_PER_INNINGS,
    extras: { wides: 0, noBalls: 0, byes: 0, total: 0 },
    batters: [
      {
        playerId: 'bat-1',
        name: 'Batter 1',
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
      },
      {
        playerId: 'bat-2',
        name: 'Batter 2',
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
      },
    ],
    strikerId: 'bat-1',
    nonStrikerId: 'bat-2',
    bowlers: [
      {
        playerId: 'bowl-1',
        name: 'Bowler 1',
        balls: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
      },
    ],
    currentBowlerId: 'bowl-1',
    nextBatterIndex: 2,
    battingOrder,
    bowlingOrder,
    recentBalls: [],
    isComplete: false,
    ...overrides,
  };
}

describe('T10 scoring engine (applyBall)', () => {
  it('rotates strike on odd runs and keeps strike on even runs', () => {
    let inn = createTestInnings();

    inn = applyBall(inn, { runsOffBat: 1 });
    expect(inn.runs).toBe(1);
    expect(inn.balls).toBe(1);
    expect(inn.strikerId).toBe('bat-2');
    expect(inn.nonStrikerId).toBe('bat-1');

    inn = applyBall(inn, { runsOffBat: 2 });
    expect(inn.runs).toBe(3);
    expect(inn.strikerId).toBe('bat-2');

    inn = applyBall(inn, { runsOffBat: 3 });
    expect(inn.runs).toBe(6);
    expect(inn.strikerId).toBe('bat-1');
  });

  it('rotates strike at the end of an over', () => {
    let inn = createTestInnings();
    for (let i = 0; i < 5; i += 1) {
      inn = applyBall(inn, { runsOffBat: 0 });
    }
    expect(inn.balls).toBe(5);
    expect(inn.strikerId).toBe('bat-1');

    // 6th ball is a dot -> over ends and strike rotates
    inn = applyBall(inn, { runsOffBat: 0 });
    expect(inn.balls).toBe(6);
    expect(inn.strikerId).toBe('bat-2');
    expect(inn.nonStrikerId).toBe('bat-1');

    // Odd run on 6th ball rotates for run AND rotates for over end -> same striker stays
    let inn2 = createTestInnings();
    for (let i = 0; i < 5; i += 1) {
      inn2 = applyBall(inn2, { runsOffBat: 0 });
    }
    inn2 = applyBall(inn2, { runsOffBat: 1 });
    expect(inn2.balls).toBe(6);
    expect(inn2.strikerId).toBe('bat-1');
  });

  it('awards 1 run for wide and no-ball without counting legal balls, and handles no-ball with bat runs', () => {
    let inn = createTestInnings();

    inn = applyBall(inn, { extraType: 'wide' });
    expect(inn.runs).toBe(1);
    expect(inn.balls).toBe(0);
    expect(inn.extras.wides).toBe(1);
    expect(inn.extras.total).toBe(1);
    expect(inn.batters[0].balls).toBe(0);
    expect(inn.bowlers[0].balls).toBe(0);
    expect(inn.bowlers[0].runsConceded).toBe(1);
    // 1 total run on wide rotates strike
    expect(inn.strikerId).toBe('bat-2');

    inn = applyBall(inn, { extraType: 'noball', runsOffBat: 4 });
    expect(inn.runs).toBe(6);
    expect(inn.balls).toBe(0);
    expect(inn.extras.noBalls).toBe(1);
    expect(inn.extras.total).toBe(2);
    // bat-2 faced the no-ball
    expect(inn.batters[1].runs).toBe(4);
    expect(inn.batters[1].fours).toBe(1);
    expect(inn.batters[1].balls).toBe(1);
    expect(inn.bowlers[0].balls).toBe(0);
    expect(inn.bowlers[0].runsConceded).toBe(6);
  });

  it('handles wide + additional runs (1..4 extras, legal balls, bowler conceded, strike rotation, chase)', () => {
    // Wide + 0 additional = 1 extra, strike rotates (1 is odd)
    let inn = createTestInnings();
    inn = applyBall(inn, { extraType: 'wide', additionalRuns: 0 });
    expect(inn.runs).toBe(1);
    expect(inn.extras.wides).toBe(1);
    expect(inn.balls).toBe(0);
    expect(inn.bowlers[0].runsConceded).toBe(1);
    expect(inn.strikerId).toBe('bat-2');

    // Wide + 1 additional = 2 extras, strike stays (2 is even)
    inn = createTestInnings();
    inn = applyBall(inn, { extraType: 'wide', additionalRuns: 1 });
    expect(inn.runs).toBe(2);
    expect(inn.extras.wides).toBe(2);
    expect(inn.balls).toBe(0);
    expect(inn.bowlers[0].runsConceded).toBe(2);
    expect(inn.strikerId).toBe('bat-1');

    // Wide + 2 additional = 3 extras, strike rotates (3 is odd)
    inn = createTestInnings();
    inn = applyBall(inn, { extraType: 'wide', additionalRuns: 2 });
    expect(inn.runs).toBe(3);
    expect(inn.extras.wides).toBe(3);
    expect(inn.balls).toBe(0);
    expect(inn.bowlers[0].runsConceded).toBe(3);
    expect(inn.strikerId).toBe('bat-2');

    // Wide + 3 additional = 4 extras, strike stays (4 is even)
    inn = createTestInnings();
    inn = applyBall(inn, { extraType: 'wide', additionalRuns: 3 });
    expect(inn.runs).toBe(4);
    expect(inn.extras.wides).toBe(4);
    expect(inn.balls).toBe(0);
    expect(inn.bowlers[0].runsConceded).toBe(4);
    expect(inn.strikerId).toBe('bat-1');

    // Wide + additional runs finishes chase when target is passed
    let chase = createTestInnings({
      inningsNumber: 2,
      target: 50,
      runs: 47,
    });
    chase = applyBall(chase, { extraType: 'wide', additionalRuns: 2 });
    expect(chase.runs).toBe(50);
    expect(chase.balls).toBe(0);
    expect(chase.isComplete).toBe(true);
  });

  it('supports Bye 1, 2, 3, and 4 as legal deliveries without bowler charge or batter runs', () => {
    for (const runs of [1, 2, 3, 4]) {
      let inn = createTestInnings();
      inn = applyBall(inn, { deliveryType: 'bye', completedRuns: runs });
      expect(inn.runs).toBe(runs);
      expect(inn.balls).toBe(1);
      expect(inn.extras.byes).toBe(runs);
      expect(inn.extras.total).toBe(runs);
      expect(inn.batters[0].runs).toBe(0);
      expect(inn.batters[0].balls).toBe(1);
      expect(inn.bowlers[0].balls).toBe(1);
      expect(inn.bowlers[0].runsConceded).toBe(0);
      expect(inn.strikerId).toBe(runs % 2 === 1 ? 'bat-2' : 'bat-1');
      const evt = inn.recentBalls[0];
      expect(evt.deliveryType).toBe('bye');
      expect(evt.byeRuns).toBe(runs);
      expect(evt.legalBall).toBe(true);
      expect(evt.wideRuns).toBeUndefined();
      expect(evt.legByeRuns).toBeUndefined();
    }
  });

  it('supports Leg Bye 1, 2, 3, and 4 as legal deliveries without bowler charge or batter runs', () => {
    for (const runs of [1, 2, 3, 4]) {
      let inn = createTestInnings();
      inn = applyBall(inn, { deliveryType: 'legbye', completedRuns: runs });
      expect(inn.runs).toBe(runs);
      expect(inn.balls).toBe(1);
      expect(inn.extras.legByes).toBe(runs);
      expect(inn.extras.total).toBe(runs);
      expect(inn.batters[0].runs).toBe(0);
      expect(inn.batters[0].balls).toBe(1);
      expect(inn.bowlers[0].balls).toBe(1);
      expect(inn.bowlers[0].runsConceded).toBe(0);
      expect(inn.strikerId).toBe(runs % 2 === 1 ? 'bat-2' : 'bat-1');
      const evt = inn.recentBalls[0];
      expect(evt.deliveryType).toBe('legbye');
      expect(evt.legByeRuns).toBe(runs);
      expect(evt.legalBall).toBe(true);
      expect(evt.byeRuns).toBeUndefined();
    }
  });

  it('allocates Overthrows according to Laws of Cricket across normal, bye, leg bye, wide, and no-ball', () => {
    // 1. Normal delivery: 1 completed + 2 overthrow = 3 batter runs, bowler concedes 3, rotates strike
    let norm = applyBall(createTestInnings(), {
      deliveryType: 'normal',
      batterRuns: 1,
      overthrowRuns: 2,
    });
    expect(norm.runs).toBe(3);
    expect(norm.balls).toBe(1);
    expect(norm.extras.total).toBe(0);
    expect(norm.batters[0].runs).toBe(3);
    expect(norm.bowlers[0].runsConceded).toBe(3);
    expect(norm.strikerId).toBe('bat-2');
    expect(norm.recentBalls[0].commentary).toContain('including overthrows');

    // Normal delivery with crossedAtThrow (+1 completed run) + 4 overthrow = 5 runs
    let crossed = applyBall(createTestInnings(), {
      deliveryType: 'normal',
      batterRuns: 0,
      overthrowRuns: 4,
      crossedAtThrow: true,
    });
    expect(crossed.runs).toBe(5);
    expect(crossed.batters[0].runs).toBe(5);
    expect(crossed.batters[0].fours).toBe(0);
    expect(crossed.strikerId).toBe('bat-2');

    // 2. Bye + Overthrow: 1 bye + 2 overthrow = 3 byes, 0 batter, 0 bowler
    let byeOt = applyBall(createTestInnings(), {
      deliveryType: 'bye',
      completedRuns: 1,
      overthrowRuns: 2,
    });
    expect(byeOt.runs).toBe(3);
    expect(byeOt.extras.byes).toBe(3);
    expect(byeOt.batters[0].runs).toBe(0);
    expect(byeOt.bowlers[0].runsConceded).toBe(0);
    expect(byeOt.strikerId).toBe('bat-2');

    // 3. Leg Bye + Overthrow: 2 leg byes + 2 overthrow = 4 leg byes, strike stays
    let lbOt = applyBall(createTestInnings(), {
      deliveryType: 'legbye',
      completedRuns: 2,
      overthrowRuns: 2,
    });
    expect(lbOt.runs).toBe(4);
    expect(lbOt.extras.legByes).toBe(4);
    expect(lbOt.batters[0].runs).toBe(0);
    expect(lbOt.bowlers[0].runsConceded).toBe(0);
    expect(lbOt.strikerId).toBe('bat-1');

    // 4. Wide + Overthrow: 1 penalty + 1 completed + 2 overthrow = 4 wides, illegal ball, bowler concedes 4
    let wdOt = applyBall(createTestInnings(), {
      deliveryType: 'wide',
      additionalRuns: 1,
      overthrowRuns: 2,
    });
    expect(wdOt.runs).toBe(4);
    expect(wdOt.balls).toBe(0);
    expect(wdOt.extras.wides).toBe(4);
    expect(wdOt.bowlers[0].runsConceded).toBe(4);
    expect(wdOt.strikerId).toBe('bat-1');

    // 5. No Ball + Overthrow (hit by bat): 1 NB + (1 bat + 2 overthrow = 3 batter) = 4 total, bowler concedes 4, rotates strike
    let nbHitOt = applyBall(createTestInnings(), {
      deliveryType: 'noball',
      batterRuns: 1,
      overthrowRuns: 2,
    });
    expect(nbHitOt.runs).toBe(4);
    expect(nbHitOt.balls).toBe(0);
    expect(nbHitOt.extras.noBalls).toBe(1);
    expect(nbHitOt.batters[0].runs).toBe(3);
    expect(nbHitOt.bowlers[0].runsConceded).toBe(4);
    expect(nbHitOt.strikerId).toBe('bat-2');

    // No Ball + Overthrow (not hit by bat): 1 NB + 2 byes = 3 total extras, 0 batter, bowler concedes 1
    let nbMissOt = applyBall(createTestInnings(), {
      deliveryType: 'noball',
      batterRuns: 0,
      overthrowRuns: 2,
    });
    expect(nbMissOt.runs).toBe(3);
    expect(nbMissOt.extras.noBalls).toBe(1);
    expect(nbMissOt.extras.byes).toBe(2);
    expect(nbMissOt.batters[0].runs).toBe(0);
    expect(nbMissOt.bowlers[0].runsConceded).toBe(1);
  });

  it('still rejects LBW dismissals under DVPPL T10 rules', () => {
    const inn = createTestInnings();
    expect(() =>
      applyBall(inn, { isWicket: true, wicketType: 'lbw' as never }),
    ).toThrow(/lbw/i);
  });

  it('handles wickets and brings in the selected new batter', () => {
    let inn = createTestInnings();

    inn = applyBall(inn, {
      isWicket: true,
      wicketType: 'bowled',
      nextBatterId: 'bat-5',
    });

    expect(inn.wickets).toBe(1);
    expect(inn.balls).toBe(1);
    expect(inn.batters.find((b) => b.playerId === 'bat-1')?.isOut).toBe(true);
    expect(inn.strikerId).toBe('bat-5');
    expect(inn.bowlers[0].wickets).toBe(1);

    // Run out on non-striker does not credit bowler wicket
    inn = applyBall(inn, {
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: 'bat-2',
      nextBatterId: 'bat-3',
    });
    expect(inn.wickets).toBe(2);
    expect(inn.nonStrikerId).toBe('bat-3');
    expect(inn.bowlers[0].wickets).toBe(1);
  });

  it('ends the innings at 10 overs (60 legal balls)', () => {
    let inn = createTestInnings();
    for (let i = 0; i < 60; i += 1) {
      inn = applyBall(inn, { runsOffBat: 1 });
    }
    expect(inn.balls).toBe(60);
    expect(inn.isComplete).toBe(true);
  });

  it('ends the innings at 10 wickets', () => {
    let inn = createTestInnings();
    for (let i = 0; i < 10; i += 1) {
      inn = applyBall(inn, { isWicket: true, wicketType: 'caught' });
    }
    expect(inn.wickets).toBe(10);
    expect(inn.isComplete).toBe(true);
  });

  it('ends a chase immediately when the target is passed', () => {
    let inn = createTestInnings({
      inningsNumber: 2,
      target: 10,
      runs: 6,
    });

    inn = applyBall(inn, { runsOffBat: 4 });
    expect(inn.runs).toBe(10);
    expect(inn.isComplete).toBe(true);
  });

  it('enforces max 2 overs per bowler and prevents consecutive overs', () => {
    const inn = createTestInnings({
      bowlers: [
        {
          playerId: 'bowl-1',
          name: 'Bowler 1',
          balls: 12,
          maidens: 0,
          runsConceded: 15,
          wickets: 1,
          wides: 0,
          noBalls: 0,
        },
        {
          playerId: 'bowl-2',
          name: 'Bowler 2',
          balls: 6,
          maidens: 0,
          runsConceded: 8,
          wickets: 0,
          wides: 0,
          noBalls: 0,
        },
        {
          playerId: 'bowl-3',
          name: 'Bowler 3',
          balls: 6,
          maidens: 0,
          runsConceded: 5,
          wickets: 1,
          wides: 0,
          noBalls: 0,
        },
      ],
    });

    expect(canBowlerBowl(inn, 'bowl-1')).toBe(false);
    expect(canBowlerBowl(inn, 'bowl-2', 'bowl-2')).toBe(false);
    expect(canBowlerBowl(inn, 'bowl-3', 'bowl-2')).toBe(true);

    const options = getEligibleBowlers(inn, 'bowl-2');
    expect(options.find((o) => o.playerId === 'bowl-1')?.eligible).toBe(false);
    expect(options.find((o) => o.playerId === 'bowl-2')?.eligible).toBe(false);
    expect(options.find((o) => o.playerId === 'bowl-3')?.eligible).toBe(true);
  });

  it('handles run-outs with zero runs, completed runs, crossing, overthrows, and extras per Laws of Cricket', () => {
    // 1. Striker run out, 0 completed runs, did NOT cross -> incoming batter takes strike
    const ro1 = applyBall(createTestInnings(), {
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: 'bat-1',
      completedRuns: 0,
      overthrowRuns: 0,
      crossedAtWicket: false,
      nextBatterId: 'bat-3',
    });
    expect(ro1.wickets).toBe(1);
    expect(ro1.balls).toBe(1);
    expect(ro1.runs).toBe(0);
    expect(ro1.strikerId).toBe('bat-3');
    expect(ro1.nonStrikerId).toBe('bat-2');
    expect(ro1.batters.find((b) => b.playerId === 'bat-1')?.isOut).toBe(true);
    expect(ro1.batters.find((b) => b.playerId === 'bat-1')?.runs).toBe(0);

    // 2. Striker run out, 0 completed runs, batters HAD crossed -> surviving bat-2 takes strike!
    const ro2 = applyBall(createTestInnings(), {
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: 'bat-1',
      completedRuns: 0,
      crossedAtWicket: true,
      nextBatterId: 'bat-3',
    });
    expect(ro2.runs).toBe(0);
    expect(ro2.strikerId).toBe('bat-2');
    expect(ro2.nonStrikerId).toBe('bat-3');

    // 3. Striker hits 1 completed run, tries for 2nd without crossing and gets run out -> bat-1 keeps 1 run, bat-2 on strike
    const ro3 = applyBall(createTestInnings(), {
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: 'bat-1',
      completedRuns: 1,
      crossedAtWicket: false,
      nextBatterId: 'bat-3',
    });
    expect(ro3.runs).toBe(1);
    expect(ro3.batters.find((b) => b.playerId === 'bat-1')?.runs).toBe(1);
    expect(ro3.batters.find((b) => b.playerId === 'bat-2')?.runs).toBe(0);
    expect(ro3.strikerId).toBe('bat-2');
    expect(ro3.nonStrikerId).toBe('bat-3');

    // 4. Non-striker run out, 0 completed runs, batters HAD crossed -> bat-1 is at bowler's end, incoming bat-3 takes strike
    const ro4 = applyBall(createTestInnings(), {
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: 'bat-2',
      completedRuns: 0,
      crossedAtWicket: true,
      nextBatterId: 'bat-3',
    });
    expect(ro4.strikerId).toBe('bat-3');
    expect(ro4.nonStrikerId).toBe('bat-1');

    // 5. Run out with completed run + overthrow runs (1 + 2 = 3 runs) -> 3 runs credited to striker bat-1, odd crossing flips ends
    const ro5 = applyBall(createTestInnings(), {
      deliveryType: 'normal',
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: 'bat-2',
      completedRuns: 1,
      overthrowRuns: 2,
      crossedAtWicket: false,
      nextBatterId: 'bat-3',
    });
    expect(ro5.runs).toBe(3);
    expect(ro5.batters.find((b) => b.playerId === 'bat-1')?.runs).toBe(3);
    expect(ro5.batters.find((b) => b.playerId === 'bat-2')?.runs).toBe(0);
    expect(ro5.batters.find((b) => b.playerId === 'bat-2')?.isOut).toBe(true);
    // After 3 runs (odd), bat-1 reached non-striker's end and bat-2 reached striker's end before wicket -> bat-3 replaces bat-2 on strike
    expect(ro5.strikerId).toBe('bat-3');
    expect(ro5.nonStrikerId).toBe('bat-1');
    expect(ro5.bowlers[0].wickets).toBe(0);

    // 6. Run out off a Wide delivery (0 additional runs, striker out, not crossed) -> 1 wide, 0 legal balls, incoming on strike
    const roWide = applyBall(createTestInnings(), {
      deliveryType: 'wide',
      additionalRuns: 0,
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: 'bat-1',
      crossedAtWicket: false,
      nextBatterId: 'bat-3',
    });
    expect(roWide.runs).toBe(1);
    expect(roWide.extras.wides).toBe(1);
    expect(roWide.balls).toBe(0);
    expect(roWide.wickets).toBe(1);
    expect(roWide.strikerId).toBe('bat-3');
    expect(roWide.nonStrikerId).toBe('bat-2');
    expect(roWide.bowlers[0].wickets).toBe(0);

    // 7. Run out on 6th legal ball of over: 0 runs, striker out, not crossed -> incoming replaces striker BEFORE end-of-over swap, so surviving bat-2 starts next over on strike
    const roOverEnd = applyBall(createTestInnings({ balls: 5 }), {
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: 'bat-1',
      completedRuns: 0,
      crossedAtWicket: false,
      nextBatterId: 'bat-3',
    });
    expect(roOverEnd.balls).toBe(6);
    expect(roOverEnd.strikerId).toBe('bat-2');
    expect(roOverEnd.nonStrikerId).toBe('bat-3');
  });

  it('records fielder name for caught, caught & bowled, stumped, and run out in scorecard & commentary', () => {
    const caughtInn = applyBall(createTestInnings(), {
      isWicket: true,
      wicketType: 'caught',
      fielderId: 'bowl-2',
      fielderName: 'Fielder Two',
    });
    expect(caughtInn.batters[0].dismissal).toBe('c Fielder Two b Bowler 1');
    expect(caughtInn.recentBalls[0].commentary).toContain(
      'Caught by Fielder Two off Bowler 1',
    );
    expect(caughtInn.recentBalls[0].fielderName).toBe('Fielder Two');

    const candbInn = applyBall(createTestInnings(), {
      isWicket: true,
      wicketType: 'caught',
      fielderId: 'bowl-1',
      fielderName: 'Bowler 1',
    });
    expect(candbInn.batters[0].dismissal).toBe('c & b Bowler 1');
    expect(candbInn.recentBalls[0].commentary).toContain(
      'Caught & bowled by Bowler 1',
    );

    const runOutInn = applyBall(createTestInnings(), {
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: 'bat-2',
      completedRuns: 1,
      fielderId: 'bowl-3',
      fielderName: 'Charan',
    });
    expect(runOutInn.batters[1].dismissal).toBe('run out (Charan)');
    expect(runOutInn.recentBalls[0].commentary).toContain(
      'Batter 2 run out by Charan (1 run)',
    );
    expect(runOutInn.recentBalls[0].fielderName).toBe('Charan');
  });
});
