import type { BallEvent, Innings, Match, Team } from '../types';

export const DEFAULT_TEAM_COLOR = '#0B3D2E';
const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/**
 * Resolve a 3-4 character uppercase short code for a team, falling back
 * to the first 3 alphanumeric characters of the team name.
 */
export function getTeamShortCode(
  teamName: string,
  shortName?: string | null,
): string {
  const cleanShort = (shortName ?? '').trim().toUpperCase();
  if (cleanShort.length >= 2) {
    return cleanShort.slice(0, 4);
  }
  const letters = teamName
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3);
  return letters || 'TM';
}

/**
 * Normalize a hex color string, falling back to deep green (#0B3D2E).
 */
export function getTeamColor(color?: string | null): string {
  const trimmed = (color ?? '').trim();
  if (HEX_COLOR_RE.test(trimmed)) {
    if (trimmed.length === 4) {
      const [, r, g, b] = trimmed;
      return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
    }
    return trimmed.toUpperCase();
  }
  return DEFAULT_TEAM_COLOR;
}

/**
 * Darken or lighten a 6-digit hex color by a signed delta (-255..255) for gradients.
 */
export function shiftHexColor(hex: string, delta: number): string {
  const normalized = getTeamColor(hex);
  const num = parseInt(normalized.slice(1), 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + delta));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + delta));
  const b = Math.min(255, Math.max(0, (num & 0xff) + delta));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()}`;
}

export function computeRunsNeeded(
  target: number | undefined,
  currentRuns: number,
): number {
  if (target === undefined) return 0;
  return Math.max(0, target - currentRuns);
}

export function computeBallsLeft(maxOvers: number, ballsBowled: number): number {
  return Math.max(0, maxOvers * 6 - ballsBowled);
}

export function formatRequiredRate(
  runsNeeded: number,
  ballsLeft: number,
): string {
  if (runsNeeded <= 0 || ballsLeft <= 0) return '0.00';
  return ((runsNeeded * 6) / ballsLeft).toFixed(2);
}

export function formatNeedBannerText(
  runsNeeded: number,
  ballsLeft: number,
): string {
  const ballWord = ballsLeft === 1 ? 'BALL' : 'BALLS';
  return `NEED ${runsNeeded} MORE FROM ${ballsLeft} ${ballWord}`;
}

export function computeProjectedScore(innings: Innings): number {
  const maxBalls = innings.maxOvers * 6;
  if (innings.balls <= 0) return 0;
  return Math.round((innings.runs / innings.balls) * maxBalls);
}

/**
 * Format uppercase match result text using team short codes where available,
 * e.g. "SIV WON BY 12 RUNS".
 */
export function formatWonByText(match: Match, teams: Team[] = []): string {
  const findShort = (teamId: string | undefined, fallbackName: string, fallbackShort?: string) => {
    const team = teams.find((t) => t.id === teamId);
    return getTeamShortCode(team?.name ?? fallbackName, team?.shortName ?? fallbackShort);
  };

  if (match.innings.length >= 2) {
    const first = match.innings[0];
    const second = match.innings[1];
    const firstShort = findShort(
      first.battingTeamId,
      first.battingTeamName,
      first.battingTeamShort,
    );
    const secondShort = findShort(
      second.battingTeamId,
      second.battingTeamName,
      second.battingTeamShort,
    );

    if (first.runs > second.runs) {
      const margin = first.runs - second.runs;
      return `${firstShort} WON BY ${margin} ${margin === 1 ? 'RUN' : 'RUNS'}`;
    }
    if (second.runs > first.runs) {
      const wkMargin = Math.max(1, 10 - second.wickets);
      return `${secondShort} WON BY ${wkMargin} ${wkMargin === 1 ? 'WICKET' : 'WICKETS'}`;
    }
    if (match.status === 'completed' && first.runs === second.runs) {
      return 'MATCH TIED';
    }
  }

  if (match.result) {
    let text = match.result.trim();
    if (match.winnerTeamId) {
      const isA = match.winnerTeamId === match.teamAId;
      const winName = isA ? match.teamAName : match.teamBName;
      const winShort = findShort(
        match.winnerTeamId,
        winName,
        isA ? match.teamAShort : match.teamBShort,
      );
      if (text.toLowerCase().startsWith(winName.toLowerCase())) {
        text = `${winShort}${text.slice(winName.length)}`;
      }
    }
    return text.toUpperCase();
  }

  return 'MATCH COMPLETED';
}

export function isFreeHitDelivery(ball: BallEvent | undefined): boolean {
  if (!ball) return false;
  return ball.deliveryType === 'noball' || ball.extraType === 'noball';
}

export function formatOverlayName(name: string): string {
  return name.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
}

export interface OverlayOverSummary {
  overNumber: number;
  balls: BallEvent[];
  overRuns: number;
}

/**
 * Resolve the current (or just-completed) over's deliveries and total runs for
 * the OBS broadcast bar's ball-by-ball strip.
 */
export function getOverlayOverSummary(innings: Innings): OverlayOverSummary {
  const recent = innings.recentBalls ?? [];
  if (recent.length === 0) {
    return {
      overNumber: Math.floor(innings.balls / 6) + 1,
      balls: [],
      overRuns: 0,
    };
  }

  // Between overs (balls % 6 === 0 and > 0), keep showing the just-finished over
  // unless a delivery has already been recorded for the new over (e.g. a wide/no-ball).
  const latestBall = recent[recent.length - 1];
  const currentInProgressOver = Math.floor(innings.balls / 6) + 1;
  let targetOver = currentInProgressOver;
  if (
    innings.balls > 0 &&
    innings.balls % 6 === 0 &&
    latestBall.over === Math.floor(innings.balls / 6)
  ) {
    targetOver = Math.floor(innings.balls / 6);
  }

  let overBalls = recent.filter((b) => b.over === targetOver);
  if (overBalls.length === 0) {
    targetOver = latestBall.over;
    overBalls = recent.filter((b) => b.over === targetOver);
  }

  const overRuns = overBalls.reduce((sum, b) => sum + (b.totalRuns ?? 0), 0);
  return {
    overNumber: targetOver,
    balls: overBalls.slice(-8),
    overRuns,
  };
}

export interface OverlayUrlOptions {
  compact?: boolean;
  dark?: boolean;
  hideSponsor?: boolean;
  bg?: 'green' | 'field';
}

export function buildOverlayUrl(
  origin: string,
  matchId?: string,
  options: OverlayUrlOptions = {},
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const basePath = matchId ? `/overlay/${matchId}` : '/overlay';
  const params = new URLSearchParams();
  if (options.dark) params.set('theme', 'dark');
  if (options.compact) params.set('compact', '1');
  if (options.hideSponsor) params.set('sponsor', '0');
  if (options.bg) params.set('bg', options.bg);
  const qs = params.toString();
  return `${cleanOrigin}${basePath}${qs ? `?${qs}` : ''}`;
}
