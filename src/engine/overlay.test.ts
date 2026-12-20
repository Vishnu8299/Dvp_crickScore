import { describe, expect, it } from 'vitest';
import { SAMPLE_MATCHES, SAMPLE_TEAMS } from '../data/sampleData';
import {
  buildOverlayUrl,
  computeBallsLeft,
  computeRunsNeeded,
  DEFAULT_TEAM_COLOR,
  formatNeedBannerText,
  formatOverlayName,
  formatRequiredRate,
  formatWonByText,
  getOverlayOverSummary,
  getTeamColor,
  getTeamShortCode,
  isFreeHitDelivery,
  shiftHexColor,
} from './overlay';
import type { BallEvent, Innings, Match } from '../types';

describe('OBS overlay formatting helpers', () => {
  it('computes runs needed and balls left accurately', () => {
    expect(computeRunsNeeded(94, 10)).toBe(84);
    expect(computeRunsNeeded(94, 98)).toBe(0);
    expect(computeRunsNeeded(undefined, 25)).toBe(0);

    expect(computeBallsLeft(10, 4)).toBe(56);
    expect(computeBallsLeft(10, 60)).toBe(0);
    expect(computeBallsLeft(10, 62)).toBe(0);

    expect(formatNeedBannerText(84, 56)).toBe('NEED 84 MORE FROM 56 BALLS');
    expect(formatNeedBannerText(2, 1)).toBe('NEED 2 MORE FROM 1 BALL');
  });

  it('formats required run rate safely', () => {
    expect(formatRequiredRate(84, 56)).toBe('9.00');
    expect(formatRequiredRate(9, 18)).toBe('3.00');
    expect(formatRequiredRate(0, 12)).toBe('0.00');
    expect(formatRequiredRate(10, 0)).toBe('0.00');
  });

  it('formats won by result text with short team codes', () => {
    expect(formatWonByText(SAMPLE_MATCHES[0], SAMPLE_TEAMS)).toBe(
      'MOP WON BY 12 RUNS',
    );
    expect(formatWonByText(SAMPLE_MATCHES[1], SAMPLE_TEAMS)).toBe(
      'DVL WON BY 6 WICKETS',
    );

    const tiedMatch: Match = {
      ...SAMPLE_MATCHES[0],
      innings: [
        { ...SAMPLE_MATCHES[0].innings[0], runs: 90 },
        { ...SAMPLE_MATCHES[0].innings[1], runs: 90 },
      ],
      result: 'Match Tied',
    };
    expect(formatWonByText(tiedMatch, SAMPLE_TEAMS)).toBe('MATCH TIED');
  });

  it('resolves team short codes and colors with fallbacks', () => {
    expect(getTeamShortCode('Sivapuram Warriors', 'siv')).toBe('SIV');
    expect(getTeamShortCode('Vellampalli XI', 'DVPX')).toBe('DVPX');
    expect(getTeamShortCode('Sivapuram', '')).toBe('SIV');
    expect(getTeamShortCode('D.Vaddipalli', undefined)).toBe('DVA');
    expect(getTeamShortCode('   ', undefined)).toBe('TM');

    expect(getTeamColor('#1d4ed8')).toBe('#1D4ED8');
    expect(getTeamColor('#abc')).toBe('#AABBCC');
    expect(getTeamColor('invalid')).toBe(DEFAULT_TEAM_COLOR);
    expect(getTeamColor(undefined)).toBe(DEFAULT_TEAM_COLOR);
    expect(shiftHexColor('#0B3D2E', -20)).toBe('#00291A');
  });

  it('detects free-hit status after a no-ball', () => {
    const nbBall = { deliveryType: 'noball' } as BallEvent;
    const wdBall = { deliveryType: 'wide' } as BallEvent;
    expect(isFreeHitDelivery(nbBall)).toBe(true);
    expect(isFreeHitDelivery(wdBall)).toBe(false);
    expect(isFreeHitDelivery(undefined)).toBe(false);
  });

  it('computes current over summary, formats names, and builds overlay URLs', () => {
    expect(formatOverlayName('DEVUDU_VELLAM_PALLI - B')).toBe(
      'DEVUDU VELLAM PALLI - B',
    );

    const inn: Innings = {
      inningsNumber: 1,
      battingTeamId: 't1',
      battingTeamName: 'Team A',
      battingTeamShort: 'TMA',
      bowlingTeamId: 't2',
      bowlingTeamName: 'Team B',
      bowlingTeamShort: 'TMB',
      runs: 18,
      wickets: 0,
      balls: 6,
      maxOvers: 10,
      extras: { wides: 1, noBalls: 0, byes: 0, total: 1 },
      batters: [],
      strikerId: 'p1',
      nonStrikerId: 'p2',
      bowlers: [],
      currentBowlerId: 'b1',
      nextBatterIndex: 2,
      battingOrder: [],
      bowlingOrder: [],
      recentBalls: [
        { id: 'b1', over: 1, ballInOver: 1, totalRuns: 4 } as BallEvent,
        { id: 'b2', over: 1, ballInOver: 2, totalRuns: 1 } as BallEvent,
        { id: 'b3', over: 1, ballInOver: 3, totalRuns: 6 } as BallEvent,
      ],
      isComplete: false,
    };

    const over1 = getOverlayOverSummary(inn);
    expect(over1.overNumber).toBe(1);
    expect(over1.overRuns).toBe(11);
    expect(over1.balls).toHaveLength(3);

    expect(
      buildOverlayUrl('https://dvp.vercel.app/', 'match-1', {
        dark: true,
        compact: true,
        hideSponsor: true,
        bg: 'field',
      }),
    ).toBe(
      'https://dvp.vercel.app/overlay/match-1?theme=dark&compact=1&sponsor=0&bg=field',
    );
    expect(buildOverlayUrl('https://dvp.vercel.app')).toBe(
      'https://dvp.vercel.app/overlay',
    );
  });
});
