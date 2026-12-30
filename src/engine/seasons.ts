import type { Match, Season, Team, TeamStanding } from '../types';
import { computeStandings } from './standings';

export const DEFAULT_SEASON_ID = 'season-5';
export const TOURNAMENT_GROUPS = ['A', 'B', 'C', 'D'] as const;
export type TournamentGroup = (typeof TOURNAMENT_GROUPS)[number];

export interface SeasonGroupSection {
  group: TournamentGroup;
  label: string;
  teams: Team[];
  standings: TeamStanding[];
  matches: Match[];
}

export function normalizeGroupCode(raw: string | null | undefined): TournamentGroup | null {
  const cleaned = (raw ?? '').trim().toUpperCase();
  const code = cleaned.startsWith('GROUP ') ? cleaned.slice(6).trim() : cleaned;
  if (code === 'A' || code === 'B' || code === 'C' || code === 'D') {
    return code;
  }
  return null;
}

export function isKnockoutStage(stage: string | undefined): boolean {
  const s = (stage ?? '').trim().toLowerCase();
  if (!s) return false;
  return (
    s.includes('quarter') ||
    s.includes('semi') ||
    s === 'final' ||
    s.endsWith(' final')
  );
}

export function resolveSeasonTeamGroups(
  season: Season | null | undefined,
  seasonMatches: Match[],
): Record<string, TournamentGroup> {
  const resolved: Record<string, TournamentGroup> = {};
  if (season?.teamGroups) {
    for (const [teamId, rawGrp] of Object.entries(season.teamGroups)) {
      const grp = normalizeGroupCode(rawGrp);
      if (grp) {
        resolved[teamId] = grp;
      }
    }
  }
  // Fallback: infer group from grouped fixtures if a team wasn't mapped explicitly on the season
  for (const m of seasonMatches) {
    const grp = normalizeGroupCode(m.group);
    if (!grp) continue;
    if (m.teamAId && !resolved[m.teamAId]) resolved[m.teamAId] = grp;
    if (m.teamBId && !resolved[m.teamBId]) resolved[m.teamBId] = grp;
  }
  return resolved;
}

export function buildSeasonGroupSections(
  season: Season | null | undefined,
  seasonTeams: Team[],
  seasonMatches: Match[],
): SeasonGroupSection[] {
  const teamGroupMap = resolveSeasonTeamGroups(season, seasonMatches);

  const sections: SeasonGroupSection[] = [];
  for (const grp of TOURNAMENT_GROUPS) {
    const groupTeams = seasonTeams.filter((t) => teamGroupMap[t.id] === grp);
    const groupMatches = seasonMatches.filter((m) => {
      const explicitGrp = normalizeGroupCode(m.group);
      if (explicitGrp) {
        return explicitGrp === grp;
      }
      if (isKnockoutStage(m.stage)) {
        return false;
      }
      return (
        teamGroupMap[m.teamAId] === grp && teamGroupMap[m.teamBId] === grp
      );
    });

    if (groupTeams.length === 0 && groupMatches.length === 0) {
      continue;
    }

    sections.push({
      group: grp,
      label: `Group ${grp}`,
      teams: groupTeams,
      matches: groupMatches,
      standings: computeStandings(groupTeams, groupMatches),
    });
  }

  return sections;
}

export function sortSeasons(seasons: Season[]): Season[] {
  return [...seasons].sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    const ca = a.createdAt ?? '';
    const cb = b.createdAt ?? '';
    if (ca !== cb) return ca.localeCompare(cb);
    return a.name.localeCompare(b.name);
  });
}

export function getDefaultActiveSeason(seasons: Season[]): Season | null {
  if (seasons.length === 0) return null;
  const active = seasons.find((s) => s.status === 'active');
  if (active) return active;
  const ordered = sortSeasons(seasons);
  return ordered[ordered.length - 1] ?? null;
}

export function resolveMatchSeasonId(
  match: { seasonId?: string },
  seasons: Season[],
): string {
  const ordered = sortSeasons(seasons);
  if (
    match.seasonId &&
    ordered.some((s) => s.id === match.seasonId)
  ) {
    return match.seasonId;
  }
  const s5 = ordered.find((s) => s.id === DEFAULT_SEASON_ID);
  if (s5) return s5.id;
  return match.seasonId || ordered[0]?.id || DEFAULT_SEASON_ID;
}

export function filterMatchesBySeason(
  matches: Match[],
  seasonId: string,
  seasons: Season[],
): Match[] {
  return matches.filter((m) => resolveMatchSeasonId(m, seasons) === seasonId);
}

export function getSeasonTeams(
  teams: Team[],
  season: Season | null | undefined,
  seasonMatches: Match[],
  seasons: Season[],
): Team[] {
  if (!season) return teams;

  const participantIds = new Set<string>(season.teamIds ?? []);
  for (const m of seasonMatches) {
    if (m.teamAId) participantIds.add(m.teamAId);
    if (m.teamBId) participantIds.add(m.teamBId);
  }

  if (participantIds.size === 0) {
    // Legacy/single-season fallback when teams exist before Season.teamIds was configured
    if (season.id === DEFAULT_SEASON_ID && seasons.length <= 1) {
      return teams;
    }
    return [];
  }

  return teams.filter((t) => participantIds.has(t.id));
}
