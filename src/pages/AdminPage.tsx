import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { DateTimeCalendarPicker } from '../components/DateTimeCalendarPicker';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { StatusBadge } from '../components/StatusBadge';
import { TeamBadge } from '../components/TeamBadge';
import { compressSponsorBannerFile } from '../config/sponsors';
import { useToast } from '../context/ToastContext';
import {
  addMatch,
  addPlayer,
  addSeason,
  addSponsor,
  addTeam,
  removeMatch,
  removePlayer,
  removeSeason,
  removeSponsor,
  removeTeam,
  resolveMatchSeasonId,
  revertMatchToUpcoming,
  updateMatch,
  updatePlayer,
  updateSeason,
  updateSponsor,
  updateTeam,
  useMatches,
  useSeasons,
  useSponsors,
  useTeams,
  type Match,
  type PlayerRole,
  type Season,
  type SeasonStatus,
  type SponsorAd,
} from '../data/api';

type AdminTab = 'seasons' | 'teams' | 'players' | 'fixtures' | 'partners';

const SEASON_STATUSES: { value: SeasonStatus; label: string }[] = [
  { value: 'active', label: 'Active (Current)' },
  { value: 'upcoming', label: 'Upcoming (Next Year)' },
  { value: 'completed', label: 'Completed' },
];

const ROLES: { value: PlayerRole; label: string }[] = [
  { value: 'BAT', label: 'Batter (BAT)' },
  { value: 'WK', label: 'Wicketkeeper (WK)' },
  { value: 'AR', label: 'All-Rounder (AR)' },
  { value: 'BOWL', label: 'Bowler (BOWL)' },
];

const MATCH_GROUPS: readonly string[] = ['A', 'B', 'C', 'D'];

const MATCH_STAGES: readonly string[] = [
  'League',
  'Round 2',
  'Quarter-final - 1',
  'Quarter-final - 2',
  'Quarter-final - 3',
  'Quarter-final - 4',
  'Group semi-final -1',
  'Group semi-final -2',
  'Group semi-final -3',
  'Group semi-final -4',
  'Semi-final - 1',
  'Semi-final - 2',
  'Final',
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
  const {
    seasons,
    activeSeason,
    loading: seasonsLoading,
    error: seasonsError,
  } = useSeasons();
  const { sponsors } = useSponsors();
  const { showToast } = useToast();
  const prefersReducedMotion = useReducedMotion();
  const formRef = useRef<HTMLDivElement | null>(null);
  const focusEditForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Partners Tab State
  const [editingSponsorId, setEditingSponsorId] = useState<string | null>(null);
  const [sponsorName, setSponsorName] = useState('');
  const [sponsorLabel, setSponsorLabel] = useState('Tournament Partner');
  const [sponsorTagline, setSponsorTagline] = useState('');
  const [sponsorHandle, setSponsorHandle] = useState('');
  const [sponsorLinkUrl, setSponsorLinkUrl] = useState('');
  const [sponsorImageUrl, setSponsorImageUrl] = useState('');
  const [sponsorOrder, setSponsorOrder] = useState<number>(1);
  const [showSponsorUrlInput, setShowSponsorUrlInput] = useState(false);
  const [showSponsorTextDetails, setShowSponsorTextDetails] = useState(false);
  const [sponsorError, setSponsorError] = useState('');
  const [deleteSponsorTarget, setDeleteSponsorTarget] =
    useState<SponsorAd | null>(null);

  const [tab, setTab] = useState<AdminTab>('seasons');

  // Seasons Tab State
  const [editingSeasonId, setEditingSeasonId] = useState<string | null>(null);
  const [seasonName, setSeasonName] = useState('');
  const [seasonYear, setSeasonYear] = useState<number>(() =>
    new Date().getFullYear() + 1,
  );
  const [seasonStatus, setSeasonStatus] = useState<SeasonStatus>('upcoming');
  const [seasonDescription, setSeasonDescription] = useState('');
  const [seasonTeamIds, setSeasonTeamIds] = useState<string[]>([]);
  const [seasonTeamGroups, setSeasonTeamGroups] = useState<
    Record<string, string>
  >({});
  const [seasonTeamInitDone, setSeasonTeamInitDone] = useState(false);
  const [seasonError, setSeasonError] = useState('');
  const [deleteSeasonTarget, setDeleteSeasonTarget] = useState<Season | null>(
    null,
  );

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
  const [fixtureSeasonId, setFixtureSeasonId] = useState<string>('');
  const [fixtureStage, setFixtureStage] = useState<string>('League');
  const [fixtureGroup, setFixtureGroup] = useState<string>('');
  const [fixtureListSeasonFilter, setFixtureListSeasonFilter] =
    useState<string>('all');
  const [fixtureListGroupFilter, setFixtureListGroupFilter] =
    useState<string>('all');
  const [teamAId, setTeamAId] = useState<string>(teams[0]?.id ?? '');
  const [teamBId, setTeamBId] = useState<string>(teams[1]?.id ?? '');
  const [fixtureDate, setFixtureDate] = useState(
    () => splitIsoDateAndTime(new Date().toISOString()).date,
  );
  const [fixtureTime, setFixtureTime] = useState('09:00');
  const [fixtureError, setFixtureError] = useState('');
  const [deleteMatchTarget, setDeleteMatchTarget] = useState<Match | null>(
    null,
  );
  const [revertMatchTarget, setRevertMatchTarget] = useState<Match | null>(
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
    if (!fixtureSeasonId && activeSeason) {
      setFixtureSeasonId(activeSeason.id);
    }
    if (!editingSeasonId && !seasonTeamInitDone && teams.length > 0) {
      setSeasonTeamIds(teams.map((t) => t.id));
      setSeasonTeamInitDone(true);
    }
    if (!editingSponsorId) {
      const nextOrder =
        sponsors.length > 0
          ? Math.max(...sponsors.map((s) => s.order ?? 0)) + 1
          : 1;
      setSponsorOrder(nextOrder);
    }
  }, [
    teams,
    selectedTeamId,
    teamAId,
    teamBId,
    fixtureSeasonId,
    activeSeason,
    editingSeasonId,
    seasonTeamInitDone,
    editingSponsorId,
    sponsors,
  ]);

  const toggleSeasonTeam = (tid: string) => {
    setSeasonTeamIds((prev) => {
      if (prev.includes(tid)) {
        setSeasonTeamGroups((grpMap) => {
          if (!(tid in grpMap)) return grpMap;
          const next = { ...grpMap };
          delete next[tid];
          return next;
        });
        return prev.filter((id) => id !== tid);
      }
      return [...prev, tid];
    });
  };

  const setTeamGroupInSeason = (tid: string, grp: string) => {
    setSeasonTeamGroups((prev) => {
      if (!grp || prev[tid] === grp) {
        const next = { ...prev };
        delete next[tid];
        return next;
      }
      return { ...prev, [tid]: grp };
    });
    if (grp) {
      setSeasonTeamIds((prev) => (prev.includes(tid) ? prev : [...prev, tid]));
    }
  };

  const resetSeasonForm = () => {
    setEditingSeasonId(null);
    setSeasonName('');
    setSeasonYear(
      seasons.length > 0
        ? Math.max(...seasons.map((s) => s.year)) + 1
        : new Date().getFullYear(),
    );
    setSeasonStatus('upcoming');
    setSeasonDescription('');
    setSeasonTeamIds(teams.map((t) => t.id));
    setSeasonTeamGroups({});
    setSeasonError('');
  };

  const handleSeasonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seasonName.trim()) {
      setSeasonError('Season name is required (e.g. Season 6).');
      return;
    }
    if (!Number.isFinite(seasonYear) || seasonYear < 2000 || seasonYear > 2100) {
      setSeasonError('Enter a valid year (2000–2100).');
      return;
    }
    setSeasonError('');
    try {
      const cleanedGroups: Record<string, string> = {};
      for (const tid of seasonTeamIds) {
        const g = seasonTeamGroups[tid];
        if (g && MATCH_GROUPS.includes(g)) {
          cleanedGroups[tid] = g;
        }
      }
      const payload = {
        name: seasonName.trim(),
        year: Number(seasonYear),
        status: seasonStatus,
        description: seasonDescription.trim(),
        teamIds: seasonTeamIds,
        teamGroups: cleanedGroups,
      };
      if (editingSeasonId) {
        await updateSeason(editingSeasonId, payload);
        showToast(`${payload.name} updated`, 'success');
      } else {
        await addSeason(payload);
        showToast(`${payload.name} created`, 'success');
      }
      resetSeasonForm();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save season.';
      setSeasonError(msg);
      showToast(msg, 'error');
    }
  };

  const startEditSeason = (season: Season) => {
    setEditingSeasonId(season.id);
    setSeasonName(season.name);
    setSeasonYear(season.year);
    setSeasonStatus(season.status);
    setSeasonDescription(season.description ?? '');
    setSeasonTeamIds(season.teamIds ?? []);
    setSeasonTeamGroups({ ...(season.teamGroups ?? {}) });
    setSeasonError('');
    focusEditForm();
  };

  const handleActivateSeason = async (season: Season) => {
    try {
      await updateSeason(season.id, {
        name: season.name,
        year: season.year,
        status: 'active',
        description: season.description ?? '',
        teamIds: season.teamIds ?? [],
        teamGroups: season.teamGroups ?? {},
      });
      showToast(`${season.name} is now the active season`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to activate season.',
        'error',
      );
    }
  };

  const confirmDeleteSeason = async () => {
    if (!deleteSeasonTarget) return;
    const target = deleteSeasonTarget;
    setDeleteSeasonTarget(null);
    setSeasonError('');
    try {
      await removeSeason(target.id);
      if (editingSeasonId === target.id) {
        resetSeasonForm();
      }
      showToast(`Deleted ${target.name}`, 'info');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to delete season.';
      setSeasonError(msg);
      showToast(msg, 'error');
    }
  };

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
    focusEditForm();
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
    focusEditForm();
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
    const resolvedSeasonId = fixtureSeasonId || activeSeason?.id;
    const resolvedStage = fixtureStage.trim() || 'League';
    setFixtureError('');
    try {
      if (editingMatchId) {
        await updateMatch(editingMatchId, {
          teamAId,
          teamBId,
          startTime,
          stage: resolvedStage,
          group: fixtureGroup,
          ...(resolvedSeasonId ? { seasonId: resolvedSeasonId } : {}),
        });
        showToast('Fixture updated', 'success');
      } else {
        await addMatch({
          teamAId,
          teamBId,
          startTime,
          stage: resolvedStage,
          ...(fixtureGroup ? { group: fixtureGroup } : {}),
          ...(resolvedSeasonId ? { seasonId: resolvedSeasonId } : {}),
        });
        showToast('Fixture scheduled', 'success');
      }
      setEditingMatchId(null);
      setFixtureStage('League');
      setFixtureGroup('');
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
    setFixtureSeasonId(resolveMatchSeasonId(match, seasons));
    setFixtureStage(match.stage || 'League');
    setFixtureGroup(match.group ?? '');
    setTeamAId(match.teamAId);
    setTeamBId(match.teamBId);
    setFixtureDate(date);
    setFixtureTime(time);
    setFixtureError('');
    focusEditForm();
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

  const confirmRevertMatch = async () => {
    if (!revertMatchTarget) return;
    try {
      await revertMatchToUpcoming(revertMatchTarget.id);
      showToast(
        `Match ${revertMatchTarget.matchNumber} moved back to Upcoming`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to stop live match.',
        'error',
      );
    } finally {
      setRevertMatchTarget(null);
    }
  };

  const resetSponsorForm = () => {
    setEditingSponsorId(null);
    setSponsorName('');
    setSponsorLabel('Tournament Partner');
    setSponsorTagline('');
    setSponsorHandle('');
    setSponsorLinkUrl('');
    setSponsorImageUrl('');
    const nextOrder =
      sponsors.length > 0
        ? Math.max(...sponsors.map((s) => s.order ?? 0)) + 1
        : 1;
    setSponsorOrder(nextOrder);
    setShowSponsorUrlInput(false);
    setShowSponsorTextDetails(false);
    setSponsorError('');
  };

  const handleSponsorFilePick = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSponsorError('');
    try {
      const encoded = await compressSponsorBannerFile(file);
      setSponsorImageUrl(encoded);
      if (!sponsorName.trim()) {
        const cleanFileName = file.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim();
        if (cleanFileName) {
          setSponsorName(cleanFileName);
        }
      }
      showToast('Banner image ready', 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load image.';
      setSponsorError(msg);
      showToast(msg, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSponsorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sponsorName.trim()) {
      setSponsorError('Partner name is required.');
      return;
    }
    setSponsorError('');
    try {
      const payload = {
        name: sponsorName.trim(),
        label: sponsorLabel.trim() || 'Tournament Partner',
        tagline: sponsorTagline.trim(),
        handle: sponsorHandle.trim(),
        linkUrl: sponsorLinkUrl.trim(),
        imageUrl: sponsorImageUrl.trim(),
        order: Number.isFinite(sponsorOrder) ? sponsorOrder : sponsors.length + 1,
      };
      if (editingSponsorId) {
        await updateSponsor(editingSponsorId, payload);
        showToast('Partner updated', 'success');
      } else {
        await addSponsor(payload);
        showToast('Partner ad added', 'success');
      }
      resetSponsorForm();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save partner ad.';
      setSponsorError(msg);
      showToast(msg, 'error');
    }
  };

  const startEditSponsor = (sp: SponsorAd) => {
    setEditingSponsorId(sp.id);
    setSponsorName(sp.name);
    setSponsorLabel(sp.label);
    setSponsorTagline(sp.tagline ?? '');
    setSponsorHandle(sp.handle ?? '');
    setSponsorLinkUrl(sp.linkUrl ?? '');
    setSponsorImageUrl(sp.imageUrl ?? '');
    setSponsorOrder(sp.order ?? 1);
    setShowSponsorUrlInput(
      Boolean(sp.imageUrl && !sp.imageUrl.startsWith('data:')),
    );
    setShowSponsorTextDetails(
      Boolean(!sp.imageUrl || sp.tagline || sp.handle),
    );
    setSponsorError('');
    focusEditForm();
  };

  const moveSponsorOrder = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sponsors.length) return;
    const current = sponsors[index];
    const swapWith = sponsors[targetIdx];
    const currentOrder = current.order ?? index + 1;
    const targetOrder = swapWith.order ?? targetIdx + 1;
    const nextCurrentOrder = currentOrder === targetOrder ? targetIdx + 1 : targetOrder;
    const nextSwapOrder = currentOrder === targetOrder ? index + 1 : currentOrder;
    try {
      await Promise.all([
        updateSponsor(current.id, {
          name: current.name,
          label: current.label,
          tagline: current.tagline ?? '',
          handle: current.handle ?? '',
          linkUrl: current.linkUrl ?? '',
          imageUrl: current.imageUrl ?? '',
          order: nextCurrentOrder,
        }),
        updateSponsor(swapWith.id, {
          name: swapWith.name,
          label: swapWith.label,
          tagline: swapWith.tagline ?? '',
          handle: swapWith.handle ?? '',
          linkUrl: swapWith.linkUrl ?? '',
          imageUrl: swapWith.imageUrl ?? '',
          order: nextSwapOrder,
        }),
      ]);
      showToast('Slide order updated', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to reorder partner.',
        'error',
      );
    }
  };

  const confirmDeleteSponsor = async () => {
    if (!deleteSponsorTarget) return;
    const target = deleteSponsorTarget;
    setDeleteSponsorTarget(null);
    try {
      await removeSponsor(target.id);
      if (editingSponsorId === target.id) {
        resetSponsorForm();
      }
      showToast(`Removed ${target.name}`, 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to remove partner.',
        'error',
      );
    }
  };

  if (teamsLoading || matchesLoading || seasonsLoading) {
    return <LoadingSkeleton lines={4} />;
  }

  const loadError = teamsError ?? matchesError ?? seasonsError;
  if (loadError) {
    return <ErrorState message={loadError} />;
  }

  const visibleFixtures = (
    fixtureListSeasonFilter === 'all'
      ? matches
      : matches.filter(
          (m) => resolveMatchSeasonId(m, seasons) === fixtureListSeasonFilter,
        )
  )
    .filter(
      (m) =>
        fixtureListGroupFilter === 'all' || m.group === fixtureListGroupFilter,
    )
    .slice()
    .sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime() ||
        a.matchNumber - b.matchNumber,
    );

  const adminTabMeta: { id: AdminTab; label: string; count: number }[] = [
    { id: 'seasons', label: 'Seasons', count: seasons.length },
    { id: 'teams', label: 'Teams', count: teams.length },
    {
      id: 'players',
      label: 'Players',
      count: selectedTeam?.players.length ?? 0,
    },
    { id: 'fixtures', label: 'Fixtures', count: matches.length },
    { id: 'partners', label: 'Partners', count: sponsors.length },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Broadcast Command Hero */}
      <section className="stadium-hero-bg pitch-stripes shimmer-sweep relative overflow-hidden rounded-3xl border border-straw/40 text-chalk shadow-2xl">
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-gradient-to-r from-straw via-ball-red to-straw"
        />
        <div className="p-4 sm:p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-straw/35 bg-black/30 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-[0.18em] text-straw backdrop-blur-sm">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-straw"
                    aria-hidden="true"
                  />
                  Tournament Operations
                </span>
                {activeSeason && (
                  <span className="rounded-full bg-straw px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green">
                    {activeSeason.name} Active
                  </span>
                )}
              </div>
              <h1 className="mt-2 font-display text-3xl font-extrabold uppercase tracking-wide text-chalk sm:text-5xl">
                Admin Studio
              </h1>
              <p className="mt-0.5 text-xs text-chalk/80 sm:text-sm">
                Manage seasons, club squads, players, fixtures, and partner ads
              </p>
            </div>

            <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-straw/25 bg-black/35 p-2 backdrop-blur-md sm:gap-3 sm:px-4 sm:py-2.5">
              <div className="rounded-xl bg-black/20 px-1.5 py-1.5 text-center sm:bg-transparent sm:px-2 sm:py-0">
                <p className="font-scoreboard text-xl font-extrabold text-straw sm:text-2xl">
                  {seasons.length}
                </p>
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-chalk/70">
                  Seasons
                </p>
              </div>
              <div className="rounded-xl bg-black/20 px-1.5 py-1.5 text-center sm:bg-transparent sm:px-2 sm:py-0">
                <p className="font-scoreboard text-xl font-extrabold text-chalk sm:text-2xl">
                  {teams.length}
                </p>
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-chalk/70">
                  Teams
                </p>
              </div>
              <div className="rounded-xl bg-black/20 px-1.5 py-1.5 text-center sm:bg-transparent sm:px-2 sm:py-0">
                <p className="font-scoreboard text-xl font-extrabold text-straw sm:text-2xl">
                  {matches.length}
                </p>
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-chalk/70">
                  Matches
                </p>
              </div>
              <div className="rounded-xl bg-black/20 px-1.5 py-1.5 text-center sm:bg-transparent sm:px-2 sm:py-0">
                <p className="font-scoreboard text-xl font-extrabold text-chalk sm:text-2xl">
                  {sponsors.length}
                </p>
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-chalk/70">
                  Partners
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile-First Scrollable Segmented Tab Dock */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-deep-green/15 bg-white/95 p-1 shadow-sm backdrop-blur-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:border-straw/25 dark:bg-[#072017]/95 sm:inline-flex"
      >
        {adminTabMeta.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setTab(item.id)}
              className={`relative flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider transition-colors sm:px-4 sm:text-base ${
                active
                  ? 'text-straw dark:text-deep-green'
                  : 'text-deep-green/75 hover:text-deep-green dark:text-chalk/80 dark:hover:text-chalk'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="admin-tab-pill"
                  className="absolute inset-0 rounded-xl bg-deep-green shadow-sm dark:bg-straw"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.08 }
                      : { type: 'spring', stiffness: 420, damping: 32 }
                  }
                />
              )}
              <span className="relative z-10">{item.label}</span>
              <span
                className={`relative z-10 rounded-full px-1.5 py-0.5 font-scoreboard text-[10px] leading-none ${
                  active
                    ? 'bg-white/15 text-straw dark:bg-deep-green/15 dark:text-deep-green'
                    : 'bg-deep-green/10 text-deep-green/70 dark:bg-black/35 dark:text-chalk/70'
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      <div ref={formRef} className="scroll-mt-24" />

      {/* SEASONS TAB */}
      {tab === 'seasons' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSeasonSubmit}
            className={`space-y-4 rounded-2xl border bg-white/95 p-4 shadow-sm backdrop-blur-md dark:bg-[#072017]/95 sm:p-5 lg:col-span-5 ${
              editingSeasonId
                ? 'border-straw ring-2 ring-straw/60'
                : 'border-deep-green/15 dark:border-straw/25'
            }`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-deep-green/10 pb-3 dark:border-straw/15">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                {editingSeasonId ? 'Edit Season' : 'Create Season'}
              </h2>
              {editingSeasonId && (
                <span className="rounded-full bg-straw px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green">
                  Editing
                </span>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Season Name
              </label>
              <input
                type="text"
                value={seasonName}
                onChange={(e) => setSeasonName(e.target.value)}
                placeholder="e.g. Season 6"
                className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Year
                </label>
                <input
                  type="number"
                  min={2000}
                  max={2100}
                  value={seasonYear}
                  onChange={(e) => setSeasonYear(Number(e.target.value))}
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 font-scoreboard text-sm font-bold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Status
                </label>
                <select
                  value={seasonStatus}
                  onChange={(e) =>
                    setSeasonStatus(e.target.value as SeasonStatus)
                  }
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                >
                  {SEASON_STATUSES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Description (Optional)
              </label>
              <input
                type="text"
                value={seasonDescription}
                onChange={(e) => setSeasonDescription(e.target.value)}
                placeholder="e.g. Official 2027 T10 Village Cricket League"
                className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
              />
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Teams &amp; Groups ({seasonTeamIds.length}/{teams.length})
                </span>
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase">
                  <button
                    type="button"
                    onClick={() => setSeasonTeamIds(teams.map((t) => t.id))}
                    className="text-deep-green hover:underline dark:text-straw"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSeasonTeamIds([]);
                      setSeasonTeamGroups({});
                    }}
                    className="text-ball-red hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>
              {teams.length === 0 ? (
                <p className="rounded-xl border border-deep-green/10 bg-chalk/60 px-3 py-2 text-xs text-deep-green/70 dark:border-straw/15 dark:bg-[#071F17] dark:text-chalk/70">
                  Add teams in the Teams tab first, or assign teams anytime later.
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-extrabold uppercase tracking-wider">
                    {MATCH_GROUPS.map((g) => {
                      const count = seasonTeamIds.filter(
                        (tid) => seasonTeamGroups[tid] === g,
                      ).length;
                      return (
                        <span
                          key={g}
                          className="rounded-lg border border-deep-green/15 bg-deep-green/5 px-2 py-0.5 text-deep-green dark:border-straw/25 dark:bg-black/30 dark:text-straw"
                        >
                          Grp {g}: {count}
                        </span>
                      );
                    })}
                  </div>
                  <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-xl border border-deep-green/15 bg-chalk/60 p-2.5 dark:border-straw/20 dark:bg-[#071F17]">
                    {teams.map((t) => {
                      const checked = seasonTeamIds.includes(t.id);
                      const assignedGroup = seasonTeamGroups[t.id] ?? '';
                      return (
                        <div
                          key={t.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/75 px-2.5 py-1.5 text-xs font-semibold text-deep-green dark:bg-black/25 dark:text-chalk"
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSeasonTeam(t.id)}
                              className="h-4 w-4 shrink-0 accent-[#0B3D2E] dark:accent-[#E9C46A]"
                            />
                            <span className="truncate font-bold">{t.name}</span>
                          </label>
                          <div
                            className="flex shrink-0 items-center gap-1"
                            role="group"
                            aria-label={`Assign group for ${t.name}`}
                          >
                            {MATCH_GROUPS.map((g) => {
                              const active = assignedGroup === g;
                              return (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() => setTeamGroupInSeason(t.id, g)}
                                  className={`min-h-[28px] min-w-[28px] rounded-lg px-1.5 font-display text-xs font-extrabold uppercase transition-colors ${
                                    active
                                      ? 'bg-deep-green text-straw shadow-sm dark:bg-straw dark:text-deep-green'
                                      : 'border border-deep-green/15 bg-chalk text-deep-green/70 hover:border-straw dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk/70'
                                  }`}
                                >
                                  {g}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {seasonError && (
              <p className="rounded-lg bg-ball-red/10 px-3 py-2 text-xs font-semibold text-ball-red">
                {seasonError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[44px] flex-1 rounded-xl bg-deep-green font-display text-base font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
              >
                {editingSeasonId ? 'Save Season' : 'Create Season'}
              </button>
              {editingSeasonId && (
                <button
                  type="button"
                  onClick={resetSeasonForm}
                  className="min-h-[44px] rounded-xl border border-deep-green/20 px-4 font-display text-sm font-bold uppercase tracking-wider dark:border-straw/25"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-deep-green/10 bg-deep-green/[0.03] px-4 py-3.5 dark:border-straw/15 dark:bg-black/25">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                Tournament Seasons
              </h2>
              <span className="rounded-full border border-deep-green/15 bg-white/80 px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:bg-black/35 dark:text-straw">
                {seasons.length} season{seasons.length === 1 ? '' : 's'}
              </span>
            </div>

            {seasons.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No Seasons Configured"
                  description="Create Season 5 or Season 6 on the left to organize matches and leaderboards."
                />
              </div>
            ) : (
              <ul className="divide-y divide-deep-green/10 dark:divide-straw/10">
                {seasons.map((s) => {
                  const sMatches = matches.filter(
                    (m) => resolveMatchSeasonId(m, seasons) === s.id,
                  );
                  return (
                    <li
                      key={s.id}
                      className={`flex flex-col justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center ${
                        s.status === 'active'
                          ? 'border-l-4 border-l-straw bg-straw/[0.07]'
                          : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                            {s.name}
                          </span>
                          <span className="rounded-md bg-deep-green/10 px-2 py-0.5 font-scoreboard text-xs font-bold text-deep-green dark:bg-black/35 dark:text-straw">
                            {s.year}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider ${
                              s.status === 'active'
                                ? 'bg-straw text-deep-green'
                                : s.status === 'upcoming'
                                  ? 'border border-deep-green/20 bg-chalk text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                                  : 'bg-deep-green/10 text-deep-green/75 dark:bg-white/10 dark:text-chalk/70'
                            }`}
                          >
                            {s.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-deep-green/70 dark:text-chalk/70">
                          {s.teamIds?.length ?? 0} teams • {sMatches.length}{' '}
                          match{sMatches.length === 1 ? '' : 'es'}
                          {s.description ? ` • ${s.description}` : ''}
                        </p>
                        {s.teamGroups && Object.keys(s.teamGroups).length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {MATCH_GROUPS.map((g) => {
                              const cnt = Object.values(
                                s.teamGroups ?? {},
                              ).filter((v) => v === g).length;
                              if (cnt === 0) return null;
                              return (
                                <span
                                  key={g}
                                  className="rounded-md border border-straw/40 bg-straw/15 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green dark:border-straw/30 dark:text-straw"
                                >
                                  Grp {g}: {cnt}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {s.status !== 'active' && (
                          <button
                            type="button"
                            onClick={() => void handleActivateSeason(s)}
                            className="min-h-[36px] rounded-xl bg-straw px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm transition-opacity hover:opacity-90"
                          >
                            Set Active
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditSeason(s)}
                          className="min-h-[36px] rounded-xl border border-deep-green/20 px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-deep-green hover:bg-deep-green/5 dark:border-straw/25 dark:text-straw dark:hover:bg-white/10"
                        >
                          Edit
                        </button>
                        {seasons.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setDeleteSeasonTarget(s)}
                            className="min-h-[36px] rounded-xl border border-ball-red/35 px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ball-red hover:bg-ball-red/10"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* TEAMS TAB */}
      {tab === 'teams' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleTeamSubmit}
            className={`space-y-4 rounded-2xl border bg-white/95 p-4 shadow-sm backdrop-blur-md dark:bg-[#072017]/95 sm:p-5 lg:col-span-5 ${
              editingTeamId
                ? 'border-straw ring-2 ring-straw/60'
                : 'border-deep-green/15 dark:border-straw/25'
            }`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-deep-green/10 pb-3 dark:border-straw/15">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                {editingTeamId ? 'Edit Team' : 'Add Team'}
              </h2>
              {editingTeamId && (
                <span className="rounded-full bg-straw px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green">
                  Editing
                </span>
              )}
            </div>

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

          <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-deep-green/10 bg-deep-green/[0.03] px-4 py-3.5 dark:border-straw/15 dark:bg-black/25">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                All Teams
              </h2>
              <span className="rounded-full border border-deep-green/15 bg-white/80 px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:bg-black/35 dark:text-straw">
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
                    className="flex flex-col justify-between gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamBadge
                        shortName={t.shortName}
                        name={t.name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="inline-block h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: t.color || '#0B3D2E' }}
                            aria-hidden="true"
                          />
                          <p className="truncate font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                            {t.name}
                          </p>
                        </div>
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
                        className="min-h-[36px] rounded-xl border border-deep-green/20 px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-deep-green transition-colors hover:bg-deep-green/5 dark:border-straw/25 dark:text-straw dark:hover:bg-white/10"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTeamTarget({ id: t.id, name: t.name })
                        }
                        className="min-h-[36px] rounded-xl border border-ball-red/35 px-3 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-ball-red transition-colors hover:bg-ball-red/10"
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
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-deep-green/15 bg-white/95 p-4 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95 sm:p-5">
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
                className="min-h-[44px] w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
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
              className={`space-y-4 rounded-2xl border bg-white/95 p-4 shadow-sm backdrop-blur-md dark:bg-[#072017]/95 sm:p-5 ${
                editingPlayerId
                  ? 'border-straw ring-2 ring-straw/60'
                  : 'border-deep-green/15 dark:border-straw/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-deep-green/10 pb-3 dark:border-straw/15">
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                  {editingPlayerId ? 'Edit Player' : 'Add Player'}
                </h2>
                {editingPlayerId && (
                  <span className="rounded-full bg-straw px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green">
                    Editing
                  </span>
                )}
              </div>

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

          <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-deep-green/10 bg-deep-green/[0.03] px-4 py-3.5 dark:border-straw/15 dark:bg-black/25">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                {selectedTeam?.name ?? 'Team'} Squad
              </h2>
              <span className="rounded-full border border-deep-green/15 bg-white/80 px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:bg-black/35 dark:text-straw">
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
                    className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-deep-green/10 font-scoreboard text-xs font-bold text-deep-green/70 dark:bg-black/35 dark:text-straw/80">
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
                        className="min-h-[34px] rounded-xl border border-deep-green/20 px-3 py-1 font-display text-xs font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:text-straw"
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
                        className="min-h-[34px] rounded-xl border border-ball-red/35 px-3 py-1 font-display text-xs font-bold uppercase tracking-wider text-ball-red hover:bg-ball-red/10"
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
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleFixtureSubmit}
            className={`space-y-4 rounded-2xl border bg-white/95 p-4 shadow-sm backdrop-blur-md dark:bg-[#072017]/95 sm:p-5 lg:col-span-5 ${
              editingMatchId
                ? 'border-straw ring-2 ring-straw/60'
                : 'border-deep-green/15 dark:border-straw/25'
            }`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-deep-green/10 pb-3 dark:border-straw/15">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                {editingMatchId ? 'Edit Fixture' : 'Add Fixture'}
              </h2>
              {editingMatchId && (
                <span className="rounded-full bg-straw px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green">
                  Editing
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Season
                </label>
                <select
                  value={fixtureSeasonId || activeSeason?.id || ''}
                  onChange={(e) => setFixtureSeasonId(e.target.value)}
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                >
                  {seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.year}) — {s.status}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="fixture-stage-select"
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw"
                >
                  Stage
                </label>
                <select
                  id="fixture-stage-select"
                  value={fixtureStage}
                  onChange={(e) => setFixtureStage(e.target.value)}
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                >
                  {fixtureStage && !MATCH_STAGES.includes(fixtureStage) && (
                    <option value={fixtureStage}>{fixtureStage}</option>
                  )}
                  {MATCH_STAGES.map((stageOption) => (
                    <option key={stageOption} value={stageOption}>
                      {stageOption}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Group (Optional)
              </span>
              <div
                className="grid grid-cols-5 gap-1.5"
                role="group"
                aria-label="Select match group"
              >
                <button
                  type="button"
                  onClick={() => setFixtureGroup('')}
                  className={`min-h-[40px] rounded-xl border px-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                    fixtureGroup === ''
                      ? 'border-straw bg-deep-green text-straw shadow-sm dark:bg-straw dark:text-deep-green'
                      : 'border-deep-green/20 bg-chalk text-deep-green/75 hover:border-deep-green/40 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk/80'
                  }`}
                >
                  None
                </button>
                {MATCH_GROUPS.map((g) => {
                  const active = fixtureGroup === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setFixtureGroup(g)}
                      className={`min-h-[40px] rounded-xl border px-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                        active
                          ? 'border-straw bg-deep-green text-straw shadow-sm dark:bg-straw dark:text-deep-green'
                          : 'border-deep-green/20 bg-chalk text-deep-green/75 hover:border-deep-green/40 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk/80'
                      }`}
                    >
                      Grp {g}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Team A
              </label>
              <select
                value={teamAId}
                onChange={(e) => {
                  const nextA = e.target.value;
                  setTeamAId(nextA);
                  if (!editingMatchId) {
                    const targetSeason = seasons.find(
                      (s) => s.id === (fixtureSeasonId || activeSeason?.id),
                    );
                    const gA = targetSeason?.teamGroups?.[nextA];
                    const gB = targetSeason?.teamGroups?.[teamBId];
                    if (gA && (!gB || gA === gB)) {
                      setFixtureGroup(gA);
                    }
                  }
                }}
                className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
              >
                {teams.map((t) => {
                  const targetSeason = seasons.find(
                    (s) => s.id === (fixtureSeasonId || activeSeason?.id),
                  );
                  const grp = targetSeason?.teamGroups?.[t.id];
                  return (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {grp ? ` (Grp ${grp})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Team B
              </label>
              <select
                value={teamBId}
                onChange={(e) => {
                  const nextB = e.target.value;
                  setTeamBId(nextB);
                  if (!editingMatchId) {
                    const targetSeason = seasons.find(
                      (s) => s.id === (fixtureSeasonId || activeSeason?.id),
                    );
                    const gA = targetSeason?.teamGroups?.[teamAId];
                    const gB = targetSeason?.teamGroups?.[nextB];
                    if (gA && gB && gA === gB) {
                      setFixtureGroup(gA);
                    } else if (gA && !gB) {
                      setFixtureGroup(gA);
                    } else if (gB && !gA) {
                      setFixtureGroup(gB);
                    }
                  }
                }}
                className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
              >
                {teams.map((t) => {
                  const targetSeason = seasons.find(
                    (s) => s.id === (fixtureSeasonId || activeSeason?.id),
                  );
                  const grp = targetSeason?.teamGroups?.[t.id];
                  return (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {grp ? ` (Grp ${grp})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <DateTimeCalendarPicker
              date={fixtureDate}
              time={fixtureTime}
              onDateChange={setFixtureDate}
              onTimeChange={setFixtureTime}
            />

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
                    setFixtureStage('League');
                    setFixtureGroup('');
                    setFixtureError('');
                  }}
                  className="min-h-[44px] rounded-xl border border-deep-green/20 px-4 font-display text-sm font-bold uppercase tracking-wider dark:border-straw/25"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-deep-green/10 bg-deep-green/[0.03] px-4 py-3.5 dark:border-straw/15 dark:bg-black/25">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                  Fixtures
                </h2>
                <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/60 dark:text-straw">
                  {visibleFixtures.length} matches
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter fixtures by group"
                  value={fixtureListGroupFilter}
                  onChange={(e) => setFixtureListGroupFilter(e.target.value)}
                  className="rounded-xl border border-deep-green/20 bg-chalk px-2.5 py-1.5 text-xs font-bold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-straw"
                >
                  <option value="all">All Groups</option>
                  {MATCH_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      Group {g}
                    </option>
                  ))}
                </select>

                {seasons.length > 1 && (
                  <select
                    aria-label="Filter fixtures by season"
                    value={fixtureListSeasonFilter}
                    onChange={(e) => setFixtureListSeasonFilter(e.target.value)}
                    className="rounded-xl border border-deep-green/20 bg-chalk px-2.5 py-1.5 text-xs font-bold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-straw"
                  >
                    <option value="all">All Seasons</option>
                    {seasons.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.year})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {visibleFixtures.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No Fixtures Scheduled"
                  description="Schedule a new match using the form on the left."
                />
              </div>
            ) : (
              <ul className="divide-y divide-deep-green/10 dark:divide-straw/10">
                {visibleFixtures.map((m) => {
                  const when = new Date(m.startTime).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  });
                  const seasonObj = seasons.find(
                    (s) => s.id === resolveMatchSeasonId(m, seasons),
                  );

                  return (
                    <li
                      key={m.id}
                      className={`flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center ${
                        m.status === 'live'
                          ? 'border-l-4 border-l-ball-red bg-ball-red/[0.06]'
                          : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          {seasonObj && (
                            <span className="rounded-md bg-straw/25 px-2 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green dark:bg-straw/15 dark:text-straw">
                              {seasonObj.name}
                            </span>
                          )}
                          <span className="rounded-md bg-deep-green px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green">
                            Match {m.matchNumber}
                          </span>
                          {m.group && (
                            <span className="rounded-md border border-straw/50 bg-straw/20 px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green dark:bg-straw/15 dark:text-straw">
                              Group {m.group}
                            </span>
                          )}
                          <StatusBadge status={m.status} />
                        </div>
                        <p className="mt-1.5 font-display text-xl font-extrabold uppercase tracking-wide text-deep-green break-words dark:text-chalk">
                          {m.teamAName} vs {m.teamBName}
                        </p>
                        <p className="mt-0.5 text-xs text-deep-green/70 dark:text-chalk/70">
                          {when} • {m.stage}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {m.status === 'live' && (
                          <button
                            type="button"
                            onClick={() => setRevertMatchTarget(m)}
                            className="min-h-[36px] rounded-xl border border-amber-500/45 bg-amber-500/10 px-3 py-1 font-display text-xs font-bold uppercase tracking-wider text-amber-800 hover:bg-amber-500/20 dark:border-straw/40 dark:bg-straw/15 dark:text-straw"
                          >
                            Stop Live
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditFixture(m)}
                          className="min-h-[36px] rounded-xl border border-deep-green/20 px-3 py-1 font-display text-xs font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:text-straw"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteMatchTarget(m)}
                          className="min-h-[36px] rounded-xl border border-ball-red/35 px-3 py-1 font-display text-xs font-bold uppercase tracking-wider text-ball-red hover:bg-ball-red/10"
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

      {/* PARTNERS TAB */}
      {tab === 'partners' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSponsorSubmit}
            className={`space-y-4 rounded-2xl border bg-white/95 p-4 shadow-sm backdrop-blur-md dark:bg-[#072017]/95 sm:p-5 lg:col-span-5 ${
              editingSponsorId
                ? 'border-straw ring-2 ring-straw/60'
                : 'border-deep-green/15 dark:border-straw/25'
            }`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-deep-green/10 pb-3 dark:border-straw/15">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                {editingSponsorId ? 'Edit Partner Ad' : 'Add Partner Ad'}
              </h2>
              {editingSponsorId && (
                <span className="rounded-full bg-straw px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green">
                  Editing
                </span>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Banner Ad Image
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowSponsorUrlInput((v) => !v)}
                    className="text-[11px] font-bold uppercase text-deep-green/75 hover:underline dark:text-straw"
                  >
                    {showSponsorUrlInput ? 'Hide URL' : 'Use Image URL'}
                  </button>
                  {sponsorImageUrl && (
                    <button
                      type="button"
                      onClick={() => setSponsorImageUrl('')}
                      className="text-[11px] font-bold uppercase text-ball-red hover:underline"
                    >
                      Remove Image
                    </button>
                  )}
                </div>
              </div>

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleSponsorFilePick(e)}
                className="block w-full rounded-xl border border-dashed border-deep-green/25 bg-chalk px-3 py-2 text-xs font-semibold text-deep-green file:mr-3 file:rounded-lg file:border-0 file:bg-deep-green file:px-3 file:py-1.5 file:font-display file:text-xs file:font-extrabold file:uppercase file:text-straw dark:border-straw/30 dark:bg-[#071F17] dark:text-chalk dark:file:bg-straw dark:file:text-deep-green"
              />

              {showSponsorUrlInput && (
                <input
                  type="text"
                  value={sponsorImageUrl}
                  onChange={(e) => setSponsorImageUrl(e.target.value)}
                  placeholder="Paste /sponsors/... or https://... image URL"
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2 text-xs font-medium text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                />
              )}

              {sponsorImageUrl && (
                <div className="overflow-hidden rounded-xl border border-straw/40 bg-[#06131F]">
                  <img
                    src={sponsorImageUrl}
                    alt="Partner banner preview"
                    className="block h-auto max-h-40 w-full object-contain"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Partner / Brand Name
                </label>
                <input
                  type="text"
                  value={sponsorName}
                  onChange={(e) => setSponsorName(e.target.value)}
                  placeholder="Enter sponsor name"
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Slide Order
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={sponsorOrder}
                  onChange={(e) => setSponsorOrder(Number(e.target.value))}
                  className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 font-scoreboard text-sm font-bold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                Website / Instagram Link (Optional)
              </label>
              <input
                type="url"
                value={sponsorLinkUrl}
                onChange={(e) => setSponsorLinkUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
              />
            </div>

            <div className="rounded-xl border border-deep-green/10 bg-chalk/50 p-3 dark:border-straw/15 dark:bg-[#071F17]/60">
              <button
                type="button"
                onClick={() => setShowSponsorTextDetails((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw"
              >
                <span>Text Card Details (Only if no image)</span>
                <span>{showSponsorTextDetails ? '−' : '+'}</span>
              </button>

              {showSponsorTextDetails && (
                <div className="mt-3 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                      Role / Label
                    </label>
                    <input
                      type="text"
                      value={sponsorLabel}
                      onChange={(e) => setSponsorLabel(e.target.value)}
                      placeholder="Tournament Partner"
                      className="w-full rounded-xl border border-deep-green/20 bg-white px-3 py-2 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#0B2D22] dark:text-chalk"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                        Tagline (Optional)
                      </label>
                      <input
                        type="text"
                        value={sponsorTagline}
                        onChange={(e) => setSponsorTagline(e.target.value)}
                        placeholder="Short slogan"
                        className="w-full rounded-xl border border-deep-green/20 bg-white px-3 py-2 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#0B2D22] dark:text-chalk"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                        Handle (Optional)
                      </label>
                      <input
                        type="text"
                        value={sponsorHandle}
                        onChange={(e) => setSponsorHandle(e.target.value)}
                        placeholder="@brandhandle"
                        className="w-full rounded-xl border border-deep-green/20 bg-white px-3 py-2 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#0B2D22] dark:text-chalk"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {sponsorError && (
              <p className="rounded-lg bg-ball-red/10 px-3 py-2 text-xs font-semibold text-ball-red">
                {sponsorError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[44px] flex-1 rounded-xl bg-deep-green font-display text-base font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
              >
                {editingSponsorId ? 'Save Partner' : 'Add Partner Ad'}
              </button>
              {editingSponsorId && (
                <button
                  type="button"
                  onClick={resetSponsorForm}
                  className="min-h-[44px] rounded-xl border border-deep-green/20 px-4 font-display text-sm font-bold uppercase tracking-wider dark:border-straw/25"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-deep-green/10 bg-deep-green/[0.03] px-4 py-3.5 dark:border-straw/15 dark:bg-black/25">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                Partner Ads ({sponsors.length})
              </h2>
              <span className="rounded-full border border-deep-green/15 bg-white/80 px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:bg-black/35 dark:text-straw">
                Slides every 4.5s
              </span>
            </div>

            {sponsors.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No Partner Ads Yet"
                  description="Add up to 4–5 partner banners on the left to show in the Tournament Partners carousel."
                />
              </div>
            ) : (
              <ul className="divide-y divide-deep-green/10 dark:divide-straw/10">
                {sponsors.map((sp, idx) => (
                  <li
                    key={sp.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {sp.imageUrl ? (
                        <img
                          src={sp.imageUrl}
                          alt={sp.name}
                          className="h-12 w-24 shrink-0 rounded-lg border border-straw/30 bg-[#06131F] object-contain"
                        />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-deep-green font-display text-base font-extrabold uppercase text-straw dark:bg-straw dark:text-deep-green">
                          {sp.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-straw/25 px-1.5 py-0.5 font-scoreboard text-xs font-extrabold text-deep-green dark:text-straw">
                            #{sp.order ?? idx + 1}
                          </span>
                          <span className="truncate font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                            {sp.name}
                          </span>
                        </div>
                        <p className="truncate text-xs text-deep-green/70 dark:text-chalk/70">
                          {sp.imageUrl ? 'Banner Image Ad' : sp.label}
                          {sp.linkUrl ? ` • ${sp.linkUrl}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Move ${sp.name} up`}
                        disabled={idx === 0}
                        onClick={() => void moveSponsorOrder(idx, -1)}
                        className="rounded-lg border border-deep-green/20 px-2 py-1 text-xs font-bold text-deep-green disabled:opacity-30 dark:border-straw/25 dark:text-straw"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${sp.name} down`}
                        disabled={idx === sponsors.length - 1}
                        onClick={() => void moveSponsorOrder(idx, 1)}
                        className="rounded-lg border border-deep-green/20 px-2 py-1 text-xs font-bold text-deep-green disabled:opacity-30 dark:border-straw/25 dark:text-straw"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditSponsor(sp)}
                        className="rounded-lg border border-deep-green/20 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:text-straw"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteSponsorTarget(sp)}
                        className="rounded-lg border border-ball-red/35 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-ball-red hover:bg-ball-red/10"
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

      {/* Delete Partner Confirmation */}
      <ConfirmationDialog
        open={deleteSponsorTarget !== null}
        title="Delete Partner Ad?"
        description={
          deleteSponsorTarget
            ? `Remove "${deleteSponsorTarget.name}" from Tournament Partners?`
            : ''
        }
        confirmLabel="Delete Partner"
        onConfirm={() => void confirmDeleteSponsor()}
        onCancel={() => setDeleteSponsorTarget(null)}
      />

      {/* Delete Season Confirmation */}
      <ConfirmationDialog
        open={deleteSeasonTarget !== null}
        title="Delete Season?"
        description={
          deleteSeasonTarget
            ? `Delete ${deleteSeasonTarget.name} (${deleteSeasonTarget.year})? Seasons with fixtures cannot be deleted until their matches are removed.`
            : ''
        }
        confirmLabel="Delete Season"
        onConfirm={() => void confirmDeleteSeason()}
        onCancel={() => setDeleteSeasonTarget(null)}
      />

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

      {/* Stop Live / Back to Upcoming Confirmation */}
      <ConfirmationDialog
        open={revertMatchTarget !== null}
        title="Stop Live Match?"
        description={
          revertMatchTarget
            ? `Move Match ${revertMatchTarget.matchNumber} (${revertMatchTarget.teamAName} vs ${revertMatchTarget.teamBName}) back to Upcoming? This clears live toss and scoring data so the match can be restarted cleanly later.`
            : ''
        }
        confirmLabel="Back to Upcoming"
        onConfirm={() => void confirmRevertMatch()}
        onCancel={() => setRevertMatchTarget(null)}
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
