from __future__ import annotations

import copy
import random
import string
import time
from typing import Any

MAX_OVERS_PER_INNINGS = 10
MAX_OVERS_PER_BOWLER = 2
MAX_BALLS_PER_BOWLER = MAX_OVERS_PER_BOWLER * 6


def format_overs(balls: int) -> str:
    return f"{balls // 6}.{balls % 6}"


def get_bowler_balls(innings: dict[str, Any], bowler_id: str) -> int:
    for bowler in innings.get("bowlers", []):
        if bowler.get("playerId") == bowler_id:
            return int(bowler.get("balls", 0))
    return 0


def is_bowler_maxed_out(innings: dict[str, Any], bowler_id: str) -> bool:
    return get_bowler_balls(innings, bowler_id) >= MAX_BALLS_PER_BOWLER


def can_bowler_bowl(
    innings: dict[str, Any],
    bowler_id: str,
    previous_over_bowler_id: str | None = None,
) -> bool:
    if previous_over_bowler_id and bowler_id == previous_over_bowler_id:
        return False
    return not is_bowler_maxed_out(innings, bowler_id)


def get_eligible_bowlers(
    innings: dict[str, Any],
    previous_over_bowler_id: str | None = None,
) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for player in innings.get("bowlingOrder", []):
        pid = player["playerId"]
        balls = get_bowler_balls(innings, pid)
        if previous_over_bowler_id and pid == previous_over_bowler_id:
            results.append(
                {
                    "playerId": pid,
                    "name": player["name"],
                    "balls": balls,
                    "eligible": False,
                    "reason": "Bowled previous over",
                }
            )
        elif balls >= MAX_BALLS_PER_BOWLER:
            results.append(
                {
                    "playerId": pid,
                    "name": player["name"],
                    "balls": balls,
                    "eligible": False,
                    "reason": "Max 2 overs reached",
                }
            )
        else:
            results.append(
                {
                    "playerId": pid,
                    "name": player["name"],
                    "balls": balls,
                    "eligible": True,
                }
            )
    return results


def resolve_delivery_allocation(ball: dict[str, Any]) -> dict[str, Any]:
    if ball.get("wicketType") == "lbw":
        raise ValueError("LBW dismissals are not allowed in DVPPL T10 rules.")

    delivery_type = ball.get("deliveryType") or ball.get("extraType") or "normal"
    if delivery_type not in ("normal", "wide", "noball", "bye", "legbye"):
        raise ValueError(f"Unsupported deliveryType: {delivery_type}")

    overthrow_runs = max(0, int(ball.get("overthrowRuns") or 0))
    crossed_extra = 1 if ball.get("crossedAtThrow") else 0

    if delivery_type == "wide":
        if ball.get("additionalRuns") is not None:
            base_additional = max(0, int(ball["additionalRuns"]))
        elif ball.get("completedRuns") is not None:
            base_additional = max(0, int(ball["completedRuns"]))
        else:
            base_additional = max(0, int(ball.get("extraRuns") or 1) - 1)
        completed_runs = base_additional + crossed_extra
        wide_runs = 1 + completed_runs + overthrow_runs
        return {
            "deliveryType": "wide",
            "legalBall": False,
            "batterRuns": 0,
            "completedRuns": completed_runs,
            "overthrowRuns": overthrow_runs,
            "wideRuns": wide_runs,
            "noBallRuns": 0,
            "byeRuns": 0,
            "legByeRuns": 0,
            "extraRuns": wide_runs,
            "totalRuns": wide_runs,
            "bowlerRuns": wide_runs,
            "rotatableRuns": wide_runs,
            "extraType": "wide",
        }

    if delivery_type == "noball":
        if (
            ball.get("extraRuns") is not None
            and ball.get("batterRuns") is None
            and ball.get("runsOffBat") is None
            and ball.get("completedRuns") is None
            and overthrow_runs == 0
        ):
            no_ball_runs = max(1, int(ball["extraRuns"]))
        else:
            no_ball_runs = 1

        raw_bat = max(
            0,
            int(
                ball.get("batterRuns")
                if ball.get("batterRuns") is not None
                else (ball.get("runsOffBat") or 0)
            ),
        )
        raw_completed = max(0, int(ball.get("completedRuns") or 0))

        if raw_bat > 0:
            completed_runs = raw_bat + crossed_extra
            batter_runs = completed_runs + overthrow_runs
            total_runs = no_ball_runs + batter_runs
            return {
                "deliveryType": "noball",
                "legalBall": False,
                "batterRuns": batter_runs,
                "completedRuns": completed_runs,
                "overthrowRuns": overthrow_runs,
                "wideRuns": 0,
                "noBallRuns": no_ball_runs,
                "byeRuns": 0,
                "legByeRuns": 0,
                "extraRuns": no_ball_runs,
                "totalRuns": total_runs,
                "bowlerRuns": total_runs,
                "rotatableRuns": batter_runs,
                "extraType": "noball",
            }

        if raw_completed > 0 or overthrow_runs > 0:
            completed_runs = raw_completed + crossed_extra
            bye_runs = completed_runs + overthrow_runs
            extra_runs = no_ball_runs + bye_runs
            return {
                "deliveryType": "noball",
                "legalBall": False,
                "batterRuns": 0,
                "completedRuns": completed_runs,
                "overthrowRuns": overthrow_runs,
                "wideRuns": 0,
                "noBallRuns": no_ball_runs,
                "byeRuns": bye_runs,
                "legByeRuns": 0,
                "extraRuns": extra_runs,
                "totalRuns": extra_runs,
                "bowlerRuns": no_ball_runs,
                "rotatableRuns": bye_runs,
                "extraType": "noball",
            }

        return {
            "deliveryType": "noball",
            "legalBall": False,
            "batterRuns": 0,
            "completedRuns": 0,
            "overthrowRuns": 0,
            "wideRuns": 0,
            "noBallRuns": no_ball_runs,
            "byeRuns": 0,
            "legByeRuns": 0,
            "extraRuns": no_ball_runs,
            "totalRuns": no_ball_runs,
            "bowlerRuns": no_ball_runs,
            "rotatableRuns": 0,
            "extraType": "noball",
        }

    if delivery_type == "bye":
        if ball.get("completedRuns") is not None:
            base_completed = max(0, int(ball["completedRuns"]))
        else:
            base_completed = max(1, int(ball.get("extraRuns") or 1))
        completed_runs = base_completed + crossed_extra
        bye_runs = completed_runs + overthrow_runs
        return {
            "deliveryType": "bye",
            "legalBall": True,
            "batterRuns": 0,
            "completedRuns": completed_runs,
            "overthrowRuns": overthrow_runs,
            "wideRuns": 0,
            "noBallRuns": 0,
            "byeRuns": bye_runs,
            "legByeRuns": 0,
            "extraRuns": bye_runs,
            "totalRuns": bye_runs,
            "bowlerRuns": 0,
            "rotatableRuns": bye_runs,
            "extraType": "bye",
        }

    if delivery_type == "legbye":
        if ball.get("completedRuns") is not None:
            base_completed = max(0, int(ball["completedRuns"]))
        else:
            base_completed = max(1, int(ball.get("extraRuns") or 1))
        completed_runs = base_completed + crossed_extra
        leg_bye_runs = completed_runs + overthrow_runs
        return {
            "deliveryType": "legbye",
            "legalBall": True,
            "batterRuns": 0,
            "completedRuns": completed_runs,
            "overthrowRuns": overthrow_runs,
            "wideRuns": 0,
            "noBallRuns": 0,
            "byeRuns": 0,
            "legByeRuns": leg_bye_runs,
            "extraRuns": leg_bye_runs,
            "totalRuns": leg_bye_runs,
            "bowlerRuns": 0,
            "rotatableRuns": leg_bye_runs,
            "extraType": "legbye",
        }

    # Normal delivery
    if ball.get("batterRuns") is not None:
        base_runs = max(0, int(ball["batterRuns"]))
    elif ball.get("runsOffBat") is not None:
        base_runs = max(0, int(ball["runsOffBat"]))
    else:
        base_runs = max(0, int(ball.get("completedRuns") or 0))
    completed_runs = base_runs + crossed_extra
    batter_runs = completed_runs + overthrow_runs
    return {
        "deliveryType": "normal",
        "legalBall": True,
        "batterRuns": batter_runs,
        "completedRuns": completed_runs,
        "overthrowRuns": overthrow_runs,
        "wideRuns": 0,
        "noBallRuns": 0,
        "byeRuns": 0,
        "legByeRuns": 0,
        "extraRuns": 0,
        "totalRuns": batter_runs,
        "bowlerRuns": batter_runs,
        "rotatableRuns": batter_runs,
        "extraType": None,
    }


def _format_dismissal(
    wicket_type: str,
    bowler_name: str,
    bowler_id: str | None = None,
    fielder_name: str | None = None,
    fielder_id: str | None = None,
) -> str:
    clean_fielder = fielder_name.strip() if fielder_name else ""
    same_as_bowler = bool(clean_fielder) and (
        (bool(fielder_id) and bool(bowler_id) and fielder_id == bowler_id)
        or clean_fielder.lower() == bowler_name.lower()
    )
    if wicket_type == "bowled":
        return f"b {bowler_name}"
    if wicket_type == "caught":
        if same_as_bowler:
            return f"c & b {bowler_name}"
        return f"c {clean_fielder} b {bowler_name}" if clean_fielder else f"c sub b {bowler_name}"
    if wicket_type == "stumped":
        return f"st {clean_fielder} b {bowler_name}" if clean_fielder else f"st wk b {bowler_name}"
    if wicket_type == "hitwicket":
        return f"hit wkt b {bowler_name}"
    return f"run out ({clean_fielder})" if clean_fielder else "run out"


def _build_chip_label(
    alloc: dict[str, Any],
    is_wicket: bool,
    wicket_type: str | None = None,
) -> str:
    if is_wicket:
        if wicket_type == "runout" and alloc["totalRuns"] > 0:
            return f"{alloc['totalRuns']}+W"
        return "W"
    dtype = alloc["deliveryType"]
    if dtype == "wide":
        return f"Wd+{alloc['wideRuns'] - 1}" if alloc["wideRuns"] > 1 else "Wd"
    if dtype == "noball":
        if alloc["batterRuns"] > 0:
            return f"Nb+{alloc['batterRuns']}"
        if alloc["byeRuns"] > 0:
            return f"Nb+B{alloc['byeRuns']}"
        return "Nb"
    if dtype == "bye":
        return f"B{alloc['byeRuns']}"
    if dtype == "legbye":
        return f"LB{alloc['legByeRuns']}"
    if alloc["batterRuns"] == 0:
        return "•"
    return str(alloc["batterRuns"])


def _pluralize(count: int, word: str, plural: str | None = None) -> str:
    if count == 1:
        return f"{count} {word}"
    return f"{count} {plural or (word + 's')}"


def _build_commentary(
    bowler_name: str,
    batter_name: str,
    alloc: dict[str, Any],
    is_wicket: bool,
    wicket_type: str | None,
    dismissed_name: str | None = None,
    fielder_name: str | None = None,
    bowler_id: str | None = None,
    fielder_id: str | None = None,
) -> str:
    clean_fielder = fielder_name.strip() if fielder_name else ""
    same_as_bowler = bool(clean_fielder) and (
        (bool(fielder_id) and bool(bowler_id) and fielder_id == bowler_id)
        or clean_fielder.lower() == bowler_name.lower()
    )
    if is_wicket:
        if wicket_type == "runout":
            target_name = dismissed_name or batter_name
            run_summary = ""
            if alloc["totalRuns"] > 0:
                ot_note = " incl. overthrows" if alloc["overthrowRuns"] > 0 else ""
                run_summary = f" ({_pluralize(alloc['totalRuns'], 'run')}{ot_note})"
            if clean_fielder:
                return f"{bowler_name} to {batter_name}, OUT (Run Out)! {target_name} run out by {clean_fielder}{run_summary}."
            return f"{bowler_name} to {batter_name}, OUT (Run Out)! {target_name} caught short of the crease{run_summary}."
        if wicket_type == "caught" and clean_fielder:
            if same_as_bowler:
                return f"{bowler_name} to {batter_name}, OUT! Caught & bowled by {bowler_name}."
            return f"{bowler_name} to {batter_name}, OUT! Caught by {clean_fielder} off {bowler_name}."
        if wicket_type == "stumped" and clean_fielder:
            return f"{bowler_name} to {batter_name}, OUT! Stumped by {clean_fielder} off {bowler_name}."
        if wicket_type == "bowled":
            desc = "clean bowled! Off stump goes cartwheeling"
        elif wicket_type == "stumped":
            desc = "beats the outside edge and whipped off in a flash"
        elif wicket_type == "hitwicket":
            desc = "hit wicket! Knocked the bails off"
        else:
            desc = "skies it high and taken cleanly in the deep"
        return f"{bowler_name} to {batter_name}, OUT! {desc}."

    has_overthrow = alloc["overthrowRuns"] > 0
    dtype = alloc["deliveryType"]

    if dtype == "wide":
        additional = alloc["wideRuns"] - 1
        if additional == 0:
            return f"{bowler_name} to {batter_name}, 1 wide."
        if has_overthrow:
            return f"{bowler_name} to {batter_name}, wide plus {_pluralize(additional, 'run')} including overthrows ({alloc['wideRuns']} wides)."
        return f"{bowler_name} to {batter_name}, wide plus {_pluralize(additional, 'additional run')} ({alloc['wideRuns']} wides)."

    if dtype == "noball":
        if alloc["batterRuns"] > 0:
            if has_overthrow:
                return f"{bowler_name} to {batter_name}, no ball, {_pluralize(alloc['batterRuns'], 'run')} off the bat including overthrows."
            return f"{bowler_name} to {batter_name}, no ball, {_pluralize(alloc['batterRuns'], 'run')} off the bat."
        if alloc["byeRuns"] > 0:
            if has_overthrow:
                return f"{bowler_name} to {batter_name}, no ball plus {_pluralize(alloc['byeRuns'], 'bye')} including overthrows."
            return f"{bowler_name} to {batter_name}, no ball plus {_pluralize(alloc['byeRuns'], 'bye')}."
        return f"{bowler_name} to {batter_name}, no ball."

    if dtype == "bye":
        if has_overthrow:
            return f"{bowler_name} to {batter_name}, {_pluralize(alloc['byeRuns'], 'bye')} including overthrows."
        return f"{bowler_name} to {batter_name}, {_pluralize(alloc['byeRuns'], 'bye')}."

    if dtype == "legbye":
        if has_overthrow:
            return f"{bowler_name} to {batter_name}, {_pluralize(alloc['legByeRuns'], 'leg bye')} including overthrows."
        return f"{bowler_name} to {batter_name}, {_pluralize(alloc['legByeRuns'], 'leg bye')}."

    if has_overthrow:
        return f"{bowler_name} to {batter_name}, {_pluralize(alloc['batterRuns'], 'run')} including overthrows."
    if alloc["batterRuns"] == 6:
        return f"{bowler_name} to {batter_name}, SIX! Crushed over deep mid-wicket!"
    if alloc["batterRuns"] == 4:
        return f"{bowler_name} to {batter_name}, FOUR! Timed sweetly through the covers."
    if alloc["batterRuns"] == 0:
        return f"{bowler_name} to {batter_name}, dot ball."
    return f"{bowler_name} to {batter_name}, {_pluralize(alloc['batterRuns'], 'run')} worked into the gap."


def apply_ball(innings: dict[str, Any], ball: dict[str, Any]) -> dict[str, Any]:
    """
    Pure T10 scoring engine matching src/engine/scoring.ts (Laws of Cricket).
    """
    if innings.get("isComplete"):
        return innings

    alloc = resolve_delivery_allocation(ball)
    new_runs = int(innings["runs"]) + alloc["totalRuns"]
    new_balls = int(innings["balls"]) + 1 if alloc["legalBall"] else int(innings["balls"])

    batters: list[dict[str, Any]] = copy.deepcopy(innings.get("batters", []))
    bowlers: list[dict[str, Any]] = copy.deepcopy(innings.get("bowlers", []))

    striker_id = innings["strikerId"]
    non_striker_id = innings["nonStrikerId"]
    next_batter_index = int(innings.get("nextBatterIndex", 2))
    new_wickets = int(innings["wickets"])

    striker = next((b for b in batters if b["playerId"] == striker_id), None)
    current_bowler_id = innings["currentBowlerId"]
    current_bowler = next((b for b in bowlers if b["playerId"] == current_bowler_id), None)

    bowling_order = innings.get("bowlingOrder", [])
    bowler_name = (
        current_bowler["name"]
        if current_bowler
        else next(
            (b["name"] for b in bowling_order if b["playerId"] == current_bowler_id),
            "Bowler",
        )
    )

    if current_bowler is None and current_bowler_id:
        current_bowler = {
            "playerId": current_bowler_id,
            "name": bowler_name,
            "balls": 0,
            "maidens": 0,
            "runsConceded": 0,
            "wickets": 0,
            "wides": 0,
            "noBalls": 0,
        }
        bowlers.append(current_bowler)

    striker_name = striker["name"] if striker else "Batter"

    if striker and alloc["deliveryType"] != "wide":
        striker["balls"] += 1
        striker["runs"] += alloc["batterRuns"]
        if alloc["overthrowRuns"] == 0 and alloc["batterRuns"] == 4:
            striker["fours"] += 1
        if alloc["overthrowRuns"] == 0 and alloc["batterRuns"] == 6:
            striker["sixes"] += 1

    if current_bowler:
        if alloc["legalBall"]:
            current_bowler["balls"] += 1
        current_bowler["runsConceded"] += alloc["bowlerRuns"]
        if alloc["wideRuns"] > 0:
            current_bowler["wides"] += alloc["wideRuns"]
        if alloc["noBallRuns"] > 0:
            current_bowler["noBalls"] += alloc["noBallRuns"]

    is_wicket = bool(ball.get("isWicket", False))
    wicket_type = ball.get("wicketType") or "caught"
    dismissed_id: str | None = None
    original_striker_id = striker_id
    original_non_striker_id = non_striker_id
    crossed_at_wicket = bool(ball.get("crossedAtWicket", False))
    dismissed_name: str | None = None
    raw_fielder_id = str(ball.get("fielderId") or "").strip() or None
    raw_fielder_name = str(ball.get("fielderName") or "").strip() or None
    if not raw_fielder_name and raw_fielder_id:
        f_entry = next(
            (p for p in bowling_order if p.get("playerId") == raw_fielder_id),
            None,
        )
        if f_entry:
            raw_fielder_name = str(f_entry.get("name") or "").strip() or None

    if is_wicket:
        new_wickets = min(10, int(innings["wickets"]) + 1)
        dismissed_id = ball.get("dismissedBatterId") or striker_id
        if dismissed_id not in (original_striker_id, original_non_striker_id):
            raise ValueError("Dismissed batter must be one of the active batters.")

        dismissed_batter = next(
            (b for b in batters if b["playerId"] == dismissed_id), None
        )
        if dismissed_batter:
            dismissed_batter["isOut"] = True
            dismissed_batter["dismissal"] = _format_dismissal(
                wicket_type,
                bowler_name,
                current_bowler_id,
                raw_fielder_name,
                raw_fielder_id,
            )
            dismissed_name = dismissed_batter["name"]

        if current_bowler and wicket_type != "runout":
            current_bowler["wickets"] += 1

        incoming = None
        if new_wickets < 10:
            batting_order = innings.get("battingOrder", [])
            existing_ids = {b["playerId"] for b in batters}

            req_next_id = ball.get("nextBatterId")
            if req_next_id:
                incoming = next(
                    (
                        p
                        for p in batting_order
                        if p["playerId"] == req_next_id
                        and p["playerId"] not in existing_ids
                    ),
                    None,
                )

            if incoming is None:
                while next_batter_index < len(batting_order):
                    candidate = batting_order[next_batter_index]
                    next_batter_index += 1
                    if candidate["playerId"] not in existing_ids:
                        incoming = candidate
                        break

            if incoming:
                batters.append(
                    {
                        "playerId": incoming["playerId"],
                        "name": incoming["name"],
                        "runs": 0,
                        "balls": 0,
                        "fours": 0,
                        "sixes": 0,
                        "isOut": False,
                    }
                )

        if wicket_type == "runout":
            completed_crosses = (
                alloc["completedRuns"] + alloc["overthrowRuns"]
                if alloc["deliveryType"] == "wide"
                else alloc["rotatableRuns"]
            )
            total_crosses = completed_crosses + (1 if crossed_at_wicket else 0)

            end_striker = original_striker_id
            end_non_striker = original_non_striker_id
            if total_crosses % 2 == 1:
                end_striker, end_non_striker = end_non_striker, end_striker

            if incoming:
                if end_striker == dismissed_id:
                    end_striker = incoming["playerId"]
                elif end_non_striker == dismissed_id:
                    end_non_striker = incoming["playerId"]

            striker_id = end_striker
            non_striker_id = end_non_striker
        else:
            if incoming:
                if dismissed_id == striker_id:
                    striker_id = incoming["playerId"]
                elif dismissed_id == non_striker_id:
                    non_striker_id = incoming["playerId"]
            if alloc["rotatableRuns"] % 2 == 1:
                striker_id, non_striker_id = non_striker_id, striker_id
    elif alloc["rotatableRuns"] % 2 == 1:
        striker_id, non_striker_id = non_striker_id, striker_id

    is_end_of_over = alloc["legalBall"] and new_balls % 6 == 0
    if is_end_of_over:
        striker_id, non_striker_id = non_striker_id, striker_id

    max_balls = int(innings.get("maxOvers", MAX_OVERS_PER_INNINGS)) * 6
    target = innings.get("target")
    chase_completed = target is not None and new_runs >= int(target)
    is_complete = new_balls >= max_balls or new_wickets >= 10 or chase_completed

    next_bowler_id = current_bowler_id
    if is_end_of_over and not is_complete and len(bowling_order) > 1:
        eligible = []
        for p in bowling_order:
            if p["playerId"] == current_bowler_id:
                continue
            b_entry = next(
                (entry for entry in bowlers if entry["playerId"] == p["playerId"]),
                None,
            )
            if (b_entry["balls"] if b_entry else 0) < MAX_BALLS_PER_BOWLER:
                eligible.append(p)
        if eligible:
            next_info = eligible[0]
            next_bowler_id = next_info["playerId"]
            if not any(b["playerId"] == next_bowler_id for b in bowlers):
                bowlers.append(
                    {
                        "playerId": next_info["playerId"],
                        "name": next_info["name"],
                        "balls": 0,
                        "maidens": 0,
                        "runsConceded": 0,
                        "wickets": 0,
                        "wides": 0,
                        "noBalls": 0,
                    }
                )

    if alloc["legalBall"]:
        over_num = ((new_balls - 1) // 6) + 1
        ball_in_over = ((new_balls - 1) % 6) + 1
        over_label = f"{(new_balls - 1) // 6}.{ball_in_over}"
    else:
        prev_balls = int(innings["balls"])
        over_num = (prev_balls // 6) + 1
        ball_in_over = (prev_balls % 6) + 1
        over_label = f"{prev_balls // 6}.{prev_balls % 6}"

    chip_label = _build_chip_label(alloc, is_wicket, wicket_type if is_wicket else None)
    commentary = ball.get("commentary") or _build_commentary(
        bowler_name,
        striker_name,
        alloc,
        is_wicket,
        wicket_type if is_wicket else None,
        dismissed_name,
        raw_fielder_name,
        current_bowler_id,
        raw_fielder_id,
    )

    suffix = "".join(random.choices(string.ascii_lowercase + string.digits, k=5))
    now_ms = int(time.time() * 1000)

    event: dict[str, Any] = {
        "id": f"ball-{now_ms}-{suffix}",
        "over": over_num,
        "ballInOver": ball_in_over,
        "overLabel": over_label,
        "deliveryType": alloc["deliveryType"],
        "legalBall": alloc["legalBall"],
        "runsOffBat": alloc["batterRuns"],
        "extraRuns": alloc["extraRuns"],
        "totalRuns": alloc["totalRuns"],
        "isWicket": is_wicket,
        "batterId": innings["strikerId"],
        "batterName": striker_name,
        "bowlerId": current_bowler_id,
        "bowlerName": bowler_name,
        "chipLabel": chip_label,
        "commentary": commentary,
        "timestamp": now_ms,
    }
    if alloc["batterRuns"] > 0:
        event["batterRuns"] = alloc["batterRuns"]
    if alloc["completedRuns"] > 0:
        event["completedRuns"] = alloc["completedRuns"]
    if alloc["overthrowRuns"] > 0:
        event["overthrowRuns"] = alloc["overthrowRuns"]
    if alloc["wideRuns"] > 0:
        event["wideRuns"] = alloc["wideRuns"]
    if alloc["noBallRuns"] > 0:
        event["noBallRuns"] = alloc["noBallRuns"]
    if alloc["byeRuns"] > 0:
        event["byeRuns"] = alloc["byeRuns"]
    if alloc["legByeRuns"] > 0:
        event["legByeRuns"] = alloc["legByeRuns"]
    if alloc["extraType"] is not None:
        event["extraType"] = alloc["extraType"]
    if is_wicket:
        event["wicketType"] = wicket_type
        event["dismissedBatterId"] = dismissed_id
        if raw_fielder_id:
            event["fielderId"] = raw_fielder_id
        if raw_fielder_name:
            event["fielderName"] = raw_fielder_name
        if wicket_type == "runout" and crossed_at_wicket:
            event["crossedAtWicket"] = True

    extras = copy.deepcopy(innings.get("extras", {}))
    extras_out = {
        "wides": int(extras.get("wides", 0)) + alloc["wideRuns"],
        "noBalls": int(extras.get("noBalls", 0)) + alloc["noBallRuns"],
        "byes": int(extras.get("byes", 0)) + alloc["byeRuns"],
        "legByes": int(extras.get("legByes", 0)) + alloc["legByeRuns"],
        "total": int(extras.get("total", 0)) + alloc["extraRuns"],
    }

    updated = copy.deepcopy(innings)
    updated["runs"] = new_runs
    updated["wickets"] = new_wickets
    updated["balls"] = new_balls
    updated["extras"] = extras_out
    updated["batters"] = batters
    updated["strikerId"] = striker_id
    updated["nonStrikerId"] = non_striker_id
    updated["bowlers"] = bowlers
    updated["currentBowlerId"] = next_bowler_id
    updated["nextBatterIndex"] = next_batter_index
    updated["recentBalls"] = [*innings.get("recentBalls", []), event]
    updated["isComplete"] = is_complete
    return updated


def ensure_bowler_on_innings(
    innings: dict[str, Any],
    bowler_id: str,
    bowler_name: str | None = None,
) -> dict[str, Any]:
    updated = copy.deepcopy(innings)
    updated["currentBowlerId"] = bowler_id
    bowling_order = list(updated.get("bowlingOrder", []))
    order_entry = next(
        (b for b in bowling_order if b["playerId"] == bowler_id),
        None,
    )
    if order_entry is None and bowler_name:
        order_entry = {"playerId": bowler_id, "name": bowler_name}
        bowling_order.append(order_entry)
        updated["bowlingOrder"] = bowling_order

    bowlers = updated.get("bowlers", [])
    if any(b["playerId"] == bowler_id for b in bowlers):
        return updated
    if order_entry:
        bowlers.append(
            {
                "playerId": order_entry["playerId"],
                "name": order_entry["name"],
                "balls": 0,
                "maidens": 0,
                "runsConceded": 0,
                "wickets": 0,
                "wides": 0,
                "noBalls": 0,
            }
        )
        updated["bowlers"] = bowlers
    return updated


def create_fresh_innings(
    innings_number: int,
    batting_team: dict[str, Any],
    bowling_team: dict[str, Any],
    openers: list[str],
    opening_bowler_id: str,
    target: int | None = None,
) -> dict[str, Any]:
    bat_players = batting_team.get("players", [])
    bowl_players = bowling_team.get("players", [])
    if len(bat_players) < 2 or len(bowl_players) < 1:
        raise ValueError("Both teams need players before starting an innings.")

    striker_player = next(
        (p for p in bat_players if p["id"] == openers[0]), bat_players[0]
    )
    non_striker_player = next(
        (p for p in bat_players if p["id"] == openers[1]), bat_players[1]
    )

    remaining_batters = [
        p
        for p in bat_players
        if p["id"] not in (striker_player["id"], non_striker_player["id"])
    ]
    batting_order = [
        {"playerId": p["id"], "name": p["name"]}
        for p in [striker_player, non_striker_player, *remaining_batters]
    ]

    opening_bowler = next(
        (p for p in bowl_players if p["id"] == opening_bowler_id), bowl_players[0]
    )
    other_bowlers = [p for p in bowl_players if p["id"] != opening_bowler["id"]]
    bowling_order = [
        {"playerId": p["id"], "name": p["name"]}
        for p in [opening_bowler, *other_bowlers]
    ]

    inn: dict[str, Any] = {
        "inningsNumber": innings_number,
        "battingTeamId": batting_team["id"],
        "battingTeamName": batting_team["name"],
        "battingTeamShort": batting_team["shortName"],
        "bowlingTeamId": bowling_team["id"],
        "bowlingTeamName": bowling_team["name"],
        "bowlingTeamShort": bowling_team["shortName"],
        "runs": 0,
        "wickets": 0,
        "balls": 0,
        "maxOvers": MAX_OVERS_PER_INNINGS,
        "extras": {"wides": 0, "noBalls": 0, "byes": 0, "legByes": 0, "total": 0},
        "batters": [
            {
                "playerId": striker_player["id"],
                "name": striker_player["name"],
                "runs": 0,
                "balls": 0,
                "fours": 0,
                "sixes": 0,
                "isOut": False,
            },
            {
                "playerId": non_striker_player["id"],
                "name": non_striker_player["name"],
                "runs": 0,
                "balls": 0,
                "fours": 0,
                "sixes": 0,
                "isOut": False,
            },
        ],
        "strikerId": striker_player["id"],
        "nonStrikerId": non_striker_player["id"],
        "bowlers": [
            {
                "playerId": opening_bowler["id"],
                "name": opening_bowler["name"],
                "balls": 0,
                "maidens": 0,
                "runsConceded": 0,
                "wickets": 0,
                "wides": 0,
                "noBalls": 0,
            }
        ],
        "currentBowlerId": opening_bowler["id"],
        "nextBatterIndex": 2,
        "battingOrder": batting_order,
        "bowlingOrder": bowling_order,
        "recentBalls": [],
        "isComplete": False,
    }
    if target is not None:
        inn["target"] = target
    return inn


def compute_result_text(match: dict[str, Any]) -> tuple[str, str | None]:
    innings_list = match.get("innings", [])
    if len(innings_list) < 2:
        if not innings_list:
            return "Match completed", None
        first = innings_list[0]
        return f"{first['battingTeamName']} scored {first['runs']}/{first['wickets']}", None

    first = innings_list[0]
    second = innings_list[1]

    if second["runs"] > first["runs"]:
        wickets_left = 10 - int(second["wickets"])
        plural = "" if wickets_left == 1 else "s"
        return (
            f"{second['battingTeamName']} won by {wickets_left} wicket{plural}",
            second["battingTeamId"],
        )
    if first["runs"] > second["runs"]:
        margin = int(first["runs"]) - int(second["runs"])
        plural = "" if margin == 1 else "s"
        return (
            f"{first['battingTeamName']} won by {margin} run{plural}",
            first["battingTeamId"],
        )
    return "Match tied", None
