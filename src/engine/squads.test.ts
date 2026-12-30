import { describe, expect, it } from 'vitest';
import { SAMPLE_MATCHES, SAMPLE_TEAMS } from '../data/sampleData';
import { collectTeamSquad } from './squads';
import type { MatchSummary } from '../types';

describe('collectTeamSquad', () => {
  it('returns the registered roster with C/VC/WK badges for upcoming matches', () => {
    const teamA = SAMPLE_TEAMS[0];
    const upcomingMatch = SAMPLE_MATCHES.find((m) => m.status === 'upcoming');
    expect(upcomingMatch).toBeDefined();

    const squad = collectTeamSquad(teamA.id, teamA, upcomingMatch, null);
    expect(squad).toHaveLength(teamA.players.length);
    expect(squad[0]).toEqual(teamA.players[0]);
  });

  it('merges historical players from innings without duplicating active roster members', () => {
    const teamA = SAMPLE_TEAMS[0];
    const completedMatch = {
      ...SAMPLE_MATCHES[0],
      innings: [
        {
          ...SAMPLE_MATCHES[0].innings[0],
          battingTeamId: teamA.id,
          battingOrder: [
            { playerId: teamA.players[0].id, name: teamA.players[0].name },
            { playerId: 'legacy-sub-1', name: 'Former Opener' },
          ],
          batters: [
            {
              playerId: teamA.players[0].id,
              name: teamA.players[0].name,
              runs: 25,
              balls: 12,
              fours: 3,
              sixes: 1,
              isOut: false,
            },
            {
              playerId: 'legacy-sub-1',
              name: 'Former Opener',
              runs: 10,
              balls: 8,
              fours: 1,
              sixes: 0,
              isOut: true,
              dismissal: 'b Bowler',
            },
          ],
        },
      ],
    };

    const summaryFallback: MatchSummary = {
      matchId: completedMatch.id,
      matchNumber: completedMatch.matchNumber,
      stage: completedMatch.stage,
      venue: completedMatch.venue,
      startTime: completedMatch.startTime,
      status: 'completed',
      teamAId: completedMatch.teamAId,
      teamAName: completedMatch.teamAName,
      teamAShort: completedMatch.teamAShort,
      teamBId: completedMatch.teamBId,
      teamBName: completedMatch.teamBName,
      teamBShort: completedMatch.teamBShort,
      totals: {
        totalRuns: 35,
        totalBatterRuns: 35,
        totalWickets: 1,
        totalBalls: 20,
        totalFours: 4,
        totalSixes: 1,
        totalExtras: 0,
        extrasBreakdown: {
          wides: 0,
          noBalls: 0,
          byes: 0,
          legByes: 0,
          other: 0,
          total: 0,
        },
      },
      awards: {
        manOfTheMatch: null,
        bestBatter: null,
        bestBowler: null,
      },
      innings: [
        {
          inningsNumber: 1,
          battingTeamId: teamA.id,
          battingTeamName: teamA.name,
          battingTeamShort: teamA.shortName,
          bowlingTeamId: 'team-other',
          bowlingTeamName: 'Other',
          bowlingTeamShort: 'OTH',
          runs: 35,
          wickets: 1,
          balls: 20,
          overs: '3.2',
          runRate: 10.5,
          extras: {
            wides: 0,
            noBalls: 0,
            byes: 0,
            legByes: 0,
            other: 0,
            total: 0,
          },
          batters: [],
          bowlers: [
            {
              playerId: 'legacy-bowl-99',
              name: 'Legacy Bowler',
              balls: 12,
              maidens: 0,
              runsConceded: 15,
              wickets: 2,
              wides: 0,
              noBalls: 0,
            },
          ],
          fallOfWickets: [],
          recentBalls: [],
        },
      ],
      ballByBallCount: 20,
    };

    const merged = collectTeamSquad(
      teamA.id,
      teamA,
      completedMatch,
      summaryFallback,
    );
    expect(merged.map((p) => p.id)).toContain('legacy-sub-1');
    expect(
      merged.filter((p) => p.id === teamA.players[0].id),
    ).toHaveLength(1);
    expect(merged).toHaveLength(teamA.players.length + 1);

    const otherBowlerMerged = collectTeamSquad(
      'team-other',
      undefined,
      null,
      summaryFallback,
    );
    expect(otherBowlerMerged.map((p) => p.id)).toEqual(['legacy-bowl-99']);
  });
});
