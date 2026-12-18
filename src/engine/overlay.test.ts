import { describe, expect, it } from 'vitest';
import { SAMPLE_MATCHES, SAMPLE_TEAMS } from '../data/sampleData';
import {
  computeBallsLeft,
  computeRunsNeeded,
  DEFAULT_TEAM_COLOR,
  formatNeedBannerText,
  formatRequiredRate,
  formatWonByText,
  getTeamColor,
  getTeamShortCode,
  isFreeHitDelivery,
  shiftHexColor,
} from './overlay';
import type { BallEvent, Match } from '../types';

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
});
