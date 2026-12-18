import { formatOvers, formatRunRate } from './scoring';
import type { Innings, Match, MatchSummary } from '../types';

export interface SharePayload {
  title: string;
  text: string;
  url: string;
}

function getBaseUrl(): string {
  const configured = (import.meta.env.VITE_PUBLIC_SITE_URL || '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '';
}

export function buildLiveMatchSharePayload(
  match: Match,
  innings: Innings,
  baseUrl = getBaseUrl(),
): SharePayload {
  const url = baseUrl ? `${baseUrl}/` : '/';
  const overs = formatOvers(innings.balls);
  const rr = formatRunRate(innings.runs, innings.balls);

  const lines: string[] = [
    `🏏 DVPPL Season 5 • Match ${match.matchNumber} (LIVE)`,
    `${match.teamAName} vs ${match.teamBName}`,
  ];

  if (match.tossWinner) {
    lines.push(
      `Toss: ${match.tossWinner} won & chose to ${match.tossDecision === 'bowl' ? 'bowl' : 'bat'}`,
    );
  }

  lines.push(
    `${innings.battingTeamName}: ${innings.runs}/${innings.wickets} (${overs} ov) • CRR ${rr}`,
  );

  if (innings.inningsNumber === 2 && innings.target !== undefined) {
    const firstInn = match.innings[0];
    if (firstInn) {
      lines.push(
        `1st Inn (${firstInn.battingTeamShort}): ${firstInn.runs}/${firstInn.wickets} (${formatOvers(firstInn.balls)} ov)`,
      );
    }
    const needed = Math.max(0, innings.target - innings.runs);
    const ballsLeft = Math.max(0, innings.maxOvers * 6 - innings.balls);
    lines.push(`Need ${needed} runs from ${ballsLeft} balls (Target ${innings.target})`);
  }

  const striker = innings.batters.find((b) => b.playerId === innings.strikerId && !b.isOut);
  const bowler = innings.bowlers.find((b) => b.playerId === innings.currentBowlerId);
  const creaseParts: string[] = [];
  if (striker) {
    creaseParts.push(`${striker.name}* ${striker.runs}(${striker.balls})`);
  }
  if (bowler) {
    creaseParts.push(
      `Bowl: ${bowler.name} ${bowler.wickets}-${bowler.runsConceded} (${formatOvers(bowler.balls)})`,
    );
  }
  if (creaseParts.length > 0) {
    lines.push(creaseParts.join(' | '));
  }

  lines.push(`Live Scoreboard: ${url}`);

  return {
    title: `DVPPL Live: ${match.teamAShort} vs ${match.teamBShort} — ${innings.runs}/${innings.wickets}`,
    text: lines.join('\n'),
    url,
  };
}

export function buildCompletedMatchSharePayload(
  source: { match?: Match; summary?: MatchSummary },
  baseUrl = getBaseUrl(),
): SharePayload {
  const m = source.match;
  const s = source.summary;
  const matchId = m?.id ?? s?.matchId ?? '';
  const matchNumber = m?.matchNumber ?? s?.matchNumber ?? 1;
  const teamAName = m?.teamAName ?? s?.teamAName ?? 'Team A';
  const teamBName = m?.teamBName ?? s?.teamBName ?? 'Team B';
  const teamAShort = m?.teamAShort ?? s?.teamAShort ?? 'TMA';
  const teamBShort = m?.teamBShort ?? s?.teamBShort ?? 'TMB';
  const result = m?.result ?? s?.result ?? 'Match Completed';

  const url = baseUrl ? `${baseUrl}/matches/${matchId}` : `/matches/${matchId}`;
  const lines: string[] = [
    `🏆 DVPPL Season 5 • Match ${matchNumber} Result`,
    `${teamAName} vs ${teamBName}`,
    result,
  ];

  if (m) {
    for (const inn of m.innings) {
      lines.push(
        `${inn.battingTeamShort}: ${inn.runs}/${inn.wickets} (${formatOvers(inn.balls)} ov)`,
      );
    }
  } else if (s) {
    for (const inn of s.innings) {
      lines.push(`${inn.battingTeamShort}: ${inn.runs}/${inn.wickets} (${inn.overs} ov)`);
    }
  }

  lines.push(`Full Scorecard: ${url}`);

  return {
    title: `DVPPL Result: ${teamAShort} vs ${teamBShort} — ${result}`,
    text: lines.join('\n'),
    url,
  };
}
