import { describe, expect, it } from 'vitest';
import { SAMPLE_MATCHES, SAMPLE_TEAMS } from '../data/sampleData';
import {
  buildSeasonGroupSections,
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

  it('builds separated group teams and standings per season and excludes cross-group knockouts', () => {
    const s5: Season = {
      id: 'season-5',
      name: 'Season 5',
      year: 2026,
      status: 'active',
      teamIds: ['team-mop', 'team-dvd', 'team-mvp', 'team-dvl'],
      teamGroups: {
        'team-mop': 'A',
        'team-dvd': 'A',
        'team-mvp': 'B',
        'team-dvl': 'B',
      },
    };
    const s6: Season = {
      id: 'season-6',
      name: 'Season 6',
      year: 2027,
      status: 'upcoming',
      teamIds: ['team-mop', 'team-dvd', 'team-mvp', 'team-dvl'],
      teamGroups: {
        'team-mop': 'B',
        'team-mvp': 'A',
      },
    };

    // Completed Group A match (match-1: team-mop beat team-dvd)
    const grpAMatch: Match = {
      ...SAMPLE_MATCHES[0],
      seasonId: 'season-5',
      stage: 'League',
      group: 'A',
    };
    // Completed Group B match (match-2: team-dvl beat team-mvp)
    const grpBMatch: Match = {
      ...SAMPLE_MATCHES[1],
      seasonId: 'season-5',
      stage: 'League',
      group: 'B',
    };
    // Cross-group Semi-final between team-mop (A) and team-dvl (B) without group should NOT distort Group A/B tables
    const semiFinal: Match = {
      ...SAMPLE_MATCHES[0],
      id: 'm-sf-1',
      matchNumber: 3,
      seasonId: 'season-5',
      stage: 'Semi-final - 1',
      teamAId: 'team-mop',
      teamBId: 'team-dvl',
      winnerTeamId: 'team-dvl',
      status: 'completed',
    };

    const s5Teams = getSeasonTeams(SAMPLE_TEAMS, s5, [grpAMatch, grpBMatch, semiFinal], [s5, s6]);
    const s5Groups = buildSeasonGroupSections(s5, s5Teams, [grpAMatch, grpBMatch, semiFinal]);

    expect(s5Groups.map((g) => g.group)).toEqual(['A', 'B']);
    expect(s5Groups[0].teams.map((t) => t.id)).toEqual(['team-mop', 'team-dvd']);
    expect(s5Groups[0].standings[0].teamId).toBe('team-mop');
    expect(s5Groups[0].standings[0].played).toBe(1);
    expect(s5Groups[0].standings[0].points).toBe(2);
    expect(s5Groups[1].teams.map((t) => t.id)).toEqual(['team-mvp', 'team-dvl']);
    expect(s5Groups[1].standings[0].teamId).toBe('team-dvl');
    expect(s5Groups[1].standings[0].played).toBe(1);

    // Season 6 has completely independent teamGroups
    const s6Teams = getSeasonTeams(SAMPLE_TEAMS, s6, [], [s5, s6]);
    const s6Groups = buildSeasonGroupSections(s6, s6Teams, []);
    expect(s6Groups[0].teams.map((t) => t.id)).toEqual(['team-mvp']);
    expect(s6Groups[1].teams.map((t) => t.id)).toEqual(['team-mop']);
  });
});
