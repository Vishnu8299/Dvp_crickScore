from __future__ import annotations

import asyncio
import copy
from datetime import datetime, timezone
from typing import Any


def _format_overs(balls: int) -> str:
    return f"{balls // 6}.{balls % 6}"


def _compute_match_awards(match: dict[str, Any]) -> dict[str, Any]:
    players: dict[str, dict[str, Any]] = {}
    seen_innings: set[int] = set()
    winner_id = match.get("winnerTeamId")

    for inn in match.get("innings", []):
        inn_num = int(inn.get("inningsNumber", 1))
        if inn_num in seen_innings:
            continue
        seen_innings.add(inn_num)

        bat_team_id = str(inn.get("battingTeamId", ""))
        bat_short = str(inn.get("battingTeamShort", ""))
        bowl_team_id = str(inn.get("bowlingTeamId", ""))
        bowl_short = str(inn.get("bowlingTeamShort", ""))

        for b in inn.get("batters", []):
            pid = str(b.get("playerId", ""))
            if not pid:
                continue
            entry = players.setdefault(
                pid,
                {
                    "playerId": pid,
                    "name": str(b.get("name", "Player")),
                    "teamId": bat_team_id,
                    "teamShort": bat_short,
                    "runs": 0,
                    "balls": 0,
                    "fours": 0,
                    "sixes": 0,
                    "isOut": bool(b.get("isOut", False)),
                    "wickets": 0,
                    "runsConceded": 0,
                    "bowlingBalls": 0,
                    "maidens": 0,
                    "winBonus": 10 if (match.get("status") == "completed" and winner_id == bat_team_id) else 0,
                },
            )
            entry["runs"] += int(b.get("runs", 0))
            entry["balls"] += int(b.get("balls", 0))
            entry["fours"] += int(b.get("fours", 0))
            entry["sixes"] += int(b.get("sixes", 0))
            entry["isOut"] = bool(b.get("isOut", False))

        for bw in inn.get("bowlers", []):
            pid = str(bw.get("playerId", ""))
            if not pid:
                continue
            entry = players.setdefault(
                pid,
                {
                    "playerId": pid,
                    "name": str(bw.get("name", "Player")),
                    "teamId": bowl_team_id,
                    "teamShort": bowl_short,
                    "runs": 0,
                    "balls": 0,
                    "fours": 0,
                    "sixes": 0,
                    "isOut": None,
                    "wickets": 0,
                    "runsConceded": 0,
                    "bowlingBalls": 0,
                    "maidens": 0,
                    "winBonus": 10 if (match.get("status") == "completed" and winner_id == bowl_team_id) else 0,
                },
            )
            entry["wickets"] += int(bw.get("wickets", 0))
            entry["runsConceded"] += int(bw.get("runsConceded", 0))
            entry["bowlingBalls"] += int(bw.get("balls", 0))
            entry["maidens"] += int(bw.get("maidens", 0))

    batters_list = [
        {
            "playerId": p["playerId"],
            "name": p["name"],
            "teamId": p["teamId"],
            "teamShort": p["teamShort"],
            "runs": p["runs"],
            "balls": p["balls"],
            "fours": p["fours"],
            "sixes": p["sixes"],
            "strikeRate": round((p["runs"] / p["balls"]) * 100, 2) if p["balls"] > 0 else 0.0,
            "isOut": p["isOut"],
        }
        for p in players.values()
        if p["balls"] > 0 or p["runs"] > 0
    ]
    batters_list.sort(
        key=lambda a: (
            -a["runs"],
            -a["strikeRate"],
            -(a["fours"] * 4 + a["sixes"] * 6),
            a["balls"],
            a["name"],
        )
    )

    bowlers_list = [
        {
            "playerId": p["playerId"],
            "name": p["name"],
            "teamId": p["teamId"],
            "teamShort": p["teamShort"],
            "wickets": p["wickets"],
            "runsConceded": p["runsConceded"],
            "balls": p["bowlingBalls"],
            "maidens": p["maidens"],
            "economy": (
                round((p["runsConceded"] * 6) / p["bowlingBalls"], 2)
                if p["bowlingBalls"] > 0
                else 999.0
            ),
        }
        for p in players.values()
        if p["bowlingBalls"] > 0 or p["wickets"] > 0
    ]
    bowlers_list.sort(
        key=lambda a: (
            -a["wickets"],
            a["economy"],
            a["runsConceded"],
            -a["balls"],
            a["name"],
        )
    )

    mvps_list = []
    for p in players.values():
        if p["balls"] <= 0 and p["runs"] <= 0 and p["bowlingBalls"] <= 0 and p["wickets"] <= 0:
            continue
        sr = (p["runs"] / p["balls"]) * 100 if p["balls"] > 0 else 0.0
        econ = (p["runsConceded"] * 6) / p["bowlingBalls"] if p["bowlingBalls"] > 0 else 99.0
        bat_pts = p["runs"] + p["fours"] + (p["sixes"] * 2) + (8 if p["balls"] >= 6 and sr >= 150 else 0)
        bowl_pts = (p["wickets"] * 20) + (p["maidens"] * 10) + (8 if p["bowlingBalls"] >= 6 and econ <= 6.0 else 0)
        impact = bat_pts + bowl_pts + p["winBonus"]
        mvps_list.append(
            {
                "playerId": p["playerId"],
                "name": p["name"],
                "teamId": p["teamId"],
                "teamShort": p["teamShort"],
                "impactPoints": impact,
                "runs": p["runs"],
                "balls": p["balls"],
                "fours": p["fours"],
                "sixes": p["sixes"],
                "wickets": p["wickets"],
                "runsConceded": p["runsConceded"],
                "bowlingBalls": p["bowlingBalls"],
            }
        )
    mvps_list.sort(
        key=lambda a: (
            -a["impactPoints"],
            -(a["runs"] + a["wickets"] * 20),
            -a["runs"],
            a["name"],
        )
    )

    return {
        "manOfTheMatch": mvps_list[0] if mvps_list else None,
        "bestBatter": batters_list[0] if batters_list else None,
        "bestBowler": bowlers_list[0] if bowlers_list else None,
    }


def compute_match_summary_doc(match: dict[str, Any]) -> dict[str, Any]:
    """
    Build a complete post-match summary/archive document for MongoDB storage.
    """
    total_runs = 0
    total_wickets = 0
    total_balls = 0
    total_fours = 0
    total_sixes = 0
    wides = 0
    no_balls = 0
    byes = 0
    leg_byes = 0
    other_extras = 0

    innings_summaries: list[dict[str, Any]] = []
    seen_innings: set[int] = set()

    for inn in match.get("innings", []):
        inn_num = int(inn.get("inningsNumber", 1))
        if inn_num in seen_innings:
            continue
        seen_innings.add(inn_num)

        runs = int(inn.get("runs", 0))
        wickets = int(inn.get("wickets", 0))
        balls = int(inn.get("balls", 0))
        extras = inn.get("extras", {})
        inn_wd = int(extras.get("wides", 0))
        inn_nb = int(extras.get("noBalls", 0))
        inn_b = int(extras.get("byes", 0))
        inn_lb = int(extras.get("legByes", 0))
        cat_sum = inn_wd + inn_nb + inn_b + inn_lb
        inn_other = max(0, int(extras.get("total", cat_sum)) - cat_sum)
        inn_total_ext = cat_sum + inn_other

        batters = copy.deepcopy(inn.get("batters", []))
        bowlers = copy.deepcopy(inn.get("bowlers", []))
        recent_balls = copy.deepcopy(inn.get("recentBalls", []))

        inn_fours = sum(int(b.get("fours", 0)) for b in batters)
        inn_sixes = sum(int(b.get("sixes", 0)) for b in batters)

        total_runs += runs
        total_wickets += wickets
        total_balls += balls
        total_fours += inn_fours
        total_sixes += inn_sixes
        wides += inn_wd
        no_balls += inn_nb
        byes += inn_b
        leg_byes += inn_lb
        other_extras += inn_other

        # Build fall-of-wickets timeline if ball-by-ball wicket events exist
        fow: list[dict[str, Any]] = []
        running_score = 0
        wkt_num = 0
        batter_names = {b.get("playerId"): b.get("name", "Batter") for b in batters}
        for ev in recent_balls:
            running_score += int(ev.get("totalRuns", 0))
            if ev.get("isWicket"):
                wkt_num += 1
                dis_id = ev.get("dismissedBatterId") or ev.get("batterId")
                fow.append(
                    {
                        "wicketNumber": wkt_num,
                        "score": running_score,
                        "overLabel": ev.get("overLabel", ""),
                        "batterId": dis_id,
                        "batterName": batter_names.get(dis_id, ev.get("batterName", "Batter")),
                        "wicketType": ev.get("wicketType", "out"),
                    }
                )

        innings_summaries.append(
            {
                "inningsNumber": inn_num,
                "battingTeamId": inn.get("battingTeamId", ""),
                "battingTeamName": inn.get("battingTeamName", ""),
                "battingTeamShort": inn.get("battingTeamShort", ""),
                "bowlingTeamId": inn.get("bowlingTeamId", ""),
                "bowlingTeamName": inn.get("bowlingTeamName", ""),
                "bowlingTeamShort": inn.get("bowlingTeamShort", ""),
                "runs": runs,
                "wickets": wickets,
                "balls": balls,
                "overs": _format_overs(balls),
                "runRate": round((runs * 6) / balls, 2) if balls > 0 else 0.0,
                "target": inn.get("target"),
                "extras": {
                    "wides": inn_wd,
                    "noBalls": inn_nb,
                    "byes": inn_b,
                    "legByes": inn_lb,
                    "other": inn_other,
                    "total": inn_total_ext,
                },
                "batters": batters,
                "bowlers": bowlers,
                "fallOfWickets": fow,
                "recentBalls": recent_balls,
            }
        )

    total_extras = wides + no_balls + byes + leg_byes + other_extras
    total_batter_runs = max(0, total_runs - total_extras)
    recorded_balls = copy.deepcopy(match.get("balls", []))

    return {
        "matchId": str(match.get("id", "")),
        "seasonId": str(match.get("seasonId") or "season-5"),
        "matchNumber": int(match.get("matchNumber", 0)),
        "stage": str(match.get("stage", "Group Stage")),
        **({"group": match["group"]} if match.get("group") else {}),
        "venue": str(match.get("venue", "")),
        "startTime": str(match.get("startTime", "")),
        "status": str(match.get("status", "completed")),
        "teamAId": str(match.get("teamAId", "")),
        "teamAName": str(match.get("teamAName", "")),
        "teamAShort": str(match.get("teamAShort", "")),
        "teamBId": str(match.get("teamBId", "")),
        "teamBName": str(match.get("teamBName", "")),
        "teamBShort": str(match.get("teamBShort", "")),
        "tossWinner": match.get("tossWinner"),
        "tossDecision": match.get("tossDecision"),
        "result": match.get("result"),
        "winnerTeamId": match.get("winnerTeamId"),
        "totals": {
            "totalRuns": total_runs,
            "totalBatterRuns": total_batter_runs,
            "totalWickets": total_wickets,
            "totalBalls": total_balls,
            "totalFours": total_fours,
            "totalSixes": total_sixes,
            "totalExtras": total_extras,
            "extrasBreakdown": {
                "wides": wides,
                "noBalls": no_balls,
                "byes": byes,
                "legByes": leg_byes,
                "other": other_extras,
                "total": total_extras,
            },
        },
        "awards": _compute_match_awards(match),
        "innings": innings_summaries,
        "ballByBallCount": len(recorded_balls),
        "balls": recorded_balls,
        "updatedAt": datetime.now(timezone.utc).isoformat(),
    }


def _comparable_summary_doc(doc: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in doc.items() if k not in ("_id", "updatedAt")}


async def sync_match_summaries(db: Any) -> list[dict[str, Any]]:
    """
    Ensure every completed match has its full overall summary stored in MongoDB
    `match_summaries`, skipping unchanged documents and writing in parallel.
    """
    col = db["match_summaries"]
    completed, existing_docs = await asyncio.gather(
        db["matches"].find({"status": "completed"}).to_list(length=1000),
        col.find({}).to_list(length=1000),
    )
    completed.sort(key=lambda m: int(m.get("matchNumber", 0)))

    docs = [compute_match_summary_doc(m) for m in completed if m.get("id")]
    existing_by_id = {
        str(d["matchId"]): d for d in existing_docs if d.get("matchId")
    }
    target_ids = {d["matchId"] for d in docs}

    write_tasks = [
        col.delete_one({"matchId": stale_id})
        for stale_id in existing_by_id.keys() - target_ids
    ]

    for doc in docs:
        mid = doc["matchId"]
        prev = existing_by_id.get(mid)
        if prev is None or _comparable_summary_doc(prev) != _comparable_summary_doc(doc):
            write_tasks.append(
                col.update_one({"matchId": mid}, {"$set": doc}, upsert=True)
            )

    if write_tasks:
        await asyncio.gather(*write_tasks)

    return docs


async def sync_single_match_summary(
    db: Any,
    match: dict[str, Any],
    *,
    was_completed: bool = False,
) -> None:
    """
    Upsert or remove the `match_summaries` document for a single match without
    scanning the whole `matches` or `match_summaries` collections.
    """
    match_id = str(match.get("id", ""))
    if not match_id:
        return

    col = db["match_summaries"]
    if match.get("status") == "completed":
        doc = compute_match_summary_doc(match)
        await col.update_one({"matchId": match_id}, {"$set": doc}, upsert=True)
    elif was_completed:
        await col.delete_one({"matchId": match_id})
