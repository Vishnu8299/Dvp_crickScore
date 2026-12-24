import type { Match, Season, Team } from '../types';

export const DEFAULT_SEASON_ID = 'season-5';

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

export function resolveMatchSeasonId(match: Match, seasons: Season[]): string {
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
