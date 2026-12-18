import type { Innings, Match, Team, TeamStanding } from '../types';

/**
 * In T10 cricket, if a team is bowled out (10 wickets),
 * its overs faced for NRR is treated as the full quota (10 overs).
 */
export function effectiveOvers(innings: Innings): number {
  if (innings.wickets >= 10) {
    return innings.maxOvers;
  }
  return innings.balls / 6;
}

export function computeNetRunRate(
  runsScored: number,
  oversFaced: number,
  runsConceded: number,
  oversBowled: number,
): number {
  const scoringRate = oversFaced > 0 ? runsScored / oversFaced : 0;
  const concedingRate = oversBowled > 0 ? runsConceded / oversBowled : 0;
  return scoringRate - concedingRate;
}

export function formatNrr(nrr: number): string {
  const rounded = Number(nrr.toFixed(3));
  if (rounded > 0) return `+${rounded.toFixed(3)}`;
  if (rounded < 0) return rounded.toFixed(3);
  return '0.000';
}

export function computeStandings(
  teams: Team[],
  matches: Match[],
): TeamStanding[] {
  const map = new Map<string, TeamStanding>();

  for (const team of teams) {
    map.set(team.id, {
      rank: 0,
      teamId: team.id,
      teamName: team.name,
      teamShort: team.shortName,
      village: team.village,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      runsScored: 0,
      oversFaced: 0,
      runsConceded: 0,
      oversBowled: 0,
      nrr: 0,
      points: 0,
    });
  }

  const completedMatches = matches.filter((m) => m.status === 'completed');

  for (const match of completedMatches) {
    const teamA = map.get(match.teamAId);
    const teamB = map.get(match.teamBId);

    if (teamA) teamA.played += 1;
    if (teamB) teamB.played += 1;

    if (match.winnerTeamId) {
      if (match.winnerTeamId === match.teamAId) {
        if (teamA) {
          teamA.won += 1;
          teamA.points += 2;
        }
        if (teamB) teamB.lost += 1;
      } else if (match.winnerTeamId === match.teamBId) {
        if (teamB) {
          teamB.won += 1;
          teamB.points += 2;
        }
        if (teamA) teamA.lost += 1;
      }
    } else if (match.innings.length >= 2) {
      const first = match.innings[0];
      const second = match.innings[1];
      if (first.runs > second.runs) {
        const winner = map.get(first.battingTeamId);
        const loser = map.get(second.battingTeamId);
        if (winner) {
          winner.won += 1;
          winner.points += 2;
        }
        if (loser) loser.lost += 1;
      } else if (second.runs > first.runs) {
        const winner = map.get(second.battingTeamId);
        const loser = map.get(first.battingTeamId);
        if (winner) {
          winner.won += 1;
          winner.points += 2;
        }
        if (loser) loser.lost += 1;
      } else {
        if (teamA) {
          teamA.tied += 1;
          teamA.points += 1;
        }
        if (teamB) {
          teamB.tied += 1;
          teamB.points += 1;
        }
      }
    }

    for (const innings of match.innings) {
      const overs = effectiveOvers(innings);
      const batting = map.get(innings.battingTeamId);
      const bowling = map.get(innings.bowlingTeamId);

      if (batting) {
        batting.runsScored += innings.runs;
        batting.oversFaced += overs;
      }
      if (bowling) {
        bowling.runsConceded += innings.runs;
        bowling.oversBowled += overs;
      }
    }
  }

  const standings = Array.from(map.values()).map((row) => ({
    ...row,
    nrr: computeNetRunRate(
      row.runsScored,
      row.oversFaced,
      row.runsConceded,
      row.oversBowled,
    ),
  }));

  standings.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (Math.abs(b.nrr - a.nrr) > 1e-9) return b.nrr - a.nrr;
    return a.teamName.localeCompare(b.teamName);
  });

  return standings.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));
}
