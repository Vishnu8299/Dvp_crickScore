import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { StatusBadge } from '../components/StatusBadge';
import { TeamBadge } from '../components/TeamBadge';
import { useToast } from '../context/ToastContext';
import {
  addMatch,
  addPlayer,
  addTeam,
  removeMatch,
  removePlayer,
  removeTeam,
  updateMatch,
  updatePlayer,
  updateTeam,
  useMatches,
  useTeams,
  type Match,
  type PlayerRole,
} from '../data/api';

type AdminTab = 'teams' | 'players' | 'fixtures';

const ROLES: { value: PlayerRole; label: string }[] = [
  { value: 'BAT', label: 'Batter (BAT)' },
  { value: 'WK', label: 'Wicketkeeper (WK)' },
  { value: 'AR', label: 'All-Rounder (AR)' },
  { value: 'BOWL', label: 'Bowler (BOWL)' },
];

function splitIsoDateAndTime(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { date: '2027-01-09', time: '09:30' };
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${min}` };
}

function combineDateAndTime(date: string, time: string): string {
  return `${date}T${time}:00+05:30`;
}

export function AdminPage() {
  const { teams, loading: teamsLoading, error: teamsError } = useTeams();
  const { matches, loading: matchesLoading, error: matchesError } =
    useMatches();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('teams');

  // Teams Tab State
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState('');
  const [teamVillage, setTeamVillage] = useState('');
  const [teamShortName, setTeamShortName] = useState('');
  const [teamColor, setTeamColor] = useState('#0B3D2E');
  const [teamError, setTeamError] = useState('');
  const [deleteTeamTarget, setDeleteTeamTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  // Players Tab State
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    teams[0]?.id ?? '',
  );
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [playerRole, setPlayerRole] = useState<PlayerRole>('BAT');
  const [isCaptain, setIsCaptain] = useState(false);
  const [isViceCaptain, setIsViceCaptain] = useState(false);
  const [isWicketkeeper, setIsWicketkeeper] = useState(false);
  const [playerError, setPlayerError] = useState('');
  const [removePlayerTarget, setRemovePlayerTarget] = useState<{
    teamId: string;
    playerId: string;
    name: string;
  } | null>(null);

  // Fixtures Tab State
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [teamAId, setTeamAId] = useState<string>(teams[0]?.id ?? '');
  const [teamBId, setTeamBId] = useState<string>(teams[1]?.id ?? '');
  const [fixtureDate, setFixtureDate] = useState(
    () => splitIsoDateAndTime(new Date().toISOString()).date,
  );
  const [fixtureTime, setFixtureTime] = useState('09:30');
  const [fixtureError, setFixtureError] = useState('');
  const [deleteMatchTarget, setDeleteMatchTarget] = useState<Match | null>(
    null,
  );

  useEffect(() => {
    if (!teams.some((t) => t.id === selectedTeamId) && teams[0]) {
      setSelectedTeamId(teams[0].id);
    }
    if (!teams.some((t) => t.id === teamAId) && teams[0]) {
      setTeamAId(teams[0].id);
    }
    if (!teams.some((t) => t.id === teamBId) && teams[1]) {
      setTeamBId(teams[1].id);
    }
  }, [teams, selectedTeamId, teamAId, teamBId]);

  const selectedTeam = teams.find((t) => t.id === selectedTeamId) ?? null;

  const handleTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) {
      setTeamError('Team name is required.');
      return;
    }
    if (!teamVillage.trim()) {
      setTeamError('Village name is required.');
      return;
    }
    const trimmedColor = teamColor.trim();
    if (trimmedColor && !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmedColor)) {
      setTeamError('Team color must be a valid hex color like #0B3D2E.');
      return;
    }
    setTeamError('');
    try {
      const payload = {
        name: teamName,
        village: teamVillage,
        ...(teamShortName.trim()
          ? { shortName: teamShortName.trim().toUpperCase() }
          : {}),
        ...(trimmedColor ? { color: trimmedColor } : {}),
      };
      if (editingTeamId) {
        await updateTeam(editingTeamId, payload);
        showToast('Team updated', 'success');
      } else {
        await addTeam(payload);
        showToast('Team added', 'success');
      }
      setEditingTeamId(null);
      setTeamName('');
      setTeamVillage('');
      setTeamShortName('');
      setTeamColor('#0B3D2E');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save team.';
      setTeamError(msg);
      showToast(msg, 'error');
    }
  };

  const startEditTeam = (
    id: string,
    name: string,
    village: string,
    shortName?: string,
    color?: string,
  ) => {
    setEditingTeamId(id);
    setTeamName(name);
    setTeamVillage(village);
    setTeamShortName(shortName ?? '');
    setTeamColor(color ?? '#0B3D2E');
    setTeamError('');
  };

  const confirmDeleteTeam = async () => {
    if (!deleteTeamTarget) return;
    const target = deleteTeamTarget;
    setDeleteTeamTarget(null);
    setTeamError('');
    try {
      await removeTeam(target.id);
      if (editingTeamId === target.id) {
        setEditingTeamId(null);
        setTeamName('');
        setTeamVillage('');
        setTeamShortName('');
        setTeamColor('#0B3D2E');
      }
      showToast('Team deleted', 'info');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to delete team.';
      setTeamError(msg);
      showToast(msg, 'error');
    }
  };

  const handlePlayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeamId) {
      setPlayerError('Select a team first.');
      return;
    }
    if (!playerName.trim()) {
      setPlayerError('Player name is required.');
      return;
    }
    setPlayerError('');
    try {
      const payload = {
        name: playerName,
        role: playerRole,
        isCaptain,
        isViceCaptain,
        isWicketkeeper: isWicketkeeper || playerRole === 'WK',
      };
      if (editingPlayerId) {
        await updatePlayer(selectedTeamId, editingPlayerId, payload);
        showToast('Player updated', 'success');
      } else {
        await addPlayer(selectedTeamId, payload);
        showToast('Player added', 'success');
      }
      setEditingPlayerId(null);
      setPlayerName('');
      setPlayerRole('BAT');
      setIsCaptain(false);
      setIsViceCaptain(false);
      setIsWicketkeeper(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save player.';
      setPlayerError(msg);
      showToast(msg, 'error');
    }
  };

  const startEditPlayer = (
    id: string,
    name: string,
    role: PlayerRole,
    captain?: boolean,
    viceCaptain?: boolean,
    wicketkeeper?: boolean,
  ) => {
    setEditingPlayerId(id);
    setPlayerName(name);
    setPlayerRole(role);
    setIsCaptain(Boolean(captain));
    setIsViceCaptain(Boolean(viceCaptain));
    setIsWicketkeeper(Boolean(wicketkeeper || role === 'WK'));
    setPlayerError('');
  };

  const confirmRemovePlayer = async () => {
    if (!removePlayerTarget) return;
    try {
      await removePlayer(
        removePlayerTarget.teamId,
        removePlayerTarget.playerId,
      );
      showToast(`Removed ${removePlayerTarget.name}`, 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to remove player.',
        'error',
      );
    } finally {
      setRemovePlayerTarget(null);
    }
  };

  const handleFixtureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamAId || !teamBId) {
      setFixtureError('Select both teams.');
      return;
    }
    if (teamAId === teamBId) {
      setFixtureError('A team cannot play against itself.');
      return;
    }
    if (!fixtureDate || !fixtureTime) {
      setFixtureError('Date and time are required.');
      return;
    }

    const startTime = combineDateAndTime(fixtureDate, fixtureTime);
    setFixtureError('');
    try {
      if (editingMatchId) {
        await updateMatch(editingMatchId, { teamAId, teamBId, startTime });
        showToast('Fixture updated', 'success');
      } else {
        await addMatch({ teamAId, teamBId, startTime });
        showToast('Fixture scheduled', 'success');
      }
      setEditingMatchId(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save fixture.';
      setFixtureError(msg);
      showToast(msg, 'error');
    }
  };

  const startEditFixture = (match: Match) => {
    const { date, time } = splitIsoDateAndTime(match.startTime);
    setEditingMatchId(match.id);
    setTeamAId(match.teamAId);
    setTeamBId(match.teamBId);
    setFixtureDate(date);
    setFixtureTime(time);
    setFixtureError('');
  };

  const confirmDeleteMatch = async () => {
    if (!deleteMatchTarget) return;
    try {
      await removeMatch(deleteMatchTarget.id);
      if (editingMatchId === deleteMatchTarget.id) {
        setEditingMatchId(null);
      }
      showToast(`Deleted Match ${deleteMatchTarget.matchNumber}`, 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete fixture.',
        'error',
      );
    } finally {
      setDeleteMatchTarget(null);
    }
  };

  if (teamsLoading || matchesLoading) {
    return <LoadingSkeleton lines={4} />;
  }

  const loadError = teamsError ?? matchesError;
  if (loadError) {
    return <ErrorState message={loadError} />;
  }

  return (
    <div className="space-y-6">
      {/* Header + Tabs */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-ball-red dark:text-straw">
            Tournament Operations
          </p>
          <h1 className="font-display text-4xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
            Admin
          </h1>
          <p className="mt-0.5 text-sm text-deep-green/70 dark:text-chalk/70">
            Manage tournament squads, players, and match fixtures
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Admin sections"
          className="inline-flex rounded-xl border border-deep-green/15 bg-white p-1 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]"
        >
          {(['teams', 'players', 'fixtures'] as const).map((item) => {
            const active = tab === item;
            return (
              <button
                key={item}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setTab(item)}
                className={`relative rounded-lg px-4 py-1.5 font-display text-base font-bold uppercase tracking-wider transition-colors ${
                  active
                    ? 'text-straw dark:text-deep-green'
                    : 'text-deep-green/75 hover:text-deep-green dark:text-chalk/75 dark:hover:text-chalk'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-tab-pill"
                    className="absolute inset-0 rounded-lg bg-deep-green dark:bg-straw"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="relative z-10">{item}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TEAMS TAB */}
      {tab === 'teams' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleTeamSubmit}
            className="space-y-4 rounded-2xl border border-deep-green/15 bg-white p-5 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] lg:col-span-5"
          >
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
              {editingTeamId ? 'Edit Team' : 'Add Team'}
            </h2>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Team Name
              </label>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Vellampalli XI"
                className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Village
              </label>
              <input
                type="text"
                value={teamVillage}
                onChange={(e) => setTeamVillage(e.target.value)}
                placeholder="e.g. Vellampalli"
                className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Short Code (3–4)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={teamShortName}
                  onChange={(e) => setTeamShortName(e.target.value.toUpperCase())}
                  placeholder="e.g. DVP"
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 font-scoreboard text-sm font-bold uppercase text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Team Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Team color picker"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(teamColor) ? teamColor : '#0B3D2E'
                    }
                    onChange={(e) => setTeamColor(e.target.value.toUpperCase())}
                    className="h-10 w-11 shrink-0 cursor-pointer rounded-xl border border-deep-green/20 bg-chalk p-1 dark:border-straw/25 dark:bg-[#071F17]"
                  />
                  <input
                    type="text"
                    value={teamColor}
                    onChange={(e) => setTeamColor(e.target.value)}
                    placeholder="#0B3D2E"
                    className="w-full rounded-xl border border-deep-green/20 bg-chalk px-2.5 py-2.5 font-mono text-xs font-semibold uppercase text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                  />
                </div>
              </div>
            </div>

            {teamError && (
              <p className="rounded-lg bg-ball-red/10 px-3 py-2 text-xs font-semibold text-ball-red">
                {teamError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[44px] flex-1 rounded-xl bg-deep-green font-display text-base font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
              >
                {editingTeamId ? 'Save Team' : 'Add Team'}
              </button>
              {editingTeamId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeamId(null);
                    setTeamName('');
                    setTeamVillage('');
                    setTeamShortName('');
                    setTeamColor('#0B3D2E');
                    setTeamError('');
                  }}
                  className="min-h-[44px] rounded-xl border border-deep-green/20 px-4 font-display text-sm font-bold uppercase tracking-wider dark:border-straw/25"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] lg:col-span-7">
            <div className="flex items-center justify-between border-b border-deep-green/10 px-4 py-3.5 dark:border-straw/15">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                All Teams
              </h2>
              <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/60 dark:text-straw">
                {teams.length} teams
              </span>
            </div>

            {teams.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No Teams Yet"
                  description="Add your first team on the left to start configuring the tournament."
                />
              </div>
            ) : (
              <ul className="divide-y divide-deep-green/10 dark:divide-straw/10">
                {teams.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamBadge
                        shortName={t.shortName}
                        name={t.name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                          {t.name}
                        </p>
                        <p className="text-xs text-deep-green/70 dark:text-chalk/70">
                          {t.village} • {t.players.length} players
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          startEditTeam(
                            t.id,
                            t.name,
                            t.village,
                            t.shortName,
                            t.color,
                          )
                        }
                        className="rounded-xl border border-deep-green/20 px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-deep-green transition-colors hover:bg-deep-green/5 dark:border-straw/25 dark:text-straw dark:hover:bg-white/10"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTeamTarget({ id: t.id, name: t.name })
                        }
                        className="rounded-xl border border-ball-red/35 px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ball-red transition-colors hover:bg-ball-red/10"
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* PLAYERS TAB */}
      {tab === 'players' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-deep-green/15 bg-white p-5 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Pick Team
              </label>
              <select
                value={selectedTeamId}
                onChange={(e) => {
                  setSelectedTeamId(e.target.value);
                  setEditingPlayerId(null);
                  setPlayerName('');
                  setPlayerError('');
                }}
                className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.players.length})
                  </option>
                ))}
              </select>
            </div>

            <form
              onSubmit={handlePlayerSubmit}
              className="space-y-4 rounded-2xl border border-deep-green/15 bg-white p-5 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]"
            >
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                {editingPlayerId ? 'Edit Player' : 'Add Player'}
              </h2>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Player Name
                </label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="e.g. Suresh Reddy"
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Role
                </label>
                <select
                  value={playerRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as PlayerRole;
                    setPlayerRole(nextRole);
                    if (nextRole === 'WK') setIsWicketkeeper(true);
                  }}
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                >
                  {ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Team Designations
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isCaptain;
                      setIsCaptain(next);
                      if (next) setIsViceCaptain(false);
                    }}
                    className={`rounded-xl border px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                      isCaptain
                        ? 'border-straw bg-straw text-deep-green shadow-sm'
                        : 'border-deep-green/20 bg-chalk text-deep-green/80 hover:border-deep-green/40 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk/80'
                    }`}
                  >
                    {isCaptain ? '✓ Captain (C)' : 'Captain (C)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isViceCaptain;
                      setIsViceCaptain(next);
                      if (next) setIsCaptain(false);
                    }}
                    className={`rounded-xl border px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                      isViceCaptain
                        ? 'border-deep-green bg-deep-green text-straw shadow-sm dark:border-straw dark:bg-straw/25 dark:text-straw'
                        : 'border-deep-green/20 bg-chalk text-deep-green/80 hover:border-deep-green/40 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk/80'
                    }`}
                  >
                    {isViceCaptain ? '✓ Vice-Captain (VC)' : 'Vice-Captain (VC)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsWicketkeeper((v) => !v)}
                    className={`rounded-xl border px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                      isWicketkeeper || playerRole === 'WK'
                        ? 'border-ball-red bg-ball-red text-chalk shadow-sm'
                        : 'border-deep-green/20 bg-chalk text-deep-green/80 hover:border-deep-green/40 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk/80'
                    }`}
                  >
                    {isWicketkeeper || playerRole === 'WK'
                      ? '✓ Wicketkeeper (WK)'
                      : 'Wicketkeeper (WK)'}
                  </button>
                </div>
              </div>

              {playerError && (
                <p className="rounded-lg bg-ball-red/10 px-3 py-2 text-xs font-semibold text-ball-red">
                  {playerError}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 rounded-xl bg-deep-green font-display text-base font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
                >
                  {editingPlayerId ? 'Save Player' : 'Add Player'}
                </button>
                {editingPlayerId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPlayerId(null);
                      setPlayerName('');
                      setPlayerRole('BAT');
                      setIsCaptain(false);
                      setIsViceCaptain(false);
                      setIsWicketkeeper(false);
                      setPlayerError('');
                    }}
                    className="min-h-[44px] rounded-xl border border-deep-green/20 px-4 font-display text-sm font-bold uppercase tracking-wider dark:border-straw/25"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] lg:col-span-7">
            <div className="flex items-center justify-between border-b border-deep-green/10 px-4 py-3.5 dark:border-straw/15">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                {selectedTeam?.name ?? 'Team'} Squad
              </h2>
              <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/60 dark:text-straw">
                {selectedTeam?.players.length ?? 0} players
              </span>
            </div>

            {!selectedTeam || selectedTeam.players.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No Players Yet"
                  description="Use the form on the left to add players to this squad."
                />
              </div>
            ) : (
              <ul className="divide-y divide-deep-green/10 dark:divide-straw/10">
                {selectedTeam.players.map((p, idx) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="w-5 font-scoreboard text-xs font-bold text-deep-green/50 dark:text-chalk/50">
                        {idx + 1}
                      </span>
                      <span className="truncate font-semibold text-deep-green dark:text-chalk">
                        {p.name}
                      </span>
                      <span className="shrink-0 rounded-full bg-deep-green/10 px-2 py-0.5 text-[11px] font-bold uppercase text-deep-green dark:bg-white/10 dark:text-straw">
                        {p.role}
                      </span>
                      {p.isCaptain && (
                        <span className="shrink-0 rounded-md bg-straw px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green">
                          C
                        </span>
                      )}
                      {p.isViceCaptain && (
                        <span className="shrink-0 rounded-md border border-straw/60 bg-straw/20 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green dark:text-straw">
                          VC
                        </span>
                      )}
                      {(p.isWicketkeeper || p.role === 'WK') && (
                        <span className="shrink-0 rounded-md bg-ball-red/15 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-ball-red dark:bg-ball-red/25 dark:text-chalk">
                          WK
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          startEditPlayer(
                            p.id,
                            p.name,
                            p.role,
                            p.isCaptain,
                            p.isViceCaptain,
                            p.isWicketkeeper,
                          )
                        }
                        className="rounded-lg border border-deep-green/20 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:text-straw"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRemovePlayerTarget({
                            teamId: selectedTeam.id,
                            playerId: p.id,
                            name: p.name,
                          })
                        }
                        className="rounded-lg border border-ball-red/35 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-ball-red hover:bg-ball-red/10"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* FIXTURES TAB */}
      {tab === 'fixtures' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleFixtureSubmit}
            className="space-y-4 rounded-2xl border border-deep-green/15 bg-white p-5 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] lg:col-span-5"
          >
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
              {editingMatchId ? 'Edit Fixture' : 'Add Fixture'}
            </h2>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Team A
              </label>
              <select
                value={teamAId}
                onChange={(e) => setTeamAId(e.target.value)}
                className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Team B
              </label>
              <select
                value={teamBId}
                onChange={(e) => setTeamBId(e.target.value)}
                className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Date
                </label>
                <input
                  type="date"
                  value={fixtureDate}
                  onChange={(e) => setFixtureDate(e.target.value)}
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Time
                </label>
                <input
                  type="time"
                  value={fixtureTime}
                  onChange={(e) => setFixtureTime(e.target.value)}
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                />
              </div>
            </div>

            {fixtureDate && fixtureTime && (() => {
              const previewIso = combineDateAndTime(fixtureDate, fixtureTime);
              const previewDate = new Date(previewIso);
              const isPast = !Number.isNaN(previewDate.getTime()) && previewDate.getTime() < Date.now();
              return (
                <p
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    isPast
                      ? 'bg-straw/25 text-deep-green dark:bg-straw/15 dark:text-straw'
                      : 'bg-deep-green/5 text-deep-green/75 dark:bg-black/25 dark:text-chalk/75'
                  }`}
                >
                  Starts:{' '}
                  <strong>
                    {previewDate.toLocaleString('en-IN', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </strong>
                  {isPast ? ' (already passed — check AM/PM!)' : ''}
                </p>
              );
            })()}

            {fixtureError && (
              <p className="rounded-lg bg-ball-red/10 px-3 py-2 text-xs font-semibold text-ball-red">
                {fixtureError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[44px] flex-1 rounded-xl bg-deep-green font-display text-base font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
              >
                {editingMatchId ? 'Save Fixture' : 'Add Fixture'}
              </button>
              {editingMatchId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMatchId(null);
                    setFixtureError('');
                  }}
                  className="min-h-[44px] rounded-xl border border-deep-green/20 px-4 font-display text-sm font-bold uppercase tracking-wider dark:border-straw/25"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] lg:col-span-7">
            <div className="flex items-center justify-between border-b border-deep-green/10 px-4 py-3.5 dark:border-straw/15">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                Fixtures
              </h2>
              <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/60 dark:text-straw">
                {matches.length} matches
              </span>
            </div>

            {matches.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No Fixtures Scheduled"
                  description="Schedule a new match using the form on the left."
                />
              </div>
            ) : (
              <ul className="divide-y divide-deep-green/10 dark:divide-straw/10">
                {matches.map((m) => {
                  const when = new Date(m.startTime).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  });

                  return (
                    <li
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                            Match {m.matchNumber}: {m.teamAName} vs{' '}
                            {m.teamBName}
                          </span>
                          <StatusBadge status={m.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-deep-green/70 dark:text-chalk/70">
                          {when} • {m.stage}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditFixture(m)}
                          className="rounded-lg border border-deep-green/20 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:text-straw"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteMatchTarget(m)}
                          className="rounded-lg border border-ball-red/35 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-ball-red hover:bg-ball-red/10"
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Delete Team Confirmation */}
      <ConfirmationDialog
        open={deleteTeamTarget !== null}
        title="Delete Team?"
        description={
          deleteTeamTarget
            ? `Delete ${deleteTeamTarget.name} and its player roster? Teams with scheduled, live, or completed fixtures cannot be deleted until their fixtures are removed.`
            : ''
        }
        confirmLabel="Delete Team"
        onConfirm={() => void confirmDeleteTeam()}
        onCancel={() => setDeleteTeamTarget(null)}
      />

      {/* Delete Fixture Confirmation */}
      <ConfirmationDialog
        open={deleteMatchTarget !== null}
        title="Delete Fixture?"
        description={
          deleteMatchTarget
            ? `Remove Match ${deleteMatchTarget.matchNumber} (${deleteMatchTarget.teamAName} vs ${deleteMatchTarget.teamBName})? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Fixture"
        onConfirm={() => void confirmDeleteMatch()}
        onCancel={() => setDeleteMatchTarget(null)}
      />

      {/* Remove Player Confirmation */}
      <ConfirmationDialog
        open={removePlayerTarget !== null}
        title="Remove Player?"
        description={
          removePlayerTarget
            ? `Remove ${removePlayerTarget.name} from this squad?`
            : ''
        }
        confirmLabel="Remove Player"
        onConfirm={() => void confirmRemovePlayer()}
        onCancel={() => setRemovePlayerTarget(null)}
      />
    </div>
  );
}
