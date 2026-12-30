import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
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
      className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95"
    >
      <div
        aria-hidden="true"
        className="h-1.5 w-full bg-gradient-to-r from-straw via-ball-red to-straw"
      />
      <div className="space-y-4 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2 border-b border-deep-green/10 pb-3 dark:border-straw/15">
        <div className="min-w-0">
          <span className="inline-flex rounded-md bg-deep-green px-2 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green">
            Match {match.matchNumber}
            {match.group ? ` • Group ${match.group}` : ''} • {match.stage}
          </span>
          <h2 className="mt-1.5 font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
            Pre-Match Setup &amp; Toss
          </h2>
          <p className="text-xs font-medium text-deep-green/70 dark:text-chalk/70">
            {teamA.name} vs {teamB.name}
          </p>
        </div>
        <StatusBadge status="upcoming" className="shrink-0" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:text-straw">
            Toss Winner
          </label>
          <select
            value={tossWinner}
            onChange={(e) => setTossWinner(e.target.value)}
            className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
          >
            <option value={teamA.id}>{teamA.name}</option>
            <option value={teamB.id}>{teamB.name}</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:text-straw">
            Toss Decision
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(['bat', 'bowl'] as const).map((dec) => (
              <button
                key={dec}
                type="button"
                onClick={() => setTossDecision(dec)}
                className={`min-h-[44px] rounded-xl font-display text-base font-bold uppercase tracking-wider transition-colors ${
                  tossDecision === dec
                    ? 'bg-deep-green text-straw dark:bg-straw dark:text-deep-green'
                    : 'border border-deep-green/20 bg-chalk text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                }`}
              >
                {dec}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl bg-deep-green/5 px-3.5 py-2.5 text-xs font-semibold text-deep-green dark:bg-black/25 dark:text-straw">
        <span>Batting 1st: {battingTeam.name}</span>
        <span>Bowling: {bowlingTeam.name}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:text-straw">
            Opener 1 (Striker)
          </label>
          <select
            value={strikerId}
            onChange={(e) => setStrikerId(e.target.value)}
            className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
          >
            {battingTeam.players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.role})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:text-straw">
            Opener 2 (Non-Striker)
          </label>
          <select
            value={nonStrikerId}
            onChange={(e) => setNonStrikerId(e.target.value)}
            className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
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
        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:text-straw">
          Opening Bowler ({bowlingTeam.shortName})
        </label>
        <select
          value={openingBowlerId}
          onChange={(e) => setOpeningBowlerId(e.target.value)}
          className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
        >
          {bowlingTeam.players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.role})
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="rounded-lg bg-ball-red/10 px-3 py-2 text-xs font-semibold text-ball-red">
          {error}
        </p>
      )}

      <motion.button
        whileTap={{ scale: 0.96 }}
        disabled={submitting}
        type="submit"
        className="min-h-[56px] w-full rounded-xl bg-deep-green font-display text-xl font-extrabold uppercase tracking-wider text-straw shadow-md transition-opacity hover:opacity-95 disabled:opacity-50 dark:bg-straw dark:text-deep-green"
      >
        {submitting ? 'Starting...' : 'Start Match'}
      </motion.button>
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
      className="overflow-hidden rounded-2xl border border-straw/40 bg-white/95 p-4 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95 sm:p-5"
    >
      <div className="space-y-4">
      <div>
        <span className="inline-flex rounded-full bg-straw px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-deep-green">
          Innings Break
        </span>
        <h2 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
          Start 2nd Innings — Target {firstInnings.runs + 1}
        </h2>
        <p className="text-xs text-deep-green/70 dark:text-chalk/70">
          {firstInnings.battingTeamName}: {firstInnings.runs}/
          {firstInnings.wickets} ({formatOvers(firstInnings.balls)} ov)
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:text-straw">
            Opener 1 ({battingTeam.shortName})
          </label>
          <select
            value={strikerId}
            onChange={(e) => setStrikerId(e.target.value)}
            className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
          >
            {battingTeam.players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.role})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:text-straw">
            Opener 2 ({battingTeam.shortName})
          </label>
          <select
            value={nonStrikerId}
            onChange={(e) => setNonStrikerId(e.target.value)}
            className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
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
        <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:text-straw">
          Opening Bowler ({bowlingTeam.shortName})
        </label>
        <select
          value={openingBowlerId}
          onChange={(e) => setOpeningBowlerId(e.target.value)}
          className="w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
        >
          {bowlingTeam.players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.role})
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="rounded-lg bg-ball-red/10 px-3 py-2 text-xs font-semibold text-ball-red">
          {error}
        </p>
      )}

      <motion.button
        whileTap={{ scale: 0.96 }}
        disabled={submitting}
        type="submit"
        className="min-h-[56px] w-full rounded-xl bg-deep-green font-display text-xl font-extrabold uppercase tracking-wider text-straw shadow-md disabled:opacity-50 dark:bg-straw dark:text-deep-green"
      >
        {submitting ? 'Starting...' : 'Start 2nd Innings'}
      </motion.button>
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
  const previewOverlayUrl = buildOverlayUrl(
    siteOrigin,
    selectedMatch?.id,
    { ...overlayOpts, bg: 'field' },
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
    // Merge match bowlingOrder with all registered players on the bowling team
    // so every player on the squad can be selected as a bowler (even on older seeded matches).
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
    <div className="mx-auto max-w-xl space-y-4">
      {/* Broadcast Scorer Command Header */}
      <section className="stadium-hero-bg pitch-stripes relative overflow-hidden rounded-2xl border border-straw/35 p-4 text-chalk shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-straw/35 bg-black/35 px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-[0.18em] text-straw">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    reconnecting ? 'bg-ball-red animate-pulse' : 'bg-emerald-400'
                  }`}
                />
                {reconnecting ? 'Offline Queue Mode' : 'Live Sync Connected'}
              </span>
              {pendingBallsCount > 0 && (
                <span className="rounded-full bg-straw px-2 py-0.5 font-scoreboard text-[11px] font-extrabold uppercase text-deep-green">
                  {pendingBallsCount} queued
                </span>
              )}
            </div>
            <h1 className="mt-1.5 font-display text-3xl font-extrabold uppercase tracking-wide text-chalk">
              Scorer Console
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedMatch && (teamA || teamB) && (
              <button
                type="button"
                onClick={() => openAddPlayerSheet()}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-straw px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm transition-opacity hover:opacity-90"
              >
                + Add Player
              </button>
            )}
            <button
              type="button"
              onClick={() => setOverlayToolsOpen((v) => !v)}
              aria-expanded={overlayToolsOpen}
              className={`inline-flex min-h-[38px] items-center gap-1 rounded-xl border px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                overlayToolsOpen
                  ? 'border-straw bg-straw/20 text-straw'
                  : 'border-white/25 bg-black/30 text-chalk hover:border-straw/45'
              }`}
            >
              <span>OBS Overlay</span>
              <span aria-hidden="true">{overlayToolsOpen ? '▴' : '▾'}</span>
            </button>
          </div>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-ball-red/40 bg-ball-red/10 px-3.5 py-2.5 text-xs font-semibold text-ball-red"
        >
          {actionError}
        </div>
      )}

      {/* Compact Match Switcher */}
      <div className="rounded-2xl border border-deep-green/15 bg-white/95 p-3.5 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="scorer-match-picker"
            className="block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw"
          >
            Select Match (Live &amp; Upcoming)
          </label>
          {selectedMatch && <StatusBadge status={selectedMatch.status} />}
        </div>
        <select
          id="scorer-match-picker"
          value={selectedMatchId}
          onChange={(e) => {
            setSelectedMatchId(e.target.value);
            setNoBallOpen(false);
          }}
          className="min-h-[44px] w-full rounded-xl border border-deep-green/20 bg-chalk px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
        >
          {selectableMatches.map((m) => {
            const sName =
              seasons.length > 1
                ? seasons.find((s) => s.id === resolveMatchSeasonId(m, seasons))
                    ?.name
                : undefined;
            return (
              <option key={m.id} value={m.id}>
                [{m.status.toUpperCase()}]{sName ? ` ${sName} •` : ''} Match{' '}
                {m.matchNumber}
                {m.group ? ` (Grp ${m.group})` : ''}: {m.teamAShort} vs{' '}
                {m.teamBShort}
              </option>
            );
          })}
          {selectedMatch && selectedMatch.status === 'completed' && (
            <option value={selectedMatch.id}>
              [COMPLETED] Match {selectedMatch.matchNumber}:{' '}
              {selectedMatch.teamAShort} vs {selectedMatch.teamBShort}
            </option>
          )}
        </select>
      </div>

      {/* Collapsible Stream Overlay Panel (kept out of scorer keypad way until needed) */}
      {overlayToolsOpen && (
        <div className="space-y-3 rounded-2xl border border-deep-green/15 bg-white/95 p-3.5 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-sm font-extrabold uppercase tracking-wider text-deep-green dark:text-straw">
                Stream overlay
              </p>
              <span className="text-[11px] font-semibold text-deep-green/60 dark:text-chalk/60">
                1920×1080 OBS Browser Source
              </span>
            </div>
            <a
              href={previewOverlayUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-deep-green/25 bg-chalk px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green transition-colors hover:bg-straw/30 dark:border-straw/30 dark:bg-[#071F17] dark:text-straw"
            >
              Preview ↗
            </a>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setOverlayDark((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                overlayDark
                  ? 'border-straw bg-straw text-deep-green'
                  : 'border-deep-green/20 bg-chalk text-deep-green/75 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk/75'
              }`}
            >
              Dark theme
            </button>
            <button
              type="button"
              onClick={() => setOverlayCompact((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                overlayCompact
                  ? 'border-straw bg-straw text-deep-green'
                  : 'border-deep-green/20 bg-chalk text-deep-green/75 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk/75'
              }`}
            >
              Compact
            </button>
            <button
              type="button"
              onClick={() => setOverlayHideSponsor((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                overlayHideSponsor
                  ? 'border-straw bg-straw text-deep-green'
                  : 'border-deep-green/20 bg-chalk text-deep-green/75 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk/75'
              }`}
            >
              Hide sponsor
            </button>
          </div>

          <div className="space-y-2">
            {selectedMatch && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-deep-green/15 bg-chalk px-3 py-2 dark:border-straw/20 dark:bg-[#071F17]">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-straw/80">
                    This match
                  </span>
                  <p className="truncate font-mono text-xs text-deep-green dark:text-chalk">
                    {matchOverlayUrl}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyOverlayUrl(matchOverlayUrl, 'match')}
                  className="shrink-0 rounded-lg bg-deep-green px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-straw transition-opacity hover:opacity-90 dark:bg-straw dark:text-deep-green"
                >
                  {copiedOverlayKind === 'match' ? 'Copied' : 'Copy link'}
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 rounded-xl border border-deep-green/15 bg-chalk px-3 py-2 dark:border-straw/20 dark:bg-[#071F17]">
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-straw/80">
                  Auto live
                </span>
                <p className="truncate font-mono text-xs text-deep-green dark:text-chalk">
                  {autoOverlayUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyOverlayUrl(autoOverlayUrl, 'auto')}
                className="shrink-0 rounded-lg border border-deep-green/25 bg-white px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green transition-colors hover:bg-straw/25 dark:border-straw/30 dark:bg-[#0B2D22] dark:text-straw"
              >
                {copiedOverlayKind === 'auto' ? 'Copied' : 'Copy link'}
              </button>
            </div>
          </div>
        </div>
      )}

      {!selectedMatch && (
        <EmptyState
          title="No Live or Upcoming Matches"
          description="Add a fixture in the Admin console to start scoring."
        />
      )}

      {selectedMatch && selectedMatch.status === 'completed' && (
        <div className="stadium-hero-bg rounded-2xl border border-straw/40 p-5 text-chalk shadow-md">
          <StatusBadge status="completed" className="bg-straw text-deep-green" />
          <h2 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-wide text-straw">
            {selectedMatch.result ?? 'Match Completed'}
          </h2>
          {undoAvailable && (
            <motion.button
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={handleUndo}
              className="mt-4 min-h-[48px] rounded-xl border border-chalk/30 bg-white/10 px-4 font-display text-base font-bold uppercase tracking-wider text-chalk"
            >
              Undo Last Ball
            </motion.button>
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
              className="min-h-[44px] w-full rounded-xl border border-amber-500/45 bg-amber-500/10 px-3 font-display text-sm font-bold uppercase tracking-wider text-amber-800 transition-colors hover:bg-amber-500/20 dark:border-straw/35 dark:bg-straw/10 dark:text-straw dark:hover:bg-straw/20"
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
            {/* Compact Scorer Telemetry Card */}
            <section className="stadium-hero-bg pitch-stripes rounded-2xl border border-straw/40 p-4 text-chalk shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <TeamBadge
                    shortName={currentInnings.battingTeamShort}
                    size="sm"
                    tone="gold"
                  />
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-straw">
                      <span className="h-1.5 w-1.5 rounded-full bg-ball-red animate-pulse" />
                      {currentInnings.inningsNumber === 2
                        ? `2nd Innings • Target ${currentInnings.target}`
                        : '1st Innings Live'}
                    </span>
                    <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-chalk">
                      {currentInnings.battingTeamName}
                    </h2>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-scoreboard text-5xl font-extrabold leading-none text-chalk">
                    {currentInnings.runs}/{currentInnings.wickets}
                  </p>
                  <p className="mt-0.5 font-scoreboard text-base font-bold text-straw">
                    {formatOvers(currentInnings.balls)} /{' '}
                    {currentInnings.maxOvers} ov
                  </p>
                </div>
              </div>

              {currentInnings.inningsNumber === 2 &&
                currentInnings.target !== undefined && (
                  <p className="mt-2.5 rounded-xl border border-straw/30 bg-black/35 px-3 py-1.5 font-scoreboard text-sm font-bold text-straw">
                    Need{' '}
                    {Math.max(0, currentInnings.target - currentInnings.runs)}{' '}
                    runs in{' '}
                    {Math.max(
                      0,
                      currentInnings.maxOvers * 6 - currentInnings.balls,
                    )}{' '}
                    balls
                  </p>
                )}

              {/* Crease Batters */}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-chalk/15 pt-3 text-xs">
                <div className="rounded-xl bg-straw/15 px-3 py-2 ring-1 ring-straw/45">
                  <p className="truncate font-bold text-straw">
                    * {striker?.name ?? 'Striker'}
                  </p>
                  <p className="font-scoreboard text-xl font-extrabold leading-tight text-chalk">
                    {striker?.runs ?? 0}{' '}
                    <span className="text-xs font-normal text-chalk/80">
                      ({striker?.balls ?? 0})
                    </span>
                  </p>
                </div>
                <div className="rounded-xl bg-black/25 px-3 py-2 ring-1 ring-white/15">
                  <p className="truncate font-semibold text-chalk/80">
                    {nonStriker?.name ?? 'Non-Striker'}
                  </p>
                  <p className="font-scoreboard text-xl font-bold leading-tight text-chalk/90">
                    {nonStriker?.runs ?? 0}{' '}
                    <span className="text-xs font-normal text-chalk/65">
                      ({nonStriker?.balls ?? 0})
                    </span>
                  </p>
                </div>
              </div>

              {/* Current Bowler + Recent Over Strip */}
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs">
                <div className="min-w-0 truncate">
                  <span className="text-chalk/65">Bowler: </span>
                  <span className="font-bold text-chalk">
                    {currentBowler?.name ?? '—'}
                  </span>
                  {currentBowler && (
                    <span className="ml-2 font-scoreboard text-sm font-bold text-straw">
                      {formatOvers(currentBowler.balls)}-
                      {currentBowler.runsConceded}-{currentBowler.wickets}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPreviousOverBowlerId(undefined);
                    setBowlerSheetOpen(true);
                  }}
                  className="shrink-0 rounded-lg border border-straw/45 bg-straw/10 px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-straw transition-colors hover:bg-straw hover:text-deep-green"
                >
                  Change
                </button>
              </div>

              {currentOverBalls.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-chalk/65">
                    This over:
                  </span>
                  {currentOverBalls.map((b) => (
                    <span
                      key={b.id}
                      className={`inline-flex h-6 min-w-[1.6rem] items-center justify-center rounded-full px-1.5 font-scoreboard text-xs font-bold ${
                        b.isWicket
                          ? 'bg-white text-ball-red ring-1 ring-ball-red'
                          : b.runsOffBat === 6
                            ? 'bg-ball-red text-chalk'
                            : b.runsOffBat === 4
                              ? 'bg-straw text-deep-green'
                              : 'bg-white/15 text-chalk'
                      }`}
                    >
                      {b.chipLabel}
                    </span>
                  ))}
                </div>
              )}

              {currentInnings.recentBalls.length > 0 && (
                <p className="mt-2 truncate rounded-lg bg-black/30 px-2.5 py-1.5 text-[11px] font-medium text-chalk/85">
                  {
                    currentInnings.recentBalls[
                      currentInnings.recentBalls.length - 1
                    ].commentary
                  }
                </p>
              )}
            </section>

            {/* One-Handed Touch Scoring Keypad */}
            <section className="space-y-3 rounded-2xl border border-deep-green/15 bg-white/95 p-3.5 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95">
              <div className="flex items-center justify-between px-0.5">
                <span className="font-display text-xs font-extrabold uppercase tracking-[0.16em] text-deep-green/70 dark:text-straw">
                  Runs Off Bat
                </span>
                <span className="text-[11px] font-semibold text-deep-green/55 dark:text-chalk/55">
                  One-tap live delivery
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {RUN_BUTTONS.map((runs) => (
                  <motion.button
                    key={runs}
                    whileTap={{ scale: 0.93 }}
                    type="button"
                    onClick={() => handleScoreBall({ runsOffBat: runs })}
                    className={`min-h-[66px] rounded-2xl font-scoreboard text-3xl font-extrabold shadow-sm transition-colors ${
                      runs === 4
                        ? 'bg-straw text-deep-green ring-1 ring-straw/60'
                        : runs === 6
                          ? 'bg-ball-red text-chalk ring-1 ring-ball-red/60'
                          : 'border border-deep-green/20 bg-chalk text-deep-green hover:bg-deep-green/5 dark:border-straw/25 dark:bg-[#0B2D22] dark:text-chalk dark:hover:bg-white/10'
                    }`}
                  >
                    {runs}
                  </motion.button>
                ))}
              </div>

              {noBallOpen && (
                <div className="rounded-2xl border-2 border-dashed border-straw bg-straw/15 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-deep-green dark:text-straw">
                      No-Ball: Runs off the bat?
                    </span>
                    <button
                      type="button"
                      onClick={() => setNoBallOpen(false)}
                      className="text-xs font-bold uppercase text-ball-red"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {RUN_BUTTONS.map((runs) => (
                      <motion.button
                        key={`nb-${runs}`}
                        whileTap={{ scale: 0.93 }}
                        type="button"
                        onClick={() =>
                          handleScoreBall({
                            extraType: 'noball',
                            extraRuns: 1,
                            runsOffBat: runs,
                          })
                        }
                        className="min-h-[56px] rounded-xl border border-deep-green/20 bg-white font-scoreboard text-xl font-extrabold text-deep-green dark:border-straw/30 dark:bg-[#071F17] dark:text-chalk"
                      >
                        {runs}
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={openWideSheet}
                  className="min-h-[58px] rounded-2xl border-2 border-dashed border-deep-green/35 bg-chalk font-display text-lg font-bold uppercase tracking-wider text-deep-green dark:border-straw/50 dark:bg-[#071F17] dark:text-straw"
                >
                  Wide
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={() => {
                    triggerTapFeedback();
                    setNoBallOpen((prev) => !prev);
                  }}
                  className={`min-h-[58px] rounded-2xl border-2 border-dashed font-display text-lg font-bold uppercase tracking-wider ${
                    noBallOpen
                      ? 'border-straw bg-straw text-deep-green'
                      : 'border-deep-green/35 bg-chalk text-deep-green dark:border-straw/50 dark:bg-[#071F17] dark:text-straw'
                  }`}
                >
                  No Ball
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={() => openExtrasSheet('bye')}
                  className="min-h-[58px] rounded-2xl border-2 border-straw/60 bg-straw/20 font-display text-lg font-extrabold uppercase tracking-wider text-deep-green dark:border-straw/50 dark:bg-straw/15 dark:text-straw"
                >
                  Extras
                </motion.button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  onClick={openWicketSheet}
                  className="min-h-[58px] rounded-2xl bg-ball-red font-display text-lg font-extrabold uppercase tracking-wider text-chalk shadow-sm"
                >
                  Wicket
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  disabled={!undoAvailable}
                  onClick={handleUndo}
                  className="min-h-[58px] rounded-2xl border border-deep-green/20 bg-deep-green/10 font-display text-lg font-bold uppercase tracking-wider text-deep-green disabled:opacity-40 dark:border-straw/20 dark:bg-white/10 dark:text-chalk"
                >
                  Undo
                </motion.button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 border-t border-deep-green/10 pt-3 dark:border-straw/15">
                <button
                  type="button"
                  onClick={() => setConfirmAction('endInnings')}
                  className="min-h-[48px] rounded-xl border border-deep-green/20 px-3 font-display text-sm font-bold uppercase tracking-wider text-deep-green transition-colors hover:bg-deep-green/5 dark:border-straw/25 dark:text-chalk dark:hover:bg-white/10"
                >
                  End Innings
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('endMatch')}
                  className="min-h-[48px] rounded-xl border border-ball-red/40 px-3 font-display text-sm font-bold uppercase tracking-wider text-ball-red transition-colors hover:bg-ball-red/10"
                >
                  End Match
                </button>
              </div>
              <button
                type="button"
                onClick={() => setConfirmAction('revertToUpcoming')}
                className="min-h-[44px] w-full rounded-xl border border-amber-500/45 bg-amber-500/10 px-3 font-display text-sm font-bold uppercase tracking-wider text-amber-800 transition-colors hover:bg-amber-500/20 dark:border-straw/35 dark:bg-straw/10 dark:text-straw dark:hover:bg-straw/20"
              >
                Started by mistake? Stop Live → Back to Upcoming
              </button>
            </section>
          </>
        )}

      {/* Wicket Bottom Sheet */}
      <BottomSheet
        open={wicketSheetOpen}
        title="Record Wicket"
        onClose={() => setWicketSheetOpen(false)}
      >
        <form onSubmit={handleConfirmWicket} className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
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
                      ? 'bg-ball-red text-chalk'
                      : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {wicketType === 'runout' && currentInnings && (
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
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
                          ? 'bg-deep-green text-straw dark:bg-straw dark:text-deep-green'
                          : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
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
                  <label className="block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                    {wicketType === 'caught'
                      ? `Caught By (${currentInnings.bowlingTeamShort})`
                      : `Stumped By (${currentInnings.bowlingTeamShort})`}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      openAddPlayerSheet(currentInnings.bowlingTeamId)
                    }
                    className="font-display text-xs font-extrabold uppercase tracking-wider text-ball-red hover:underline dark:text-straw"
                  >
                    + Add Fielder
                  </button>
                </div>
                <select
                  value={fielderId}
                  onChange={(e) => setFielderId(e.target.value)}
                  className="w-full rounded-xl border border-deep-green/20 bg-white px-3 py-3 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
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
                <label className="block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  New Batter
                </label>
                <button
                  type="button"
                  onClick={() =>
                    openAddPlayerSheet(currentInnings.battingTeamId)
                  }
                  className="font-display text-xs font-extrabold uppercase tracking-wider text-ball-red hover:underline dark:text-straw"
                >
                  + Add Player
                </button>
              </div>
              {remainingBatters.length > 0 ? (
                <select
                  value={nextBatterId}
                  onChange={(e) => setNextBatterId(e.target.value)}
                  className="w-full rounded-xl border border-deep-green/20 bg-white px-3 py-3 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                >
                  {remainingBatters.map((p) => (
                    <option key={p.playerId} value={p.playerId}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="rounded-xl border border-dashed border-deep-green/25 px-3 py-2.5 text-xs text-deep-green/70 dark:border-straw/25 dark:text-chalk/70">
                  No remaining batters in squad. Tap + Add Player above.
                </p>
              )}
            </div>
          )}

          {wicketError && (
            <p className="text-xs font-semibold text-ball-red">{wicketError}</p>
          )}

          <motion.button
            whileTap={{ scale: 0.96 }}
            type="submit"
            className="min-h-[54px] w-full rounded-xl bg-ball-red font-display text-xl font-extrabold uppercase tracking-wider text-chalk"
          >
            Confirm Wicket
          </motion.button>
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
          <p className="text-xs text-deep-green/75 dark:text-chalk/75">
            Max 2 overs per bowler. Previous over&apos;s bowler cannot bowl
            consecutive overs.
          </p>
          {currentInnings && (
            <button
              type="button"
              onClick={() => openAddPlayerSheet(currentInnings.bowlingTeamId)}
              className="shrink-0 rounded-lg border border-deep-green/20 px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green hover:bg-straw/25 dark:border-straw/30 dark:text-straw"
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
                  ? 'border border-deep-green/20 bg-white hover:border-deep-green hover:bg-straw/20 dark:border-straw/25 dark:bg-[#071F17] dark:hover:bg-straw/15'
                  : 'cursor-not-allowed border border-deep-green/10 bg-deep-green/5 opacity-50 dark:border-white/10 dark:bg-black/20'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-deep-green dark:text-chalk">
                    {b.name}
                  </p>
                  {b.role && (
                    <span className="rounded bg-deep-green/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-deep-green/70 dark:bg-straw/15 dark:text-straw">
                      {b.role}
                    </span>
                  )}
                </div>
                {b.reason && (
                  <p className="text-[11px] font-semibold text-ball-red dark:text-straw">
                    {b.reason}
                  </p>
                )}
              </div>
              <span className="font-scoreboard text-base font-bold text-deep-green/80 dark:text-straw">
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
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
              Additional runs completed
            </p>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {WIDE_ADDITIONAL_OPTIONS.map((runs) => {
                const selected = wideAdditionalRuns === runs;
                return (
                  <motion.button
                    key={`wd-opt-${runs}`}
                    whileTap={{ scale: 0.94 }}
                    type="button"
                    onClick={() => {
                      triggerTapFeedback();
                      setWideAdditionalRuns(runs);
                    }}
                    className={`min-h-[54px] rounded-xl font-scoreboard text-2xl font-extrabold transition-colors ${
                      selected
                        ? 'bg-deep-green text-straw ring-2 ring-straw dark:bg-straw dark:text-deep-green'
                        : 'border border-deep-green/20 bg-white text-deep-green hover:bg-deep-green/5 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                    }`}
                  >
                    {runs}
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 rounded-2xl border border-deep-green/15 bg-white p-3.5 text-sm dark:border-straw/20 dark:bg-[#071F17]">
            <div className="flex items-center justify-between text-deep-green/80 dark:text-chalk/80">
              <span>Wide penalty</span>
              <span className="font-scoreboard text-base font-bold">1</span>
            </div>
            <div className="flex items-center justify-between text-deep-green/80 dark:text-chalk/80">
              <span>Additional runs</span>
              <span className="font-scoreboard text-base font-bold">
                {wideAdditionalRuns}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-deep-green/10 pt-2 font-bold text-deep-green dark:border-straw/15 dark:text-straw">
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
              className="min-h-[50px] rounded-xl border border-deep-green/20 font-display text-base font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:text-chalk"
            >
              Cancel
            </button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleConfirmWide}
              className="min-h-[50px] rounded-xl bg-deep-green font-display text-base font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
            >
              Confirm Wide
            </motion.button>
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
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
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
                    className={`rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-deep-green text-straw dark:bg-straw dark:text-deep-green'
                        : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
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
              className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw"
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
              className="w-full rounded-xl border border-deep-green/20 bg-white px-3 py-2.5 text-sm font-medium text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
            />
          </div>

          <div>
            <label
              htmlFor="add-player-role"
              className="mb-1 block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw"
            >
              Player Role (Optional)
            </label>
            <select
              id="add-player-role"
              value={newPlayerRole}
              onChange={(e) => setNewPlayerRole(e.target.value as PlayerRole)}
              className="w-full rounded-xl border border-deep-green/20 bg-white px-3 py-2.5 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {addPlayerError && (
            <p className="rounded-lg bg-ball-red/10 px-3 py-2 text-xs font-semibold text-ball-red">
              {addPlayerError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setAddPlayerSheetOpen(false)}
              className="min-h-[50px] rounded-xl border border-deep-green/20 font-display text-base font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:text-chalk"
            >
              Cancel
            </button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              disabled={addingPlayer}
              type="submit"
              className="min-h-[50px] rounded-xl bg-deep-green font-display text-base font-extrabold uppercase tracking-wider text-straw disabled:opacity-50 dark:bg-straw dark:text-deep-green"
            >
              {addingPlayer ? 'Adding...' : 'Add Player'}
            </motion.button>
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
          {/* Delivery Type Tabs */}
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            {EXTRAS_TABS.map((t) => {
              const active = extrasTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchExtrasTab(t.id)}
                  className={`min-h-[42px] rounded-xl px-2 font-display text-sm font-bold uppercase tracking-wider transition-colors ${
                    active
                      ? 'bg-deep-green text-straw ring-2 ring-straw dark:bg-straw dark:text-deep-green'
                      : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Original delivery selector when Overthrow tab is active */}
          {extrasTab === 'overthrow' && (
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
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
                      className={`min-h-[40px] rounded-xl px-2 font-display text-xs font-bold uppercase tracking-wider transition-colors ${
                        selected
                          ? 'bg-ball-red text-chalk'
                          : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                      }`}
                    >
                      {DELIVERY_LABELS[orig]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Completed / Batter Runs Control */}
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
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
                        ? 'bg-deep-green text-straw ring-2 ring-straw dark:bg-straw dark:text-deep-green'
                        : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Overthrow Runs Control */}
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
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
                    className={`min-h-[46px] rounded-xl font-scoreboard text-xl font-extrabold transition-colors ${
                      selected
                        ? 'bg-ball-red text-chalk'
                        : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                    }`}
                  >
                    {ot}
                  </button>
                );
              })}
            </div>
          </div>

          {extrasOverthrowRuns > 0 && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-deep-green/15 bg-white px-3 py-2.5 text-xs font-semibold text-deep-green dark:border-straw/20 dark:bg-[#071F17] dark:text-chalk">
              <input
                type="checkbox"
                checked={extrasCrossedAtThrow}
                onChange={(e) => setExtrasCrossedAtThrow(e.target.checked)}
                className="h-4 w-4 accent-deep-green dark:accent-straw"
              />
              <span>Batters crossed at instant of throw (+1 completed run)</span>
            </label>
          )}

          {/* Live Scoring Summary */}
          <div className="space-y-1.5 rounded-2xl border border-deep-green/15 bg-white p-3.5 text-xs dark:border-straw/20 dark:bg-[#071F17]">
            <div className="flex items-center justify-between">
              <span className="text-deep-green/70 dark:text-chalk/70">
                Delivery
              </span>
              <span className="font-display text-sm font-extrabold uppercase text-deep-green dark:text-straw">
                {DELIVERY_LABELS[extrasPreview.deliveryType]}
                {extrasPreview.overthrowRuns > 0 ? ' + Overthrow' : ''}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-deep-green/70 dark:text-chalk/70">
                Completed runs
              </span>
              <span className="font-scoreboard text-sm font-bold">
                {extrasPreview.completedRuns}
              </span>
            </div>
            {extrasPreview.overthrowRuns > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-deep-green/70 dark:text-chalk/70">
                  Overthrow runs
                </span>
                <span className="font-scoreboard text-sm font-bold">
                  {extrasPreview.overthrowRuns}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-deep-green/70 dark:text-chalk/70">
                Team extras
              </span>
              <span className="font-scoreboard text-sm font-bold">
                {extrasPreview.extraRuns}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-deep-green/70 dark:text-chalk/70">
                Batter runs
              </span>
              <span className="font-scoreboard text-sm font-bold">
                {extrasPreview.batterRuns}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-deep-green/70 dark:text-chalk/70">
                Bowler conceded
              </span>
              <span className="font-scoreboard text-sm font-bold">
                {extrasPreview.bowlerRuns}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-deep-green/70 dark:text-chalk/70">
                Legal ball
              </span>
              <span className="font-bold">
                {extrasPreview.legalBall ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-deep-green/10 pt-2 text-sm font-extrabold text-deep-green dark:border-straw/15 dark:text-straw">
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
              className="min-h-[50px] rounded-xl border border-deep-green/20 font-display text-base font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:text-chalk"
            >
              Cancel
            </button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleConfirmExtras}
              className="min-h-[50px] rounded-xl bg-deep-green font-display text-base font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
            >
              Confirm Delivery
            </motion.button>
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
          {/* 1. Who is out? */}
          {currentInnings && (
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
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
                            ? 'bg-ball-red text-chalk ring-2 ring-ball-red/40'
                            : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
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

          {/* Delivery Context (Normal vs Wide/NB/Bye/LB) */}
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
              Delivery Type
            </p>
            <div className="grid grid-cols-5 gap-1.5">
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
                    className={`min-h-[38px] rounded-lg px-1.5 font-display text-xs font-bold uppercase tracking-wider transition-colors ${
                      active
                        ? 'bg-deep-green text-straw dark:bg-straw dark:text-deep-green'
                        : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                    }`}
                  >
                    {DELIVERY_LABELS[dt]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Completed runs: 0 / 1 / 2 / 3 / 4 / More */}
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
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
                    className={`min-h-[46px] rounded-xl font-scoreboard text-xl font-extrabold transition-colors ${
                      selected
                        ? 'bg-deep-green text-straw ring-2 ring-straw dark:bg-straw dark:text-deep-green'
                        : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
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
                className={`min-h-[46px] rounded-xl font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                  runOutCompletedMore || runOutCompletedRuns > 4
                    ? 'bg-deep-green text-straw ring-2 ring-straw dark:bg-straw dark:text-deep-green'
                    : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                }`}
              >
                More
              </button>
            </div>
            {(runOutCompletedMore || runOutCompletedRuns > 4) && (
              <div className="mt-2 flex items-center justify-between rounded-xl border border-deep-green/20 bg-white px-3 py-2 dark:border-straw/25 dark:bg-[#071F17]">
                <span className="text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:text-chalk/80">
                  Completed runs ({runOutCompletedRuns})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setRunOutCompletedRuns((v) => Math.max(0, v - 1))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-deep-green/25 font-scoreboard text-lg font-bold text-deep-green dark:border-straw/30 dark:text-chalk"
                  >
                    -
                  </button>
                  <span className="min-w-[24px] text-center font-scoreboard text-lg font-extrabold text-deep-green dark:text-straw">
                    {runOutCompletedRuns}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRunOutCompletedRuns((v) => Math.min(12, v + 1))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-deep-green/25 font-scoreboard text-lg font-bold text-deep-green dark:border-straw/30 dark:text-chalk"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 3. Overthrow runs: 0 / 1 / 2 / 3 / 4 / More */}
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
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
                    className={`min-h-[46px] rounded-xl font-scoreboard text-xl font-extrabold transition-colors ${
                      selected
                        ? 'bg-deep-green text-straw ring-2 ring-straw dark:bg-straw dark:text-deep-green'
                        : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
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
                className={`min-h-[46px] rounded-xl font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                  runOutOverthrowMore || runOutOverthrowRuns > 4
                    ? 'bg-deep-green text-straw ring-2 ring-straw dark:bg-straw dark:text-deep-green'
                    : 'border border-deep-green/20 bg-white text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk'
                }`}
              >
                More
              </button>
            </div>
            {(runOutOverthrowMore || runOutOverthrowRuns > 4) && (
              <div className="mt-2 flex items-center justify-between rounded-xl border border-deep-green/20 bg-white px-3 py-2 dark:border-straw/25 dark:bg-[#071F17]">
                <span className="text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:text-chalk/80">
                  Overthrow runs ({runOutOverthrowRuns})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setRunOutOverthrowRuns((v) => Math.max(0, v - 1))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-deep-green/25 font-scoreboard text-lg font-bold text-deep-green dark:border-straw/30 dark:text-chalk"
                  >
                    -
                  </button>
                  <span className="min-w-[24px] text-center font-scoreboard text-lg font-extrabold text-deep-green dark:text-straw">
                    {runOutOverthrowRuns}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRunOutOverthrowRuns((v) => Math.min(12, v + 1))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-deep-green/25 font-scoreboard text-lg font-bold text-deep-green dark:border-straw/30 dark:text-chalk"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 4. Batters crossed during incomplete run? */}
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-deep-green/15 bg-white px-3 py-2.5 text-xs dark:border-straw/20 dark:bg-[#071F17]">
            <input
              type="checkbox"
              checked={runOutCrossedAtWicket}
              onChange={(e) => setRunOutCrossedAtWicket(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-deep-green dark:accent-straw"
            />
            <span className="font-semibold text-deep-green dark:text-chalk">
              Batters had crossed during the run when the wicket was broken
              <span className="mt-0.5 block font-normal text-deep-green/65 dark:text-chalk/65">
                Determines which end the surviving batter &amp; incoming batter
                occupy under Law 18.11/18.12.
              </span>
            </span>
          </label>

          {/* Fielder (Run Out By) */}
          {currentInnings && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Run Out By ({currentInnings.bowlingTeamShort} Fielder)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    openAddPlayerSheet(currentInnings.bowlingTeamId)
                  }
                  className="font-display text-xs font-extrabold uppercase tracking-wider text-ball-red hover:underline dark:text-straw"
                >
                  + Add Fielder
                </button>
              </div>
              <select
                value={fielderId}
                onChange={(e) => setFielderId(e.target.value)}
                className="w-full rounded-xl border border-deep-green/20 bg-white px-3 py-3 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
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

          {/* 5. Incoming Batter */}
          {(wicketType === 'caught' || wicketType === 'stumped') &&
            currentInnings && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                    {wicketType === 'caught'
                      ? `Caught By (${currentInnings.bowlingTeamShort})`
                      : `Stumped By (${currentInnings.bowlingTeamShort})`}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      openAddPlayerSheet(currentInnings.bowlingTeamId)
                    }
                    className="font-display text-xs font-extrabold uppercase tracking-wider text-ball-red hover:underline dark:text-straw"
                  >
                    + Add Fielder
                  </button>
                </div>
                <select
                  value={fielderId}
                  onChange={(e) => setFielderId(e.target.value)}
                  className="w-full rounded-xl border border-deep-green/20 bg-white px-3 py-3 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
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
                <label className="block text-xs font-bold uppercase tracking-wider text-deep-green/75 dark:text-straw">
                  Incoming Batter
                </label>
                <button
                  type="button"
                  onClick={() =>
                    openAddPlayerSheet(currentInnings.battingTeamId)
                  }
                  className="font-display text-xs font-extrabold uppercase tracking-wider text-ball-red hover:underline dark:text-straw"
                >
                  + Add Player
                </button>
              </div>
              {remainingBatters.length > 0 ? (
                <select
                  value={nextBatterId}
                  onChange={(e) => setNextBatterId(e.target.value)}
                  className="w-full rounded-xl border border-deep-green/20 bg-white px-3 py-3 text-sm font-semibold text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
                >
                  {remainingBatters.map((p) => (
                    <option key={p.playerId} value={p.playerId}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="rounded-xl border border-dashed border-deep-green/25 px-3 py-2.5 text-xs text-deep-green/70 dark:border-straw/25 dark:text-chalk/70">
                  No remaining batters in squad. Tap + Add Player above.
                </p>
              )}
            </div>
          )}

          {/* Live Calculation Summary */}
          <div className="space-y-1 rounded-2xl border border-deep-green/15 bg-white p-3 text-xs dark:border-straw/20 dark:bg-[#071F17]">
            <div className="flex items-center justify-between">
              <span className="text-deep-green/70 dark:text-chalk/70">
                Runs credited (total / bat / ext)
              </span>
              <span className="font-scoreboard text-sm font-bold text-deep-green dark:text-straw">
                {runOutPreview.alloc.totalRuns} ({runOutPreview.alloc.batterRuns}{' '}
                bat + {runOutPreview.alloc.extraRuns} ext)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-deep-green/70 dark:text-chalk/70">
                Next striker
              </span>
              <span className="font-bold text-deep-green dark:text-chalk">
                {runOutPreview.nextStrikerName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-deep-green/70 dark:text-chalk/70">
                Next non-striker
              </span>
              <span className="font-semibold text-deep-green/80 dark:text-chalk/80">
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
              className="min-h-[50px] rounded-xl border border-deep-green/20 font-display text-base font-bold uppercase tracking-wider text-deep-green dark:border-straw/25 dark:text-chalk"
            >
              Back
            </button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="submit"
              className="min-h-[50px] rounded-xl bg-ball-red font-display text-base font-extrabold uppercase tracking-wider text-chalk"
            >
              Confirm Run Out
            </motion.button>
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
