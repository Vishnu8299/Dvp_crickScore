import { describe, expect, it } from 'vitest';
import {
  buildCompletedMatchSharePayload,
  buildLiveMatchSharePayload,
} from './share';
import type { Match } from '../types';

function makeFixtureMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'match-test-1',
    matchNumber: 1,
    stage: 'Group Stage',
    status: 'live',
    teamAId: 't-a',
    teamAName: 'Lingasamudram A',
    teamAShort: 'LGA',
    teamBId: 't-b',
    teamBName: 'Devudu Vellampalli A',
    teamBShort: 'DVA',
    venue: 'DVPPL Ground, Vellampalli',
    startTime: '2026-12-18T12:20:00+05:30',
    tossWinner: 'Lingasamudram A',
    tossDecision: 'bat',
    currentInningsIndex: 1,
    innings: [
      {
        inningsNumber: 1,
        battingTeamId: 't-a',
        battingTeamName: 'Lingasamudram A',
        battingTeamShort: 'LGA',
        bowlingTeamId: 't-b',
        bowlingTeamName: 'Devudu Vellampalli A',
        bowlingTeamShort: 'DVA',
        runs: 98,
        wickets: 5,
        balls: 60,
        maxOvers: 10,
        extras: { wides: 4, noBalls: 1, byes: 1, legByes: 0, total: 6 },
        batters: [],
        strikerId: '',
        nonStrikerId: '',
        bowlers: [],
        currentBowlerId: '',
        nextBatterIndex: 2,
        battingOrder: [],
        bowlingOrder: [],
        recentBalls: [],
        isComplete: true,
      },
      {
        inningsNumber: 2,
        battingTeamId: 't-b',
        battingTeamName: 'Devudu Vellampalli A',
        battingTeamShort: 'DVA',
        bowlingTeamId: 't-a',
        bowlingTeamName: 'Lingasamudram A',
        bowlingTeamShort: 'LGA',
        runs: 54,
        wickets: 2,
        balls: 32,
        maxOvers: 10,
        target: 99,
        extras: { wides: 3, noBalls: 1, byes: 0, legByes: 0, total: 4 },
        batters: [
          {
            playerId: 'p1',
            name: 'Vishnu',
            runs: 22,
            balls: 13,
            fours: 3,
            sixes: 1,
            isOut: false,
          },
        ],
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlers: [
          {
            playerId: 'b1',
            name: 'Charan',
            balls: 6,
            maidens: 0,
            runsConceded: 4,
            wickets: 3,
            wides: 0,
            noBalls: 0,
          },
        ],
        currentBowlerId: 'b1',
        nextBatterIndex: 3,
        battingOrder: [],
        bowlingOrder: [],
        recentBalls: [],
        isComplete: false,
      },
    ],
    ...overrides,
  };
}

describe('Match share payload builders', () => {
  it('formats live match score, teams, toss, crease players, and canonical link', () => {
    const live = makeFixtureMatch();
    const inn = live.innings[live.currentInningsIndex];
    const payload = buildLiveMatchSharePayload(
      live,
      inn,
      'https://dvp-crick-live-score.vercel.app',
    );

    expect(payload.url).toBe('https://dvp-crick-live-score.vercel.app/');
    expect(payload.title).toContain('LGA vs DVA');
    expect(payload.text).toContain('Lingasamudram A vs Devudu Vellampalli A');
    expect(payload.text).toContain('Toss: Lingasamudram A won & chose to bat');
    expect(payload.text).toContain('1st Inn (LGA): 98/5 (10.0 ov)');
    expect(payload.text).toContain('Need 45 runs from 28 balls (Target 99)');
    expect(payload.text).toContain('Vishnu* 22(13)');
    expect(payload.text).toContain('Bowl: Charan 3-4 (1.0)');
    expect(payload.text).toContain('https://dvp-crick-live-score.vercel.app/');
  });

  it('formats completed match result and scorecard URL cleanly', () => {
    const completed = makeFixtureMatch({
      id: 'match-completed-1',
      status: 'completed',
      result: 'Devudu Vellampalli A won by 8 wickets',
    });
    const payload = buildCompletedMatchSharePayload(
      { match: completed },
      'https://dvp-crick-live-score.vercel.app',
    );

    expect(payload.url).toBe(
      'https://dvp-crick-live-score.vercel.app/matches/match-completed-1',
    );
    expect(payload.text).toContain('Devudu Vellampalli A won by 8 wickets');
    expect(payload.text).toContain('LGA: 98/5 (10.0 ov)');
    expect(payload.text).toContain('DVA: 54/2 (5.2 ov)');
  });
});
