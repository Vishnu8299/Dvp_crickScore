import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildOverlayUrl,
  computeBallsLeft,
  computeProjectedScore,
  computeRunsNeeded,
  formatNeedBannerText,
  formatOverlayName,
  formatRequiredRate,
  formatWonByText,
  getOverlayOverSummary,
  getTeamColor,
  getTeamShortCode,
  isFreeHitDelivery,
  shiftHexColor,
} from '../engine/overlay';
import {
  applyBall,
  canBowlerBowl,
  formatOvers,
  formatRunRate,
  getEligibleBowlers,
  MAX_BALLS_PER_BOWLER,
  MAX_OVERS_PER_BOWLER,
  MAX_OVERS_PER_INNINGS,
  resolveDeliveryAllocation,
  type DeliveryAllocation,
} from '../engine/scoring';
import { computeStandings, formatNrr } from '../engine/standings';
import {
  buildSeasonGroupSections,
  DEFAULT_SEASON_ID,
  filterMatchesBySeason,
  getDefaultActiveSeason,
  getSeasonTeams,
  resolveMatchSeasonId,
  sortSeasons,
} from '../engine/seasons';
import {
  computeMatchAwards,
  computeTournamentStats,
  type BatterAward,
  type BestBowlingHero,
  type BowlerAward,
  type ExtrasBreakdown,
  type HighestScoreHero,
  type MatchAwards,
  type MatchMotmHero,
  type MvpAward,
  type SeasonHeroes,
  type SeasonMilestoneHero,
  type TeamBattingComparison,
  type TournamentAwards,
  type TournamentStats,
} from '../engine/stats';
import { auth } from '../lib/firebase';
import { DEFAULT_SPONSORS, sortSponsors } from '../config/sponsors';
import type {
  BallEvent,
  BallInput,
  DeliveryType,
  FallOfWicket,
  Innings,
  Match,
  MatchStatus,
  MatchSummary,
  MatchSummaryInnings,
  Player,
  PlayerHistory,
  PlayerHistoryMatch,
  PlayerRole,
  Season,
  SeasonStatus,
  SponsorAd,
  Team,
  TeamStanding,
  WicketType,
} from '../types';

export {
  buildOverlayUrl,
  canBowlerBowl,
  computeBallsLeft,
  computeMatchAwards,
  computeProjectedScore,
  computeRunsNeeded,
  DEFAULT_SEASON_ID,
  DEFAULT_SPONSORS,
  filterMatchesBySeason,
  formatNeedBannerText,
  formatNrr,
  formatOverlayName,
  formatOvers,
  formatRequiredRate,
  formatRunRate,
  formatWonByText,
  getDefaultActiveSeason,
  getEligibleBowlers,
  getOverlayOverSummary,
  getSeasonTeams,
  getTeamColor,
  getTeamShortCode,
  isFreeHitDelivery,
  MAX_BALLS_PER_BOWLER,
  MAX_OVERS_PER_BOWLER,
  MAX_OVERS_PER_INNINGS,
  resolveDeliveryAllocation,
  resolveMatchSeasonId,
  shiftHexColor,
  sortSeasons,
  sortSponsors,
};
export type {
  BallEvent,
  BallInput,
  BatterAward,
  BestBowlingHero,
  BowlerAward,
  DeliveryAllocation,
  DeliveryType,
  ExtrasBreakdown,
  FallOfWicket,
  HighestScoreHero,
  Innings,
  Match,
  MatchAwards,
  MatchMotmHero,
  MatchStatus,
  MatchSummary,
  MatchSummaryInnings,
  MvpAward,
  Player,
  PlayerHistory,
  PlayerHistoryMatch,
  PlayerRole,
  Season,
  SeasonHeroes,
  SeasonMilestoneHero,
  SeasonStatus,
  SponsorAd,
  Team,
  TeamBattingComparison,
  TeamStanding,
  TournamentAwards,
  TournamentStats,
  WicketType,
};

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(
  /\/+$/,
  '',
);

const OFFLINE_QUEUE_KEY = 'dvppl-scorer-queue';

interface BallHistoryEntry {
  inningsIndex: number;
  bowlerId: string;
  ball: BallInput;
}

interface ServerMatchDoc extends Match {
  version?: number;
  balls?: BallHistoryEntry[];
  inningsSnapshots?: Record<string, Innings>;
}

interface QueuedBall {
  id: string;
  matchId: string;
  ballInput: BallInput;
  createdAt: number;
}

type Listener = () => void;

const matchesListeners = new Set<Listener>();
const teamsListeners = new Set<Listener>();
const seasonsListeners = new Set<Listener>();
const sponsorsListeners = new Set<Listener>();
const statusListeners = new Set<Listener>();
const viewsListeners = new Set<Listener>();

interface MatchViewCounts {
  totalViews: number;
  liveViewers: number;
}

const viewsCache: Record<string, MatchViewCounts> = {};
const recordedViewMatchIds = new Set<string>();

function notifyViews() {
  viewsListeners.forEach((l) => l());
}

let matchesCache: ServerMatchDoc[] = [];
let matchesLoading = true;
let matchesError: string | null = null;
let matchesRetryAttempt = 0;
let matchesRetryTimer: ReturnType<typeof setTimeout> | null = null;
let matchesFetching = false;
let prevLiveMatchIds = new Set<string>();
let lastFinishedLiveMatchId: string | null = null;

let teamsCache: Team[] = [];
let teamsLoading = true;
let teamsError: string | null = null;
let teamsRetryAttempt = 0;
let teamsRetryTimer: ReturnType<typeof setTimeout> | null = null;
let teamsFetching = false;

let seasonsCache: Season[] = [];
let seasonsLoading = true;
let seasonsError: string | null = null;
let seasonsStarted = false;
let seasonsRetryAttempt = 0;
let seasonsRetryTimer: ReturnType<typeof setTimeout> | null = null;
let seasonsFetching = false;

let sponsorsCache: SponsorAd[] = sortSponsors(DEFAULT_SPONSORS);
let sponsorsLoading = true;
let sponsorsError: string | null = null;
let sponsorsStarted = false;
let sponsorsRetryAttempt = 0;
let sponsorsRetryTimer: ReturnType<typeof setTimeout> | null = null;
let sponsorsFetching = false;

let reconnecting = false;
let matchesSse: EventSource | null = null;
let matchesStarted = false;
let teamsStarted = false;
let sseReconnectAttempt = 0;
let sseReconnectTimer: ReturnType<typeof setTimeout> | null = null;

const matchSyncChannel =
  typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('dvppl-matches-sync')
    : null;

let offlineQueue: QueuedBall[] = loadOfflineQueue();
let flushingQueue = false;
let onlineListenerAttached = false;

function loadOfflineQueue(): QueuedBall[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedBall[]) : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
  } catch {
    // Ignore storage quota errors
  }
}

function notifyMatches() {
  matchesListeners.forEach((l) => l());
}

function notifyTeams() {
  teamsListeners.forEach((l) => l());
}

function notifySeasons() {
  seasonsListeners.forEach((l) => l());
}

function notifySponsors() {
  sponsorsListeners.forEach((l) => l());
}

function notifyStatus() {
  statusListeners.forEach((l) => l());
}

function setReconnecting(next: boolean) {
  if (reconnecting !== next) {
    reconnecting = next;
    notifyStatus();
  }
}

function compareMatchOrder(a: ServerMatchDoc, b: ServerMatchDoc): number {
  const ta = Date.parse(a.startTime);
  const tb = Date.parse(b.startTime);
  if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) {
    return ta - tb;
  }
  return a.matchNumber - b.matchNumber;
}

function upsertMatchInCache(incoming: ServerMatchDoc, fromBroadcast = false) {
  const prev = matchesCache.find((m) => m.id === incoming.id);
  if (prev?.status === 'live' && incoming.status === 'completed') {
    lastFinishedLiveMatchId = incoming.id;
  }
  if (incoming.status === 'live') {
    prevLiveMatchIds.add(incoming.id);
  } else {
    prevLiveMatchIds.delete(incoming.id);
  }

  const idx = matchesCache.findIndex((m) => m.id === incoming.id);
  if (idx === -1) {
    matchesCache = [...matchesCache, incoming].sort(compareMatchOrder);
  } else {
    matchesCache = matchesCache
      .map((m, i) => (i === idx ? incoming : m))
      .sort(compareMatchOrder);
  }
  if (!fromBroadcast && matchSyncChannel) {
    try {
      matchSyncChannel.postMessage({ type: 'upsert', match: incoming });
    } catch {
      // Ignore postMessage clone errors
    }
  }
  notifyMatches();
}

function replaceMatchesCache(list: ServerMatchDoc[], fromBroadcast = false) {
  const sorted = [...list].sort(compareMatchOrder);
  for (const m of sorted) {
    if (m.status === 'completed' && prevLiveMatchIds.has(m.id)) {
      lastFinishedLiveMatchId = m.id;
    }
  }
  prevLiveMatchIds = new Set(
    sorted.filter((m) => m.status === 'live').map((m) => m.id),
  );
  matchesCache = sorted;
  matchesLoading = false;
  matchesError = null;
  matchesRetryAttempt = 0;
  if (matchesRetryTimer) {
    clearTimeout(matchesRetryTimer);
    matchesRetryTimer = null;
  }
  if (!fromBroadcast && matchSyncChannel) {
    try {
      matchSyncChannel.postMessage({ type: 'replace', matches: sorted });
    } catch {
      // Ignore postMessage clone errors
    }
  }
  notifyMatches();
}

function applyOptimisticQueueToCache() {
  if (offlineQueue.length === 0) return;
  for (const item of offlineQueue) {
    const idx = matchesCache.findIndex((m) => m.id === item.matchId);
    if (idx === -1) continue;
    const match = matchesCache[idx];
    const innIdx = match.currentInningsIndex;
    const currentInn = match.innings[innIdx];
    if (!currentInn || currentInn.isComplete) continue;
    try {
      const updatedInn = applyBall(currentInn, item.ballInput);
      const updatedInningsList = match.innings.map((inn, i) =>
        i === innIdx ? updatedInn : inn,
      );
      matchesCache = matchesCache.map((m, i) =>
        i === idx ? { ...m, innings: updatedInningsList } : m,
      );
    } catch {
      // Ignore invalid optimistic ball
    }
  }
}

if (matchSyncChannel) {
  matchSyncChannel.onmessage = (evt: MessageEvent) => {
    const data = evt.data as
      | { type: 'upsert'; match: ServerMatchDoc }
      | { type: 'replace'; matches: ServerMatchDoc[] }
      | { type: 'delete'; id: string }
      | undefined;
    if (!data) return;
    if (data.type === 'upsert' && data.match) {
      upsertMatchInCache(data.match, true);
    } else if (data.type === 'replace' && Array.isArray(data.matches)) {
      replaceMatchesCache(data.matches, true);
    } else if (data.type === 'delete' && data.id) {
      matchesCache = matchesCache.filter((m) => m.id !== data.id);
      notifyMatches();
    }
  };
}

function connectMatchesListSse() {
  if (typeof EventSource === 'undefined') return;
  if (matchesSse) {
    matchesSse.close();
    matchesSse = null;
  }

  const es = new EventSource(`${API_URL}/api/stream/matches`);
  matchesSse = es;

  es.onopen = () => {
    sseReconnectAttempt = 0;
    setReconnecting(false);
    if (teamsError) {
      void fetchInitialTeams();
    }
    if (seasonsError) {
      void fetchInitialSeasons();
    }
    if (sponsorsError) {
      void fetchInitialSponsors();
    }
    void flushOfflineQueue();
  };

  es.addEventListener('init', (evt) => {
    sseReconnectAttempt = 0;
    setReconnecting(false);
    try {
      const parsed = JSON.parse((evt as MessageEvent).data) as ServerMatchDoc[];
      // Preserve full details (balls/inningsSnapshots) if already fetched for live match
      const merged = parsed.map((summary) => {
        const existing = matchesCache.find((m) => m.id === summary.id);
        return existing
          ? {
              ...summary,
              balls: existing.balls ?? summary.balls,
              inningsSnapshots:
                existing.inningsSnapshots ?? summary.inningsSnapshots,
              version: summary.version ?? existing.version,
            }
          : summary;
      });
      replaceMatchesCache(merged);
      applyOptimisticQueueToCache();
      notifyMatches();
    } catch {
      // Ignore malformed SSE payload
    }
  });

  es.addEventListener('match_update', (evt) => {
    try {
      const summary = JSON.parse((evt as MessageEvent).data) as ServerMatchDoc;
      const existing = matchesCache.find((m) => m.id === summary.id);
      const merged = existing
        ? {
            ...summary,
            balls: existing.balls ?? summary.balls,
            inningsSnapshots:
              existing.inningsSnapshots ?? summary.inningsSnapshots,
            version: summary.version ?? existing.version,
          }
        : summary;
      upsertMatchInCache(merged);
    } catch {
      // Ignore malformed SSE payload
    }
  });

  es.addEventListener('match_deleted', (evt) => {
    try {
      const payload = JSON.parse((evt as MessageEvent).data) as { id: string };
      matchesCache = matchesCache.filter((m) => m.id !== payload.id);
      if (matchSyncChannel) {
        matchSyncChannel.postMessage({ type: 'delete', id: payload.id });
      }
      notifyMatches();
    } catch {
      // Ignore malformed SSE payload
    }
  });

  es.addEventListener('seasons_update', (evt) => {
    try {
      const payload = JSON.parse((evt as MessageEvent).data) as Season[];
      if (Array.isArray(payload)) {
        seasonsCache = sortSeasons(payload);
        seasonsLoading = false;
        seasonsError = null;
        notifySeasons();
      }
    } catch {
      // Ignore malformed SSE payload
    }
  });

  es.addEventListener('sponsors_update', (evt) => {
    try {
      const payload = JSON.parse((evt as MessageEvent).data) as SponsorAd[];
      if (Array.isArray(payload) && payload.length > 0) {
        sponsorsCache = sortSponsors(payload);
        sponsorsLoading = false;
        sponsorsError = null;
        notifySponsors();
      }
    } catch {
      // Ignore malformed SSE payload
    }
  });

  es.addEventListener('viewers', (evt) => {
    try {
      const payload = JSON.parse((evt as MessageEvent).data) as {
        matchId: string;
        totalViews: number;
        liveViewers: number;
      };
      if (payload.matchId) {
        viewsCache[payload.matchId] = {
          totalViews: payload.totalViews,
          liveViewers: payload.liveViewers,
        };
        notifyViews();
      }
    } catch {
      // Ignore malformed SSE payload
    }
  });

  es.onerror = () => {
    es.close();
    if (matchesSse === es) {
      matchesSse = null;
    }
    setReconnecting(true);
    const delay = Math.min(30000, 1000 * 2 ** sseReconnectAttempt);
    sseReconnectAttempt += 1;
    if (sseReconnectTimer) clearTimeout(sseReconnectTimer);
    sseReconnectTimer = setTimeout(() => {
      connectMatchesListSse();
    }, delay);
  };
}

export const COLD_START_RETRY_DELAYS_MS = [1500, 3000, 6000, 12000] as const;

class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function isRetryableStatus(status: number): boolean {
  return status >= 500 || status === 408 || status === 429;
}

function isTransientRetryError(err: unknown): boolean {
  if (err instanceof ApiHttpError) {
    return isRetryableStatus(err.status);
  }
  return true;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function fetchResponseWithRetry(
  url: string,
  errorLabel: string,
  isCancelled?: () => boolean,
): Promise<Response> {
  let attempt = 0;
  while (true) {
    try {
      const res = await fetch(url);
      if (isCancelled?.()) return res;
      if (res.status === 404 || res.ok) return res;
      if (isRetryableStatus(res.status) && attempt < COLD_START_RETRY_DELAYS_MS.length) {
        const delay = COLD_START_RETRY_DELAYS_MS[attempt];
        attempt += 1;
        await waitMs(delay);
        if (isCancelled?.()) return res;
        continue;
      }
      throw new ApiHttpError(
        res.status,
        `Server error (${res.status}) loading ${errorLabel}.`,
      );
    } catch (err) {
      if (isCancelled?.()) throw err;
      if (err instanceof ApiHttpError) {
        throw err;
      }
      if (attempt < COLD_START_RETRY_DELAYS_MS.length) {
        const delay = COLD_START_RETRY_DELAYS_MS[attempt];
        attempt += 1;
        await waitMs(delay);
        if (isCancelled?.()) throw err;
        continue;
      }
      throw err;
    }
  }
}

async function fetchInitialMatches() {
  if (matchesFetching) return;
  matchesFetching = true;
  try {
    const res = await fetch(`${API_URL}/api/matches`);
    if (!res.ok) {
      throw new ApiHttpError(
        res.status,
        `Server error (${res.status}) loading matches.`,
      );
    }
    const data = (await res.json()) as ServerMatchDoc[];
    replaceMatchesCache(data);
    applyOptimisticQueueToCache();
    notifyMatches();
  } catch (err) {
    if (
      isTransientRetryError(err) &&
      matchesRetryAttempt < COLD_START_RETRY_DELAYS_MS.length &&
      matchesListeners.size > 0 &&
      typeof setTimeout !== 'undefined'
    ) {
      const delay = COLD_START_RETRY_DELAYS_MS[matchesRetryAttempt];
      matchesRetryAttempt += 1;
      matchesLoading = true;
      matchesError = null;
      notifyMatches();
      if (matchesRetryTimer) clearTimeout(matchesRetryTimer);
      matchesRetryTimer = setTimeout(() => {
        matchesRetryTimer = null;
        void fetchInitialMatches();
      }, delay);
      return;
    }
    matchesLoading = false;
    matchesError =
      err instanceof Error
        ? err.message
        : 'Could not reach the DVPPL API server.';
    notifyMatches();
  } finally {
    matchesFetching = false;
  }
}

async function fetchInitialTeams() {
  if (teamsFetching) return;
  teamsFetching = true;
  try {
    const res = await fetch(`${API_URL}/api/teams`);
    if (!res.ok) {
      throw new ApiHttpError(
        res.status,
        `Server error (${res.status}) loading teams.`,
      );
    }
    teamsCache = ((await res.json()) as Team[]).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    teamsLoading = false;
    teamsError = null;
    teamsRetryAttempt = 0;
    if (teamsRetryTimer) {
      clearTimeout(teamsRetryTimer);
      teamsRetryTimer = null;
    }
    notifyTeams();
  } catch (err) {
    if (
      isTransientRetryError(err) &&
      teamsRetryAttempt < COLD_START_RETRY_DELAYS_MS.length &&
      teamsListeners.size > 0 &&
      typeof setTimeout !== 'undefined'
    ) {
      const delay = COLD_START_RETRY_DELAYS_MS[teamsRetryAttempt];
      teamsRetryAttempt += 1;
      teamsLoading = true;
      teamsError = null;
      notifyTeams();
      if (teamsRetryTimer) clearTimeout(teamsRetryTimer);
      teamsRetryTimer = setTimeout(() => {
        teamsRetryTimer = null;
        void fetchInitialTeams();
      }, delay);
      return;
    }
    teamsLoading = false;
    teamsError =
      err instanceof Error
        ? err.message
        : 'Could not reach the DVPPL API server.';
    notifyTeams();
  } finally {
    teamsFetching = false;
  }
}

function ensureMatchesSubscription() {
  if (!onlineListenerAttached && typeof window !== 'undefined') {
    onlineListenerAttached = true;
    window.addEventListener('online', () => {
      void flushOfflineQueue();
    });
  }
  if (matchesStarted) {
    if (matchesError || (matchesLoading && !matchesFetching && !matchesRetryTimer)) {
      matchesRetryAttempt = 0;
      matchesLoading = true;
      matchesError = null;
      void fetchInitialMatches();
    }
    return;
  }
  matchesStarted = true;
  void fetchInitialMatches();
  connectMatchesListSse();
}

function ensureTeamsSubscription() {
  if (teamsStarted) {
    if (teamsError || (teamsLoading && !teamsFetching && !teamsRetryTimer)) {
      teamsRetryAttempt = 0;
      teamsLoading = true;
      teamsError = null;
      void fetchInitialTeams();
    }
    return;
  }
  teamsStarted = true;
  void fetchInitialTeams();
}

async function fetchInitialSeasons() {
  if (seasonsFetching) return;
  seasonsFetching = true;
  try {
    const res = await fetch(`${API_URL}/api/seasons`);
    if (!res.ok) {
      throw new ApiHttpError(
        res.status,
        `Server error (${res.status}) loading seasons.`,
      );
    }
    seasonsCache = sortSeasons((await res.json()) as Season[]);
    seasonsLoading = false;
    seasonsError = null;
    seasonsRetryAttempt = 0;
    if (seasonsRetryTimer) {
      clearTimeout(seasonsRetryTimer);
      seasonsRetryTimer = null;
    }
    notifySeasons();
  } catch (err) {
    if (
      isTransientRetryError(err) &&
      seasonsRetryAttempt < COLD_START_RETRY_DELAYS_MS.length &&
      seasonsListeners.size > 0 &&
      typeof setTimeout !== 'undefined'
    ) {
      const delay = COLD_START_RETRY_DELAYS_MS[seasonsRetryAttempt];
      seasonsRetryAttempt += 1;
      seasonsLoading = true;
      seasonsError = null;
      notifySeasons();
      if (seasonsRetryTimer) clearTimeout(seasonsRetryTimer);
      seasonsRetryTimer = setTimeout(() => {
        seasonsRetryTimer = null;
        void fetchInitialSeasons();
      }, delay);
      return;
    }
    seasonsLoading = false;
    seasonsError =
      err instanceof Error
        ? err.message
        : 'Could not reach the DVPPL API server.';
    notifySeasons();
  } finally {
    seasonsFetching = false;
  }
}

function ensureSeasonsSubscription() {
  if (seasonsStarted) {
    if (seasonsError || (seasonsLoading && !seasonsFetching && !seasonsRetryTimer)) {
      seasonsRetryAttempt = 0;
      seasonsLoading = true;
      seasonsError = null;
      void fetchInitialSeasons();
    }
    return;
  }
  seasonsStarted = true;
  void fetchInitialSeasons();
}

async function fetchInitialSponsors() {
  if (sponsorsFetching) return;
  sponsorsFetching = true;
  try {
    const res = await fetch(`${API_URL}/api/sponsors`);
    if (!res.ok) {
      throw new ApiHttpError(
        res.status,
        `Server error (${res.status}) loading sponsors.`,
      );
    }
    const fetched = (await res.json()) as SponsorAd[];
    if (Array.isArray(fetched) && fetched.length > 0) {
      sponsorsCache = sortSponsors(fetched);
    }
    sponsorsLoading = false;
    sponsorsError = null;
    sponsorsRetryAttempt = 0;
    if (sponsorsRetryTimer) {
      clearTimeout(sponsorsRetryTimer);
      sponsorsRetryTimer = null;
    }
    notifySponsors();
  } catch (err) {
    if (
      isTransientRetryError(err) &&
      sponsorsRetryAttempt < COLD_START_RETRY_DELAYS_MS.length &&
      sponsorsListeners.size > 0 &&
      typeof setTimeout !== 'undefined'
    ) {
      const delay = COLD_START_RETRY_DELAYS_MS[sponsorsRetryAttempt];
      sponsorsRetryAttempt += 1;
      sponsorsLoading = true;
      sponsorsError = null;
      notifySponsors();
      if (sponsorsRetryTimer) clearTimeout(sponsorsRetryTimer);
      sponsorsRetryTimer = setTimeout(() => {
        sponsorsRetryTimer = null;
        void fetchInitialSponsors();
      }, delay);
      return;
    }
    sponsorsLoading = false;
    sponsorsError =
      err instanceof Error
        ? err.message
        : 'Could not reach the DVPPL API server.';
    notifySponsors();
  } finally {
    sponsorsFetching = false;
  }
}

function ensureSponsorsSubscription() {
  if (sponsorsStarted) {
    if (sponsorsError || (sponsorsLoading && !sponsorsFetching && !sponsorsRetryTimer)) {
      sponsorsRetryAttempt = 0;
      sponsorsLoading = true;
      sponsorsError = null;
      void fetchInitialSponsors();
    }
    return;
  }
  sponsorsStarted = true;
  void fetchInitialSponsors();
}

export function retryFailedInitialLoads() {
  if (matchesListeners.size > 0 && matchesError) {
    matchesRetryAttempt = 0;
    matchesLoading = true;
    matchesError = null;
    notifyMatches();
    void fetchInitialMatches();
    if (!matchesSse) connectMatchesListSse();
  }
  if (teamsListeners.size > 0 && teamsError) {
    teamsRetryAttempt = 0;
    teamsLoading = true;
    teamsError = null;
    notifyTeams();
    void fetchInitialTeams();
  }
  if (seasonsListeners.size > 0 && seasonsError) {
    seasonsRetryAttempt = 0;
    seasonsLoading = true;
    seasonsError = null;
    notifySeasons();
    void fetchInitialSeasons();
  }
  if (sponsorsListeners.size > 0 && sponsorsError) {
    sponsorsRetryAttempt = 0;
    sponsorsLoading = true;
    sponsorsError = null;
    notifySponsors();
    void fetchInitialSponsors();
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event('dvppl:retry'));
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must sign in with Google before making changes.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

function isNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return err instanceof TypeError;
}

const matchMutationLocks = new Map<string, Promise<unknown>>();

function withMatchMutationLock<T>(
  matchId: string,
  fn: () => Promise<T>,
): Promise<T> {
  const prev = matchMutationLocks.get(matchId) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  matchMutationLocks.set(matchId, next);
  return next.finally(() => {
    if (matchMutationLocks.get(matchId) === next) {
      matchMutationLocks.delete(matchId);
    }
  });
}

async function refreshMatchInCache(matchId: string): Promise<number | undefined> {
  try {
    const freshRes = await fetch(`${API_URL}/api/matches/${matchId}`);
    if (freshRes.ok) {
      const freshMatch = (await freshRes.json()) as ServerMatchDoc;
      upsertMatchInCache(freshMatch);
      return freshMatch.version;
    }
  } catch {
    // Ignore refresh errors on offline/network failure
  }
  return getMatchVersion(matchId);
}

async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'POST',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { detail?: string };
      if (errBody.detail) detail = errBody.detail;
    } catch {
      // Ignore parse error
    }
    throw new ApiHttpError(res.status, detail);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

function getMatchVersion(matchId: string): number | undefined {
  return matchesCache.find((m) => m.id === matchId)?.version;
}

async function postVersionedMatchMutation(
  matchId: string,
  endpoint: string,
  buildBody: (version: number | undefined) => unknown,
  opts: { retryOn409?: boolean } = {},
): Promise<ServerMatchDoc> {
  try {
    const updated = await apiRequest<ServerMatchDoc>(
      `/api/matches/${matchId}/${endpoint}`,
      {
        method: 'POST',
        body: buildBody(getMatchVersion(matchId)),
      },
    );
    upsertMatchInCache(updated);
    return updated;
  } catch (err) {
    if (err instanceof ApiHttpError && err.status === 409) {
      const freshVersion = await refreshMatchInCache(matchId);
      if (opts.retryOn409) {
        const retried = await apiRequest<ServerMatchDoc>(
          `/api/matches/${matchId}/${endpoint}`,
          {
            method: 'POST',
            body: buildBody(freshVersion),
          },
        );
        upsertMatchInCache(retried);
        return retried;
      }
    }
    throw err;
  }
}

export async function flushOfflineQueue(): Promise<void> {
  if (flushingQueue || offlineQueue.length === 0) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (!auth.currentUser) return;

  flushingQueue = true;
  try {
    while (offlineQueue.length > 0) {
      const next = offlineQueue[0];
      let version = getMatchVersion(next.matchId);
      if (version === undefined) {
        const freshRes = await fetch(`${API_URL}/api/matches/${next.matchId}`);
        if (freshRes.ok) {
          const freshMatch = (await freshRes.json()) as ServerMatchDoc;
          upsertMatchInCache(freshMatch);
          version = freshMatch.version;
        }
      }

      try {
        const updated = await apiRequest<ServerMatchDoc>(
          `/api/matches/${next.matchId}/ball`,
          {
            method: 'POST',
            body: { ...next.ballInput, version },
          },
        );
        offlineQueue = offlineQueue.slice(1);
        saveOfflineQueue();
        upsertMatchInCache(updated);
        notifyStatus();
      } catch (err) {
        if (isNetworkFailure(err)) {
          break;
        }
        // On 409 conflict, refresh match version and retry once
        if (err instanceof Error && err.message.toLowerCase().includes('version')) {
          const freshRes = await fetch(`${API_URL}/api/matches/${next.matchId}`);
          if (freshRes.ok) {
            const freshMatch = (await freshRes.json()) as ServerMatchDoc;
            upsertMatchInCache(freshMatch);
            continue;
          }
        }
        // Drop unrecoverable ball error so queue does not wedge forever
        offlineQueue = offlineQueue.slice(1);
        saveOfflineQueue();
        notifyStatus();
        throw err;
      }
    }
  } finally {
    flushingQueue = false;
  }
}

// ============================================================================
// SCORER MUTATIONS
// ============================================================================

export interface StartMatchInput {
  tossWinner: string;
  tossDecision: 'bat' | 'bowl';
  battingFirst: string;
  openers: [string, string];
  openingBowler: string;
}

export async function startMatch(
  matchId: string,
  config: StartMatchInput,
): Promise<void> {
  await withMatchMutationLock(matchId, () =>
    postVersionedMatchMutation(
      matchId,
      'start',
      (version) => ({ ...config, version }),
      { retryOn409: true },
    ),
  );
}

export async function startSecondInnings(
  matchId: string,
  config: { openers: [string, string]; openingBowler: string },
): Promise<void> {
  await withMatchMutationLock(matchId, () =>
    postVersionedMatchMutation(
      matchId,
      'second-innings',
      (version) => ({ ...config, version }),
      { retryOn409: true },
    ),
  );
}

function applyOptimisticBallToMatchCache(
  matchId: string,
  ballInput: BallInput,
): ServerMatchDoc | null {
  const idx = matchesCache.findIndex((m) => m.id === matchId);
  if (idx === -1) return null;
  const prevMatch = matchesCache[idx];
  const innIdx = prevMatch.currentInningsIndex;
  const currentInn = prevMatch.innings[innIdx];
  if (!currentInn || currentInn.isComplete) return null;

  try {
    const updatedInn = applyBall(currentInn, ballInput);
    matchesCache = matchesCache.map((m, i) =>
      i === idx
        ? {
            ...m,
            innings: m.innings.map((inn, j) => (j === innIdx ? updatedInn : inn)),
          }
        : m,
    );
    notifyMatches();
    return prevMatch;
  } catch {
    return null;
  }
}

export async function recordBall(
  matchId: string,
  ballInput: BallInput,
): Promise<void> {
  return withMatchMutationLock(matchId, async () => {
    const enqueueLocally = (alreadyAppliedOptimistically = false) => {
      const queued: QueuedBall = {
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        matchId,
        ballInput: { ...ballInput },
        createdAt: Date.now(),
      };
      offlineQueue = [...offlineQueue, queued];
      saveOfflineQueue();
      notifyStatus();
      if (!alreadyAppliedOptimistically) {
        applyOptimisticBallToMatchCache(matchId, ballInput);
      }
    };

    if (
      offlineQueue.length > 0 ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
      enqueueLocally(false);
      void flushOfflineQueue();
      return;
    }

    const prevSnapshot = applyOptimisticBallToMatchCache(matchId, ballInput);
    try {
      await postVersionedMatchMutation(
        matchId,
        'ball',
        (version) => ({ ...ballInput, version }),
      );
    } catch (err) {
      if (isNetworkFailure(err)) {
        enqueueLocally(prevSnapshot !== null);
        return;
      }
      if (prevSnapshot && !(err instanceof ApiHttpError && err.status === 409)) {
        upsertMatchInCache(prevSnapshot);
      }
      throw err;
    }
  });
}

export async function undoLastBall(matchId: string): Promise<boolean> {
  return withMatchMutationLock(matchId, async () => {
    // If there are unsynced offline balls for this match, pop the last queued one first
    const lastQueuedIdx = [...offlineQueue]
      .reverse()
      .findIndex((q) => q.matchId === matchId);
    if (lastQueuedIdx !== -1) {
      const actualIdx = offlineQueue.length - 1 - lastQueuedIdx;
      offlineQueue = offlineQueue.filter((_, i) => i !== actualIdx);
      saveOfflineQueue();
      notifyStatus();
      await fetchInitialMatches();
      return true;
    }

    await postVersionedMatchMutation(
      matchId,
      'undo',
      (version) => ({ version }),
    );
    return true;
  });
}

export function canUndoLastBall(matchId: string): boolean {
  if (offlineQueue.some((q) => q.matchId === matchId)) return true;
  const match = matchesCache.find((m) => m.id === matchId);
  if (!match || !match.balls) return false;
  return match.balls.some((b) => b.inningsIndex === match.currentInningsIndex);
}

export async function changeBowler(
  matchId: string,
  bowlerId: string,
): Promise<void> {
  await withMatchMutationLock(matchId, () =>
    postVersionedMatchMutation(
      matchId,
      'bowler',
      (version) => ({ bowlerId, version }),
      { retryOn409: true },
    ),
  );
}

export async function endInnings(matchId: string): Promise<void> {
  await withMatchMutationLock(matchId, () =>
    postVersionedMatchMutation(
      matchId,
      'end-innings',
      (version) => ({ version }),
      { retryOn409: true },
    ),
  );
}

export async function endMatch(matchId: string): Promise<void> {
  await withMatchMutationLock(matchId, () =>
    postVersionedMatchMutation(
      matchId,
      'end-match',
      (version) => ({ version }),
      { retryOn409: true },
    ),
  );
}

export async function revertMatchToUpcoming(matchId: string): Promise<void> {
  await withMatchMutationLock(matchId, async () => {
    await postVersionedMatchMutation(
      matchId,
      'revert-to-upcoming',
      (version) => ({ version }),
      { retryOn409: true },
    );
    const before = offlineQueue.length;
    offlineQueue = offlineQueue.filter((q) => q.matchId !== matchId);
    if (offlineQueue.length !== before) {
      saveOfflineQueue();
      notifyStatus();
    }
  });
}

// ============================================================================
// ADMIN CRUD MUTATIONS
// ============================================================================

export async function addTeam(input: {
  name: string;
  village: string;
  shortName?: string;
  color?: string;
}): Promise<Team> {
  const created = await apiRequest<Team>('/api/teams', {
    method: 'POST',
    body: input,
  });
  await fetchInitialTeams();
  return created;
}

export async function updateTeam(
  teamId: string,
  input: { name: string; village: string; shortName?: string; color?: string },
): Promise<void> {
  await apiRequest<Team>(`/api/teams/${teamId}`, {
    method: 'PUT',
    body: input,
  });
  await Promise.all([fetchInitialTeams(), fetchInitialMatches()]);
}

export async function removeTeam(teamId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/api/teams/${teamId}`, {
    method: 'DELETE',
  });
  await fetchInitialTeams();
}

export async function addPlayer(
  teamId: string,
  input: {
    name: string;
    role?: PlayerRole;
    isCaptain?: boolean;
    isViceCaptain?: boolean;
    isWicketkeeper?: boolean;
  },
): Promise<Player | null> {
  const created = await apiRequest<Player>(`/api/teams/${teamId}/players`, {
    method: 'POST',
    body: {
      name: input.name,
      role: input.role ?? 'BAT',
      ...(input.isCaptain ? { isCaptain: true } : {}),
      ...(input.isViceCaptain ? { isViceCaptain: true } : {}),
      ...(input.isWicketkeeper ? { isWicketkeeper: true } : {}),
    },
  });
  await Promise.all([fetchInitialTeams(), fetchInitialMatches()]);
  return created;
}

export async function updatePlayer(
  teamId: string,
  playerId: string,
  input: {
    name: string;
    role: PlayerRole;
    isCaptain?: boolean;
    isViceCaptain?: boolean;
    isWicketkeeper?: boolean;
  },
): Promise<void> {
  await apiRequest<Team>(`/api/teams/${teamId}/players/${playerId}`, {
    method: 'PUT',
    body: input,
  });
  await fetchInitialTeams();
}

export async function removePlayer(
  teamId: string,
  playerId: string,
): Promise<void> {
  await apiRequest<{ deleted: boolean }>(
    `/api/teams/${teamId}/players/${playerId}`,
    { method: 'DELETE' },
  );
  await fetchInitialTeams();
}

export async function addSeason(input: {
  name: string;
  year: number;
  status: SeasonStatus;
  description?: string;
  teamIds?: string[];
  teamGroups?: Record<string, string>;
}): Promise<Season> {
  const created = await apiRequest<Season>('/api/seasons', {
    method: 'POST',
    body: input,
  });
  await fetchInitialSeasons();
  return created;
}

export async function updateSeason(
  seasonId: string,
  input: {
    name: string;
    year: number;
    status: SeasonStatus;
    description?: string;
    teamIds?: string[];
    teamGroups?: Record<string, string>;
  },
): Promise<Season> {
  const updated = await apiRequest<Season>(`/api/seasons/${seasonId}`, {
    method: 'PUT',
    body: input,
  });
  await fetchInitialSeasons();
  return updated;
}

export async function removeSeason(seasonId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/api/seasons/${seasonId}`, {
    method: 'DELETE',
  });
  await fetchInitialSeasons();
}

export async function addMatch(input: {
  teamAId: string;
  teamBId: string;
  startTime: string;
  seasonId?: string;
  venue?: string;
  stage?: string;
  group?: string;
}): Promise<Match | null> {
  const created = await apiRequest<ServerMatchDoc>('/api/matches', {
    method: 'POST',
    body: input,
  });
  upsertMatchInCache(created);
  await fetchInitialMatches();
  return matchesCache.find((m) => m.id === created.id) ?? created;
}

export async function updateMatch(
  matchId: string,
  input: {
    teamAId: string;
    teamBId: string;
    startTime: string;
    seasonId?: string;
    venue?: string;
    stage?: string;
    group?: string;
  },
): Promise<void> {
  const updated = await apiRequest<ServerMatchDoc>(`/api/matches/${matchId}`, {
    method: 'PUT',
    body: input,
  });
  upsertMatchInCache(updated);
  await fetchInitialMatches();
}

export async function removeMatch(matchId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/api/matches/${matchId}`, {
    method: 'DELETE',
  });
  matchesCache = matchesCache.filter((m) => m.id !== matchId);
  notifyMatches();
  await fetchInitialMatches();
}

export async function addSponsor(input: {
  name: string;
  label?: string;
  tagline?: string;
  imageUrl?: string;
  linkUrl?: string;
  handle?: string;
  order?: number;
}): Promise<SponsorAd> {
  const created = await apiRequest<SponsorAd>('/api/sponsors', {
    method: 'POST',
    body: input,
  });
  await fetchInitialSponsors();
  return created;
}

export async function updateSponsor(
  sponsorId: string,
  input: {
    name: string;
    label?: string;
    tagline?: string;
    imageUrl?: string;
    linkUrl?: string;
    handle?: string;
    order?: number;
  },
): Promise<SponsorAd> {
  const updated = await apiRequest<SponsorAd>(`/api/sponsors/${sponsorId}`, {
    method: 'PUT',
    body: input,
  });
  await fetchInitialSponsors();
  return updated;
}

export async function removeSponsor(sponsorId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/api/sponsors/${sponsorId}`, {
    method: 'DELETE',
  });
  sponsorsCache = sponsorsCache.filter((sp) => sp.id !== sponsorId);
  notifySponsors();
  if (sponsorsCache.length === 0) {
    sponsorsCache = sortSponsors(DEFAULT_SPONSORS);
    notifySponsors();
  }
}

// ============================================================================
// SEED SAMPLE DATA (Admin only when teams collection is empty)
// ============================================================================

export async function seedSampleData(): Promise<void> {
  await apiRequest('/api/admin/seed', { method: 'POST' });
  await Promise.all([
    fetchInitialSeasons(),
    fetchInitialTeams(),
    fetchInitialMatches(),
  ]);
}

// ============================================================================
// NO-OP DEMO TICKER EXPORTS (signature compatibility)
// ============================================================================

export function startDemoTicker() {}
export function stopDemoTicker() {}
export function toggleDemoTicker() {}
export function resetDemoLiveMatch() {}

export function useDemoTicker() {
  return {
    isRunning: false,
    toggleDemoTicker,
    startDemoTicker,
    stopDemoTicker,
  };
}

// ============================================================================
// READ & STATUS HOOKS
// ============================================================================

export function useConnectionStatus() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    const listener = () => setVersion((v) => v + 1);
    statusListeners.add(listener);
    return () => {
      statusListeners.delete(listener);
    };
  }, []);

  return {
    reconnecting,
    pendingBallsCount: offlineQueue.length,
  };
}

export function useMatches() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    const listener = () => setVersion((v) => v + 1);
    matchesListeners.add(listener);
    ensureMatchesSubscription();
    setVersion((v) => v + 1);
    return () => {
      matchesListeners.delete(listener);
    };
  }, []);

  return {
    matches: matchesCache as Match[],
    loading: matchesLoading,
    error: matchesError,
  };
}

export function useLiveMatch() {
  const { matches, loading, error } = useMatches();

  const liveMatch = matches.find((m) => m.status === 'live') ?? null;
  const lastCompletedMatch =
    !liveMatch && lastFinishedLiveMatchId
      ? matches.find((m) => m.id === lastFinishedLiveMatchId) ?? null
      : null;

  const upcomingMatches = matches
    .filter((m) => m.status === 'upcoming')
    .sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );
  const nextMatch = upcomingMatches[0] ?? null;

  return {
    liveMatch,
    lastCompletedMatch,
    nextMatch,
    loading,
    error,
    resetDemo: resetDemoLiveMatch,
  };
}

export function useTeams() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    const listener = () => setVersion((v) => v + 1);
    teamsListeners.add(listener);
    ensureTeamsSubscription();
    setVersion((v) => v + 1);
    return () => {
      teamsListeners.delete(listener);
    };
  }, []);

  return {
    teams: teamsCache,
    loading: teamsLoading,
    error: teamsError,
  };
}

export function useSeasons() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    const listener = () => setVersion((v) => v + 1);
    seasonsListeners.add(listener);
    ensureSeasonsSubscription();
    setVersion((v) => v + 1);
    return () => {
      seasonsListeners.delete(listener);
    };
  }, []);

  const activeSeason = getDefaultActiveSeason(seasonsCache);

  return {
    seasons: seasonsCache,
    activeSeason,
    loading: seasonsLoading,
    error: seasonsError,
  };
}

export function useSponsors() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    const listener = () => setVersion((v) => v + 1);
    sponsorsListeners.add(listener);
    ensureSponsorsSubscription();
    ensureMatchesSubscription();
    setVersion((v) => v + 1);
    return () => {
      sponsorsListeners.delete(listener);
    };
  }, []);

  return {
    sponsors: sponsorsCache,
    loading: sponsorsLoading,
    error: sponsorsError,
  };
}

export function useSeasonData(seasonId?: string) {
  const {
    seasons,
    activeSeason,
    loading: seasonsLoadingState,
    error: seasonsErrorState,
  } = useSeasons();
  const { matches, loading: matchesLoading, error: matchesError } = useMatches();
  const { teams, loading: teamsLoading, error: teamsError } = useTeams();

  const selectedSeason = useMemo(() => {
    if (seasons.length === 0) return null;
    if (seasonId) {
      const exact = seasons.find((s) => s.id === seasonId);
      if (exact) return exact;
    }
    return activeSeason ?? seasons[0];
  }, [seasons, activeSeason, seasonId]);

  const seasonMatches = useMemo(() => {
    if (!selectedSeason) return matches;
    return filterMatchesBySeason(matches, selectedSeason.id, seasons);
  }, [matches, selectedSeason, seasons]);

  const seasonTeams = useMemo(
    () => getSeasonTeams(teams, selectedSeason, seasonMatches, seasons),
    [teams, selectedSeason, seasonMatches, seasons],
  );

  const standings = useMemo(
    () => computeStandings(seasonTeams, seasonMatches),
    [seasonTeams, seasonMatches],
  );

  const groupSections = useMemo(
    () => buildSeasonGroupSections(selectedSeason, seasonTeams, seasonMatches),
    [selectedSeason, seasonTeams, seasonMatches],
  );

  const stats = useMemo(
    () => computeTournamentStats(seasonTeams, seasonMatches),
    [seasonTeams, seasonMatches],
  );

  return {
    seasons,
    season: selectedSeason,
    matches: seasonMatches,
    teams: seasonTeams,
    allTeams: teams,
    standings,
    groupSections,
    stats,
    loading: seasonsLoadingState || matchesLoading || teamsLoading,
    error: seasonsErrorState ?? matchesError ?? teamsError,
  };
}

export function useStandings() {
  const { matches, loading: matchesLoading, error: matchesError } = useMatches();
  const { teams, loading: teamsLoading, error: teamsError } = useTeams();

  const standings = useMemo(
    () => computeStandings(teams, matches),
    [teams, matches],
  );

  return {
    standings,
    loading: matchesLoading || teamsLoading,
    error: matchesError ?? teamsError,
  };
}

export function useTeam(teamId: string | undefined) {
  const { matches, loading: matchesLoading, error: matchesError } = useMatches();
  const { teams, loading: teamsLoading, error: teamsError } = useTeams();

  const team = useMemo(
    () => (teamId ? teams.find((t) => t.id === teamId) ?? null : null),
    [teams, teamId],
  );

  const teamMatches = useMemo(() => {
    if (!teamId) return [];
    return matches
      .filter((m) => m.teamAId === teamId || m.teamBId === teamId)
      .sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
      );
  }, [matches, teamId]);

  const standing = useMemo(() => {
    if (!teamId) return null;
    return (
      computeStandings(teams, matches).find((s) => s.teamId === teamId) ?? null
    );
  }, [teams, matches, teamId]);

  return {
    team,
    players: team?.players ?? [],
    matches: teamMatches,
    standing,
    loading: matchesLoading || teamsLoading,
    error: matchesError ?? teamsError,
  };
}

export function useTournamentStats() {
  const { matches, loading: matchesLoading, error: matchesError } = useMatches();
  const { teams, loading: teamsLoading, error: teamsError } = useTeams();

  const stats = useMemo(
    () => computeTournamentStats(teams, matches),
    [teams, matches],
  );

  return {
    stats,
    loading: matchesLoading || teamsLoading,
    error: matchesError ?? teamsError,
  };
}

/**
 * Overlay data hook for /overlay and /overlay/:matchId.
 * - With matchId: subscribes ONLY to /api/stream/matches/:matchId and retains
 *   last known state if SSE drops, returning notFound=true if 404.
 * - Without matchId: tracks live match (or next upcoming match) via /api/stream/matches.
 */
export function useOverlayMatch(matchId?: string) {
  const { teams } = useTeams();
  const [singleMatch, setSingleMatch] = useState<Match | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [autoVersion, setAutoVersion] = useState(0);
  const lastAutoMatchRef = useRef<Match | null>(null);

  useEffect(() => {
    if (!matchId) {
      setSingleMatch(null);
      setNotFound(false);
      const listener = () => setAutoVersion((v) => v + 1);
      matchesListeners.add(listener);
      ensureMatchesSubscription();
      setAutoVersion((v) => v + 1);
      return () => {
        matchesListeners.delete(listener);
      };
    }

    let cancelled = false;
    let es: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    setNotFound(false);

    const connectStream = () => {
      if (cancelled || typeof EventSource === 'undefined') return;
      es = new EventSource(`${API_URL}/api/stream/matches/${matchId}`);

      es.addEventListener('match', (evt) => {
        if (cancelled) return;
        const hadError = attempt > 0;
        attempt = 0;
        try {
          const parsed = JSON.parse((evt as MessageEvent).data) as Match;
          setSingleMatch(parsed);
          setNotFound(false);
          if (hadError && teamsCache.length === 0) {
            void fetchInitialTeams();
          }
        } catch {
          // Ignore malformed payload
        }
      });

      es.onerror = () => {
        es?.close();
        es = null;
        if (cancelled) return;
        const delay = Math.min(30000, 1000 * 2 ** attempt);
        attempt += 1;
        reconnectTimer = setTimeout(connectStream, delay);
      };
    };

    void (async () => {
      try {
        const res = await fetch(`${API_URL}/api/matches/${matchId}`);
        if (cancelled) return;
        if (res.status === 404) {
          setNotFound(true);
          setSingleMatch(null);
          return;
        }
        if (res.ok) {
          const doc = (await res.json()) as Match;
          if (!cancelled) {
            setSingleMatch(doc);
            setNotFound(false);
          }
        }
      } catch {
        // Keep last known score and let SSE reconnect silently
      }
      if (!cancelled) {
        connectStream();
      }
    })();

    const bc =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel('dvppl-matches-sync')
        : null;
    if (bc) {
      bc.onmessage = (evt: MessageEvent) => {
        if (cancelled) return;
        const data = evt.data as
          | { type: 'upsert'; match: Match }
          | { type: 'replace'; matches: Match[] }
          | { type: 'delete'; id: string }
          | undefined;
        if (!data) return;
        if (data.type === 'upsert' && data.match?.id === matchId) {
          setSingleMatch(data.match);
          setNotFound(false);
        } else if (data.type === 'replace' && Array.isArray(data.matches)) {
          const found = data.matches.find((m) => m.id === matchId);
          if (found) {
            setSingleMatch(found);
            setNotFound(false);
          }
        } else if (data.type === 'delete' && data.id === matchId) {
          setNotFound(true);
          setSingleMatch(null);
        }
      };
    }

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      es?.close();
      bc?.close();
    };
  }, [matchId]);

  const autoState = useMemo(() => {
    if (matchId) return { match: null as Match | null, nextMatch: null as Match | null };
    const all = matchesCache as Match[];
    const live = all.find((m) => m.status === 'live') ?? null;
    const finished =
      !live && lastFinishedLiveMatchId
        ? all.find((m) => m.id === lastFinishedLiveMatchId) ?? null
        : null;
    const resolved = live ?? finished;
    if (resolved) {
      lastAutoMatchRef.current = resolved;
    } else if (matchesCache.length > 0 && !live && !finished) {
      // Matches loaded and none is currently live -> clear stale live ref so next upcoming can show
      lastAutoMatchRef.current = null;
    }
    const upcoming = all
      .filter((m) => m.status === 'upcoming')
      .sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
      );
    return {
      match: resolved ?? lastAutoMatchRef.current,
      nextMatch: upcoming[0] ?? null,
    };
  }, [matchId, autoVersion]);

  if (matchId) {
    return {
      match: singleMatch,
      nextMatch: null as Match | null,
      teams,
      notFound,
    };
  }

  return {
    match: autoState.match,
    nextMatch: autoState.nextMatch,
    teams,
    notFound: false,
  };
}

export function usePlayerHistories() {
  const { matches } = useMatches();
  const { teams } = useTeams();
  const [histories, setHistories] = useState<PlayerHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    const onRetry = () => setRetryTick((v) => v + 1);
    window.addEventListener('dvppl:retry', onRetry);
    return () => window.removeEventListener('dvppl:retry', onRetry);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const res = await fetchResponseWithRetry(
          `${API_URL}/api/players/history`,
          'player history',
          () => cancelled,
        );
        if (cancelled) return;
        if (!res.ok) {
          throw new Error(`Server error (${res.status}) loading player history.`);
        }
        const data = (await res.json()) as PlayerHistory[];
        if (!cancelled) {
          setHistories(data);
          setError(null);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load player history.',
          );
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [matches, teams, retryTick]);

  return { histories, loading, error };
}

export function usePlayerHistory(playerId: string | undefined) {
  const { matches } = useMatches();
  const { teams } = useTeams();
  const [playerHistory, setPlayerHistory] = useState<PlayerHistory | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    const onRetry = () => setRetryTick((v) => v + 1);
    window.addEventListener('dvppl:retry', onRetry);
    return () => window.removeEventListener('dvppl:retry', onRetry);
  }, []);

  useEffect(() => {
    if (!playerId) {
      setPlayerHistory(null);
      setNotFound(true);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setNotFound(false);
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const res = await fetchResponseWithRetry(
          `${API_URL}/api/players/${playerId}/history`,
          'player history',
          () => cancelled,
        );
        if (cancelled) return;
        if (res.status === 404) {
          setPlayerHistory(null);
          setNotFound(true);
          setError(null);
          setLoading(false);
          return;
        }
        if (!res.ok) {
          throw new Error(`Server error (${res.status}) loading player history.`);
        }
        const data = (await res.json()) as PlayerHistory;
        if (!cancelled) {
          setPlayerHistory(data);
          setNotFound(false);
          setError(null);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load player history.',
          );
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [playerId, matches, teams, retryTick]);

  return { playerHistory, notFound, loading, error };
}

export function useMatchSummary(matchId: string | undefined) {
  const { matches, loading: matchesLoading } = useMatches();
  const [summary, setSummary] = useState<MatchSummary | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    const onRetry = () => setRetryTick((v) => v + 1);
    window.addEventListener('dvppl:retry', onRetry);
    return () => window.removeEventListener('dvppl:retry', onRetry);
  }, []);

  const fallbackMatch = useMemo(
    () => (matchId ? matches.find((m) => m.id === matchId) ?? null : null),
    [matches, matchId],
  );

  const fallbackId = fallbackMatch?.id;
  const fallbackStatus = fallbackMatch?.status;
  const fallbackResult = fallbackMatch?.result;

  useEffect(() => {
    if (!matchId) {
      setSummary(null);
      setNotFound(true);
      setError(null);
      setLoading(false);
      return;
    }

    if (fallbackMatch && fallbackMatch.status !== 'completed') {
      setSummary(null);
      setNotFound(false);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setNotFound(false);
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const res = await fetchResponseWithRetry(
          `${API_URL}/api/matches/${matchId}/summary`,
          'match summary',
          () => cancelled,
        );
        if (cancelled) return;
        if (res.status === 404) {
          setSummary(null);
          setNotFound(!matchesLoading && !fallbackMatch);
          setError(null);
          setLoading(matchesLoading && !fallbackMatch);
          return;
        }
        if (!res.ok) {
          throw new Error(`Server error (${res.status}) loading match summary.`);
        }
        const data = (await res.json()) as MatchSummary;
        if (!cancelled) {
          setSummary(data);
          setNotFound(false);
          setError(null);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load match summary.',
          );
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    matchId,
    fallbackId,
    fallbackStatus,
    fallbackResult,
    matchesLoading,
    fallbackMatch,
    retryTick,
  ]);

  const resolvedNotFound =
    !summary && !fallbackMatch && !matchesLoading && notFound;
  const resolvedLoading =
    !summary && !fallbackMatch && (loading || matchesLoading);

  return {
    summary,
    fallbackMatch,
    notFound: resolvedNotFound,
    loading: resolvedLoading,
    error,
  };
}

export function getPlayerRoleTags(playerId: string, teams: Team[]): string {
  for (const team of teams) {
    const p = team.players.find((pl) => pl.id === playerId);
    if (!p) continue;
    const tags: string[] = [];
    if (p.isCaptain) tags.push('c');
    if (p.isViceCaptain) tags.push('vc');
    if (p.isWicketkeeper || p.role === 'WK') tags.push('wk');
    return tags.length > 0 ? `(${tags.join(', ')})` : '';
  }
  return '';
}

export function formatPlayerDisplayName(
  playerId: string,
  name: string,
  teams: Team[],
): string {
  const tags = getPlayerRoleTags(playerId, teams);
  return tags ? `${name} ${tags}` : name;
}

export function useMatchViews(matchId: string | undefined): MatchViewCounts {
  const [, setTick] = useState(0);

  useEffect(() => {
    const listener = () => setTick((v) => v + 1);
    viewsListeners.add(listener);

    if (!matchId) {
      return () => {
        viewsListeners.delete(listener);
      };
    }

    let cancelled = false;
    const shouldIncrement = !recordedViewMatchIds.has(matchId);
    if (shouldIncrement) {
      recordedViewMatchIds.add(matchId);
    }

    void (async () => {
      try {
        const res = await fetch(
          shouldIncrement
            ? `${API_URL}/api/matches/${matchId}/view`
            : `${API_URL}/api/matches/${matchId}/views`,
          {
            method: shouldIncrement ? 'POST' : 'GET',
          },
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          matchId: string;
          totalViews: number;
          liveViewers: number;
        };
        if (!cancelled) {
          viewsCache[matchId] = {
            totalViews: data.totalViews,
            liveViewers: data.liveViewers,
          };
          notifyViews();
        }
      } catch {
        // Ignore transient network errors for non-critical view count
      }
    })();

    return () => {
      cancelled = true;
      viewsListeners.delete(listener);
    };
  }, [matchId]);

  if (!matchId) return { totalViews: 0, liveViewers: 0 };
  return viewsCache[matchId] ?? { totalViews: 0, liveViewers: 0 };
}
