import type {
  BallEvent,
  BallInput,
  Batter,
  Bowler,
  DeliveryType,
  ExtraType,
  Innings,
} from '../types';

export const MAX_OVERS_PER_INNINGS = 10;
export const MAX_OVERS_PER_BOWLER = 2;
export const MAX_BALLS_PER_BOWLER = MAX_OVERS_PER_BOWLER * 6;

export interface DeliveryAllocation {
  deliveryType: DeliveryType;
  legalBall: boolean;
  batterRuns: number;
  completedRuns: number;
  overthrowRuns: number;
  wideRuns: number;
  noBallRuns: number;
  byeRuns: number;
  legByeRuns: number;
  extraRuns: number;
  totalRuns: number;
  bowlerRuns: number;
  rotatableRuns: number;
  extraType?: ExtraType;
}

export function formatOvers(balls: number): string {
  const completedOvers = Math.floor(balls / 6);
  const remainingBalls = balls % 6;
  return `${completedOvers}.${remainingBalls}`;
}

export function formatRunRate(runs: number, balls: number): string {
  if (balls <= 0) return '0.00';
  return ((runs * 6) / balls).toFixed(2);
}

export function getBowlerBalls(innings: Innings, bowlerId: string): number {
  return innings.bowlers.find((b) => b.playerId === bowlerId)?.balls ?? 0;
}

export function isBowlerMaxedOut(innings: Innings, bowlerId: string): boolean {
  return getBowlerBalls(innings, bowlerId) >= MAX_BALLS_PER_BOWLER;
}

export function canBowlerBowl(
  innings: Innings,
  bowlerId: string,
  previousOverBowlerId?: string,
): boolean {
  if (previousOverBowlerId && bowlerId === previousOverBowlerId) {
    return false;
  }
  return !isBowlerMaxedOut(innings, bowlerId);
}

export function getEligibleBowlers(
  innings: Innings,
  previousOverBowlerId?: string,
): {
  playerId: string;
  name: string;
  balls: number;
  eligible: boolean;
  reason?: string;
}[] {
  return innings.bowlingOrder.map((player) => {
    const balls = getBowlerBalls(innings, player.playerId);
    if (previousOverBowlerId && player.playerId === previousOverBowlerId) {
      return {
        playerId: player.playerId,
        name: player.name,
        balls,
        eligible: false,
        reason: 'Bowled previous over',
      };
    }
    if (balls >= MAX_BALLS_PER_BOWLER) {
      return {
        playerId: player.playerId,
        name: player.name,
        balls,
        eligible: false,
        reason: 'Max 2 overs reached',
      };
    }
    return {
      playerId: player.playerId,
      name: player.name,
      balls,
      eligible: true,
    };
  });
}

export function resolveDeliveryAllocation(ball: BallInput): DeliveryAllocation {
  if ((ball.wicketType as string | undefined) === 'lbw') {
    throw new Error('LBW dismissals are not allowed in DVPPL T10 rules.');
  }

  const deliveryType: DeliveryType =
    ball.deliveryType ?? ball.extraType ?? 'normal';

  const overthrowRuns = Math.max(0, Math.floor(ball.overthrowRuns ?? 0));
  const crossedExtra = ball.crossedAtThrow ? 1 : 0;

  if (deliveryType === 'wide') {
    const baseAdditional =
      ball.additionalRuns !== undefined
        ? Math.max(0, Math.floor(ball.additionalRuns))
        : ball.completedRuns !== undefined
          ? Math.max(0, Math.floor(ball.completedRuns))
          : Math.max(0, Math.floor(ball.extraRuns ?? 1) - 1);
    const completedRuns = baseAdditional + crossedExtra;
    const wideRuns = 1 + completedRuns + overthrowRuns;
    return {
      deliveryType,
      legalBall: false,
      batterRuns: 0,
      completedRuns,
      overthrowRuns,
      wideRuns,
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns: 0,
      extraRuns: wideRuns,
      totalRuns: wideRuns,
      bowlerRuns: wideRuns,
      rotatableRuns: wideRuns,
      extraType: 'wide',
    };
  }

  if (deliveryType === 'noball') {
    const noBallRuns =
      ball.extraRuns !== undefined &&
      ball.batterRuns === undefined &&
      ball.runsOffBat === undefined &&
      ball.completedRuns === undefined &&
      overthrowRuns === 0
        ? Math.max(1, Math.floor(ball.extraRuns))
        : 1;
    const rawBatRuns = Math.max(
      0,
      Math.floor(ball.batterRuns ?? ball.runsOffBat ?? 0),
    );
    const rawCompleted = Math.max(0, Math.floor(ball.completedRuns ?? 0));

    if (rawBatRuns > 0) {
      const completedRuns = rawBatRuns + crossedExtra;
      const batterRuns = completedRuns + overthrowRuns;
      const totalRuns = noBallRuns + batterRuns;
      return {
        deliveryType,
        legalBall: false,
        batterRuns,
        completedRuns,
        overthrowRuns,
        wideRuns: 0,
        noBallRuns,
        byeRuns: 0,
        legByeRuns: 0,
        extraRuns: noBallRuns,
        totalRuns,
        bowlerRuns: totalRuns,
        rotatableRuns: batterRuns,
        extraType: 'noball',
      };
    }

    if (rawCompleted > 0 || overthrowRuns > 0) {
      // Law 21.15: runs without bat contact on a No Ball are credited to Byes
      const completedRuns = rawCompleted + crossedExtra;
      const byeRuns = completedRuns + overthrowRuns;
      const extraRuns = noBallRuns + byeRuns;
      return {
        deliveryType,
        legalBall: false,
        batterRuns: 0,
        completedRuns,
        overthrowRuns,
        wideRuns: 0,
        noBallRuns,
        byeRuns,
        legByeRuns: 0,
        extraRuns,
        totalRuns: extraRuns,
        bowlerRuns: noBallRuns,
        rotatableRuns: byeRuns,
        extraType: 'noball',
      };
    }

    return {
      deliveryType,
      legalBall: false,
      batterRuns: 0,
      completedRuns: 0,
      overthrowRuns: 0,
      wideRuns: 0,
      noBallRuns,
      byeRuns: 0,
      legByeRuns: 0,
      extraRuns: noBallRuns,
      totalRuns: noBallRuns,
      bowlerRuns: noBallRuns,
      rotatableRuns: 0,
      extraType: 'noball',
    };
  }

  if (deliveryType === 'bye') {
    const baseCompleted =
      ball.completedRuns !== undefined
        ? Math.max(0, Math.floor(ball.completedRuns))
        : Math.max(1, Math.floor(ball.extraRuns ?? 1));
    const completedRuns = baseCompleted + crossedExtra;
    const byeRuns = completedRuns + overthrowRuns;
    return {
      deliveryType,
      legalBall: true,
      batterRuns: 0,
      completedRuns,
      overthrowRuns,
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns,
      legByeRuns: 0,
      extraRuns: byeRuns,
      totalRuns: byeRuns,
      bowlerRuns: 0,
      rotatableRuns: byeRuns,
      extraType: 'bye',
    };
  }

  if (deliveryType === 'legbye') {
    const baseCompleted =
      ball.completedRuns !== undefined
        ? Math.max(0, Math.floor(ball.completedRuns))
        : Math.max(1, Math.floor(ball.extraRuns ?? 1));
    const completedRuns = baseCompleted + crossedExtra;
    const legByeRuns = completedRuns + overthrowRuns;
    return {
      deliveryType,
      legalBall: true,
      batterRuns: 0,
      completedRuns,
      overthrowRuns,
      wideRuns: 0,
      noBallRuns: 0,
      byeRuns: 0,
      legByeRuns,
      extraRuns: legByeRuns,
      totalRuns: legByeRuns,
      bowlerRuns: 0,
      rotatableRuns: legByeRuns,
      extraType: 'legbye',
    };
  }

  // Normal delivery
  const baseRuns = Math.max(
    0,
    Math.floor(ball.batterRuns ?? ball.runsOffBat ?? ball.completedRuns ?? 0),
  );
  const completedRuns = baseRuns + crossedExtra;
  const batterRuns = completedRuns + overthrowRuns;
  return {
    deliveryType: 'normal',
    legalBall: true,
    batterRuns,
    completedRuns,
    overthrowRuns,
    wideRuns: 0,
    noBallRuns: 0,
    byeRuns: 0,
    legByeRuns: 0,
    extraRuns: 0,
    totalRuns: batterRuns,
    bowlerRuns: batterRuns,
    rotatableRuns: batterRuns,
  };
}

function formatDismissal(
  wicketType: NonNullable<BallInput['wicketType']>,
  bowlerName: string,
  bowlerId?: string,
  fielderName?: string,
  fielderId?: string,
): string {
  const cleanFielder = fielderName?.trim();
  const sameAsBowler =
    Boolean(cleanFielder) &&
    ((fielderId && bowlerId && fielderId === bowlerId) ||
      cleanFielder?.toLowerCase() === bowlerName.toLowerCase());

  switch (wicketType) {
    case 'bowled':
      return `b ${bowlerName}`;
    case 'caught':
      if (sameAsBowler) return `c & b ${bowlerName}`;
      return cleanFielder ? `c ${cleanFielder} b ${bowlerName}` : `c sub b ${bowlerName}`;
    case 'stumped':
      return cleanFielder ? `st ${cleanFielder} b ${bowlerName}` : `st wk b ${bowlerName}`;
    case 'hitwicket':
      return `hit wkt b ${bowlerName}`;
    case 'runout':
      return cleanFielder ? `run out (${cleanFielder})` : 'run out';
  }
}

function buildChipLabel(
  alloc: DeliveryAllocation,
  isWicket: boolean,
  wicketType?: BallInput['wicketType'],
): string {
  if (isWicket) {
    return wicketType === 'runout' && alloc.totalRuns > 0
      ? `${alloc.totalRuns}+W`
      : 'W';
  }
  if (alloc.deliveryType === 'wide') {
    return alloc.wideRuns > 1 ? `Wd+${alloc.wideRuns - 1}` : 'Wd';
  }
  if (alloc.deliveryType === 'noball') {
    if (alloc.batterRuns > 0) return `Nb+${alloc.batterRuns}`;
    if (alloc.byeRuns > 0) return `Nb+B${alloc.byeRuns}`;
    return 'Nb';
  }
  if (alloc.deliveryType === 'bye') {
    return `B${alloc.byeRuns}`;
  }
  if (alloc.deliveryType === 'legbye') {
    return `LB${alloc.legByeRuns}`;
  }
  if (alloc.batterRuns === 0) return '•';
  return String(alloc.batterRuns);
}

function pluralize(count: number, word: string, plural?: string): string {
  return count === 1 ? `${count} ${word}` : `${count} ${plural ?? `${word}s`}`;
}

function buildCommentary(
  bowlerName: string,
  batterName: string,
  alloc: DeliveryAllocation,
  isWicket: boolean,
  wicketType?: BallInput['wicketType'],
  dismissedName?: string,
  fielderName?: string,
  bowlerId?: string,
  fielderId?: string,
): string {
  const cleanFielder = fielderName?.trim();
  const sameAsBowler =
    Boolean(cleanFielder) &&
    ((fielderId && bowlerId && fielderId === bowlerId) ||
      cleanFielder?.toLowerCase() === bowlerName.toLowerCase());

  if (isWicket) {
    if (wicketType === 'runout') {
      const targetName = dismissedName ?? batterName;
      const runSummary =
        alloc.totalRuns > 0
          ? ` (${pluralize(alloc.totalRuns, 'run')}${
              alloc.overthrowRuns > 0 ? ' incl. overthrows' : ''
            })`
          : '';
      if (cleanFielder) {
        return `${bowlerName} to ${batterName}, OUT (Run Out)! ${targetName} run out by ${cleanFielder}${runSummary}.`;
      }
      return `${bowlerName} to ${batterName}, OUT (Run Out)! ${targetName} caught short of the crease${runSummary}.`;
    }
    if (wicketType === 'caught' && cleanFielder) {
      return sameAsBowler
        ? `${bowlerName} to ${batterName}, OUT! Caught & bowled by ${bowlerName}.`
        : `${bowlerName} to ${batterName}, OUT! Caught by ${cleanFielder} off ${bowlerName}.`;
    }
    if (wicketType === 'stumped' && cleanFielder) {
      return `${bowlerName} to ${batterName}, OUT! Stumped by ${cleanFielder} off ${bowlerName}.`;
    }
    const desc =
      wicketType === 'bowled'
        ? 'clean bowled! Off stump goes cartwheeling'
        : wicketType === 'stumped'
          ? 'beats the outside edge and whipped off in a flash'
          : wicketType === 'hitwicket'
            ? 'hit wicket! Knocked the bails off'
            : 'skies it high and taken cleanly in the deep';
    return `${bowlerName} to ${batterName}, OUT! ${desc}.`;
  }

  const hasOverthrow = alloc.overthrowRuns > 0;

  if (alloc.deliveryType === 'wide') {
    const additional = alloc.wideRuns - 1;
    if (additional === 0) {
      return `${bowlerName} to ${batterName}, 1 wide.`;
    }
    if (hasOverthrow) {
      return `${bowlerName} to ${batterName}, wide plus ${pluralize(additional, 'run')} including overthrows (${alloc.wideRuns} wides).`;
    }
    return `${bowlerName} to ${batterName}, wide plus ${pluralize(additional, 'additional run')} (${alloc.wideRuns} wides).`;
  }

  if (alloc.deliveryType === 'noball') {
    if (alloc.batterRuns > 0) {
      return hasOverthrow
        ? `${bowlerName} to ${batterName}, no ball, ${pluralize(alloc.batterRuns, 'run')} off the bat including overthrows.`
        : `${bowlerName} to ${batterName}, no ball, ${pluralize(alloc.batterRuns, 'run')} off the bat.`;
    }
    if (alloc.byeRuns > 0) {
      return hasOverthrow
        ? `${bowlerName} to ${batterName}, no ball plus ${pluralize(alloc.byeRuns, 'bye')} including overthrows.`
        : `${bowlerName} to ${batterName}, no ball plus ${pluralize(alloc.byeRuns, 'bye')}.`;
    }
    return `${bowlerName} to ${batterName}, no ball.`;
  }

  if (alloc.deliveryType === 'bye') {
    return hasOverthrow
      ? `${bowlerName} to ${batterName}, ${pluralize(alloc.byeRuns, 'bye')} including overthrows.`
      : `${bowlerName} to ${batterName}, ${pluralize(alloc.byeRuns, 'bye')}.`;
  }

  if (alloc.deliveryType === 'legbye') {
    return hasOverthrow
      ? `${bowlerName} to ${batterName}, ${pluralize(alloc.legByeRuns, 'leg bye')} including overthrows.`
      : `${bowlerName} to ${batterName}, ${pluralize(alloc.legByeRuns, 'leg bye')}.`;
  }

  if (hasOverthrow) {
    return `${bowlerName} to ${batterName}, ${pluralize(alloc.batterRuns, 'run')} including overthrows.`;
  }
  if (alloc.batterRuns === 6) {
    return `${bowlerName} to ${batterName}, SIX! Crushed over deep mid-wicket!`;
  }
  if (alloc.batterRuns === 4) {
    return `${bowlerName} to ${batterName}, FOUR! Timed sweetly through the covers.`;
  }
  if (alloc.batterRuns === 0) {
    return `${bowlerName} to ${batterName}, dot ball.`;
  }
  return `${bowlerName} to ${batterName}, ${pluralize(alloc.batterRuns, 'run')} worked into the gap.`;
}

/**
 * Pure T10 scoring engine function following the Laws of Cricket.
 */
export function applyBall(innings: Innings, ball: BallInput): Innings {
  if (innings.isComplete) {
    return innings;
  }

  const alloc = resolveDeliveryAllocation(ball);
  const newRuns = innings.runs + alloc.totalRuns;
  const newBalls = alloc.legalBall ? innings.balls + 1 : innings.balls;

  const batters: Batter[] = innings.batters.map((b) => ({ ...b }));
  const bowlers: Bowler[] = innings.bowlers.map((b) => ({ ...b }));

  let strikerId = innings.strikerId;
  let nonStrikerId = innings.nonStrikerId;
  let nextBatterIndex = innings.nextBatterIndex;
  let newWickets = innings.wickets;

  const striker = batters.find((b) => b.playerId === strikerId);
  let currentBowler = bowlers.find(
    (b) => b.playerId === innings.currentBowlerId,
  );
  const bowlerName =
    currentBowler?.name ??
    innings.bowlingOrder.find((b) => b.playerId === innings.currentBowlerId)
      ?.name ??
    'Bowler';

  if (!currentBowler && innings.currentBowlerId) {
    currentBowler = {
      playerId: innings.currentBowlerId,
      name: bowlerName,
      balls: 0,
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
    };
    bowlers.push(currentBowler);
  }

  const strikerName = striker?.name ?? 'Batter';

  if (striker && alloc.deliveryType !== 'wide') {
    striker.balls += 1;
    striker.runs += alloc.batterRuns;
    if (alloc.overthrowRuns === 0 && alloc.batterRuns === 4) striker.fours += 1;
    if (alloc.overthrowRuns === 0 && alloc.batterRuns === 6) striker.sixes += 1;
  }

  if (currentBowler) {
    if (alloc.legalBall) currentBowler.balls += 1;
    currentBowler.runsConceded += alloc.bowlerRuns;
    if (alloc.wideRuns > 0) currentBowler.wides += alloc.wideRuns;
    if (alloc.noBallRuns > 0) currentBowler.noBalls += alloc.noBallRuns;
  }

  const isWicket = Boolean(ball.isWicket);
  const wicketType = ball.wicketType ?? 'caught';
  const originalStrikerId = strikerId;
  const originalNonStrikerId = nonStrikerId;
  const crossedAtWicket = Boolean(ball.crossedAtWicket);
  let dismissedName: string | undefined;
  const resolvedFielderId = ball.fielderId?.trim() || undefined;
  const resolvedFielderName =
    ball.fielderName?.trim() ||
    (resolvedFielderId
      ? innings.bowlingOrder.find((p) => p.playerId === resolvedFielderId)?.name
      : undefined);

  if (isWicket) {
    newWickets = Math.min(10, innings.wickets + 1);
    const dismissedId = ball.dismissedBatterId ?? strikerId;
    if (
      dismissedId !== originalStrikerId &&
      dismissedId !== originalNonStrikerId
    ) {
      throw new Error('Dismissed batter must be one of the active batters.');
    }

    const dismissedBatter = batters.find((b) => b.playerId === dismissedId);

    if (dismissedBatter) {
      dismissedBatter.isOut = true;
      dismissedBatter.dismissal = formatDismissal(
        wicketType,
        bowlerName,
        innings.currentBowlerId,
        resolvedFielderName,
        resolvedFielderId,
      );
      dismissedName = dismissedBatter.name;
    }

    if (currentBowler && wicketType !== 'runout') {
      currentBowler.wickets += 1;
    }

    let incoming: { playerId: string; name: string } | undefined;
    if (newWickets < 10) {
      if (ball.nextBatterId) {
        incoming = innings.battingOrder.find(
          (p) =>
            p.playerId === ball.nextBatterId &&
            !batters.some((b) => b.playerId === p.playerId),
        );
      }

      if (!incoming) {
        while (nextBatterIndex < innings.battingOrder.length) {
          const candidate = innings.battingOrder[nextBatterIndex];
          nextBatterIndex += 1;
          if (!batters.some((b) => b.playerId === candidate.playerId)) {
            incoming = candidate;
            break;
          }
        }
      }

      if (incoming) {
        batters.push({
          playerId: incoming.playerId,
          name: incoming.name,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          isOut: false,
        });
      }
    }

    if (wicketType === 'runout') {
      // MCC Laws 18.11 & 18.12 / Law 38:
      // 1. Completed runs (excluding wide penalty) + whether batters crossed during the
      //    incomplete run determine which active batter reached each end when the wicket fell.
      // 2. The surviving batter remains at that end; the incoming batter takes the other end.
      const completedCrosses =
        alloc.deliveryType === 'wide'
          ? alloc.completedRuns + alloc.overthrowRuns
          : alloc.rotatableRuns;
      const totalCrosses = completedCrosses + (crossedAtWicket ? 1 : 0);

      let endStriker = originalStrikerId;
      let endNonStriker = originalNonStrikerId;
      if (totalCrosses % 2 === 1) {
        [endStriker, endNonStriker] = [endNonStriker, endStriker];
      }

      if (incoming) {
        if (endStriker === dismissedId) {
          endStriker = incoming.playerId;
        } else if (endNonStriker === dismissedId) {
          endNonStriker = incoming.playerId;
        }
      }
      strikerId = endStriker;
      nonStrikerId = endNonStriker;
    } else {
      if (incoming) {
        if (dismissedId === strikerId) {
          strikerId = incoming.playerId;
        } else if (dismissedId === nonStrikerId) {
          nonStrikerId = incoming.playerId;
        }
      }
      if (alloc.rotatableRuns % 2 === 1) {
        [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
      }
    }
  } else if (alloc.rotatableRuns % 2 === 1) {
    [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
  }

  const isEndOfOver = alloc.legalBall && newBalls % 6 === 0;
  if (isEndOfOver) {
    [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
  }

  const maxBalls = innings.maxOvers * 6;
  const chaseCompleted =
    innings.target !== undefined && newRuns >= innings.target;
  const isComplete =
    newBalls >= maxBalls || newWickets >= 10 || chaseCompleted;

  let nextBowlerId = innings.currentBowlerId;
  if (isEndOfOver && !isComplete && innings.bowlingOrder.length > 1) {
    const eligible = innings.bowlingOrder.filter((p) => {
      if (p.playerId === innings.currentBowlerId) return false;
      const b = bowlers.find((entry) => entry.playerId === p.playerId);
      return (b?.balls ?? 0) < MAX_BALLS_PER_BOWLER;
    });
    if (eligible.length > 0) {
      const nextBowlerInfo = eligible[0];
      nextBowlerId = nextBowlerInfo.playerId;
      if (!bowlers.some((b) => b.playerId === nextBowlerId)) {
        bowlers.push({
          playerId: nextBowlerInfo.playerId,
          name: nextBowlerInfo.name,
          balls: 0,
          maidens: 0,
          runsConceded: 0,
          wickets: 0,
          wides: 0,
          noBalls: 0,
        });
      }
    }
  }

  const overNum = alloc.legalBall
    ? Math.floor((newBalls - 1) / 6) + 1
    : Math.floor(innings.balls / 6) + 1;
  const ballInOver = alloc.legalBall
    ? ((newBalls - 1) % 6) + 1
    : (innings.balls % 6) + 1;
  const overLabel = alloc.legalBall
    ? `${Math.floor((newBalls - 1) / 6)}.${((newBalls - 1) % 6) + 1}`
    : `${Math.floor(innings.balls / 6)}.${innings.balls % 6}`;

  const chipLabel = buildChipLabel(alloc, isWicket, wicketType);
  const commentary =
    ball.commentary ??
    buildCommentary(
      bowlerName,
      strikerName,
      alloc,
      isWicket,
      wicketType,
      dismissedName,
      resolvedFielderName,
      innings.currentBowlerId,
      resolvedFielderId,
    );

  // Only include relevant delivery fields
  const event: BallEvent = {
    id: `ball-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    over: overNum,
    ballInOver,
    overLabel,
    deliveryType: alloc.deliveryType,
    legalBall: alloc.legalBall,
    runsOffBat: alloc.batterRuns,
    ...(alloc.batterRuns > 0 ? { batterRuns: alloc.batterRuns } : {}),
    ...(alloc.completedRuns > 0 ? { completedRuns: alloc.completedRuns } : {}),
    ...(alloc.overthrowRuns > 0 ? { overthrowRuns: alloc.overthrowRuns } : {}),
    ...(alloc.wideRuns > 0 ? { wideRuns: alloc.wideRuns } : {}),
    ...(alloc.noBallRuns > 0 ? { noBallRuns: alloc.noBallRuns } : {}),
    ...(alloc.byeRuns > 0 ? { byeRuns: alloc.byeRuns } : {}),
    ...(alloc.legByeRuns > 0 ? { legByeRuns: alloc.legByeRuns } : {}),
    ...(alloc.extraType ? { extraType: alloc.extraType } : {}),
    extraRuns: alloc.extraRuns,
    totalRuns: alloc.totalRuns,
    isWicket,
    ...(isWicket
      ? {
          wicketType,
          dismissedBatterId: ball.dismissedBatterId ?? innings.strikerId,
          ...(resolvedFielderId ? { fielderId: resolvedFielderId } : {}),
          ...(resolvedFielderName ? { fielderName: resolvedFielderName } : {}),
          ...(wicketType === 'runout' && crossedAtWicket
            ? { crossedAtWicket: true }
            : {}),
        }
      : {}),
    batterId: innings.strikerId,
    batterName: strikerName,
    bowlerId: innings.currentBowlerId,
    bowlerName,
    chipLabel,
    commentary,
    timestamp: Date.now(),
  };

  return {
    ...innings,
    runs: newRuns,
    wickets: newWickets,
    balls: newBalls,
    extras: {
      wides: innings.extras.wides + alloc.wideRuns,
      noBalls: innings.extras.noBalls + alloc.noBallRuns,
      byes: innings.extras.byes + alloc.byeRuns,
      legByes: (innings.extras.legByes ?? 0) + alloc.legByeRuns,
      total: innings.extras.total + alloc.extraRuns,
    },
    batters,
    strikerId,
    nonStrikerId,
    bowlers,
    currentBowlerId: nextBowlerId,
    nextBatterIndex,
    recentBalls: [...innings.recentBalls, event],
    isComplete,
  };
}
