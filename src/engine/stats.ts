import type { Innings, Match, Team } from '../types';

export interface ExtrasBreakdown {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  other: number;
  total: number;
}

export interface TeamBattingComparison {
  teamId: string;
  teamName: string;
  teamShort: string;
  inningsPlayed: number;
  runsScored: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  wicketsLost: number;
  runRate: number;
}

export interface BatterAward {
  playerId: string;
  name: string;
  teamId: string;
  teamShort: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut?: boolean;
}

export interface BowlerAward {
  playerId: string;
  name: string;
  teamId: string;
  teamShort: string;
  wickets: number;
  runsConceded: number;
  balls: number;
  maidens: number;
  economy: number;
}

export interface MvpAward {
  playerId: string;
  name: string;
  teamId: string;
  teamShort: string;
  impactPoints: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  wickets: number;
  runsConceded: number;
  bowlingBalls: number;
}

export interface MatchAwards {
  manOfTheMatch: MvpAward | null;
  bestBatter: BatterAward | null;
  bestBowler: BowlerAward | null;
}

export interface TournamentAwards {
  manOfTheTournament: MvpAward | null;
  bestBatter: BatterAward | null;
  bestBowler: BowlerAward | null;
  topBatters: BatterAward[];
  topBowlers: BowlerAward[];
}

export interface TournamentStats {
  totalRuns: number;
  totalBatterRuns: number;
  totalExtras: number;
  extrasBreakdown: ExtrasBreakdown;
  totalFours: number;
  totalSixes: number;
  totalWickets: number;
  matchesPlayed: number;
  completedMatches: number;
  liveMatches: number;
  teamBatting: TeamBattingComparison[];
  awards: TournamentAwards;
}

interface PlayerAggregate {
  playerId: string;
  name: string;
  teamId: string;
  teamShort: string;
  runs: number;
  battingBalls: number;
  fours: number;
  sixes: number;
  isOut?: boolean;
  wickets: number;
  runsConceded: number;
  bowlingBalls: number;
  maidens: number;
  winningMatchBonus: number;
}

function accumulateMatchPlayers(
  match: Match,
  acc: Map<string, PlayerAggregate>,
  winBonusPerMatch: number,
) {
  const seenInnings = new Set<number>();
  const playersInWinningTeam = new Set<string>();

  for (const inn of match.innings ?? []) {
    if (seenInnings.has(inn.inningsNumber)) continue;
    seenInnings.add(inn.inningsNumber);

    for (const b of inn.batters ?? []) {
      const existing = acc.get(b.playerId) ?? {
        playerId: b.playerId,
        name: b.name,
        teamId: inn.battingTeamId,
        teamShort: inn.battingTeamShort,
        runs: 0,
        battingBalls: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        runsConceded: 0,
        bowlingBalls: 0,
        maidens: 0,
        winningMatchBonus: 0,
      };
      existing.runs += b.runs ?? 0;
      existing.battingBalls += b.balls ?? 0;
      existing.fours += b.fours ?? 0;
      existing.sixes += b.sixes ?? 0;
      existing.isOut = b.isOut;
      acc.set(b.playerId, existing);
      if (
        match.status === 'completed' &&
        match.winnerTeamId === inn.battingTeamId
      ) {
        playersInWinningTeam.add(b.playerId);
      }
    }

    for (const bw of inn.bowlers ?? []) {
      const existing = acc.get(bw.playerId) ?? {
        playerId: bw.playerId,
        name: bw.name,
        teamId: inn.bowlingTeamId,
        teamShort: inn.bowlingTeamShort,
        runs: 0,
        battingBalls: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        runsConceded: 0,
        bowlingBalls: 0,
        maidens: 0,
        winningMatchBonus: 0,
      };
      existing.wickets += bw.wickets ?? 0;
      existing.runsConceded += bw.runsConceded ?? 0;
      existing.bowlingBalls += bw.balls ?? 0;
      existing.maidens += bw.maidens ?? 0;
      acc.set(bw.playerId, existing);
      if (
        match.status === 'completed' &&
        match.winnerTeamId === inn.bowlingTeamId
      ) {
        playersInWinningTeam.add(bw.playerId);
      }
    }
  }

  if (winBonusPerMatch > 0) {
    for (const pid of playersInWinningTeam) {
      const entry = acc.get(pid);
      if (entry) {
        entry.winningMatchBonus += winBonusPerMatch;
      }
    }
  }
}

function rankAwardsFromAggregates(acc: Map<string, PlayerAggregate>): {
  batters: BatterAward[];
  bowlers: BowlerAward[];
  mvps: MvpAward[];
} {
  const players = [...acc.values()];

  const batters: BatterAward[] = players
    .filter((p) => p.battingBalls > 0 || p.runs > 0)
    .map((p) => ({
      playerId: p.playerId,
      name: p.name,
      teamId: p.teamId,
      teamShort: p.teamShort,
      runs: p.runs,
      balls: p.battingBalls,
      fours: p.fours,
      sixes: p.sixes,
      strikeRate:
        p.battingBalls > 0 ? (p.runs / p.battingBalls) * 100 : 0,
      isOut: p.isOut,
    }))
    .sort(
      (a, b) =>
        b.runs - a.runs ||
        b.strikeRate - a.strikeRate ||
        b.fours * 4 + b.sixes * 6 - (a.fours * 4 + a.sixes * 6) ||
        a.balls - b.balls ||
        a.name.localeCompare(b.name),
    );

  const bowlers: BowlerAward[] = players
    .filter((p) => p.bowlingBalls > 0 || p.wickets > 0)
    .map((p) => ({
      playerId: p.playerId,
      name: p.name,
      teamId: p.teamId,
      teamShort: p.teamShort,
      wickets: p.wickets,
      runsConceded: p.runsConceded,
      balls: p.bowlingBalls,
      maidens: p.maidens,
      economy:
        p.bowlingBalls > 0 ? (p.runsConceded * 6) / p.bowlingBalls : 999,
    }))
    .sort(
      (a, b) =>
        b.wickets - a.wickets ||
        a.economy - b.economy ||
        a.runsConceded - b.runsConceded ||
        b.balls - a.balls ||
        a.name.localeCompare(b.name),
    );

  const mvps: MvpAward[] = players
    .filter(
      (p) =>
        p.battingBalls > 0 ||
        p.runs > 0 ||
        p.bowlingBalls > 0 ||
        p.wickets > 0,
    )
    .map((p) => {
      const sr = p.battingBalls > 0 ? (p.runs / p.battingBalls) * 100 : 0;
      const econ =
        p.bowlingBalls > 0 ? (p.runsConceded * 6) / p.bowlingBalls : 99;
      const batPts =
        p.runs +
        p.fours +
        p.sixes * 2 +
        (p.battingBalls >= 6 && sr >= 150 ? 8 : 0);
      const bowlPts =
        p.wickets * 20 +
        p.maidens * 10 +
        (p.bowlingBalls >= 6 && econ <= 6.0 ? 8 : 0);
      const impactPoints = batPts + bowlPts + p.winningMatchBonus;

      return {
        playerId: p.playerId,
        name: p.name,
        teamId: p.teamId,
        teamShort: p.teamShort,
        impactPoints,
        runs: p.runs,
        balls: p.battingBalls,
        fours: p.fours,
        sixes: p.sixes,
        wickets: p.wickets,
        runsConceded: p.runsConceded,
        bowlingBalls: p.bowlingBalls,
      };
    })
    .sort(
      (a, b) =>
        b.impactPoints - a.impactPoints ||
        b.runs + b.wickets * 20 - (a.runs + a.wickets * 20) ||
        b.runs - a.runs ||
        a.name.localeCompare(b.name),
    );

  return { batters, bowlers, mvps };
}

/**
 * Compute Man of the Match, Best Batter, and Best Bowler for a single match.
 */
export function computeMatchAwards(match: Match | null | undefined): MatchAwards {
  if (!match || !match.innings || match.innings.length === 0) {
    return { manOfTheMatch: null, bestBatter: null, bestBowler: null };
  }
  const acc = new Map<string, PlayerAggregate>();
  accumulateMatchPlayers(match, acc, 10);
  const { batters, bowlers, mvps } = rankAwardsFromAggregates(acc);
  return {
    manOfTheMatch: mvps[0] ?? null,
    bestBatter: batters[0] ?? null,
    bestBowler: bowlers[0] ?? null,
  };
}

function countInningsBoundaries(inn: Innings): { fours: number; sixes: number } {
  // Use batter totals when present (scoring engine only credits fours/sixes when
  // overthrowRuns === 0, and avoids partial-recentBalls undercounting on seeded live matches).
  if (inn.batters && inn.batters.length > 0) {
    let fours = 0;
    let sixes = 0;
    for (const b of inn.batters) {
      fours += b.fours ?? 0;
      sixes += b.sixes ?? 0;
    }
    return { fours, sixes };
  }

  // Fallback for minimal innings fixtures that only provide recentBalls
  let fours = 0;
  let sixes = 0;
  for (const ball of inn.recentBalls ?? []) {
    const dt = ball.deliveryType ?? ball.extraType ?? 'normal';
    if (dt === 'wide' || dt === 'bye' || dt === 'legbye') continue;
    if ((ball.overthrowRuns ?? 0) > 0) continue;
    const batRuns = ball.batterRuns ?? ball.runsOffBat ?? 0;
    if (batRuns === 4) fours += 1;
    if (batRuns === 6) sixes += 1;
  }
  return { fours, sixes };
}

/**
 * Compute tournament-wide statistics and awards from completed and live matches.
 * Upcoming/scheduled matches are excluded. Deduplicates matches and innings
 * so repeated SSE snapshots or updates never double-count totals.
 */
export function computeTournamentStats(
  teams: Team[],
  matches: Match[],
): TournamentStats {
  let totalRuns = 0;
  let totalFours = 0;
  let totalSixes = 0;
  let totalWickets = 0;
  let wides = 0;
  let noBalls = 0;
  let byes = 0;
  let legByes = 0;
  let otherExtras = 0;

  let completedMatches = 0;
  let liveMatches = 0;

  const teamMap = new Map<string, TeamBattingComparison>();
  for (const t of teams) {
    teamMap.set(t.id, {
      teamId: t.id,
      teamName: t.name,
      teamShort: t.shortName,
      inningsPlayed: 0,
      runsScored: 0,
      ballsFaced: 0,
      fours: 0,
      sixes: 0,
      wicketsLost: 0,
      runRate: 0,
    });
  }

  const playerAcc = new Map<string, PlayerAggregate>();
  const seenMatches = new Set<string>();

  for (const match of matches) {
    if (match.status !== 'completed' && match.status !== 'live') {
      continue;
    }
    if (seenMatches.has(match.id)) {
      continue;
    }
    seenMatches.add(match.id);

    if (match.status === 'completed') {
      completedMatches += 1;
    } else {
      liveMatches += 1;
    }

    accumulateMatchPlayers(match, playerAcc, 5);

    const seenInningsNumbers = new Set<number>();
    for (const inn of match.innings ?? []) {
      if (seenInningsNumbers.has(inn.inningsNumber)) {
        continue;
      }
      seenInningsNumbers.add(inn.inningsNumber);

      const innRuns = Math.max(0, inn.runs ?? 0);
      const innWides = Math.max(0, inn.extras?.wides ?? 0);
      const innNoBalls = Math.max(0, inn.extras?.noBalls ?? 0);
      const innByes = Math.max(0, inn.extras?.byes ?? 0);
      const innLegByes = Math.max(0, inn.extras?.legByes ?? 0);
      const categorySum = innWides + innNoBalls + innByes + innLegByes;
      const innOther = Math.max(0, (inn.extras?.total ?? categorySum) - categorySum);

      const { fours: innFours, sixes: innSixes } = countInningsBoundaries(inn);
      const innWickets = Math.max(0, inn.wickets ?? 0);

      totalRuns += innRuns;
      wides += innWides;
      noBalls += innNoBalls;
      byes += innByes;
      legByes += innLegByes;
      otherExtras += innOther;
      totalFours += innFours;
      totalSixes += innSixes;
      totalWickets += innWickets;

      const existing = teamMap.get(inn.battingTeamId) ?? {
        teamId: inn.battingTeamId,
        teamName: inn.battingTeamName,
        teamShort: inn.battingTeamShort,
        inningsPlayed: 0,
        runsScored: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        wicketsLost: 0,
        runRate: 0,
      };
      existing.inningsPlayed += 1;
      existing.runsScored += innRuns;
      existing.ballsFaced += Math.max(0, inn.balls ?? 0);
      existing.fours += innFours;
      existing.sixes += innSixes;
      existing.wicketsLost += innWickets;
      existing.runRate =
        existing.ballsFaced > 0
          ? (existing.runsScored * 6) / existing.ballsFaced
          : 0;
      teamMap.set(inn.battingTeamId, existing);
    }
  }

  const totalExtras = wides + noBalls + byes + legByes + otherExtras;
  const totalBatterRuns = Math.max(0, totalRuns - totalExtras);

  const teamBatting = [...teamMap.values()].sort(
    (a, b) =>
      b.runsScored - a.runsScored ||
      b.fours + b.sixes - (a.fours + a.sixes) ||
      a.teamName.localeCompare(b.teamName),
  );

  const { batters, bowlers, mvps } = rankAwardsFromAggregates(playerAcc);

  return {
    totalRuns,
    totalBatterRuns,
    totalExtras,
    extrasBreakdown: {
      wides,
      noBalls,
      byes,
      legByes,
      other: otherExtras,
      total: totalExtras,
    },
    totalFours,
    totalSixes,
    totalWickets,
    matchesPlayed: completedMatches + liveMatches,
    completedMatches,
    liveMatches,
    teamBatting,
    awards: {
      manOfTheTournament: mvps[0] ?? null,
      bestBatter: batters[0] ?? null,
      bestBowler: bowlers[0] ?? null,
      topBatters: batters.slice(0, 5),
      topBowlers: bowlers.slice(0, 5),
    },
  };
}
