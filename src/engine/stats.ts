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
  innings?: number;
  notOuts?: number;
  highScore?: number;
  highScoreNotOut?: boolean;
  average?: number;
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
  innings?: number;
  bestWickets?: number;
  bestRuns?: number;
  wides?: number;
  noBalls?: number;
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
  matches?: number;
  batPoints?: number;
  bowlPoints?: number;
  bonusPoints?: number;
}

export interface HighestScoreHero {
  playerId: string;
  name: string;
  teamId: string;
  teamShort: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  matchId: string;
  matchNumber: number;
  opponentShort: string;
}

export interface BestBowlingHero {
  playerId: string;
  name: string;
  teamId: string;
  teamShort: string;
  wickets: number;
  runsConceded: number;
  balls: number;
  maidens: number;
  economy: number;
  matchId: string;
  matchNumber: number;
  opponentShort: string;
}

export interface MatchMotmHero {
  matchId: string;
  matchNumber: number;
  stage: string;
  startTime: string;
  result: string;
  teamAShort: string;
  teamBShort: string;
  mvp: MvpAward;
}

export interface SeasonMilestoneHero {
  kind: 'fifty' | 'thirty' | 'threeWickets';
  playerId: string;
  name: string;
  teamShort: string;
  label: string;
  detail: string;
  matchId: string;
  matchNumber: number;
}

export interface SeasonHeroes {
  highestScore: HighestScoreHero | null;
  bestBowling: BestBowlingHero | null;
  mostSixes: BatterAward | null;
  mostFours: BatterAward | null;
  bestStrikeRate: BatterAward | null;
  bestEconomy: BowlerAward | null;
  motmWinners: MatchMotmHero[];
  milestones: SeasonMilestoneHero[];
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
  allBatters: BatterAward[];
  allBowlers: BowlerAward[];
  allMvps: MvpAward[];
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
  heroes: SeasonHeroes;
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
  inningsBatted: number;
  notOuts: number;
  highScore: number;
  highScoreNotOut: boolean;
  wickets: number;
  runsConceded: number;
  bowlingBalls: number;
  maidens: number;
  inningsBowled: number;
  wides: number;
  noBalls: number;
  bestWickets: number;
  bestRuns: number;
  matchIds: Set<string>;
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
        inningsBatted: 0,
        notOuts: 0,
        highScore: 0,
        highScoreNotOut: false,
        wickets: 0,
        runsConceded: 0,
        bowlingBalls: 0,
        maidens: 0,
        inningsBowled: 0,
        wides: 0,
        noBalls: 0,
        bestWickets: 0,
        bestRuns: 0,
        matchIds: new Set<string>(),
        winningMatchBonus: 0,
      };
      const batRuns = b.runs ?? 0;
      const batBalls = b.balls ?? 0;
      existing.runs += batRuns;
      existing.battingBalls += batBalls;
      existing.fours += b.fours ?? 0;
      existing.sixes += b.sixes ?? 0;
      existing.isOut = b.isOut;
      if (batBalls > 0 || batRuns > 0 || b.isOut) {
        existing.inningsBatted += 1;
        if (!b.isOut) {
          existing.notOuts += 1;
        }
        if (
          batRuns > existing.highScore ||
          (batRuns === existing.highScore &&
            !b.isOut &&
            !existing.highScoreNotOut)
        ) {
          existing.highScore = batRuns;
          existing.highScoreNotOut = !b.isOut;
        }
      }
      existing.matchIds.add(match.id);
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
        inningsBatted: 0,
        notOuts: 0,
        highScore: 0,
        highScoreNotOut: false,
        wickets: 0,
        runsConceded: 0,
        bowlingBalls: 0,
        maidens: 0,
        inningsBowled: 0,
        wides: 0,
        noBalls: 0,
        bestWickets: 0,
        bestRuns: 0,
        matchIds: new Set<string>(),
        winningMatchBonus: 0,
      };
      const bowlWkts = bw.wickets ?? 0;
      const bowlRuns = bw.runsConceded ?? 0;
      const bowlBalls = bw.balls ?? 0;
      existing.wickets += bowlWkts;
      existing.runsConceded += bowlRuns;
      existing.bowlingBalls += bowlBalls;
      existing.maidens += bw.maidens ?? 0;
      existing.wides += bw.wides ?? 0;
      existing.noBalls += bw.noBalls ?? 0;
      if (bowlBalls > 0 || bowlRuns > 0 || bowlWkts > 0) {
        existing.inningsBowled += 1;
        if (
          bowlWkts > existing.bestWickets ||
          (bowlWkts === existing.bestWickets &&
            (existing.bestWickets === 0 ||
              existing.inningsBowled === 1 ||
              bowlRuns < existing.bestRuns))
        ) {
          existing.bestWickets = bowlWkts;
          existing.bestRuns = bowlRuns;
        }
      }
      existing.matchIds.add(match.id);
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
    .map((p) => {
      const dismissals = Math.max(0, p.inningsBatted - p.notOuts);
      return {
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
        innings: p.inningsBatted,
        notOuts: p.notOuts,
        highScore: p.highScore,
        highScoreNotOut: p.highScoreNotOut,
        average: dismissals > 0 ? p.runs / dismissals : p.runs,
      };
    })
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
      innings: p.inningsBowled,
      bestWickets: p.bestWickets,
      bestRuns: p.bestRuns,
      wides: p.wides,
      noBalls: p.noBalls,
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
        matches: p.matchIds.size,
        batPoints: batPts,
        bowlPoints: bowlPts,
        bonusPoints: p.winningMatchBonus,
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

function computeSeasonHeroesFromMatches(
  activeMatches: Match[],
  batters: BatterAward[],
  bowlers: BowlerAward[],
): SeasonHeroes {
  let highestScore: HighestScoreHero | null = null;
  let bestBowling: BestBowlingHero | null = null;
  const motmWinners: MatchMotmHero[] = [];
  const milestones: SeasonMilestoneHero[] = [];

  for (const match of activeMatches) {
    const seenInn = new Set<number>();
    for (const inn of match.innings ?? []) {
      if (seenInn.has(inn.inningsNumber)) continue;
      seenInn.add(inn.inningsNumber);

      for (const b of inn.batters ?? []) {
        const runs = b.runs ?? 0;
        const balls = b.balls ?? 0;
        if (balls === 0 && runs === 0) continue;

        if (
          !highestScore ||
          runs > highestScore.runs ||
          (runs === highestScore.runs && !b.isOut && highestScore.isOut) ||
          (runs === highestScore.runs &&
            b.isOut === highestScore.isOut &&
            balls < highestScore.balls)
        ) {
          highestScore = {
            playerId: b.playerId,
            name: b.name,
            teamId: inn.battingTeamId,
            teamShort: inn.battingTeamShort,
            runs,
            balls,
            fours: b.fours ?? 0,
            sixes: b.sixes ?? 0,
            isOut: Boolean(b.isOut),
            matchId: match.id,
            matchNumber: match.matchNumber,
            opponentShort: inn.bowlingTeamShort,
          };
        }

        if (runs >= 50) {
          milestones.push({
            kind: 'fifty',
            playerId: b.playerId,
            name: b.name,
            teamShort: inn.battingTeamShort,
            label: '50+ Knock',
            detail: `${runs}${b.isOut ? '' : '*'} (${balls}b) vs ${inn.bowlingTeamShort}`,
            matchId: match.id,
            matchNumber: match.matchNumber,
          });
        } else if (runs >= 30) {
          milestones.push({
            kind: 'thirty',
            playerId: b.playerId,
            name: b.name,
            teamShort: inn.battingTeamShort,
            label: '30+ Impact',
            detail: `${runs}${b.isOut ? '' : '*'} (${balls}b) vs ${inn.bowlingTeamShort}`,
            matchId: match.id,
            matchNumber: match.matchNumber,
          });
        }
      }

      for (const bw of inn.bowlers ?? []) {
        const balls = bw.balls ?? 0;
        const wickets = bw.wickets ?? 0;
        const runsConceded = bw.runsConceded ?? 0;
        if (balls === 0 && wickets === 0 && runsConceded === 0) continue;

        const econ = balls > 0 ? (runsConceded * 6) / balls : 99;
        if (
          !bestBowling ||
          wickets > bestBowling.wickets ||
          (wickets === bestBowling.wickets &&
            runsConceded < bestBowling.runsConceded) ||
          (wickets === bestBowling.wickets &&
            runsConceded === bestBowling.runsConceded &&
            balls > bestBowling.balls)
        ) {
          bestBowling = {
            playerId: bw.playerId,
            name: bw.name,
            teamId: inn.bowlingTeamId,
            teamShort: inn.bowlingTeamShort,
            wickets,
            runsConceded,
            balls,
            maidens: bw.maidens ?? 0,
            economy: econ,
            matchId: match.id,
            matchNumber: match.matchNumber,
            opponentShort: inn.battingTeamShort,
          };
        }

        if (wickets >= 3) {
          milestones.push({
            kind: 'threeWickets',
            playerId: bw.playerId,
            name: bw.name,
            teamShort: inn.bowlingTeamShort,
            label: `${wickets}-Wicket Haul`,
            detail: `${wickets}/${runsConceded} vs ${inn.battingTeamShort}`,
            matchId: match.id,
            matchNumber: match.matchNumber,
          });
        }
      }
    }

    if (match.status === 'completed') {
      const matchAwards = computeMatchAwards(match);
      if (matchAwards.manOfTheMatch) {
        motmWinners.push({
          matchId: match.id,
          matchNumber: match.matchNumber,
          stage: match.stage,
          startTime: match.startTime,
          result: match.result ?? 'Completed',
          teamAShort: match.teamAShort,
          teamBShort: match.teamBShort,
          mvp: matchAwards.manOfTheMatch,
        });
      }
    }
  }

  motmWinners.sort((a, b) => b.matchNumber - a.matchNumber);
  milestones.sort((a, b) => b.matchNumber - a.matchNumber);

  const mostSixes =
    [...batters]
      .filter((b) => b.sixes > 0)
      .sort(
        (a, b) =>
          b.sixes - a.sixes || b.runs - a.runs || a.balls - b.balls,
      )[0] ?? null;

  const mostFours =
    [...batters]
      .filter((b) => b.fours > 0)
      .sort(
        (a, b) =>
          b.fours - a.fours || b.runs - a.runs || a.balls - b.balls,
      )[0] ?? null;

  const srEligible = batters.filter((b) => b.balls >= 10);
  const srPool =
    srEligible.length > 0 ? srEligible : batters.filter((b) => b.balls >= 5);
  const bestStrikeRate =
    [...srPool].sort(
      (a, b) => b.strikeRate - a.strikeRate || b.runs - a.runs,
    )[0] ?? null;

  const econEligible = bowlers.filter((b) => b.balls >= 12);
  const econPool =
    econEligible.length > 0
      ? econEligible
      : bowlers.filter((b) => b.balls >= 6);
  const bestEconomy =
    [...econPool].sort(
      (a, b) => a.economy - b.economy || b.wickets - a.wickets,
    )[0] ?? null;

  return {
    highestScore,
    bestBowling,
    mostSixes,
    mostFours,
    bestStrikeRate,
    bestEconomy,
    motmWinners,
    milestones,
  };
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
  const activeMatchesList = matches.filter(
    (m, idx) =>
      (m.status === 'completed' || m.status === 'live') &&
      matches.findIndex((other) => other.id === m.id) === idx,
  );
  const heroes = computeSeasonHeroesFromMatches(
    activeMatchesList,
    batters,
    bowlers,
  );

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
      allBatters: batters,
      allBowlers: bowlers,
      allMvps: mvps,
    },
    heroes,
  };
}
