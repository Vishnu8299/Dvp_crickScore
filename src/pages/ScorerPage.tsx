import { useEffect, useMemo, useState } from 'react';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { StatusBadge } from '../components/StatusBadge';
import { TeamBadge } from '../components/TeamBadge';
import { useToast } from '../context/ToastContext';
import {
  addPlayer,
  buildOverlayUrl,
  canUndoLastBall,
  changeBowler,
  endInnings,
  endMatch,
  formatOvers,
  getEligibleBowlers,
  recordBall,
  resolveDeliveryAllocation,
  resolveMatchSeasonId,
  revertMatchToUpcoming,
  startMatch,
  startSecondInnings,
  undoLastBall,
  useConnectionStatus,
  useMatches,
  useSeasons,
  useTeams,
  type BallInput,
  type DeliveryType,
  type Innings,
  type Match,
  type PlayerRole,
  type Team,
  type WicketType,
} from '../data/api';

const RUN_BUTTONS = [0, 1, 2, 3, 4, 6] as const;
const WIDE_ADDITIONAL_OPTIONS = [0, 1, 2, 3, 4, 5] as const;
const BYE_RUN_OPTIONS = [1, 2, 3, 4] as const;
const OVERTHROW_RUN_OPTIONS = [0, 1, 2, 3, 4, 5] as const;
const COMPLETED_RUN_OPTIONS = [0, 1, 2, 3, 4] as const;

type ExtrasTab = 'wide' | 'noball' | 'bye' | 'legbye' | 'overthrow';

const EXTRAS_TABS: { id: ExtrasTab; label: string }[] = [
  { id: 'wide', label: 'Wide' },
  { id: 'noball', label: 'No Ball' },
  { id: 'bye', label: 'Bye' },
  { id: 'legbye', label: 'Leg Bye' },
  { id: 'overthrow', label: 'Overthrow' },
];

const DELIVERY_LABELS: Record<DeliveryType, string> = {
  normal: 'Normal',
  wide: 'Wide',
  noball: 'No Ball',
  bye: 'Bye',
  legbye: 'Leg Bye',
};

const ROLE_OPTIONS: { value: PlayerRole; label: string }[] = [
  { value: 'BAT', label: 'Batter (BAT)' },
  { value: 'BOWL', label: 'Bowler (BOWL)' },
  { value: 'AR', label: 'All-Rounder (AR)' },
  { value: 'WK', label: 'Wicketkeeper (WK)' },
];

const WICKET_OPTIONS: { value: WicketType; label: string }[] = [
  { value: 'bowled', label: 'Bowled' },
  { value: 'caught', label: 'Caught' },
  { value: 'runout', label: 'Run out' },
  { value: 'stumped', label: 'Stumped' },
  { value: 'hitwicket', label: 'Hit wicket' },
];

function triggerTapFeedback() {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(30);
    } catch {
      // Ignore vibration errors on unsupported browsers
    }
  }
}

function StartMatchForm({
  match,
  teamA,
  teamB,
}: {
  match: Match;
  teamA: Team;
  teamB: Team;
}) {
  const { showToast } = useToast();
  const [tossWinner, setTossWinner] = useState<string>(teamA.id);
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>('bat');

  const battingFirstId = useMemo(() => {
    if (tossDecision === 'bat') return tossWinner;
    return tossWinner === teamA.id ? teamB.id : teamA.id;
  }, [tossWinner, tossDecision, teamA.id, teamB.id]);

  const battingTeam = battingFirstId === teamA.id ? teamA : teamB;
  const bowlingTeam = battingFirstId === teamA.id ? teamB : teamA;

  const [strikerId, setStrikerId] = useState<string>(
    battingTeam.players[0]?.id ?? '',
  );
  const [nonStrikerId, setNonStrikerId] = useState<string>(
    battingTeam.players[1]?.id ?? '',
  );
  const [openingBowlerId, setOpeningBowlerId] = useState<string>(
    bowlingTeam.players[bowlingTeam.players.length - 1]?.id ??
      bowlingTeam.players[0]?.id ??
      '',
  );
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setStrikerId(battingTeam.players[0]?.id ?? '');
    setNonStrikerId(battingTeam.players[1]?.id ?? '');
    setOpeningBowlerId(
      bowlingTeam.players[bowlingTeam.players.length - 1]?.id ??
        bowlingTeam.players[0]?.id ??
        '',
    );
    setError('');
  }, [match.id, battingFirstId, battingTeam.players, bowlingTeam.players]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (battingTeam.players.length < 2) {
      setError(`${battingTeam.name} needs at least 2 players to bat.`);
      return;
    }
    if (bowlingTeam.players.length < 1) {
      setError(`${bowlingTeam.name} needs at least 1 player to bowl.`);
      return;
    }
    if (!strikerId || !nonStrikerId || strikerId === nonStrikerId) {
      setError('Select two different openers.');
      return;
    }
    if (!openingBowlerId) {
      setError('Select an opening bowler.');
      return;
    }
    triggerTapFeedback();
    setError('');
    setSubmitting(true);
    try {
      await startMatch(match.id, {
        tossWinner,
        tossDecision,
        battingFirst: battingFirstId,
        openers: [strikerId, nonStrikerId],
        openingBowler: openingBowlerId,
      });
      showToast(`Match ${match.matchNumber} started!`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to start match.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg"
    >
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-boundary-gold via-ball-red to-pitch-green"
      />
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
          <div className="min-w-0">
            <span className="inline-flex rounded-md bg-boundary-gold px-2 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
              Match {match.matchNumber}
              {match.group ? ` • Group ${match.group}` : ''} • {match.stage}
            </span>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold uppercase tracking-wide text-flood-white">
              Pre-Match Setup &amp; Toss
            </h2>
            <p className="text-xs font-medium text-flood-white/75">
              {teamA.name} vs {teamB.name}
            </p>
          </div>
          <StatusBadge status="upcoming" className="shrink-0" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Toss Winner
            </label>
            <select
              value={tossWinner}
              onChange={(e) => setTossWinner(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
            >
              <option value={teamA.id}>{teamA.name}</option>
              <option value={teamB.id}>{teamB.name}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Toss Decision
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['bat', 'bowl'] as const).map((dec) => (
                <button
                  key={dec}
                  type="button"
                  onClick={() => setTossDecision(dec)}
                  className={`min-h-[48px] rounded-xl font-display text-base font-bold uppercase tracking-wider transition-colors ${
                    tossDecision === dec
                      ? 'bg-boundary-gold text-[#0B1B3A]'
                      : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                  }`}
                >
                  {dec}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B1B3A]/80 px-3.5 py-2.5 text-xs font-semibold text-boundary-gold">
          <span>Batting 1st: {battingTeam.name}</span>
          <span>Bowling: {bowlingTeam.name}</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Opener 1 (Striker)
            </label>
            <select
              value={strikerId}
              onChange={(e) => setStrikerId(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
            >
              {battingTeam.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Opener 2 (Non-Striker)
            </label>
            <select
              value={nonStrikerId}
              onChange={(e) => setNonStrikerId(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
            >
              {battingTeam.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-boundary-gold">
            Opening Bowler ({bowlingTeam.shortName})
          </label>
          <select
            value={openingBowlerId}
            onChange={(e) => setOpeningBowlerId(e.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
          >
            {bowlingTeam.players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.role})
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p className="rounded-lg bg-ball-red/15 px-3 py-2 text-xs font-semibold text-ball-red">
            {error}
          </p>
        )}

        <button
          disabled={submitting}
          type="submit"
          className="min-h-[54px] w-full rounded-xl bg-boundary-gold font-display text-xl font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow-md transition-opacity active:opacity-90 disabled:opacity-50"
        >
          {submitting ? 'Starting...' : 'Start Match'}
        </button>
      </div>
    </form>
  );
}

function StartSecondInningsForm({
  match,
  firstInnings,
  teams,
}: {
  match: Match;
  firstInnings: Innings;
  teams: Team[];
}) {
  const { showToast } = useToast();
  const battingTeam = teams.find((t) => t.id === firstInnings.bowlingTeamId);
  const bowlingTeam = teams.find((t) => t.id === firstInnings.battingTeamId);

  const [strikerId, setStrikerId] = useState<string>(
    battingTeam?.players[0]?.id ?? '',
  );
  const [nonStrikerId, setNonStrikerId] = useState<string>(
    battingTeam?.players[1]?.id ?? '',
  );
  const [openingBowlerId, setOpeningBowlerId] = useState<string>(
    bowlingTeam?.players[bowlingTeam.players.length - 1]?.id ??
      bowlingTeam?.players[0]?.id ??
      '',
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!battingTeam || !bowlingTeam) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!strikerId || !nonStrikerId || strikerId === nonStrikerId) {
      setError('Select two different openers.');
      return;
    }
    if (!openingBowlerId) {
      setError('Select an opening bowler.');
      return;
    }
    triggerTapFeedback();
    setError('');
    setSubmitting(true);
    try {
      await startSecondInnings(match.id, {
        openers: [strikerId, nonStrikerId],
        openingBowler: openingBowlerId,
      });
      showToast('2nd Innings started!', 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to start 2nd innings.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="overflow-hidden rounded-2xl border border-boundary-gold/40 bg-[#132A55]/95 p-4 shadow-lg sm:p-5"
    >
      <div className="space-y-4">
        <div>
          <span className="inline-flex rounded-full bg-boundary-gold px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
            Innings Break
          </span>
          <h2 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-wide text-flood-white">
            Start 2nd Innings — Target {firstInnings.runs + 1}
          </h2>
          <p className="text-xs text-flood-white/75">
            {firstInnings.battingTeamName}: {firstInnings.runs}/
            {firstInnings.wickets} ({formatOvers(firstInnings.balls)} ov)
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Opener 1 ({battingTeam.shortName})
            </label>
            <select
              value={strikerId}
              onChange={(e) => setStrikerId(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
            >
              {battingTeam.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Opener 2 ({battingTeam.shortName})
            </label>
            <select
              value={nonStrikerId}
              onChange={(e) => setNonStrikerId(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
            >
              {battingTeam.players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-boundary-gold">
            Opening Bowler ({bowlingTeam.shortName})
          </label>
          <select
            value={openingBowlerId}
            onChange={(e) => setOpeningBowlerId(e.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
          >
            {bowlingTeam.players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.role})
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p className="rounded-lg bg-ball-red/15 px-3 py-2 text-xs font-semibold text-ball-red">
            {error}
          </p>
        )}

        <button
          disabled={submitting}
          type="submit"
          className="min-h-[54px] w-full rounded-xl bg-boundary-gold font-display text-xl font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow-md transition-opacity active:opacity-90 disabled:opacity-50"
        >
          {submitting ? 'Starting...' : 'Start 2nd Innings'}
        </button>
      </div>
    </form>
  );
}

export function ScorerPage() {
  const { matches, loading: matchesLoading, error: matchesError } =
    useMatches();
  const { seasons } = useSeasons();
  const { teams, loading: teamsLoading, error: teamsError } = useTeams();
  const { reconnecting, pendingBallsCount } = useConnectionStatus();
  const { showToast } = useToast();
  const [actionError, setActionError] = useState<string | null>(null);
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const isOffline = !browserOnline || reconnecting;

  const selectableMatches = useMemo(
    () =>
      matches.filter((m) => m.status === 'live' || m.status === 'upcoming'),
    [matches],
  );

  const [selectedMatchId, setSelectedMatchId] = useState<string>(() => {
    const live = matches.find((m) => m.status === 'live');
    return live?.id ?? selectableMatches[0]?.id ?? matches[0]?.id ?? '';
  });

  useEffect(() => {
    if (
      !matches.some((m) => m.id === selectedMatchId) &&
      selectableMatches[0]
    ) {
      setSelectedMatchId(selectableMatches[0].id);
    }
  }, [matches, selectedMatchId, selectableMatches]);

  const selectedMatch = matches.find((m) => m.id === selectedMatchId) ?? null;
  const currentInnings = selectedMatch
    ? selectedMatch.innings[selectedMatch.currentInningsIndex] ?? null
    : null;

  const [noBallOpen, setNoBallOpen] = useState(false);
  const [wideSheetOpen, setWideSheetOpen] = useState(false);
  const [wideAdditionalRuns, setWideAdditionalRuns] = useState<number>(0);
  const [extrasSheetOpen, setExtrasSheetOpen] = useState(false);
  const [extrasTab, setExtrasTab] = useState<ExtrasTab>('bye');
  const [extrasCompletedRuns, setExtrasCompletedRuns] = useState<number>(1);
  const [extrasOverthrowRuns, setExtrasOverthrowRuns] = useState<number>(0);
  const [extrasOriginType, setExtrasOriginType] =
    useState<DeliveryType>('normal');
  const [extrasCrossedAtThrow, setExtrasCrossedAtThrow] = useState(false);
  const [wicketSheetOpen, setWicketSheetOpen] = useState(false);
  const [bowlerSheetOpen, setBowlerSheetOpen] = useState(false);
  const [previousOverBowlerId, setPreviousOverBowlerId] = useState<
    string | undefined
  >(undefined);
  const [confirmAction, setConfirmAction] = useState<
    'endInnings' | 'endMatch' | 'revertToUpcoming' | null
  >(null);

  // Add Player Bottom Sheet state
  const [addPlayerSheetOpen, setAddPlayerSheetOpen] = useState(false);
  const [addPlayerTeamId, setAddPlayerTeamId] = useState<string>('');
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerRole, setNewPlayerRole] = useState<PlayerRole>('BAT');
  const [addPlayerError, setAddPlayerError] = useState('');
  const [addingPlayer, setAddingPlayer] = useState(false);

  const [wicketType, setWicketType] = useState<WicketType>('caught');
  const [dismissedBatterId, setDismissedBatterId] = useState<string>('');
  const [fielderId, setFielderId] = useState<string>('');
  const [nextBatterId, setNextBatterId] = useState<string>('');
  const [wicketError, setWicketError] = useState<string>('');

  // Dedicated Run Out Bottom Sheet state
  const [runOutSheetOpen, setRunOutSheetOpen] = useState(false);
  const [runOutDeliveryType, setRunOutDeliveryType] =
    useState<DeliveryType>('normal');
  const [runOutCompletedRuns, setRunOutCompletedRuns] = useState<number>(0);
  const [runOutCompletedMore, setRunOutCompletedMore] = useState(false);
  const [runOutOverthrowRuns, setRunOutOverthrowRuns] = useState<number>(0);
  const [runOutOverthrowMore, setRunOutOverthrowMore] = useState(false);
  const [runOutCrossedAtWicket, setRunOutCrossedAtWicket] = useState(false);
  const [runOutError, setRunOutError] = useState<string>('');
  const [copiedOverlayKind, setCopiedOverlayKind] = useState<
    'match' | 'auto' | null
  >(null);
  const [overlayDark, setOverlayDark] = useState(false);
  const [overlayCompact, setOverlayCompact] = useState(false);
  const [overlayHideSponsor, setOverlayHideSponsor] = useState(false);
  const [overlayToolsOpen, setOverlayToolsOpen] = useState(false);

  const siteOrigin = (
    import.meta.env.VITE_PUBLIC_SITE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '')
  ).replace(/\/+$/, '');

  const overlayOpts = {
    dark: overlayDark,
    compact: overlayCompact,
    hideSponsor: overlayHideSponsor,
  };
  const matchOverlayUrl = selectedMatch
    ? buildOverlayUrl(siteOrigin, selectedMatch.id, overlayOpts)
    : '';
  const autoOverlayUrl = buildOverlayUrl(siteOrigin, undefined, overlayOpts);
  const previewOverlayUrl = useMemo(
    () =>
      buildOverlayUrl(siteOrigin, selectedMatch?.id, {
        ...overlayOpts,
        bg: 'field',
      }),
    [siteOrigin, selectedMatch?.id, overlayDark, overlayCompact, overlayHideSponsor],
  );

  const copyOverlayUrl = async (url: string, kind: 'match' | 'auto') => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedOverlayKind(kind);
      showToast('Overlay link copied!', 'success');
      setTimeout(() => {
        setCopiedOverlayKind((curr) => (curr === kind ? null : curr));
      }, 2000);
    } catch {
      showToast('Copy failed — copy the URL manually.', 'error');
    }
  };

  const remainingBatters = useMemo(() => {
    if (!currentInnings) return [];
    return currentInnings.battingOrder.filter(
      (p) => !currentInnings.batters.some((b) => b.playerId === p.playerId),
    );
  }, [currentInnings]);

  const handleScoreBall = (ballInput: BallInput) => {
    if (!selectedMatch || !currentInnings || currentInnings.isComplete) return;
    triggerTapFeedback();

    const alloc = resolveDeliveryAllocation(ballInput);
    const nextLegalBalls = alloc.legalBall
      ? currentInnings.balls + 1
      : currentInnings.balls;
    const willPassTarget =
      currentInnings.target !== undefined &&
      currentInnings.runs + alloc.totalRuns >= currentInnings.target;
    const willReachEnd =
      nextLegalBalls >= currentInnings.maxOvers * 6 ||
      (ballInput.isWicket && currentInnings.wickets + 1 >= 10) ||
      willPassTarget;
    const bowlerBeforeBall = currentInnings.currentBowlerId;

    setActionError(null);
    void recordBall(selectedMatch.id, ballInput)
      .then(() => {
        if (ballInput.isWicket) {
          showToast(
            ballInput.wicketType === 'runout'
              ? 'Run Out recorded!'
              : 'Wicket recorded!',
            'info',
          );
        }
      })
      .catch((err: unknown) => {
        const msg =
          err instanceof Error ? err.message : 'Failed to record ball.';
        setActionError(msg);
        showToast(msg, 'error');
      });
    setNoBallOpen(false);

    if (alloc.legalBall && nextLegalBalls % 6 === 0 && !willReachEnd) {
      setPreviousOverBowlerId(bowlerBeforeBall);
      setBowlerSheetOpen(true);
    }
  };

  const openExtrasSheet = (initialTab: ExtrasTab = 'bye') => {
    if (!currentInnings || currentInnings.isComplete) return;
    triggerTapFeedback();
    setNoBallOpen(false);
    setExtrasTab(initialTab);
    setExtrasOriginType('normal');
    setExtrasCompletedRuns(
      initialTab === 'bye' || initialTab === 'legbye' ? 1 : 0,
    );
    setExtrasOverthrowRuns(initialTab === 'overthrow' ? 1 : 0);
    setExtrasCrossedAtThrow(false);
    setExtrasSheetOpen(true);
  };

  const switchExtrasTab = (nextTab: ExtrasTab) => {
    triggerTapFeedback();
    setExtrasTab(nextTab);
    setExtrasCrossedAtThrow(false);
    if (nextTab === 'bye' || nextTab === 'legbye') {
      setExtrasCompletedRuns(1);
      setExtrasOverthrowRuns(0);
    } else if (nextTab === 'overthrow') {
      setExtrasOriginType('normal');
      setExtrasCompletedRuns(1);
      setExtrasOverthrowRuns(2);
    } else {
      setExtrasCompletedRuns(0);
      setExtrasOverthrowRuns(0);
    }
  };

  const extrasBallInput = useMemo<BallInput>(() => {
    if (extrasTab === 'wide') {
      return {
        deliveryType: 'wide',
        extraType: 'wide',
        additionalRuns: extrasCompletedRuns,
        overthrowRuns: extrasOverthrowRuns,
      };
    }
    if (extrasTab === 'noball') {
      return {
        deliveryType: 'noball',
        extraType: 'noball',
        batterRuns: extrasCompletedRuns,
        overthrowRuns: extrasOverthrowRuns,
      };
    }
    if (extrasTab === 'bye') {
      return {
        deliveryType: 'bye',
        extraType: 'bye',
        completedRuns: extrasCompletedRuns,
        overthrowRuns: extrasOverthrowRuns,
      };
    }
    if (extrasTab === 'legbye') {
      return {
        deliveryType: 'legbye',
        extraType: 'legbye',
        completedRuns: extrasCompletedRuns,
        overthrowRuns: extrasOverthrowRuns,
      };
    }
    // Overthrow tab
    if (extrasOriginType === 'wide') {
      return {
        deliveryType: 'wide',
        extraType: 'wide',
        additionalRuns: extrasCompletedRuns,
        overthrowRuns: extrasOverthrowRuns,
        ...(extrasCrossedAtThrow ? { crossedAtThrow: true } : {}),
      };
    }
    if (extrasOriginType === 'noball') {
      return {
        deliveryType: 'noball',
        extraType: 'noball',
        batterRuns: extrasCompletedRuns,
        overthrowRuns: extrasOverthrowRuns,
        ...(extrasCrossedAtThrow ? { crossedAtThrow: true } : {}),
      };
    }
    if (extrasOriginType === 'bye') {
      return {
        deliveryType: 'bye',
        extraType: 'bye',
        completedRuns: extrasCompletedRuns,
        overthrowRuns: extrasOverthrowRuns,
        ...(extrasCrossedAtThrow ? { crossedAtThrow: true } : {}),
      };
    }
    if (extrasOriginType === 'legbye') {
      return {
        deliveryType: 'legbye',
        extraType: 'legbye',
        completedRuns: extrasCompletedRuns,
        overthrowRuns: extrasOverthrowRuns,
        ...(extrasCrossedAtThrow ? { crossedAtThrow: true } : {}),
      };
    }
    return {
      deliveryType: 'normal',
      batterRuns: extrasCompletedRuns,
      overthrowRuns: extrasOverthrowRuns,
      ...(extrasCrossedAtThrow ? { crossedAtThrow: true } : {}),
    };
  }, [
    extrasTab,
    extrasOriginType,
    extrasCompletedRuns,
    extrasOverthrowRuns,
    extrasCrossedAtThrow,
  ]);

  const extrasPreview = useMemo(
    () => resolveDeliveryAllocation(extrasBallInput),
    [extrasBallInput],
  );

  const handleConfirmExtras = () => {
    setExtrasSheetOpen(false);
    handleScoreBall(extrasBallInput);
  };

  const openWideSheet = () => {
    if (!currentInnings || currentInnings.isComplete) return;
    triggerTapFeedback();
    setNoBallOpen(false);
    setWideAdditionalRuns(0);
    setWideSheetOpen(true);
  };

  const handleConfirmWide = () => {
    setWideSheetOpen(false);
    handleScoreBall({
      extraType: 'wide',
      additionalRuns: wideAdditionalRuns,
    });
  };

  const openAddPlayerSheet = (preferredTeamId?: string) => {
    triggerTapFeedback();
    const defaultId =
      preferredTeamId ||
      currentInnings?.battingTeamId ||
      selectedMatch?.teamAId ||
      teams[0]?.id ||
      '';
    setAddPlayerTeamId(defaultId);
    setNewPlayerName('');
    setNewPlayerRole(
      defaultId && defaultId === currentInnings?.bowlingTeamId ? 'BOWL' : 'BAT',
    );
    setAddPlayerError('');
    setAddPlayerSheetOpen(true);
  };

  const handleAddPlayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlayerName.trim();
    if (!addPlayerTeamId) {
      setAddPlayerError('Select a team.');
      return;
    }
    if (!trimmed) {
      setAddPlayerError('Player name is required.');
      return;
    }
    const targetTeam = teams.find((t) => t.id === addPlayerTeamId);
    if (
      targetTeam?.players.some(
        (p) => p.name.trim().toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      setAddPlayerError(`"${trimmed}" is already in ${targetTeam.name}.`);
      return;
    }

    setAddPlayerError('');
    setAddingPlayer(true);
    try {
      const created = await addPlayer(addPlayerTeamId, {
        name: trimmed,
        role: newPlayerRole,
      });
      if (
        created &&
        (wicketSheetOpen || runOutSheetOpen) &&
        addPlayerTeamId === currentInnings?.battingTeamId
      ) {
        setNextBatterId(created.id);
      } else if (
        created &&
        (wicketSheetOpen || runOutSheetOpen) &&
        addPlayerTeamId === currentInnings?.bowlingTeamId
      ) {
        setFielderId(created.id);
      }
      setAddPlayerSheetOpen(false);
      showToast(
        `Added ${trimmed}${targetTeam ? ` to ${targetTeam.shortName}` : ''}`,
        'success',
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to add player.';
      setAddPlayerError(msg);
      showToast(msg, 'error');
    } finally {
      setAddingPlayer(false);
    }
  };

  const openRunOutSheet = () => {
    if (!currentInnings) return;
    triggerTapFeedback();
    setWicketSheetOpen(false);
    setRunOutDeliveryType('normal');
    setRunOutCompletedRuns(0);
    setRunOutCompletedMore(false);
    setRunOutOverthrowRuns(0);
    setRunOutOverthrowMore(false);
    setRunOutCrossedAtWicket(false);
    setDismissedBatterId(currentInnings.strikerId);
    setFielderId('');
    setNextBatterId(remainingBatters[0]?.playerId ?? '');
    setRunOutError('');
    setRunOutSheetOpen(true);
  };

  const bowlingTeamPlayers = useMemo(() => {
    if (!currentInnings) return [];
    return (
      teams.find((t) => t.id === currentInnings.bowlingTeamId)?.players ?? []
    );
  }, [currentInnings, teams]);

  const selectedFielderName = useMemo(() => {
    if (!fielderId) return undefined;
    return (
      bowlingTeamPlayers.find((p) => p.id === fielderId)?.name ??
      currentInnings?.bowlingOrder.find((p) => p.playerId === fielderId)?.name
    );
  }, [fielderId, bowlingTeamPlayers, currentInnings]);

  const runOutBallInput = useMemo<BallInput>(() => {
    const base: BallInput = {
      deliveryType: runOutDeliveryType,
      isWicket: true,
      wicketType: 'runout',
      dismissedBatterId: dismissedBatterId || currentInnings?.strikerId,
      ...(fielderId ? { fielderId } : {}),
      ...(selectedFielderName ? { fielderName: selectedFielderName } : {}),
      ...(runOutCrossedAtWicket ? { crossedAtWicket: true } : {}),
      ...(nextBatterId ? { nextBatterId } : {}),
    };

    if (runOutDeliveryType === 'wide') {
      return {
        ...base,
        extraType: 'wide',
        additionalRuns: runOutCompletedRuns,
        overthrowRuns: runOutOverthrowRuns,
      };
    }
    if (runOutDeliveryType === 'noball') {
      return {
        ...base,
        extraType: 'noball',
        batterRuns: runOutCompletedRuns,
        overthrowRuns: runOutOverthrowRuns,
      };
    }
    if (runOutDeliveryType === 'bye') {
      return {
        ...base,
        extraType: 'bye',
        completedRuns: runOutCompletedRuns,
        overthrowRuns: runOutOverthrowRuns,
      };
    }
    if (runOutDeliveryType === 'legbye') {
      return {
        ...base,
        extraType: 'legbye',
        completedRuns: runOutCompletedRuns,
        overthrowRuns: runOutOverthrowRuns,
      };
    }
    return {
      ...base,
      completedRuns: runOutCompletedRuns,
      overthrowRuns: runOutOverthrowRuns,
    };
  }, [
    runOutDeliveryType,
    runOutCompletedRuns,
    runOutOverthrowRuns,
    runOutCrossedAtWicket,
    dismissedBatterId,
    fielderId,
    selectedFielderName,
    nextBatterId,
    currentInnings?.strikerId,
  ]);

  const runOutPreview = useMemo(() => {
    const alloc = resolveDeliveryAllocation(runOutBallInput);
    if (!currentInnings) {
      return { alloc, nextStrikerName: '—', nextNonStrikerName: '—' };
    }
    const origStrikerId = currentInnings.strikerId;
    const origNonStrikerId = currentInnings.nonStrikerId;
    const dismissedId = dismissedBatterId || origStrikerId;
    const physBase =
      alloc.deliveryType === 'wide'
        ? alloc.completedRuns + alloc.overthrowRuns
        : alloc.rotatableRuns;
    const totalCrosses = physBase + (runOutCrossedAtWicket ? 1 : 0);
    let endS = origStrikerId;
    let endNS = origNonStrikerId;
    if (totalCrosses % 2 === 1) {
      [endS, endNS] = [endNS, endS];
    }
    const incomingId =
      currentInnings.wickets + 1 < 10 ? nextBatterId : undefined;
    if (incomingId) {
      if (endS === dismissedId) endS = incomingId;
      else if (endNS === dismissedId) endNS = incomingId;
    }
    const nextLegalBalls = alloc.legalBall
      ? currentInnings.balls + 1
      : currentInnings.balls;
    if (alloc.legalBall && nextLegalBalls % 6 === 0) {
      [endS, endNS] = [endNS, endS];
    }
    const lookupName = (id: string) =>
      currentInnings.batters.find((b) => b.playerId === id)?.name ??
      remainingBatters.find((p) => p.playerId === id)?.name ??
      '—';
    return {
      alloc,
      nextStrikerName: lookupName(endS),
      nextNonStrikerName: lookupName(endNS),
    };
  }, [
    runOutBallInput,
    currentInnings,
    dismissedBatterId,
    nextBatterId,
    runOutCrossedAtWicket,
    remainingBatters,
  ]);

  const handleConfirmRunOut = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentInnings) return;

    const needsNextBatter =
      currentInnings.wickets + 1 < 10 && remainingBatters.length > 0;
    if (needsNextBatter && !nextBatterId) {
      setRunOutError('Choose the incoming batter.');
      return;
    }

    setRunOutSheetOpen(false);
    handleScoreBall(runOutBallInput);
  };

  const openWicketSheet = () => {
    if (!currentInnings) return;
    triggerTapFeedback();
    setWicketType('caught');
    setDismissedBatterId(currentInnings.strikerId);
    setFielderId('');
    setNextBatterId(remainingBatters[0]?.playerId ?? '');
    setWicketError('');
    setNoBallOpen(false);
    setWicketSheetOpen(true);
  };

  const handleConfirmWicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentInnings) return;

    if (wicketType === 'runout') {
      openRunOutSheet();
      return;
    }

    const needsNextBatter =
      currentInnings.wickets + 1 < 10 && remainingBatters.length > 0;
    if (needsNextBatter && !nextBatterId) {
      setWicketError('Choose the incoming batter.');
      return;
    }

    const targetDismissed = currentInnings.strikerId;
    const includeFielder =
      (wicketType === 'caught' || wicketType === 'stumped') &&
      Boolean(fielderId);

    setWicketSheetOpen(false);
    handleScoreBall({
      isWicket: true,
      wicketType,
      dismissedBatterId: targetDismissed,
      ...(includeFielder ? { fielderId } : {}),
      ...(includeFielder && selectedFielderName
        ? { fielderName: selectedFielderName }
        : {}),
      nextBatterId: needsNextBatter ? nextBatterId : undefined,
    });
  };

  const handlePickBowler = (bowlerId: string) => {
    if (!selectedMatch) return;
    triggerTapFeedback();
    setActionError(null);
    void changeBowler(selectedMatch.id, bowlerId)
      .then(() => {
        showToast('Bowler updated', 'success');
      })
      .catch((err: unknown) => {
        const msg =
          err instanceof Error ? err.message : 'Failed to change bowler.';
        setActionError(msg);
        showToast(msg, 'error');
      });
    setBowlerSheetOpen(false);
  };

  const handleUndo = () => {
    if (!selectedMatch) return;
    triggerTapFeedback();
    setNoBallOpen(false);
    setActionError(null);
    void undoLastBall(selectedMatch.id)
      .then((undone) => {
        if (undone) showToast('Last ball undone', 'info');
      })
      .catch((err: unknown) => {
        const msg =
          err instanceof Error ? err.message : 'Failed to undo last ball.';
        setActionError(msg);
        showToast(msg, 'error');
      });
  };

  const handleConfirmEndAction = () => {
    if (!selectedMatch || !confirmAction) return;
    triggerTapFeedback();
    setActionError(null);
    const label =
      confirmAction === 'endInnings'
        ? 'Innings ended'
        : confirmAction === 'endMatch'
          ? 'Match completed'
          : 'Match stopped and moved back to Upcoming';
    const task =
      confirmAction === 'endInnings'
        ? endInnings(selectedMatch.id)
        : confirmAction === 'endMatch'
          ? endMatch(selectedMatch.id)
          : revertMatchToUpcoming(selectedMatch.id);
    void task
      .then(() => {
        showToast(label, 'success');
      })
      .catch((err: unknown) => {
        const msg =
          err instanceof Error ? err.message : 'Failed to update match state.';
        setActionError(msg);
        showToast(msg, 'error');
      });
    setConfirmAction(null);
  };

  const striker = currentInnings?.batters.find(
    (b) => b.playerId === currentInnings.strikerId,
  );
  const nonStriker = currentInnings?.batters.find(
    (b) => b.playerId === currentInnings.nonStrikerId,
  );
  const currentBowler = currentInnings?.bowlers.find(
    (b) => b.playerId === currentInnings.currentBowlerId,
  );

  const eligibleBowlers = useMemo(() => {
    if (!currentInnings) return [];
    const seen = new Set<string>();
    const fullBowlingOrder: { playerId: string; name: string }[] = [];
    for (const p of currentInnings.bowlingOrder) {
      if (!seen.has(p.playerId)) {
        seen.add(p.playerId);
        fullBowlingOrder.push(p);
      }
    }
    for (const p of bowlingTeamPlayers) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        fullBowlingOrder.push({ playerId: p.id, name: p.name });
      }
    }
    const roleMap = new Map(bowlingTeamPlayers.map((p) => [p.id, p.role]));
    return getEligibleBowlers(
      { ...currentInnings, bowlingOrder: fullBowlingOrder },
      previousOverBowlerId,
    ).map((entry) => ({
      ...entry,
      role: roleMap.get(entry.playerId),
    }));
  }, [currentInnings, bowlingTeamPlayers, previousOverBowlerId]);

  const undoAvailable = selectedMatch
    ? canUndoLastBall(selectedMatch.id)
    : false;

  const teamA = selectedMatch
    ? teams.find((t) => t.id === selectedMatch.teamAId)
    : undefined;
  const teamB = selectedMatch
    ? teams.find((t) => t.id === selectedMatch.teamBId)
    : undefined;

  const currentOverBalls = useMemo(() => {
    if (!currentInnings || currentInnings.recentBalls.length === 0) return [];
    const latestOver =
      currentInnings.recentBalls[currentInnings.recentBalls.length - 1].over;
    return currentInnings.recentBalls.filter((b) => b.over === latestOver);
  }, [currentInnings]);

  if (matchesLoading || teamsLoading) {
    return <LoadingSkeleton lines={3} />;
  }

  const loadError = matchesError ?? teamsError;
  if (loadError) {
    return <ErrorState message={loadError} />;
  }

  return (
    <div className="mx-auto max-w-xl space-y-2">
      {/* Always-Visible Online/Offline + Unsynced Count & Match Switcher Bar */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#132A55]/95 p-1 shadow-md">
        <div
          role="status"
          aria-live="polite"
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B1B3A] px-2.5 py-2"
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isOffline ? 'bg-ball-red animate-pulse' : 'bg-pitch-green'
            }`}
            aria-hidden="true"
          />
          <span
            className={`font-display text-xs font-extrabold uppercase tracking-wider ${
              isOffline ? 'text-ball-red' : 'text-pitch-green'
            }`}
          >
            {isOffline ? 'Offline' : 'Online'}
          </span>
          <span className="text-white/25" aria-hidden="true">
            •
          </span>
          <span
            className={`font-scoreboard text-xs font-bold tabular-nums ${
              pendingBallsCount > 0
                ? 'text-boundary-gold'
                : 'text-flood-white/75'
            }`}
          >
            {pendingBallsCount} unsynced
          </span>
        </div>

        <select
          id="scorer-match-picker"
          aria-label="Select match"
          value={selectedMatchId}
          onChange={(e) => {
            setSelectedMatchId(e.target.value);
            setNoBallOpen(false);
          }}
          className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0B1B3A] px-2.5 text-xs font-semibold text-flood-white sm:text-sm"
        >
          {selectableMatches.map((m) => {
            const sName =
              seasons.length > 1
                ? seasons.find((s) => s.id === resolveMatchSeasonId(m, seasons))
                    ?.name
                : undefined;
            return (
              <option key={m.id} value={m.id}>
                [{m.status.toUpperCase()}]{sName ? ` ${sName} •` : ''} M
                {m.matchNumber}: {m.teamAShort} vs {m.teamBShort}
              </option>
            );
          })}
          {selectedMatch && selectedMatch.status === 'completed' && (
            <option value={selectedMatch.id}>
              [COMPLETED] M{selectedMatch.matchNumber}:{' '}
              {selectedMatch.teamAShort} vs {selectedMatch.teamBShort}
            </option>
          )}
        </select>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-ball-red/50 bg-ball-red/15 px-3 py-2 text-xs font-semibold text-flood-white"
        >
          {actionError}
        </div>
      )}

      {!selectedMatch && (
        <EmptyState
          title="No Live or Upcoming Matches"
          description="Add a fixture in the Admin console to start scoring."
        />
      )}

      {selectedMatch && selectedMatch.status === 'completed' && (
        <div className="stadium-hero-bg rounded-2xl border border-boundary-gold/35 p-5 text-flood-white shadow-md">
          <StatusBadge
            status="completed"
            className="bg-boundary-gold text-[#0B1B3A]"
          />
          <h2 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-wide text-boundary-gold">
            {selectedMatch.result ?? 'Match Completed'}
          </h2>
          {undoAvailable && (
            <button
              type="button"
              onClick={handleUndo}
              className="mt-4 min-h-[48px] rounded-xl border border-white/25 bg-[#132A55] px-4 font-display text-base font-bold uppercase tracking-wider text-flood-white"
            >
              Undo Last Ball
            </button>
          )}
        </div>
      )}

      {selectedMatch &&
        selectedMatch.status === 'upcoming' &&
        teamA &&
        teamB && (
          <StartMatchForm match={selectedMatch} teamA={teamA} teamB={teamB} />
        )}

      {selectedMatch &&
        selectedMatch.status === 'live' &&
        currentInnings &&
        currentInnings.inningsNumber === 1 &&
        currentInnings.isComplete && (
          <div className="space-y-3">
            <StartSecondInningsForm
              match={selectedMatch}
              firstInnings={currentInnings}
              teams={teams}
            />
            <button
              type="button"
              onClick={() => setConfirmAction('revertToUpcoming')}
              className="min-h-[48px] w-full rounded-xl border border-boundary-gold/40 bg-[#132A55] px-3 font-display text-sm font-bold uppercase tracking-wider text-boundary-gold transition-colors hover:bg-boundary-gold/15"
            >
              Started by mistake? Stop Live → Back to Upcoming
            </button>
          </div>
        )}

      {selectedMatch &&
        selectedMatch.status === 'live' &&
        currentInnings &&
        !currentInnings.isComplete && (
          <>
            {/* Compact Floodlit Score, Batters & Bowler Card */}
            <section
              aria-label="Live score and crease status"
              className="rounded-2xl border border-white/15 bg-[#132A55]/95 p-2.5 text-flood-white shadow-xl"
            >
              {/* Row 1: Team, Score, Overs & Target */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <TeamBadge
                    shortName={currentInnings.battingTeamShort}
                    size="sm"
                    tone="gold"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-boundary-gold">
                      <span className="h-1.5 w-1.5 rounded-full bg-ball-red animate-pulse" />
                      <span>
                        {currentInnings.inningsNumber === 2
                          ? `2nd Inn • Tgt ${currentInnings.target}`
                          : '1st Inn Live'}
                      </span>
                    </div>
                    <h2 className="truncate font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-flood-white">
                      {currentInnings.battingTeamName}
                    </h2>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="font-scoreboard text-3xl font-extrabold leading-none tabular-nums text-flood-white">
                    {currentInnings.runs}
                    <span className="text-boundary-gold">
                      /{currentInnings.wickets}
                    </span>
                  </p>
                  <p className="mt-0.5 font-scoreboard text-xs font-bold tabular-nums text-boundary-gold">
                    {formatOvers(currentInnings.balls)} /{' '}
                    {currentInnings.maxOvers} ov
                    {currentInnings.inningsNumber === 2 &&
                      currentInnings.target !== undefined && (
                        <span className="ml-1.5 text-pitch-green">
                          • Need{' '}
                          {Math.max(
                            0,
                            currentInnings.target - currentInnings.runs,
                          )}
                          (
                          {Math.max(
                            0,
                            currentInnings.maxOvers * 6 - currentInnings.balls,
                          )}
                          b)
                        </span>
                      )}
                  </p>
                </div>
              </div>

              {/* Row 2: Striker & Non-Striker (2-up compact) */}
              <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-white/10 pt-2 text-xs">
                <div className="flex items-center justify-between gap-1.5 rounded-xl border border-pitch-green/55 bg-[#0B1B3A]/85 px-2.5 py-1.5">
                  <span className="truncate font-bold text-pitch-green">
                    * {striker?.name ?? 'Striker'}
                  </span>
                  <span className="shrink-0 font-scoreboard text-base font-extrabold tabular-nums text-boundary-gold">
                    {striker?.runs ?? 0}
                    <span className="ml-0.5 text-[11px] font-normal text-flood-white/75">
                      ({striker?.balls ?? 0})
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1.5 rounded-xl border border-white/15 bg-[#0B1B3A]/65 px-2.5 py-1.5">
                  <span className="truncate font-semibold text-flood-white/85">
                    {nonStriker?.name ?? 'Non-Striker'}
                  </span>
                  <span className="shrink-0 font-scoreboard text-base font-bold tabular-nums text-flood-white">
                    {nonStriker?.runs ?? 0}
                    <span className="ml-0.5 text-[11px] font-normal text-flood-white/65">
                      ({nonStriker?.balls ?? 0})
                    </span>
                  </span>
                </div>
              </div>

              {/* Row 3: Bowler + Change Button (>= 48px target) */}
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B1B3A]/85 px-2.5 py-1 text-xs">
                <div className="min-w-0 truncate">
                  <span className="font-bold uppercase tracking-wider text-ball-red">
                    Bowl:{' '}
                  </span>
                  <span className="font-bold text-flood-white">
                    {currentBowler?.name ?? '—'}
                  </span>
                  {currentBowler && (
                    <span className="ml-1.5 font-scoreboard text-sm font-bold tabular-nums text-boundary-gold">
                      {currentBowler.wickets}-{currentBowler.runsConceded} (
                      {formatOvers(currentBowler.balls)})
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPreviousOverBowlerId(undefined);
                    setBowlerSheetOpen(true);
                  }}
                  className="inline-flex min-h-[48px] shrink-0 items-center rounded-lg border border-boundary-gold/45 bg-[#132A55] px-3 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold transition-colors active:bg-boundary-gold active:text-[#0B1B3A]"
                >
                  Change Bowler
                </button>
              </div>
            </section>

            {/* Instant Flat Scoring Keypad (NO 3D, all buttons >= 48px, Undo & Wicket separated) */}
            <section
              aria-label="Scoring keypad"
              className="space-y-2 rounded-2xl border border-white/15 bg-[#132A55]/95 p-2.5 shadow-lg"
            >
              {/* Run Buttons (0, 1, 2, 3, 4, 6) */}
              <div className="grid grid-cols-3 gap-2">
                {RUN_BUTTONS.map((runs) => (
                  <button
                    key={runs}
                    type="button"
                    onClick={() => handleScoreBall({ runsOffBat: runs })}
                    className={`min-h-[50px] rounded-xl font-scoreboard text-3xl font-extrabold tabular-nums transition-opacity active:opacity-80 ${
                      runs === 4
                        ? 'bg-boundary-gold text-[#0B1B3A] shadow-sm'
                        : runs === 6
                          ? 'bg-ball-red text-flood-white shadow-sm'
                          : 'border border-white/15 bg-[#0B1B3A] text-flood-white hover:border-boundary-gold/45'
                    }`}
                  >
                    {runs}
                  </button>
                ))}
              </div>

              {/* Clearly Separated Wicket & Undo Row (never adjacent to run buttons without divider) */}
              <div className="grid grid-cols-2 gap-2 border-t border-white/15 pt-2">
                <button
                  type="button"
                  onClick={openWicketSheet}
                  className="min-h-[48px] rounded-xl bg-ball-red font-display text-lg font-extrabold uppercase tracking-wider text-flood-white shadow-sm transition-opacity active:opacity-85"
                >
                  Wicket
                </button>

                <button
                  type="button"
                  disabled={!undoAvailable}
                  onClick={handleUndo}
                  className="min-h-[48px] rounded-xl border-2 border-boundary-gold/55 bg-[#0B1B3A] font-display text-lg font-extrabold uppercase tracking-wider text-boundary-gold transition-opacity active:opacity-85 disabled:border-white/15 disabled:text-flood-white/35"
                >
                  Undo
                </button>
              </div>

              {/* Extras Quick Triggers */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={openWideSheet}
                  className="min-h-[48px] rounded-xl border-2 border-dashed border-boundary-gold/45 bg-[#0B1B3A]/85 font-display text-base font-bold uppercase tracking-wider text-boundary-gold transition-colors active:bg-boundary-gold active:text-[#0B1B3A]"
                >
                  Wide
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerTapFeedback();
                    setNoBallOpen(true);
                  }}
                  className="min-h-[48px] rounded-xl border-2 border-dashed border-boundary-gold/45 bg-[#0B1B3A]/85 font-display text-base font-bold uppercase tracking-wider text-boundary-gold transition-colors active:bg-boundary-gold active:text-[#0B1B3A]"
                >
                  No Ball
                </button>

                <button
                  type="button"
                  onClick={() => openExtrasSheet('bye')}
                  className="min-h-[48px] rounded-xl border border-pitch-green/55 bg-pitch-green/15 font-display text-base font-extrabold uppercase tracking-wider text-pitch-green transition-colors active:bg-pitch-green active:text-[#0B1B3A]"
                >
                  Extras
                </button>
              </div>
            </section>

            {/* Current Over Chips & Last Ball Commentary (below main keypad) */}
            {(currentOverBalls.length > 0 ||
              currentInnings.recentBalls.length > 0) && (
              <section className="space-y-2 rounded-2xl border border-white/15 bg-[#132A55]/90 p-3">
                {currentOverBalls.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-boundary-gold">
                      This over:
                    </span>
                    {currentOverBalls.map((b) => (
                      <span
                        key={b.id}
                        className={`inline-flex h-7 min-w-[1.8rem] items-center justify-center rounded-full px-1.5 font-scoreboard text-xs font-bold ${
                          b.isWicket
                            ? 'bg-flood-white text-ball-red ring-1 ring-ball-red'
                            : b.runsOffBat === 6
                              ? 'bg-ball-red text-flood-white'
                              : b.runsOffBat === 4
                                ? 'bg-boundary-gold text-[#0B1B3A]'
                                : 'bg-[#0B1B3A] text-flood-white'
                        }`}
                      >
                        {b.chipLabel}
                      </span>
                    ))}
                  </div>
                )}

                {currentInnings.recentBalls.length > 0 && (
                  <p className="rounded-xl bg-[#0B1B3A]/75 px-3 py-2 text-xs font-medium text-flood-white/85">
                    {
                      currentInnings.recentBalls[
                        currentInnings.recentBalls.length - 1
                      ].commentary
                    }
                  </p>
                )}
              </section>
            )}

            {/* Match Control Actions (all >= 48px) */}
            <section className="space-y-2 rounded-2xl border border-white/15 bg-[#132A55]/90 p-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction('endInnings')}
                  className="min-h-[48px] rounded-xl border border-white/20 bg-[#0B1B3A] px-3 font-display text-sm font-bold uppercase tracking-wider text-flood-white transition-colors hover:border-boundary-gold"
                >
                  End Innings
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('endMatch')}
                  className="min-h-[48px] rounded-xl border border-ball-red/60 bg-ball-red/15 px-3 font-display text-sm font-bold uppercase tracking-wider text-flood-white transition-colors hover:bg-ball-red/30"
                >
                  End Match
                </button>
              </div>
              <button
                type="button"
                onClick={() => setConfirmAction('revertToUpcoming')}
                className="min-h-[48px] w-full rounded-xl border border-boundary-gold/35 bg-[#0B1B3A] px-3 font-display text-sm font-bold uppercase tracking-wider text-boundary-gold transition-colors hover:bg-boundary-gold/15"
              >
                Started by mistake? Stop Live → Back to Upcoming
              </button>
            </section>
          </>
        )}

      {/* Scorer Utilities Row (+ Add Player & OBS Stream Overlay) */}
      <div className="grid grid-cols-2 gap-2">
        {selectedMatch && (teamA || teamB) && (
          <button
            type="button"
            onClick={() => openAddPlayerSheet()}
            className="min-h-[48px] rounded-xl bg-boundary-gold px-3 font-display text-sm font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow-sm transition-opacity active:opacity-90"
          >
            + Add Player
          </button>
        )}
        <button
          type="button"
          onClick={() => setOverlayToolsOpen((v) => !v)}
          aria-expanded={overlayToolsOpen}
          className={`min-h-[48px] rounded-xl border px-3 font-display text-sm font-extrabold uppercase tracking-wider transition-colors ${
            selectedMatch && (teamA || teamB) ? '' : 'col-span-2'
          } ${
            overlayToolsOpen
              ? 'border-boundary-gold bg-boundary-gold/20 text-boundary-gold'
              : 'border-white/20 bg-[#132A55] text-flood-white hover:border-boundary-gold/50'
          }`}
        >
          OBS Overlay {overlayToolsOpen ? '▴' : '▾'}
        </button>
      </div>

      {/* Collapsible Stream Overlay Panel */}
      {overlayToolsOpen && (
        <div className="space-y-3 rounded-2xl border border-white/15 bg-[#132A55]/95 p-3.5 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-sm font-extrabold uppercase tracking-wider text-boundary-gold">
                Stream overlay
              </p>
              <span className="text-[11px] font-semibold text-flood-white/70">
                1920×1080 OBS Browser Source
              </span>
            </div>
            <a
              href={previewOverlayUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center rounded-xl border border-boundary-gold/45 bg-[#0B1B3A] px-3 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold"
            >
              Preview ↗
            </a>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOverlayDark((v) => !v)}
              className={`min-h-[48px] rounded-xl border px-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                overlayDark
                  ? 'border-boundary-gold bg-boundary-gold text-[#0B1B3A]'
                  : 'border-white/15 bg-[#0B1B3A] text-flood-white/80'
              }`}
            >
              Dark theme
            </button>
            <button
              type="button"
              onClick={() => setOverlayCompact((v) => !v)}
              className={`min-h-[48px] rounded-xl border px-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                overlayCompact
                  ? 'border-boundary-gold bg-boundary-gold text-[#0B1B3A]'
                  : 'border-white/15 bg-[#0B1B3A] text-flood-white/80'
              }`}
            >
              Compact
            </button>
            <button
              type="button"
              onClick={() => setOverlayHideSponsor((v) => !v)}
              className={`min-h-[48px] rounded-xl border px-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                overlayHideSponsor
                  ? 'border-boundary-gold bg-boundary-gold text-[#0B1B3A]'
                  : 'border-white/15 bg-[#0B1B3A] text-flood-white/80'
              }`}
            >
              Hide sponsor
            </button>
          </div>

          <div className="space-y-2">
            {selectedMatch && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-boundary-gold">
                    This match
                  </span>
                  <p className="truncate font-mono text-xs text-flood-white">
                    {matchOverlayUrl}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyOverlayUrl(matchOverlayUrl, 'match')}
                  className="min-h-[48px] shrink-0 rounded-xl bg-boundary-gold px-3 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A]"
                >
                  {copiedOverlayKind === 'match' ? 'Copied' : 'Copy link'}
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2">
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-boundary-gold">
                  Auto live
                </span>
                <p className="truncate font-mono text-xs text-flood-white">
                  {autoOverlayUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyOverlayUrl(autoOverlayUrl, 'auto')}
                className="min-h-[48px] shrink-0 rounded-xl border border-boundary-gold/45 bg-[#132A55] px-3 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold"
              >
                {copiedOverlayKind === 'auto' ? 'Copied' : 'Copy link'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* No-Ball Bottom Sheet */}
      <BottomSheet
        open={noBallOpen}
        title="No Ball Delivery"
        onClose={() => setNoBallOpen(false)}
      >
        <div className="space-y-4">
          <div>
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-boundary-gold">
              No Ball (+1 extra) • Select runs off bat
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {RUN_BUTTONS.map((runs) => (
                <button
                  key={`nb-${runs}`}
                  type="button"
                  onClick={() =>
                    handleScoreBall({
                      extraType: 'noball',
                      extraRuns: 1,
                      runsOffBat: runs,
                    })
                  }
                  className={`min-h-[54px] rounded-xl font-scoreboard text-2xl font-extrabold tabular-nums transition-opacity active:opacity-80 ${
                    runs === 4
                      ? 'bg-boundary-gold text-[#0B1B3A]'
                      : runs === 6
                        ? 'bg-ball-red text-flood-white'
                        : 'border border-white/20 bg-[#0B1B3A] text-flood-white hover:border-boundary-gold'
                  }`}
                >
                  {runs}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setNoBallOpen(false);
              openExtrasSheet('noball');
            }}
            className="min-h-[48px] w-full rounded-xl border border-pitch-green/50 bg-pitch-green/15 px-3 font-display text-sm font-extrabold uppercase tracking-wider text-pitch-green"
          >
            No Ball + Overthrows →
          </button>

          <button
            type="button"
            onClick={() => setNoBallOpen(false)}
            className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] font-display text-base font-bold uppercase tracking-wider text-flood-white"
          >
            Cancel
          </button>
        </div>
      </BottomSheet>

      {/* Wicket Bottom Sheet */}
      <BottomSheet
        open={wicketSheetOpen}
        title="Record Wicket"
        onClose={() => setWicketSheetOpen(false)}
      >
        <form onSubmit={handleConfirmWicket} className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-boundary-gold">
              How Out (No LBW)
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {WICKET_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    if (opt.value === 'runout') {
                      openRunOutSheet();
                      return;
                    }
                    setWicketType(opt.value);
                  }}
                  className={`min-h-[48px] rounded-xl px-2 font-display text-base font-bold uppercase tracking-wider transition-colors ${
                    wicketType === opt.value
                      ? 'bg-ball-red text-flood-white'
                      : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {wicketType === 'runout' && currentInnings && (
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-boundary-gold">
                Who Got Out?
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[striker, nonStriker]
                  .filter((b): b is NonNullable<typeof b> => Boolean(b))
                  .map((b) => (
                    <button
                      key={b.playerId}
                      type="button"
                      onClick={() => setDismissedBatterId(b.playerId)}
                      className={`min-h-[48px] rounded-xl px-3 text-sm font-bold transition-colors ${
                        dismissedBatterId === b.playerId
                          ? 'bg-boundary-gold text-[#0B1B3A]'
                          : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                      }`}
                    >
                      {b.name}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {(wicketType === 'caught' || wicketType === 'stumped') &&
            currentInnings && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-boundary-gold">
                    {wicketType === 'caught'
                      ? `Caught By (${currentInnings.bowlingTeamShort})`
                      : `Stumped By (${currentInnings.bowlingTeamShort})`}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      openAddPlayerSheet(currentInnings.bowlingTeamId)
                    }
                    className="min-h-[48px] px-2 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold hover:underline"
                  >
                    + Add Fielder
                  </button>
                </div>
                <select
                  value={fielderId}
                  onChange={(e) => setFielderId(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
                >
                  <option value="">
                    {wicketType === 'caught'
                      ? 'Skip / Sub fielder'
                      : 'Skip / Wicketkeeper'}
                  </option>
                  {bowlingTeamPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.id === currentInnings.currentBowlerId
                        ? ' (Bowler — c & b)'
                        : p.isWicketkeeper || p.role === 'WK'
                          ? ' (WK)'
                          : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

          {currentInnings && currentInnings.wickets + 1 < 10 && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-boundary-gold">
                  New Batter
                </label>
                <button
                  type="button"
                  onClick={() =>
                    openAddPlayerSheet(currentInnings.battingTeamId)
                  }
                  className="min-h-[48px] px-2 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold hover:underline"
                >
                  + Add Player
                </button>
              </div>
              {remainingBatters.length > 0 ? (
                <select
                  value={nextBatterId}
                  onChange={(e) => setNextBatterId(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
                >
                  {remainingBatters.map((p) => (
                    <option key={p.playerId} value={p.playerId}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="rounded-xl border border-dashed border-white/25 px-3 py-2.5 text-xs text-flood-white/75">
                  No remaining batters in squad. Tap + Add Player above.
                </p>
              )}
            </div>
          )}

          {wicketError && (
            <p className="text-xs font-semibold text-ball-red">{wicketError}</p>
          )}

          <button
            type="submit"
            className="min-h-[54px] w-full rounded-xl bg-ball-red font-display text-xl font-extrabold uppercase tracking-wider text-flood-white shadow-sm"
          >
            Confirm Wicket
          </button>
        </form>
      </BottomSheet>

      {/* Choose Next Bowler Bottom Sheet */}
      <BottomSheet
        open={bowlerSheetOpen}
        title="Choose Next Bowler"
        dismissible={previousOverBowlerId === undefined}
        onClose={() => setBowlerSheetOpen(false)}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-xs text-flood-white/75">
            Max 2 overs per bowler. Previous over&apos;s bowler cannot bowl
            consecutive overs.
          </p>
          {currentInnings && (
            <button
              type="button"
              onClick={() => openAddPlayerSheet(currentInnings.bowlingTeamId)}
              className="min-h-[48px] shrink-0 rounded-xl border border-boundary-gold/40 bg-[#0B1B3A] px-3 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold"
            >
              + Add Player
            </button>
          )}
        </div>
        <div className="space-y-2">
          {eligibleBowlers.map((b) => (
            <button
              key={b.playerId}
              type="button"
              disabled={!b.eligible}
              onClick={() => handlePickBowler(b.playerId)}
              className={`flex min-h-[52px] w-full items-center justify-between rounded-xl px-4 py-2.5 text-left transition-colors ${
                b.eligible
                  ? 'border border-white/20 bg-[#0B1B3A] hover:border-boundary-gold'
                  : 'cursor-not-allowed border border-white/10 bg-[#0B1B3A]/45 opacity-45'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-flood-white">{b.name}</p>
                  {b.role && (
                    <span className="rounded bg-boundary-gold/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-boundary-gold">
                      {b.role}
                    </span>
                  )}
                </div>
                {b.reason && (
                  <p className="text-[11px] font-semibold text-ball-red">
                    {b.reason}
                  </p>
                )}
              </div>
              <span className="font-scoreboard text-base font-bold text-boundary-gold">
                {formatOvers(b.balls)} / 2.0 ov
              </span>
            </button>
          ))}
        </div>
      </BottomSheet>

      {/* Wide Delivery Bottom Sheet */}
      <BottomSheet
        open={wideSheetOpen}
        title="Wide Delivery"
        onClose={() => setWideSheetOpen(false)}
      >
        <div className="space-y-4">
          <div>
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Additional runs completed
            </p>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {WIDE_ADDITIONAL_OPTIONS.map((runs) => {
                const selected = wideAdditionalRuns === runs;
                return (
                  <button
                    key={`wd-opt-${runs}`}
                    type="button"
                    onClick={() => {
                      triggerTapFeedback();
                      setWideAdditionalRuns(runs);
                    }}
                    className={`min-h-[54px] rounded-xl font-scoreboard text-2xl font-extrabold transition-colors ${
                      selected
                        ? 'bg-boundary-gold text-[#0B1B3A] ring-2 ring-boundary-gold'
                        : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                    }`}
                  >
                    {runs}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 rounded-2xl border border-white/15 bg-[#0B1B3A] p-3.5 text-sm">
            <div className="flex items-center justify-between text-flood-white/80">
              <span>Wide penalty</span>
              <span className="font-scoreboard text-base font-bold">1</span>
            </div>
            <div className="flex items-center justify-between text-flood-white/80">
              <span>Additional runs</span>
              <span className="font-scoreboard text-base font-bold">
                {wideAdditionalRuns}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-white/15 pt-2 font-bold text-boundary-gold">
              <span>Total extras</span>
              <span className="font-scoreboard text-xl font-extrabold">
                {1 + wideAdditionalRuns}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setWideSheetOpen(false)}
              className="min-h-[50px] rounded-xl border border-white/20 bg-[#0B1B3A] font-display text-base font-bold uppercase tracking-wider text-flood-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmWide}
              className="min-h-[50px] rounded-xl bg-boundary-gold font-display text-base font-extrabold uppercase tracking-wider text-[#0B1B3A]"
            >
              Confirm Wide
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Add Player Mid-Match Bottom Sheet */}
      <BottomSheet
        open={addPlayerSheetOpen}
        title="Add Player"
        onClose={() => setAddPlayerSheetOpen(false)}
      >
        <form onSubmit={handleAddPlayerSubmit} className="space-y-4">
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Team
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(currentInnings
                ? [
                    {
                      id: currentInnings.battingTeamId,
                      name: currentInnings.battingTeamName,
                      tag: 'Batting',
                    },
                    {
                      id: currentInnings.bowlingTeamId,
                      name: currentInnings.bowlingTeamName,
                      tag: 'Bowling',
                    },
                  ]
                : [teamA, teamB]
                    .filter((t): t is Team => Boolean(t))
                    .map((t) => ({ id: t.id, name: t.name, tag: t.shortName }))
              ).map((option) => {
                const active = addPlayerTeamId === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setAddPlayerTeamId(option.id);
                      setAddPlayerError('');
                    }}
                    className={`min-h-[52px] rounded-xl px-3 py-2 text-left transition-colors ${
                      active
                        ? 'bg-boundary-gold text-[#0B1B3A]'
                        : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                    }`}
                  >
                    <span className="block text-[10px] font-extrabold uppercase tracking-wider opacity-75">
                      {option.tag}
                    </span>
                    <span className="block truncate font-display text-base font-bold uppercase">
                      {option.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="add-player-name"
              className="mb-1 block text-xs font-bold uppercase tracking-wider text-boundary-gold"
            >
              Player Name
            </label>
            <input
              id="add-player-name"
              type="text"
              value={newPlayerName}
              onChange={(e) => {
                setNewPlayerName(e.target.value);
                setAddPlayerError('');
              }}
              placeholder="Enter player name"
              className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-medium text-flood-white placeholder:text-flood-white/40"
            />
          </div>

          <div>
            <label
              htmlFor="add-player-role"
              className="mb-1 block text-xs font-bold uppercase tracking-wider text-boundary-gold"
            >
              Player Role (Optional)
            </label>
            <select
              id="add-player-role"
              value={newPlayerRole}
              onChange={(e) => setNewPlayerRole(e.target.value as PlayerRole)}
              className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {addPlayerError && (
            <p className="rounded-lg bg-ball-red/15 px-3 py-2 text-xs font-semibold text-ball-red">
              {addPlayerError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setAddPlayerSheetOpen(false)}
              className="min-h-[50px] rounded-xl border border-white/20 bg-[#0B1B3A] font-display text-base font-bold uppercase tracking-wider text-flood-white"
            >
              Cancel
            </button>
            <button
              disabled={addingPlayer}
              type="submit"
              className="min-h-[50px] rounded-xl bg-boundary-gold font-display text-base font-extrabold uppercase tracking-wider text-[#0B1B3A] disabled:opacity-50"
            >
              {addingPlayer ? 'Adding...' : 'Add Player'}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Extras & Overthrows Bottom Sheet */}
      <BottomSheet
        open={extrasSheetOpen}
        title="Extras & Overthrows"
        onClose={() => setExtrasSheetOpen(false)}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            {EXTRAS_TABS.map((t) => {
              const active = extrasTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchExtrasTab(t.id)}
                  className={`min-h-[48px] rounded-xl px-2 font-display text-sm font-bold uppercase tracking-wider transition-colors ${
                    active
                      ? 'bg-boundary-gold text-[#0B1B3A]'
                      : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {extrasTab === 'overthrow' && (
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-boundary-gold">
                Original Delivery Type
              </p>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {(
                  ['normal', 'bye', 'legbye', 'noball', 'wide'] as DeliveryType[]
                ).map((orig) => {
                  const selected = extrasOriginType === orig;
                  return (
                    <button
                      key={`orig-${orig}`}
                      type="button"
                      onClick={() => {
                        triggerTapFeedback();
                        setExtrasOriginType(orig);
                        if (
                          (orig === 'bye' || orig === 'legbye') &&
                          extrasCompletedRuns === 0
                        ) {
                          setExtrasCompletedRuns(1);
                        }
                      }}
                      className={`min-h-[48px] rounded-xl px-2 font-display text-xs font-bold uppercase tracking-wider transition-colors ${
                        selected
                          ? 'bg-ball-red text-flood-white'
                          : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                      }`}
                    >
                      {DELIVERY_LABELS[orig]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-boundary-gold">
              {extrasTab === 'noball' ||
              (extrasTab === 'overthrow' && extrasOriginType === 'noball')
                ? 'Batter Runs Off Bat'
                : extrasTab === 'wide' ||
                    (extrasTab === 'overthrow' && extrasOriginType === 'wide')
                  ? 'Additional Completed Runs'
                  : 'Completed Runs'}
            </p>
            <div className="grid grid-cols-5 gap-2">
              {(extrasTab === 'bye' || extrasTab === 'legbye'
                ? BYE_RUN_OPTIONS
                : extrasTab === 'noball'
                  ? RUN_BUTTONS
                  : COMPLETED_RUN_OPTIONS
              ).map((r) => {
                const selected = extrasCompletedRuns === r;
                return (
                  <button
                    key={`comp-${r}`}
                    type="button"
                    onClick={() => {
                      triggerTapFeedback();
                      setExtrasCompletedRuns(r);
                    }}
                    className={`min-h-[48px] rounded-xl font-scoreboard text-xl font-extrabold transition-colors ${
                      selected
                        ? 'bg-boundary-gold text-[#0B1B3A]'
                        : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Overthrow Runs
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {OVERTHROW_RUN_OPTIONS.map((ot) => {
                const selected = extrasOverthrowRuns === ot;
                return (
                  <button
                    key={`ot-${ot}`}
                    type="button"
                    onClick={() => {
                      triggerTapFeedback();
                      setExtrasOverthrowRuns(ot);
                    }}
                    className={`min-h-[48px] rounded-xl font-scoreboard text-xl font-extrabold transition-colors ${
                      selected
                        ? 'bg-ball-red text-flood-white'
                        : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                    }`}
                  >
                    {ot}
                  </button>
                );
              })}
            </div>
          </div>

          {extrasOverthrowRuns > 0 && (
            <label className="flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2 text-xs font-semibold text-flood-white">
              <input
                type="checkbox"
                checked={extrasCrossedAtThrow}
                onChange={(e) => setExtrasCrossedAtThrow(e.target.checked)}
                className="h-4 w-4 accent-[#FFC233]"
              />
              <span>Batters crossed at instant of throw (+1 completed run)</span>
            </label>
          )}

          <div className="space-y-1.5 rounded-2xl border border-white/15 bg-[#0B1B3A] p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-flood-white/70">Delivery</span>
              <span className="font-display text-sm font-extrabold uppercase text-boundary-gold">
                {DELIVERY_LABELS[extrasPreview.deliveryType]}
                {extrasPreview.overthrowRuns > 0 ? ' + Overthrow' : ''}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-flood-white/70">Completed runs</span>
              <span className="font-scoreboard text-sm font-bold">
                {extrasPreview.completedRuns}
              </span>
            </div>
            {extrasPreview.overthrowRuns > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-flood-white/70">Overthrow runs</span>
                <span className="font-scoreboard text-sm font-bold">
                  {extrasPreview.overthrowRuns}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-flood-white/70">Team extras</span>
              <span className="font-scoreboard text-sm font-bold">
                {extrasPreview.extraRuns}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-flood-white/70">Batter runs</span>
              <span className="font-scoreboard text-sm font-bold">
                {extrasPreview.batterRuns}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-flood-white/70">Bowler conceded</span>
              <span className="font-scoreboard text-sm font-bold">
                {extrasPreview.bowlerRuns}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-flood-white/70">Legal ball</span>
              <span className="font-bold">
                {extrasPreview.legalBall ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-white/15 pt-2 text-sm font-extrabold text-boundary-gold">
              <span>Total runs awarded</span>
              <span className="font-scoreboard text-lg">
                {extrasPreview.totalRuns}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setExtrasSheetOpen(false)}
              className="min-h-[50px] rounded-xl border border-white/20 bg-[#0B1B3A] font-display text-base font-bold uppercase tracking-wider text-flood-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmExtras}
              className="min-h-[50px] rounded-xl bg-boundary-gold font-display text-base font-extrabold uppercase tracking-wider text-[#0B1B3A]"
            >
              Confirm Delivery
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Dedicated Run Out Bottom Sheet */}
      <BottomSheet
        open={runOutSheetOpen}
        title="RUN OUT"
        onClose={() => setRunOutSheetOpen(false)}
      >
        <form onSubmit={handleConfirmRunOut} className="space-y-4">
          {currentInnings && (
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-boundary-gold">
                Who is out?
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { batter: striker, role: 'Striker' },
                  { batter: nonStriker, role: 'Non-striker' },
                ]
                  .filter(
                    (
                      item,
                    ): item is {
                      batter: NonNullable<typeof striker>;
                      role: string;
                    } => Boolean(item.batter),
                  )
                  .map(({ batter, role }) => {
                    const selected = dismissedBatterId === batter.playerId;
                    return (
                      <button
                        key={batter.playerId}
                        type="button"
                        onClick={() => {
                          triggerTapFeedback();
                          setDismissedBatterId(batter.playerId);
                        }}
                        className={`min-h-[54px] rounded-xl px-3 py-2 text-left transition-colors ${
                          selected
                            ? 'bg-ball-red text-flood-white ring-2 ring-ball-red/60'
                            : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                        }`}
                      >
                        <span className="block text-[10px] font-extrabold uppercase tracking-wider opacity-80">
                          {role}
                        </span>
                        <span className="block truncate text-sm font-bold">
                          {batter.name}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Delivery Type
            </p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {(
                ['normal', 'wide', 'noball', 'bye', 'legbye'] as DeliveryType[]
              ).map((dt) => {
                const active = runOutDeliveryType === dt;
                return (
                  <button
                    key={`ro-dt-${dt}`}
                    type="button"
                    onClick={() => {
                      triggerTapFeedback();
                      setRunOutDeliveryType(dt);
                    }}
                    className={`min-h-[48px] rounded-xl px-1.5 font-display text-xs font-bold uppercase tracking-wider transition-colors ${
                      active
                        ? 'bg-boundary-gold text-[#0B1B3A]'
                        : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                    }`}
                  >
                    {DELIVERY_LABELS[dt]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Completed runs (before wicket)
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {COMPLETED_RUN_OPTIONS.map((r) => {
                const selected = !runOutCompletedMore && runOutCompletedRuns === r;
                return (
                  <button
                    key={`ro-comp-${r}`}
                    type="button"
                    onClick={() => {
                      triggerTapFeedback();
                      setRunOutCompletedMore(false);
                      setRunOutCompletedRuns(r);
                    }}
                    className={`min-h-[48px] rounded-xl font-scoreboard text-xl font-extrabold transition-colors ${
                      selected
                        ? 'bg-boundary-gold text-[#0B1B3A]'
                        : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  triggerTapFeedback();
                  setRunOutCompletedMore(true);
                  if (runOutCompletedRuns < 5) setRunOutCompletedRuns(5);
                }}
                className={`min-h-[48px] rounded-xl font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                  runOutCompletedMore || runOutCompletedRuns > 4
                    ? 'bg-boundary-gold text-[#0B1B3A]'
                    : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                }`}
              >
                More
              </button>
            </div>
            {(runOutCompletedMore || runOutCompletedRuns > 4) && (
              <div className="mt-2 flex items-center justify-between rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2">
                <span className="text-xs font-bold uppercase tracking-wider text-flood-white/80">
                  Completed runs ({runOutCompletedRuns})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setRunOutCompletedRuns((v) => Math.max(0, v - 1))
                    }
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 font-scoreboard text-lg font-bold text-flood-white"
                  >
                    -
                  </button>
                  <span className="min-w-[24px] text-center font-scoreboard text-lg font-extrabold text-boundary-gold">
                    {runOutCompletedRuns}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRunOutCompletedRuns((v) => Math.min(12, v + 1))
                    }
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 font-scoreboard text-lg font-bold text-flood-white"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-boundary-gold">
              Overthrow runs (0 if none, 4 if boundary)
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {COMPLETED_RUN_OPTIONS.map((r) => {
                const selected = !runOutOverthrowMore && runOutOverthrowRuns === r;
                return (
                  <button
                    key={`ro-ot-${r}`}
                    type="button"
                    onClick={() => {
                      triggerTapFeedback();
                      setRunOutOverthrowMore(false);
                      setRunOutOverthrowRuns(r);
                    }}
                    className={`min-h-[48px] rounded-xl font-scoreboard text-xl font-extrabold transition-colors ${
                      selected
                        ? 'bg-boundary-gold text-[#0B1B3A]'
                        : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  triggerTapFeedback();
                  setRunOutOverthrowMore(true);
                  if (runOutOverthrowRuns < 5) setRunOutOverthrowRuns(5);
                }}
                className={`min-h-[48px] rounded-xl font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                  runOutOverthrowMore || runOutOverthrowRuns > 4
                    ? 'bg-boundary-gold text-[#0B1B3A]'
                    : 'border border-white/20 bg-[#0B1B3A] text-flood-white'
                }`}
              >
                More
              </button>
            </div>
            {(runOutOverthrowMore || runOutOverthrowRuns > 4) && (
              <div className="mt-2 flex items-center justify-between rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2">
                <span className="text-xs font-bold uppercase tracking-wider text-flood-white/80">
                  Overthrow runs ({runOutOverthrowRuns})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setRunOutOverthrowRuns((v) => Math.max(0, v - 1))
                    }
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 font-scoreboard text-lg font-bold text-flood-white"
                  >
                    -
                  </button>
                  <span className="min-w-[24px] text-center font-scoreboard text-lg font-extrabold text-boundary-gold">
                    {runOutOverthrowRuns}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRunOutOverthrowRuns((v) => Math.min(12, v + 1))
                    }
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 font-scoreboard text-lg font-bold text-flood-white"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </div>

          <label className="flex min-h-[48px] cursor-pointer items-start gap-2.5 rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-2.5 text-xs">
            <input
              type="checkbox"
              checked={runOutCrossedAtWicket}
              onChange={(e) => setRunOutCrossedAtWicket(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#FFC233]"
            />
            <span className="font-semibold text-flood-white">
              Batters had crossed during the run when the wicket was broken
              <span className="mt-0.5 block font-normal text-flood-white/65">
                Determines which end the surviving batter &amp; incoming batter
                occupy under Law 18.11/18.12.
              </span>
            </span>
          </label>

          {currentInnings && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-boundary-gold">
                  Run Out By ({currentInnings.bowlingTeamShort} Fielder)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    openAddPlayerSheet(currentInnings.bowlingTeamId)
                  }
                  className="min-h-[48px] px-2 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold hover:underline"
                >
                  + Add Fielder
                </button>
              </div>
              <select
                value={fielderId}
                onChange={(e) => setFielderId(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
              >
                <option value="">Skip / Team fielding</option>
                {bowlingTeamPlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.isWicketkeeper || p.role === 'WK' ? ' (WK)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {currentInnings && currentInnings.wickets + 1 < 10 && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-boundary-gold">
                  Incoming Batter
                </label>
                <button
                  type="button"
                  onClick={() =>
                    openAddPlayerSheet(currentInnings.battingTeamId)
                  }
                  className="min-h-[48px] px-2 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold hover:underline"
                >
                  + Add Player
                </button>
              </div>
              {remainingBatters.length > 0 ? (
                <select
                  value={nextBatterId}
                  onChange={(e) => setNextBatterId(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-white/20 bg-[#0B1B3A] px-3 text-sm font-semibold text-flood-white"
                >
                  {remainingBatters.map((p) => (
                    <option key={p.playerId} value={p.playerId}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="rounded-xl border border-dashed border-white/25 px-3 py-2.5 text-xs text-flood-white/75">
                  No remaining batters in squad. Tap + Add Player above.
                </p>
              )}
            </div>
          )}

          <div className="space-y-1 rounded-2xl border border-white/15 bg-[#0B1B3A] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-flood-white/70">
                Runs credited (total / bat / ext)
              </span>
              <span className="font-scoreboard text-sm font-bold text-boundary-gold">
                {runOutPreview.alloc.totalRuns} ({runOutPreview.alloc.batterRuns}{' '}
                bat + {runOutPreview.alloc.extraRuns} ext)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-flood-white/70">Next striker</span>
              <span className="font-bold text-flood-white">
                {runOutPreview.nextStrikerName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-flood-white/70">Next non-striker</span>
              <span className="font-semibold text-flood-white/80">
                {runOutPreview.nextNonStrikerName}
              </span>
            </div>
          </div>

          {runOutError && (
            <p className="text-xs font-semibold text-ball-red">{runOutError}</p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setRunOutSheetOpen(false);
                setWicketType('caught');
                setWicketSheetOpen(true);
              }}
              className="min-h-[50px] rounded-xl border border-white/20 bg-[#0B1B3A] font-display text-base font-bold uppercase tracking-wider text-flood-white"
            >
              Back
            </button>
            <button
              type="submit"
              className="min-h-[50px] rounded-xl bg-ball-red font-display text-base font-extrabold uppercase tracking-wider text-flood-white"
            >
              Confirm Run Out
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* End Innings / End Match / Revert to Upcoming Confirmation Dialog */}
      <ConfirmationDialog
        open={confirmAction !== null}
        title={
          confirmAction === 'endInnings'
            ? 'End Innings?'
            : confirmAction === 'endMatch'
              ? 'End Match?'
              : 'Stop Live & Return to Upcoming?'
        }
        description={
          confirmAction === 'endInnings'
            ? 'This will close the current innings immediately.'
            : confirmAction === 'endMatch'
              ? 'This will complete the match and calculate the final result.'
              : 'This will stop live scoring, clear the toss and any live deliveries for this match, and move it back to Upcoming so you can start it later.'
        }
        confirmLabel={
          confirmAction === 'endInnings'
            ? 'End Innings'
            : confirmAction === 'endMatch'
              ? 'End Match'
              : 'Back to Upcoming'
        }
        onConfirm={handleConfirmEndAction}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
