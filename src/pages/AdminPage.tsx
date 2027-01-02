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
      <section className="stadium-hero-bg pitch-stripes shimmer-sweep relative overflow-hidden rounded-3xl border border-[#FFC233]/35 text-[#F7F9FF] shadow-2xl">
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-gradient-to-r from-[#FFC233] via-[#E5332A] to-[#FFC233]"
        />
        <div className="p-4 sm:p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC233]/35 bg-[#0B1B3A]/80 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#FFC233] backdrop-blur-sm">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#FFC233]"
                    aria-hidden="true"
                  />
                  Tournament Operations
                </span>
                {activeSeason && (
                  <span className="rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                    {activeSeason.name} Active
                  </span>
                )}
              </div>
              <h1 className="mt-2 font-display text-3xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-5xl">
                Admin Studio
              </h1>
              <p className="mt-0.5 text-xs text-[#F7F9FF]/80 sm:text-sm">
                Manage seasons, club squads, players, fixtures, and partner ads
              </p>
            </div>

            <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-white/15 bg-[#0B1B3A]/75 p-2 backdrop-blur-md sm:gap-3 sm:px-4 sm:py-2.5">
              <div className="rounded-xl bg-[#132A55]/70 px-1.5 py-1.5 text-center sm:bg-transparent sm:px-2 sm:py-0">
                <p className="font-scoreboard text-xl font-extrabold tabular-nums text-[#FFC233] sm:text-2xl">
                  {seasons.length}
                </p>
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/70">
                  Seasons
                </p>
              </div>
              <div className="rounded-xl bg-[#132A55]/70 px-1.5 py-1.5 text-center sm:bg-transparent sm:px-2 sm:py-0">
                <p className="font-scoreboard text-xl font-extrabold tabular-nums text-[#F7F9FF] sm:text-2xl">
                  {teams.length}
                </p>
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/70">
                  Teams
                </p>
              </div>
              <div className="rounded-xl bg-[#132A55]/70 px-1.5 py-1.5 text-center sm:bg-transparent sm:px-2 sm:py-0">
                <p className="font-scoreboard text-xl font-extrabold tabular-nums text-[#FFC233] sm:text-2xl">
                  {matches.length}
                </p>
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/70">
                  Matches
                </p>
              </div>
              <div className="rounded-xl bg-[#132A55]/70 px-1.5 py-1.5 text-center sm:bg-transparent sm:px-2 sm:py-0">
                <p className="font-scoreboard text-xl font-extrabold tabular-nums text-[#F7F9FF] sm:text-2xl">
                  {sponsors.length}
                </p>
                <p className="font-display text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/70">
                  Partners
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile-First 5-Tab Bar (all 5 visible at 360px, >=44px targets) */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/15 bg-[#132A55]/95 p-1.5 shadow-lg sm:inline-flex sm:flex-wrap"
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
              className={`relative flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider transition-colors sm:px-4 sm:text-base ${
                active
                  ? 'text-[#0B1B3A]'
                  : 'text-[#F7F9FF]/80 hover:bg-white/[0.04] hover:text-[#F7F9FF]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="admin-tab-pill"
                  className="absolute inset-0 rounded-xl bg-[#FFC233] shadow-sm"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.08 }
                      : { type: 'spring', stiffness: 420, damping: 32 }
                  }
                />
              )}
              <span className="relative z-10 truncate">{item.label}</span>
              <span
                className={`relative z-10 shrink-0 rounded-full px-1.5 py-0.5 font-scoreboard text-[10px] leading-none tabular-nums ${
                  active
                    ? 'bg-[#0B1B3A]/20 text-[#0B1B3A]'
                    : 'bg-[#0B1B3A]/75 text-[#FFC233]'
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
            className={`min-w-0 space-y-4 rounded-2xl border bg-[#132A55]/95 p-4 shadow-lg sm:p-5 lg:col-span-5 ${
              editingSeasonId
                ? 'border-[#FFC233] ring-2 ring-[#FFC233]/50'
                : 'border-white/15'
            }`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                {editingSeasonId ? 'Edit Season' : 'Create Season'}
              </h2>
              {editingSeasonId && (
                <span className="rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                  Editing
                </span>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                Season Name
              </label>
              <input
                type="text"
                value={seasonName}
                onChange={(e) => setSeasonName(e.target.value)}
                placeholder="e.g. Season 6"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-medium text-[#F7F9FF] placeholder:text-[#F7F9FF]/40 focus:border-[#FFC233] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                  Year
                </label>
                <input
                  type="number"
                  min={2000}
                  max={2100}
                  value={seasonYear}
                  onChange={(e) => setSeasonYear(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF] focus:border-[#FFC233] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                  Status
                </label>
                <select
                  value={seasonStatus}
                  onChange={(e) =>
                    setSeasonStatus(e.target.value as SeasonStatus)
                  }
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-semibold text-[#F7F9FF] focus:border-[#FFC233] focus:outline-none"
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
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                Description (Optional)
              </label>
              <input
                type="text"
                value={seasonDescription}
                onChange={(e) => setSeasonDescription(e.target.value)}
                placeholder="e.g. Official 2027 T10 Village Cricket League"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-medium text-[#F7F9FF] placeholder:text-[#F7F9FF]/40 focus:border-[#FFC233] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                  Teams &amp; Groups ({seasonTeamIds.length}/{teams.length})
                </span>
                <div className="flex items-center gap-2 text-xs font-bold uppercase">
                  <button
                    type="button"
                    onClick={() => setSeasonTeamIds(teams.map((t) => t.id))}
                    className="min-h-[44px] rounded-lg border border-white/15 bg-[#0B1B3A] px-3 font-display tracking-wider text-[#FFC233] hover:border-[#FFC233]"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSeasonTeamIds([]);
                      setSeasonTeamGroups({});
                    }}
                    className="min-h-[44px] rounded-lg border border-[#E5332A]/40 bg-[#E5332A]/15 px-3 font-display tracking-wider text-[#FCA5A5] hover:bg-[#E5332A] hover:text-[#F7F9FF]"
                  >
                    Clear
                  </button>
                </div>
              </div>
              {teams.length === 0 ? (
                <p className="rounded-xl border border-white/10 bg-[#0B1B3A] px-3 py-2.5 text-xs text-[#F7F9FF]/70">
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
                          className="rounded-lg border border-white/15 bg-[#0B1B3A] px-2.5 py-1 font-scoreboard tabular-nums text-[#FFC233]"
                        >
                          Grp {g}: {count}
                        </span>
                      );
                    })}
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-white/15 bg-[#0B1B3A]/85 p-2.5">
                    {teams.map((t) => {
                      const checked = seasonTeamIds.includes(t.id);
                      const assignedGroup = seasonTeamGroups[t.id] ?? '';
                      return (
                        <div
                          key={t.id}
                          className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#132A55]/90 p-2.5 text-xs font-semibold text-[#F7F9FF] sm:flex-row sm:items-center sm:justify-between"
                        >
                          <label className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSeasonTeam(t.id)}
                              className="h-5 w-5 shrink-0 accent-[#FFC233]"
                            />
                            <span className="min-w-0 break-words font-bold text-[#F7F9FF]">
                              {t.name}
                            </span>
                          </label>
                          <div
                            className="grid grid-cols-4 gap-1.5 sm:flex sm:shrink-0"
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
                                  className={`min-h-[44px] min-w-[44px] rounded-lg px-2 font-display text-xs font-extrabold uppercase transition-colors ${
                                    active
                                      ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                                      : 'border border-white/15 bg-[#0B1B3A] text-[#F7F9FF]/75 hover:border-[#FFC233]/50'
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
              <p className="rounded-xl border border-[#E5332A]/40 bg-[#E5332A]/15 px-3 py-2 text-xs font-semibold text-[#FCA5A5]">
                {seasonError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[48px] flex-1 rounded-xl bg-[#FFC233] font-display text-base font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow transition-opacity hover:opacity-95"
              >
                {editingSeasonId ? 'Save Season' : 'Create Season'}
              </button>
              {editingSeasonId && (
                <button
                  type="button"
                  onClick={resetSeasonForm}
                  className="min-h-[48px] rounded-xl border border-white/20 bg-[#0B1B3A] px-4 font-display text-sm font-bold uppercase tracking-wider text-[#F7F9FF]"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="min-w-0 overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg lg:col-span-7">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#0B1B3A]/75 px-4 py-3.5">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                Tournament Seasons
              </h2>
              <span className="rounded-full border border-[#FFC233]/35 bg-[#0B1B3A] px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider tabular-nums text-[#FFC233]">
                {seasons.length} season{seasons.length === 1 ? '' : 's'}
              </span>
            </div>

            {seasons.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No Seasons Configured"
                  description="Create Season 5 or Season 6 to organize matches and leaderboards."
                />
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {seasons.map((s) => {
                  const sMatches = matches.filter(
                    (m) => resolveMatchSeasonId(m, seasons) === s.id,
                  );
                  return (
                    <li
                      key={s.id}
                      className={`space-y-3 px-4 py-4 ${
                        s.status === 'active'
                          ? 'border-l-4 border-l-[#FFC233] bg-[#FFC233]/[0.07]'
                          : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="break-words font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                            {s.name}
                          </span>
                          <span className="rounded-md bg-[#0B1B3A] px-2 py-0.5 font-scoreboard text-xs font-bold tabular-nums text-[#FFC233]">
                            {s.year}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider ${
                              s.status === 'active'
                                ? 'bg-[#FFC233] text-[#0B1B3A]'
                                : s.status === 'upcoming'
                                  ? 'border border-white/20 bg-[#0B1B3A] text-[#F7F9FF]'
                                  : 'bg-[#1FA66A]/20 text-[#6EE7B7]'
                            }`}
                          >
                            {s.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#F7F9FF]/75">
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
                                  className="rounded-md border border-[#FFC233]/35 bg-[#FFC233]/15 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#FFC233]"
                                >
                                  Grp {g}: {cnt}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {s.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleActivateSeason(s)}
                              className="min-h-[44px] rounded-xl bg-[#1FA66A] px-3.5 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow-sm transition-opacity hover:opacity-90"
                            >
                              Set Active
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => startEditSeason(s)}
                            className="min-h-[44px] rounded-xl border border-white/20 bg-[#0B1B3A] px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#FFC233] transition-colors hover:border-[#FFC233]"
                          >
                            Edit
                          </button>
                        </div>
                        {seasons.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setDeleteSeasonTarget(s)}
                            className="min-h-[44px] rounded-xl border border-[#E5332A]/45 bg-[#E5332A]/15 px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-[#FCA5A5] transition-colors hover:bg-[#E5332A] hover:text-[#F7F9FF]"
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
            className={`min-w-0 space-y-4 rounded-2xl border bg-[#132A55]/95 p-4 shadow-lg sm:p-5 lg:col-span-5 ${
              editingTeamId
                ? 'border-[#FFC233] ring-2 ring-[#FFC233]/50'
                : 'border-white/15'
            }`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                {editingTeamId ? 'Edit Team' : 'Add Team'}
              </h2>
              {editingTeamId && (
                <span className="rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                  Editing
                </span>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                Team Name
              </label>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. Vellampalli XI"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-medium text-[#F7F9FF] placeholder:text-[#F7F9FF]/40 focus:border-[#FFC233] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                Village
              </label>
              <input
                type="text"
                value={teamVillage}
                onChange={(e) => setTeamVillage(e.target.value)}
                placeholder="e.g. Vellampalli"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-medium text-[#F7F9FF] placeholder:text-[#F7F9FF]/40 focus:border-[#FFC233] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                  Short Code (3–4)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={teamShortName}
                  onChange={(e) => setTeamShortName(e.target.value.toUpperCase())}
                  placeholder="e.g. DVP"
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 font-scoreboard text-sm font-bold uppercase text-[#F7F9FF] placeholder:text-[#F7F9FF]/40 focus:border-[#FFC233] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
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
                    className="h-11 w-11 shrink-0 cursor-pointer rounded-xl border border-white/15 bg-[#0B1B3A] p-1"
                  />
                  <input
                    type="text"
                    value={teamColor}
                    onChange={(e) => setTeamColor(e.target.value)}
                    placeholder="#0B3D2E"
                    className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0B1B3A] px-2.5 py-2.5 font-mono text-xs font-semibold uppercase text-[#F7F9FF] focus:border-[#FFC233] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {teamError && (
              <p className="rounded-xl border border-[#E5332A]/40 bg-[#E5332A]/15 px-3 py-2 text-xs font-semibold text-[#FCA5A5]">
                {teamError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[48px] flex-1 rounded-xl bg-[#FFC233] font-display text-base font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow"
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
                  className="min-h-[48px] rounded-xl border border-white/20 bg-[#0B1B3A] px-4 font-display text-sm font-bold uppercase tracking-wider text-[#F7F9FF]"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="min-w-0 overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg lg:col-span-7">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#0B1B3A]/75 px-4 py-3.5">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                All Teams
              </h2>
              <span className="rounded-full border border-[#FFC233]/35 bg-[#0B1B3A] px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider tabular-nums text-[#FFC233]">
                {teams.length} teams
              </span>
            </div>

            {teams.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No Teams Yet"
                  description="Add your first team to start configuring the tournament."
                />
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {teams.map((t) => (
                  <li
                    key={t.id}
                    className="space-y-2.5 px-4 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamBadge
                        shortName={t.shortName}
                        name={t.name}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/25"
                            style={{ backgroundColor: t.color || '#0B3D2E' }}
                            aria-hidden="true"
                          />
                          <p className="min-w-0 break-words font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-[#F7F9FF]">
                            {t.name}
                          </p>
                        </div>
                        <p className="truncate text-xs text-[#F7F9FF]/70">
                          {t.village} • {t.players.length} players
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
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
                        className="min-h-[44px] rounded-xl border border-white/20 bg-[#0B1B3A] px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#FFC233] transition-colors hover:border-[#FFC233]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTeamTarget({ id: t.id, name: t.name })
                        }
                        className="min-h-[44px] rounded-xl border border-[#E5332A]/45 bg-[#E5332A]/15 px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-[#FCA5A5] transition-colors hover:bg-[#E5332A] hover:text-[#F7F9FF]"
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
          <div className="min-w-0 space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-[#132A55]/95 p-4 shadow-lg sm:p-5">
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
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
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-semibold text-[#F7F9FF] focus:border-[#FFC233] focus:outline-none"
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
              className={`space-y-4 rounded-2xl border bg-[#132A55]/95 p-4 shadow-lg sm:p-5 ${
                editingPlayerId
                  ? 'border-[#FFC233] ring-2 ring-[#FFC233]/50'
                  : 'border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                  {editingPlayerId ? 'Edit Player' : 'Add Player'}
                </h2>
                {editingPlayerId && (
                  <span className="rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                    Editing
                  </span>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                  Player Name
                </label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="e.g. Suresh Reddy"
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-medium text-[#F7F9FF] placeholder:text-[#F7F9FF]/40 focus:border-[#FFC233] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                  Role
                </label>
                <select
                  value={playerRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as PlayerRole;
                    setPlayerRole(nextRole);
                    if (nextRole === 'WK') setIsWicketkeeper(true);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-semibold text-[#F7F9FF] focus:border-[#FFC233] focus:outline-none"
                >
                  {ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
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
                    className={`min-h-[44px] rounded-xl border px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                      isCaptain
                        ? 'border-[#FFC233] bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                        : 'border-white/15 bg-[#0B1B3A] text-[#F7F9FF]/80 hover:border-[#FFC233]/45'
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
                    className={`min-h-[44px] rounded-xl border px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                      isViceCaptain
                        ? 'border-[#FFC233] bg-[#FFC233]/20 text-[#FFC233] shadow-sm'
                        : 'border-white/15 bg-[#0B1B3A] text-[#F7F9FF]/80 hover:border-[#FFC233]/45'
                    }`}
                  >
                    {isViceCaptain ? '✓ Vice-Captain (VC)' : 'Vice-Captain (VC)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsWicketkeeper((v) => !v)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                      isWicketkeeper || playerRole === 'WK'
                        ? 'border-[#1FA66A] bg-[#1FA66A] text-[#0B1B3A] shadow-sm'
                        : 'border-white/15 bg-[#0B1B3A] text-[#F7F9FF]/80 hover:border-[#FFC233]/45'
                    }`}
                  >
                    {isWicketkeeper || playerRole === 'WK'
                      ? '✓ Wicketkeeper (WK)'
                      : 'Wicketkeeper (WK)'}
                  </button>
                </div>
              </div>

              {playerError && (
                <p className="rounded-xl border border-[#E5332A]/40 bg-[#E5332A]/15 px-3 py-2 text-xs font-semibold text-[#FCA5A5]">
                  {playerError}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="min-h-[48px] flex-1 rounded-xl bg-[#FFC233] font-display text-base font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow"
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
                    className="min-h-[48px] rounded-xl border border-white/20 bg-[#0B1B3A] px-4 font-display text-sm font-bold uppercase tracking-wider text-[#F7F9FF]"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <section className="min-w-0 overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0B1B3A]/75 px-4 py-3.5">
              <h2 className="min-w-0 truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                {selectedTeam?.name ?? 'Team'} Squad
              </h2>
              <span className="shrink-0 rounded-full border border-[#FFC233]/35 bg-[#0B1B3A] px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider tabular-nums text-[#FFC233]">
                {selectedTeam?.players.length ?? 0} players
              </span>
            </div>

            {!selectedTeam || selectedTeam.players.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No Players Yet"
                  description="Use the form to add players to this squad."
                />
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {selectedTeam.players.map((p, idx) => (
                  <li
                    key={p.id}
                    className="space-y-2.5 px-4 py-3.5"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#0B1B3A] font-scoreboard text-xs font-bold tabular-nums text-[#FFC233]">
                        {idx + 1}
                      </span>
                      <span className="min-w-0 break-words font-semibold text-[#F7F9FF]">
                        {p.name}
                      </span>
                      <span className="shrink-0 rounded-full bg-[#0B1B3A] px-2 py-0.5 text-[11px] font-bold uppercase text-[#FFC233] ring-1 ring-white/10">
                        {p.role}
                      </span>
                      {p.isCaptain && (
                        <span className="shrink-0 rounded-md bg-[#FFC233] px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                          C
                        </span>
                      )}
                      {p.isViceCaptain && (
                        <span className="shrink-0 rounded-md border border-[#FFC233]/50 bg-[#FFC233]/15 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#FFC233]">
                          VC
                        </span>
                      )}
                      {(p.isWicketkeeper || p.role === 'WK') && (
                        <span className="shrink-0 rounded-md bg-[#1FA66A]/25 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#6EE7B7]">
                          WK
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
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
                        className="min-h-[44px] rounded-xl border border-white/20 bg-[#0B1B3A] px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#FFC233] hover:border-[#FFC233]"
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
                        className="min-h-[44px] rounded-xl border border-[#E5332A]/45 bg-[#E5332A]/15 px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-[#FCA5A5] hover:bg-[#E5332A] hover:text-[#F7F9FF]"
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
            className={`min-w-0 space-y-4 rounded-2xl border bg-[#132A55]/95 p-4 shadow-lg sm:p-5 lg:col-span-5 ${
              editingMatchId
                ? 'border-[#FFC233] ring-2 ring-[#FFC233]/50'
                : 'border-white/15'
            }`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                {editingMatchId ? 'Edit Fixture' : 'Add Fixture'}
              </h2>
              {editingMatchId && (
                <span className="rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                  Editing
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                  Season
                </label>
                <select
                  value={fixtureSeasonId || activeSeason?.id || ''}
                  onChange={(e) => setFixtureSeasonId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-semibold text-[#F7F9FF] focus:border-[#FFC233] focus:outline-none"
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
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]"
                >
                  Stage
                </label>
                <select
                  id="fixture-stage-select"
                  value={fixtureStage}
                  onChange={(e) => setFixtureStage(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-semibold text-[#F7F9FF] focus:border-[#FFC233] focus:outline-none"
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
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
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
                  className={`min-h-[44px] rounded-xl border px-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                    fixtureGroup === ''
                      ? 'border-[#FFC233] bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                      : 'border-white/15 bg-[#0B1B3A] text-[#F7F9FF]/80 hover:border-[#FFC233]/45'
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
                      className={`min-h-[44px] rounded-xl border px-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                        active
                          ? 'border-[#FFC233] bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                          : 'border-white/15 bg-[#0B1B3A] text-[#F7F9FF]/80 hover:border-[#FFC233]/45'
                      }`}
                    >
                      Grp {g}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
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
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-semibold text-[#F7F9FF] focus:border-[#FFC233] focus:outline-none"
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
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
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
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-semibold text-[#F7F9FF] focus:border-[#FFC233] focus:outline-none"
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
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    isPast
                      ? 'border-[#FFC233]/40 bg-[#FFC233]/15 text-[#FFC233]'
                      : 'border-white/10 bg-[#0B1B3A] text-[#F7F9FF]/80'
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
              <p className="rounded-xl border border-[#E5332A]/40 bg-[#E5332A]/15 px-3 py-2 text-xs font-semibold text-[#FCA5A5]">
                {fixtureError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[48px] flex-1 rounded-xl bg-[#FFC233] font-display text-base font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow"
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
                  className="min-h-[48px] rounded-xl border border-white/20 bg-[#0B1B3A] px-4 font-display text-sm font-bold uppercase tracking-wider text-[#F7F9FF]"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="min-w-0 overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0B1B3A]/75 px-4 py-3.5">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                  Fixtures
                </h2>
                <span className="rounded-full border border-[#FFC233]/35 bg-[#0B1B3A] px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider tabular-nums text-[#FFC233]">
                  {visibleFixtures.length} matches
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter fixtures by group"
                  value={fixtureListGroupFilter}
                  onChange={(e) => setFixtureListGroupFilter(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-1.5 text-xs font-bold text-[#FFC233]"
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
                    className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-1.5 text-xs font-bold text-[#FFC233]"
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
                  description="Schedule a new match using the form."
                />
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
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
                      className={`space-y-3 px-4 py-3.5 ${
                        m.status === 'live'
                          ? 'border-l-4 border-l-[#E5332A] bg-[#E5332A]/[0.08]'
                          : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          {seasonObj && (
                            <span className="rounded-md bg-[#FFC233]/20 px-2 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#FFC233]">
                              {seasonObj.name}
                            </span>
                          )}
                          <span className="rounded-md bg-[#FFC233] px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                            Match {m.matchNumber}
                          </span>
                          {m.group && (
                            <span className="rounded-md border border-[#FFC233]/40 bg-[#0B1B3A] px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#FFC233]">
                              Group {m.group}
                            </span>
                          )}
                          <StatusBadge status={m.status} />
                        </div>
                        <p className="mt-1.5 break-words font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-[#F7F9FF]">
                          {m.teamAName} vs {m.teamBName}
                        </p>
                        <p className="mt-0.5 text-xs text-[#F7F9FF]/70">
                          {when} • {m.stage}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditFixture(m)}
                            className="min-h-[44px] rounded-xl border border-white/20 bg-[#0B1B3A] px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#FFC233] hover:border-[#FFC233]"
                          >
                            Edit
                          </button>
                          {m.status === 'live' && (
                            <button
                              type="button"
                              onClick={() => setRevertMatchTarget(m)}
                              className="min-h-[44px] rounded-xl border border-[#FFC233]/45 bg-[#FFC233]/15 px-3.5 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#FFC233] hover:bg-[#FFC233]/25"
                            >
                              Stop Live
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeleteMatchTarget(m)}
                          className="min-h-[44px] rounded-xl border border-[#E5332A]/45 bg-[#E5332A]/15 px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-[#FCA5A5] hover:bg-[#E5332A] hover:text-[#F7F9FF]"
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
            className={`min-w-0 space-y-4 rounded-2xl border bg-[#132A55]/95 p-4 shadow-lg sm:p-5 lg:col-span-5 ${
              editingSponsorId
                ? 'border-[#FFC233] ring-2 ring-[#FFC233]/50'
                : 'border-white/15'
            }`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                {editingSponsorId ? 'Edit Partner Ad' : 'Add Partner Ad'}
              </h2>
              {editingSponsorId && (
                <span className="rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                  Editing
                </span>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                  Banner Ad Image
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSponsorUrlInput((v) => !v)}
                    className="min-h-[44px] rounded-lg border border-white/15 bg-[#0B1B3A] px-2.5 font-display text-[11px] font-bold uppercase text-[#FFC233] hover:border-[#FFC233]"
                  >
                    {showSponsorUrlInput ? 'Hide URL' : 'Use Image URL'}
                  </button>
                  {sponsorImageUrl && (
                    <button
                      type="button"
                      onClick={() => setSponsorImageUrl('')}
                      className="min-h-[44px] rounded-lg border border-[#E5332A]/45 bg-[#E5332A]/15 px-2.5 font-display text-[11px] font-bold uppercase text-[#FCA5A5] hover:bg-[#E5332A] hover:text-[#F7F9FF]"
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
                className="block min-h-[44px] w-full rounded-xl border border-dashed border-white/25 bg-[#0B1B3A] px-3 py-2 text-xs font-semibold text-[#F7F9FF] file:mr-3 file:min-h-[36px] file:rounded-lg file:border-0 file:bg-[#FFC233] file:px-3 file:py-1.5 file:font-display file:text-xs file:font-extrabold file:uppercase file:text-[#0B1B3A]"
              />

              {showSponsorUrlInput && (
                <input
                  type="text"
                  value={sponsorImageUrl}
                  onChange={(e) => setSponsorImageUrl(e.target.value)}
                  placeholder="Paste /sponsors/... or https://... image URL"
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2 text-xs font-medium text-[#F7F9FF] placeholder:text-[#F7F9FF]/40"
                />
              )}

              {sponsorImageUrl && (
                <div className="overflow-hidden rounded-xl border border-[#FFC233]/40 bg-[#0B1B3A]">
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
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                  Partner / Brand Name
                </label>
                <input
                  type="text"
                  value={sponsorName}
                  onChange={(e) => setSponsorName(e.target.value)}
                  placeholder="Enter sponsor name"
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-medium text-[#F7F9FF] placeholder:text-[#F7F9FF]/40 focus:border-[#FFC233] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                  Slide Order
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={sponsorOrder}
                  onChange={(e) => setSponsorOrder(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF] focus:border-[#FFC233] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                Website / Instagram Link (Optional)
              </label>
              <input
                type="url"
                value={sponsorLinkUrl}
                onChange={(e) => setSponsorLinkUrl(e.target.value)}
                placeholder="https://..."
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-sm font-medium text-[#F7F9FF] placeholder:text-[#F7F9FF]/40 focus:border-[#FFC233] focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0B1B3A]/75 p-3">
              <button
                type="button"
                onClick={() => setShowSponsorTextDetails((v) => !v)}
                className="flex min-h-[44px] w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-[#FFC233]"
              >
                <span>Text Card Details (Only if no image)</span>
                <span className="text-base">{showSponsorTextDetails ? '−' : '+'}</span>
              </button>

              {showSponsorTextDetails && (
                <div className="mt-3 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                      Role / Label
                    </label>
                    <input
                      type="text"
                      value={sponsorLabel}
                      onChange={(e) => setSponsorLabel(e.target.value)}
                      placeholder="Tournament Partner"
                      className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#132A55] px-3 py-2 text-sm font-medium text-[#F7F9FF]"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                        Tagline (Optional)
                      </label>
                      <input
                        type="text"
                        value={sponsorTagline}
                        onChange={(e) => setSponsorTagline(e.target.value)}
                        placeholder="Short slogan"
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#132A55] px-3 py-2 text-sm font-medium text-[#F7F9FF]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                        Handle (Optional)
                      </label>
                      <input
                        type="text"
                        value={sponsorHandle}
                        onChange={(e) => setSponsorHandle(e.target.value)}
                        placeholder="@brandhandle"
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#132A55] px-3 py-2 text-sm font-medium text-[#F7F9FF]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {sponsorError && (
              <p className="rounded-xl border border-[#E5332A]/40 bg-[#E5332A]/15 px-3 py-2 text-xs font-semibold text-[#FCA5A5]">
                {sponsorError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[48px] flex-1 rounded-xl bg-[#FFC233] font-display text-base font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow"
              >
                {editingSponsorId ? 'Save Partner' : 'Add Partner Ad'}
              </button>
              {editingSponsorId && (
                <button
                  type="button"
                  onClick={resetSponsorForm}
                  className="min-h-[48px] rounded-xl border border-white/20 bg-[#0B1B3A] px-4 font-display text-sm font-bold uppercase tracking-wider text-[#F7F9FF]"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="min-w-0 overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0B1B3A]/75 px-4 py-3.5">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                Partner Ads ({sponsors.length})
              </h2>
              <span className="shrink-0 rounded-full border border-[#FFC233]/35 bg-[#0B1B3A] px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                Slides every 4.5s
              </span>
            </div>

            {sponsors.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No Partner Ads Yet"
                  description="Add up to 4–5 partner banners to show in the Tournament Partners carousel."
                />
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {sponsors.map((sp, idx) => (
                  <li
                    key={sp.id}
                    className="space-y-3 px-4 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {sp.imageUrl ? (
                        <img
                          src={sp.imageUrl}
                          alt={sp.name}
                          className="h-12 w-24 shrink-0 rounded-lg border border-[#FFC233]/30 bg-[#0B1B3A] object-contain"
                        />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFC233] font-display text-base font-extrabold uppercase text-[#0B1B3A]">
                          {sp.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#0B1B3A] px-1.5 py-0.5 font-scoreboard text-xs font-extrabold tabular-nums text-[#FFC233]">
                            #{sp.order ?? idx + 1}
                          </span>
                          <span className="min-w-0 truncate font-display text-xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                            {sp.name}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[#F7F9FF]/70">
                          {sp.imageUrl ? 'Banner Image Ad' : sp.label}
                          {sp.linkUrl ? ` • ${sp.linkUrl}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Move ${sp.name} up`}
                          disabled={idx === 0}
                          onClick={() => void moveSponsorOrder(idx, -1)}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-white/15 bg-[#0B1B3A] text-sm font-bold text-[#FFC233] disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${sp.name} down`}
                          disabled={idx === sponsors.length - 1}
                          onClick={() => void moveSponsorOrder(idx, 1)}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-white/15 bg-[#0B1B3A] text-sm font-bold text-[#FFC233] disabled:opacity-30"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditSponsor(sp)}
                          className="min-h-[44px] rounded-xl border border-white/20 bg-[#0B1B3A] px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-[#FFC233] hover:border-[#FFC233]"
                        >
                          Edit
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteSponsorTarget(sp)}
                        className="min-h-[44px] rounded-xl border border-[#E5332A]/45 bg-[#E5332A]/15 px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-[#FCA5A5] hover:bg-[#E5332A] hover:text-[#F7F9FF]"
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
