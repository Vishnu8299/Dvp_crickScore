import type { Match, MatchSummary, Player, Team } from '../types';

/**
 * Collects a team's full squad for a match by starting from the team roster
 * (preserving Captain, Vice-Captain, Wicketkeeper, and primary role badges) and
 * deduplicating any historical or match-day players present in innings records.
 */
export function collectTeamSquad(
  teamId: string,
  teamObj: Team | undefined,
  match?: Match | null,
  summary?: MatchSummary | null,
): Player[] {
  const seen = new Set<string>();
  const roster: Player[] = [];

  for (const player of teamObj?.players ?? []) {
    if (!seen.has(player.id)) {
      seen.add(player.id);
      roster.push(player);
    }
  }

  if (match) {
    for (const inn of match.innings) {
      if (inn.battingTeamId === teamId) {
        for (const p of inn.battingOrder) {
          if (!seen.has(p.playerId)) {
            seen.add(p.playerId);
            roster.push({ id: p.playerId, name: p.name, role: 'AR' });
          }
        }
        for (const b of inn.batters) {
          if (!seen.has(b.playerId)) {
            seen.add(b.playerId);
            roster.push({ id: b.playerId, name: b.name, role: 'BAT' });
          }
        }
      }
      if (inn.bowlingTeamId === teamId) {
        for (const p of inn.bowlingOrder) {
          if (!seen.has(p.playerId)) {
            seen.add(p.playerId);
            roster.push({ id: p.playerId, name: p.name, role: 'BOWL' });
          }
        }
        for (const b of inn.bowlers) {
          if (!seen.has(b.playerId)) {
            seen.add(b.playerId);
            roster.push({ id: b.playerId, name: b.name, role: 'BOWL' });
          }
        }
      }
    }
  }

  if (summary) {
    for (const inn of summary.innings) {
      if (inn.battingTeamId === teamId) {
        for (const b of inn.batters) {
          if (!seen.has(b.playerId)) {
            seen.add(b.playerId);
            roster.push({ id: b.playerId, name: b.name, role: 'BAT' });
          }
        }
      }
      if (inn.bowlingTeamId === teamId) {
        for (const b of inn.bowlers) {
          if (!seen.has(b.playerId)) {
            seen.add(b.playerId);
            roster.push({ id: b.playerId, name: b.name, role: 'BOWL' });
          }
        }
      }
    }
  }

  return roster;
}
