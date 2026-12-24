import { describe, expect, it } from 'vitest';
import { SAMPLE_MATCHES, SAMPLE_TEAMS } from '../data/sampleData';
import {
  DEFAULT_SEASON_ID,
  filterMatchesBySeason,
  getDefaultActiveSeason,
  getSeasonTeams,
  resolveMatchSeasonId,
} from './seasons';
import type { Match, Season } from '../types';

const SEASONS: Season[] = [
  {
    id: 'season-5',
    name: 'Season 5',
    year: 2026,
    status: 'active',
    teamIds: ['team-lga', 'team-dva', 'team-mop', 'team-dvd'],
  },
  {
    id: 'season-6',
    name: 'Season 6',
    year: 2027,
    status: 'upcoming',
    teamIds: ['team-mvp', 'team-dvl'],
  },
];

describe('Tournament season helpers', () => {
  it('maps legacy matches without seasonId to Season 5 and separates Season 6 fixtures', () => {
    const legacyMatch: Match = { ...SAMPLE_MATCHES[0] };
    delete legacyMatch.seasonId;

    const s6Match: Match = {
      ...SAMPLE_MATCHES[3],
      id: 'm-s6-1',
      seasonId: 'season-6',
    };

    expect(resolveMatchSeasonId(legacyMatch, SEASONS)).toBe(DEFAULT_SEASON_ID);
    expect(resolveMatchSeasonId(s6Match, SEASONS)).toBe('season-6');

    const s5Matches = filterMatchesBySeason(
      [legacyMatch, s6Match],
      'season-5',
      SEASONS,
    );
    const s6Matches = filterMatchesBySeason(
      [legacyMatch, s6Match],
      'season-6',
      SEASONS,
    );

    expect(s5Matches.map((m) => m.id)).toEqual([legacyMatch.id]);
    expect(s6Matches.map((m) => m.id)).toEqual(['m-s6-1']);
  });

  it('picks the active season and resolves season-specific teams cleanly', () => {
    expect(getDefaultActiveSeason(SEASONS)?.id).toBe('season-5');

    const emptyS6Teams = getSeasonTeams(
      SAMPLE_TEAMS,
      { id: 'season-6', name: 'Season 6', year: 2027, status: 'upcoming', teamIds: [] },
      [],
      SEASONS,
    );
    expect(emptyS6Teams).toEqual([]);

    const s6Teams = getSeasonTeams(SAMPLE_TEAMS, SEASONS[1], [], SEASONS);
    expect(s6Teams.map((t) => t.id)).toEqual(['team-mvp', 'team-dvl']);
  });
});
