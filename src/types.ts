export type PlayerRole = 'BAT' | 'BOWL' | 'AR' | 'WK';

export interface Player {
  id: string;
  name: string;
  role: PlayerRole;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
  isWicketkeeper?: boolean;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  color?: string;
  village: string;
  players: Player[];
}

export interface TeamStanding {
  rank: number;
  teamId: string;
  teamName: string;
  teamShort: string;
  village: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  runsScored: number;
  oversFaced: number;
  runsConceded: number;
  oversBowled: number;
  nrr: number;
  points: number;
}

export type DeliveryType = 'normal' | 'wide' | 'noball' | 'bye' | 'legbye';

export type ExtraType = 'wide' | 'noball' | 'bye' | 'legbye';

export type WicketType = 'bowled' | 'caught' | 'runout' | 'stumped' | 'hitwicket';

export interface BallInput {
  deliveryType?: DeliveryType;
  runsOffBat?: number;
  batterRuns?: number;
  completedRuns?: number;
  overthrowRuns?: number;
  crossedAtThrow?: boolean;
  crossedAtWicket?: boolean;
  extraType?: ExtraType;
  extraRuns?: number;
  additionalRuns?: number;
  isWicket?: boolean;
  wicketType?: WicketType;
  dismissedBatterId?: string;
  fielderId?: string;
  fielderName?: string;
  nextBatterId?: string;
  commentary?: string;
}

export interface BallEvent {
  id: string;
  over: number;
  ballInOver: number;
  overLabel: string;
  deliveryType?: DeliveryType;
  legalBall?: boolean;
  runsOffBat: number;
  batterRuns?: number;
  completedRuns?: number;
  overthrowRuns?: number;
  wideRuns?: number;
  noBallRuns?: number;
  byeRuns?: number;
  legByeRuns?: number;
  extraType?: ExtraType;
  extraRuns: number;
  totalRuns: number;
  isWicket: boolean;
  wicketType?: WicketType;
  dismissedBatterId?: string;
  fielderId?: string;
  fielderName?: string;
  crossedAtWicket?: boolean;
  batterId: string;
  batterName: string;
  bowlerId: string;
  bowlerName: string;
  chipLabel: string;
  commentary: string;
  timestamp: number;
}

export interface Batter {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissal?: string;
}

export interface Bowler {
  playerId: string;
  name: string;
  balls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
}

export interface InningsExtras {
  wides: number;
  noBalls: number;
  byes: number;
  legByes?: number;
  total: number;
}

export interface Innings {
  inningsNumber: 1 | 2;
  battingTeamId: string;
  battingTeamName: string;
  battingTeamShort: string;
  bowlingTeamId: string;
  bowlingTeamName: string;
  bowlingTeamShort: string;
  runs: number;
  wickets: number;
  balls: number;
  maxOvers: number;
  extras: InningsExtras;
  target?: number;
  batters: Batter[];
  strikerId: string;
  nonStrikerId: string;
  bowlers: Bowler[];
  currentBowlerId: string;
  nextBatterIndex: number;
  battingOrder: { playerId: string; name: string }[];
  bowlingOrder: { playerId: string; name: string }[];
  recentBalls: BallEvent[];
  isComplete: boolean;
}

export type MatchStatus = 'completed' | 'live' | 'upcoming';

export type SeasonStatus = 'active' | 'upcoming' | 'completed';

export interface Season {
  id: string;
  name: string;
  year: number;
  status: SeasonStatus;
  description?: string;
  teamIds?: string[];
  teamGroups?: Record<string, string>;
  createdAt?: string;
}

export interface SponsorAd {
  id: string;
  name: string;
  label: string;
  tagline?: string;
  imageUrl?: string;
  linkUrl?: string;
  handle?: string;
  order?: number;
  createdAt?: string;
}

export interface Match {
  id: string;
  seasonId?: string;
  matchNumber: number;
  stage: string;
  group?: string;
  status: MatchStatus;
  teamAId: string;
  teamAName: string;
  teamAShort: string;
  teamBId: string;
  teamBName: string;
  teamBShort: string;
  venue: string;
  startTime: string;
  tossWinner?: string;
  tossDecision?: 'bat' | 'bowl';
  innings: Innings[];
  currentInningsIndex: number;
  result?: string;
  winnerTeamId?: string;
}

export interface PlayerHistoryMatch {
  matchId: string;
  seasonId?: string;
  matchNumber: number;
  stage: string;
  status: MatchStatus;
  startTime: string;
  teamId: string;
  teamShort: string;
  opponentId: string;
  opponentName: string;
  opponentShort: string;
  result?: string | null;
  didWin: boolean;
  batted: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissal?: string | null;
  bowled: boolean;
  ballsBowled: number;
  oversBowled: string;
  runsConceded: number;
  wickets: number;
  maidens: number;
}

export interface PlayerHistory {
  playerId: string;
  name: string;
  teamId: string;
  teamName: string;
  teamShort: string;
  role: PlayerRole;
  isCaptain: boolean;
  isViceCaptain?: boolean;
  isWicketkeeper?: boolean;
  matchesPlayed: number;
  inningsBatted: number;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  highScore: number;
  highScoreNotOut: boolean;
  notOuts: number;
  battingAverage: number;
  strikeRate: number;
  inningsBowled: number;
  ballsBowled: number;
  oversBowled: string;
  runsConceded: number;
  wickets: number;
  maidens: number;
  wides: number;
  noBalls: number;
  economy: number;
  bestBowlingWickets: number;
  bestBowlingRuns: number;
  history: PlayerHistoryMatch[];
  updatedAt?: string;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  overLabel: string;
  batterId: string;
  batterName: string;
  wicketType: string;
}

export interface MatchSummaryInnings {
  inningsNumber: 1 | 2;
  battingTeamId: string;
  battingTeamName: string;
  battingTeamShort: string;
  bowlingTeamId: string;
  bowlingTeamName: string;
  bowlingTeamShort: string;
  runs: number;
  wickets: number;
  balls: number;
  overs: string;
  runRate: number;
  target?: number;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    other: number;
    total: number;
  };
  batters: Batter[];
  bowlers: Bowler[];
  fallOfWickets: FallOfWicket[];
  recentBalls: BallEvent[];
}

export interface MatchSummary {
  matchId: string;
  seasonId?: string;
  matchNumber: number;
  stage: string;
  venue: string;
  startTime: string;
  status: MatchStatus;
  teamAId: string;
  teamAName: string;
  teamAShort: string;
  teamBId: string;
  teamBName: string;
  teamBShort: string;
  group?: string;
  tossWinner?: string;
  tossDecision?: 'bat' | 'bowl';
  result?: string;
  winnerTeamId?: string;
  totals: {
    totalRuns: number;
    totalBatterRuns: number;
    totalWickets: number;
    totalBalls: number;
    totalFours: number;
    totalSixes: number;
    totalExtras: number;
    extrasBreakdown: {
      wides: number;
      noBalls: number;
      byes: number;
      legByes: number;
      other: number;
      total: number;
    };
  };
  awards: {
    manOfTheMatch: {
      playerId: string;
      name: string;
      teamId: string;
      teamShort: string;
      impactPoints: number;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      wickets: number;
      runsConceded: number;
      bowlingBalls: number;
    } | null;
    bestBatter: {
      playerId: string;
      name: string;
      teamId: string;
      teamShort: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      strikeRate: number;
      isOut?: boolean;
    } | null;
    bestBowler: {
      playerId: string;
      name: string;
      teamId: string;
      teamShort: string;
      wickets: number;
      runsConceded: number;
      balls: number;
      maidens: number;
      economy: number;
    } | null;
  };
  innings: MatchSummaryInnings[];
  ballByBallCount: number;
  updatedAt?: string;
}
