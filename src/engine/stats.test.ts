import { describe, expect, it } from 'vitest';
import { SAMPLE_MATCHES, SAMPLE_TEAMS } from '../data/sampleData';
import { applyBall } from './scoring';
import { computeMatchAwards, computeTournamentStats } from './stats';
import type { Innings, Match } from '../types';

function makeFreshInnings(
  inningsNumber: 1 | 2,
  battingTeamId: string,
  battingTeamName: string,
  battingTeamShort: string,
  bowlingTeamId: string,
  bowlingTeamName: string,
  bowlingTeamShort: string,
): Innings {
  return {
    inningsNumber,
    battingTeamId,
    battingTeamName,
    battingTeamShort,
    bowlingTeamId,
    bowlingTeamName,
    bowlingTeamShort,
    runs: 0,
    wickets: 0,
    balls: 0,
    maxOvers: 10,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    batters: [
      { playerId: `${battingTeamId}-p1`, name: 'Opener 1', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
      { playerId: `${battingTeamId}-p2`, name: 'Opener 2', runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
    ],
    strikerId: `${battingTeamId}-p1`,
    nonStrikerId: `${battingTeamId}-p2`,
    bowlers: [],
    currentBowlerId: `${bowlingTeamId}-p8`,
    nextBatterIndex: 2,
    battingOrder: Array.from({ length: 11 }, (_, i) => ({
      playerId: `${battingTeamId}-p${i + 1}`,
      name: `${battingTeamShort} Player ${i + 1}`,
    })),
    bowlingOrder: Array.from({ length: 5 }, (_, i) => ({
      playerId: `${bowlingTeamId}-p${i + 7}`,
      name: `${bowlingTeamShort} Bowler ${i + 7}`,
    })),
    recentBalls: [],
    isComplete: false,
  };
}

describe('Tournament statistics calculation', () => {
  it('computes accurate totals from historical and live sample matches and excludes upcoming', () => {
    const stats = computeTournamentStats(SAMPLE_TEAMS, SAMPLE_MATCHES);

    // 2 completed + 1 live = 3 matches played; 3 upcoming excluded
    expect(stats.matchesPlayed).toBe(3);
    expect(stats.completedMatches).toBe(2);
    expect(stats.liveMatches).toBe(1);

    // Historical runs: 104+92 + 88+89 + 98+54 = 525
    expect(stats.totalRuns).toBe(525);
    // Extras: (5+2+1=8) + (4+1+0=5) + (3+0+2=5) + (4+1+0=5) + (4+1+1=6) + (4+1+0=5) = 34
    expect(stats.extrasBreakdown.wides).toBe(24);
    expect(stats.extrasBreakdown.noBalls).toBe(6);
    expect(stats.extrasBreakdown.byes).toBe(4);
    expect(stats.extrasBreakdown.legByes).toBe(0);
    expect(stats.totalExtras).toBe(34);
    expect(stats.totalBatterRuns + stats.totalExtras).toBe(stats.totalRuns);

    // Fours: (4+2+3+1) + (3+2) + (5) + (4+2) + (4+2+2+1) + (3+1+1+0) = 10+5+5+6+9+5 = 40
    expect(stats.totalFours).toBe(40);
    // Sixes: (2+1+1+0) + (2+1) + (1) + (2+1) + (2+1+0+1) + (1+0+0+1) = 4+3+1+3+4+2 = 17
    expect(stats.totalSixes).toBe(17);
    // Wickets: 4+7 + 6+4 + 5+2 = 28
    expect(stats.totalWickets).toBe(28);
  });

  it('tracks live updates, extras categories, undo restoration, and excludes overthrow boundaries from 4s/6s', () => {
    let inn1 = makeFreshInnings(1, 'team-lga', 'Lingasamudram A', 'LGA', 'team-mop', 'Mopur', 'MOP');
    const snapshots: Innings[] = [inn1];

    // Ball 1: Clean boundary 4 (credited as 4)
    inn1 = applyBall(inn1, { runsOffBat: 4 });
    snapshots.push(inn1);
    // Ball 2: Clean SIX (credited as 6)
    inn1 = applyBall(inn1, { runsOffBat: 6 });
    snapshots.push(inn1);
    // Ball 3: 1 ran + 3 overthrow = 4 (NOT credited as batter 4!)
    inn1 = applyBall(inn1, { deliveryType: 'normal', batterRuns: 1, overthrowRuns: 3 });
    snapshots.push(inn1);
    // Wide + 1 additional = 2 wides
    inn1 = applyBall(inn1, { deliveryType: 'wide', additionalRuns: 1 });
    snapshots.push(inn1);
    // No ball + 4 bat (credited as 1 NB + 4 bat, plus batter 4!)
    inn1 = applyBall(inn1, { deliveryType: 'noball', batterRuns: 4 });
    snapshots.push(inn1);
    // 2 Byes
    inn1 = applyBall(inn1, { deliveryType: 'bye', completedRuns: 2 });
    snapshots.push(inn1);
    // 3 Leg Byes
    inn1 = applyBall(inn1, { deliveryType: 'legbye', completedRuns: 3 });
    snapshots.push(inn1);
    // Run out with 1 run completed + 2 overthrows
    inn1 = applyBall(inn1, {
      deliveryType: 'normal',
      completedRuns: 1,
      overthrowRuns: 2,
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: inn1.strikerId,
      nextBatterId: 'team-lga-p3',
    });
    snapshots.push(inn1);

    const liveMatch: Match = {
      id: 'm-live-stats',
      matchNumber: 1,
      stage: 'Group Stage',
      status: 'live',
      teamAId: 'team-lga',
      teamAName: 'Lingasamudram A',
      teamAShort: 'LGA',
      teamBId: 'team-mop',
      teamBName: 'Mopur',
      teamBShort: 'MOP',
      venue: 'DVPPL Ground',
      startTime: '2026-12-17T10:00:00+05:30',
      innings: [inn1],
      currentInningsIndex: 0,
    };

    const upcomingMatch: Match = {
      ...liveMatch,
      id: 'm-upcoming',
      matchNumber: 2,
      status: 'upcoming',
      innings: [],
    };

    // Duplicate match ID should not double-count
    const stats = computeTournamentStats(SAMPLE_TEAMS.slice(0, 3), [
      liveMatch,
      liveMatch,
      upcomingMatch,
    ]);

    expect(stats.matchesPlayed).toBe(1);
    // Total runs: 4 + 6 + 4 + 2 + 5 + 2 + 3 + 3 = 29
    expect(stats.totalRuns).toBe(29);
    // Extras: 2 WD + 1 NB + 2 B + 3 LB = 8
    expect(stats.extrasBreakdown).toEqual({
      wides: 2,
      noBalls: 1,
      byes: 2,
      legByes: 3,
      other: 0,
      total: 8,
    });
    expect(stats.totalExtras).toBe(8);
    expect(stats.totalBatterRuns).toBe(21);
    expect(stats.totalRuns).toBe(stats.totalBatterRuns + stats.totalExtras);
    // Fours: ball 1 (4) + ball 5 (NB+4) = 2 (ball 3 1+3 overthrow NOT counted as 4!)
    expect(stats.totalFours).toBe(2);
    expect(stats.totalSixes).toBe(1);
    expect(stats.totalWickets).toBe(1);

    // Team batting comparison check
    const lgaRow = stats.teamBatting.find((t) => t.teamId === 'team-lga');
    expect(lgaRow?.runsScored).toBe(29);
    expect(lgaRow?.fours).toBe(2);
    expect(lgaRow?.sixes).toBe(1);
    expect(lgaRow?.wicketsLost).toBe(1);

    // Simulate Undo of last 2 deliveries (undoes runout + 3 LB)
    const undoneStats = computeTournamentStats(SAMPLE_TEAMS.slice(0, 3), [
      { ...liveMatch, innings: [snapshots[snapshots.length - 3]] },
    ]);
    expect(undoneStats.totalWickets).toBe(0);
    expect(undoneStats.extrasBreakdown.legByes).toBe(0);
    expect(undoneStats.totalRuns).toBe(23);
    expect(undoneStats.totalExtras).toBe(5);
  });

  it('computes match awards (MoM, Best Batter, Best Bowler) and overall tournament awards', () => {
    const m1Awards = computeMatchAwards(SAMPLE_MATCHES[0]);
    expect(m1Awards.bestBatter?.name).toBe('Teja Vardhan');
    expect(m1Awards.bestBatter?.runs).toBe(38);
    expect(m1Awards.bestBowler?.name).toBe('Ramesh G');
    expect(m1Awards.bestBowler?.wickets).toBe(3);
    expect(m1Awards.manOfTheMatch?.name).toBe('Ramesh G');

    const m2Awards = computeMatchAwards(SAMPLE_MATCHES[1]);
    expect(m2Awards.bestBatter?.name).toBe('Gowtham Reddy');
    expect(m2Awards.bestBatter?.runs).toBe(44);
    expect(m2Awards.bestBowler?.name).toBe('Kotesh B');
    expect(m2Awards.manOfTheMatch?.name).toBe('Gowtham Reddy');

    const stats = computeTournamentStats(SAMPLE_TEAMS, SAMPLE_MATCHES);
    expect(stats.awards.bestBatter?.name).toBe('Gowtham Reddy');
    expect(stats.awards.bestBatter?.runs).toBe(44);
    expect(stats.awards.bestBowler?.name).toBe('Ramesh G');
    expect(stats.awards.bestBowler?.wickets).toBe(3);
    expect(stats.awards.manOfTheTournament).not.toBeNull();
    expect(stats.awards.topBatters.length).toBeGreaterThan(0);
    expect(stats.awards.topBowlers.length).toBeGreaterThan(0);
    expect(stats.awards.allBatters.length).toBeGreaterThanOrEqual(
      stats.awards.topBatters.length,
    );
    expect(stats.awards.allBowlers.length).toBeGreaterThanOrEqual(
      stats.awards.topBowlers.length,
    );
    expect(stats.awards.allMvps.length).toBeGreaterThan(0);
    expect(stats.heroes.highestScore?.name).toBe('Gowtham Reddy');
    expect(stats.heroes.highestScore?.runs).toBe(44);
    expect(stats.heroes.bestBowling?.name).toBe('Ramesh G');
    expect(stats.heroes.motmWinners.length).toBe(2);
    expect(stats.heroes.milestones.length).toBeGreaterThan(0);
  });
});
