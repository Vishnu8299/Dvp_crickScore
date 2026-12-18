import { describe, expect, it } from 'vitest';
import type { Innings, Match, Team } from '../types';
import { computeStandings, effectiveOvers } from './standings';

function makeTeam(id: string, name: string): Team {
  return {
    id,
    name,
    shortName: name.slice(0, 3).toUpperCase(),
    village: name,
    players: [],
  };
}

function makeInnings(
  battingTeam: Team,
  bowlingTeam: Team,
  runs: number,
  wickets: number,
  balls: number,
  inningsNumber: 1 | 2,
): Innings {
  return {
    inningsNumber,
    battingTeamId: battingTeam.id,
    battingTeamName: battingTeam.name,
    battingTeamShort: battingTeam.shortName,
    bowlingTeamId: bowlingTeam.id,
    bowlingTeamName: bowlingTeam.name,
    bowlingTeamShort: bowlingTeam.shortName,
    runs,
    wickets,
    balls,
    maxOvers: 10,
    extras: { wides: 0, noBalls: 0, byes: 0, total: 0 },
    batters: [],
    strikerId: '',
    nonStrikerId: '',
    bowlers: [],
    currentBowlerId: '',
    nextBatterIndex: 0,
    battingOrder: [],
    bowlingOrder: [],
    recentBalls: [],
    isComplete: true,
  };
}

describe('Standings & NRR engine', () => {
  const teamA = makeTeam('a', 'Alpha');
  const teamB = makeTeam('b', 'Bravo');
  const teamC = makeTeam('c', 'Charlie');

  it('uses full 10 overs when a team is all out for NRR', () => {
    const allOutEarly = makeInnings(teamA, teamB, 60, 10, 42, 1); // 7.0 overs actual, 10 wickets
    const notAllOut = makeInnings(teamB, teamA, 61, 2, 30, 2); // 5.0 overs actual

    expect(effectiveOvers(allOutEarly)).toBe(10);
    expect(effectiveOvers(notAllOut)).toBe(5);
  });

  it('computes points (win = 2) and NRR from completed matches only, sorted by points then NRR', () => {
    const completedAllOutMatch: Match = {
      id: 'm1',
      matchNumber: 1,
      stage: 'Group',
      status: 'completed',
      teamAId: teamA.id,
      teamAName: teamA.name,
      teamAShort: teamA.shortName,
      teamBId: teamB.id,
      teamBName: teamB.name,
      teamBShort: teamB.shortName,
      venue: 'Ground',
      startTime: '2026-12-15T09:30:00+05:30',
      innings: [
        // Team A all out for 80 in 8.0 overs -> counts as 10 overs faced (8.00 RPO)
        makeInnings(teamA, teamB, 80, 10, 48, 1),
        // Team B chases 81 in 5.0 overs -> 16.20 RPO
        makeInnings(teamB, teamA, 81, 2, 30, 2),
      ],
      currentInningsIndex: 1,
      winnerTeamId: teamB.id,
      result: 'Bravo won by 8 wickets',
    };

    const liveIgnoredMatch: Match = {
      id: 'm2',
      matchNumber: 2,
      stage: 'Group',
      status: 'live',
      teamAId: teamC.id,
      teamAName: teamC.name,
      teamAShort: teamC.shortName,
      teamBId: teamA.id,
      teamBName: teamA.name,
      teamBShort: teamA.shortName,
      venue: 'Ground',
      startTime: '2026-12-17T09:30:00+05:30',
      innings: [makeInnings(teamC, teamA, 150, 1, 60, 1)],
      currentInningsIndex: 0,
    };

    const standings = computeStandings(
      [teamA, teamB, teamC],
      [completedAllOutMatch, liveIgnoredMatch],
    );

    expect(standings[0].teamId).toBe(teamB.id);
    expect(standings[0].points).toBe(2);
    expect(standings[0].played).toBe(1);
    expect(standings[0].won).toBe(1);
    // Bravo scored 81 in 5 overs (16.2) and conceded 80 in 10 overs (8.0) -> NRR = +8.200
    expect(standings[0].nrr).toBeCloseTo(8.2, 5);

    expect(standings[1].teamId).toBe(teamC.id); // 0 pts, 0.000 NRR beats Team A's -8.200 NRR
    expect(standings[1].played).toBe(0);
    expect(standings[1].nrr).toBe(0);

    expect(standings[2].teamId).toBe(teamA.id);
    expect(standings[2].points).toBe(0);
    expect(standings[2].lost).toBe(1);
    expect(standings[2].nrr).toBeCloseTo(-8.2, 5);
  });
});
