import asyncio
from datetime import datetime, timezone
from typing import Any


def _format_overs(balls: int) -> str:
    return f"{balls // 6}.{balls % 6}"


def compute_player_history_docs(
    teams: list[dict[str, Any]],
    matches: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """
    Build per-player career aggregates and chronological match-by-match history
    from teams and active (completed + live) matches.
    """
    players_by_id: dict[str, dict[str, Any]] = {}

    def ensure_player(
        player_id: str,
        name: str,
        team_id: str,
        team_name: str,
        team_short: str,
        role: str = "BAT",
        is_captain: bool = False,
        is_vice_captain: bool = False,
        is_wicketkeeper: bool = False,
    ) -> dict[str, Any]:
        doc = players_by_id.get(player_id)
        if doc is None:
            doc = {
                "playerId": player_id,
                "name": name,
                "teamId": team_id,
                "teamName": team_name,
                "teamShort": team_short,
                "role": role,
                "isCaptain": is_captain,
                "isViceCaptain": is_vice_captain,
                "isWicketkeeper": is_wicketkeeper,
                "matchesPlayed": 0,
                "inningsBatted": 0,
                "runs": 0,
                "ballsFaced": 0,
                "fours": 0,
                "sixes": 0,
                "highScore": 0,
                "highScoreNotOut": False,
                "notOuts": 0,
                "battingAverage": 0.0,
                "strikeRate": 0.0,
                "inningsBowled": 0,
                "ballsBowled": 0,
                "oversBowled": "0.0",
                "runsConceded": 0,
                "wickets": 0,
                "maidens": 0,
                "wides": 0,
                "noBalls": 0,
                "economy": 0.0,
                "bestBowlingWickets": 0,
                "bestBowlingRuns": 0,
                "history": [],
                "_matchIds": set(),
            }
            players_by_id[player_id] = doc
        return doc

    for team in teams:
        t_id = str(team.get("id", ""))
        t_name = str(team.get("name", ""))
        t_short = str(team.get("shortName", ""))
        for p in team.get("players", []):
            ensure_player(
                player_id=str(p.get("id", "")),
                name=str(p.get("name", "")),
                team_id=t_id,
                team_name=t_name,
                team_short=t_short,
                role=str(p.get("role", "BAT")),
                is_captain=bool(p.get("isCaptain", False)),
                is_vice_captain=bool(p.get("isViceCaptain", False)),
                is_wicketkeeper=bool(
                    p.get("isWicketkeeper", False) or p.get("role") == "WK"
                ),
            )

    seen_matches: set[str] = set()
    ordered_matches = sorted(
        matches,
        key=lambda m: (str(m.get("startTime", "")), int(m.get("matchNumber", 0))),
    )

    for match in ordered_matches:
        status = match.get("status")
        if status not in ("completed", "live"):
            continue
        match_id = str(match.get("id", ""))
        if not match_id or match_id in seen_matches:
            continue
        seen_matches.add(match_id)

        # Track per-match participation keyed by playerId
        match_entries: dict[str, dict[str, Any]] = {}
        seen_innings: set[int] = set()

        for inn in match.get("innings", []):
            inn_num = int(inn.get("inningsNumber", 1))
            if inn_num in seen_innings:
                continue
            seen_innings.add(inn_num)

            bat_team_id = str(inn.get("battingTeamId", ""))
            bat_team_name = str(inn.get("battingTeamName", ""))
            bat_team_short = str(inn.get("battingTeamShort", ""))
            bowl_team_id = str(inn.get("bowlingTeamId", ""))
            bowl_team_name = str(inn.get("bowlingTeamName", ""))
            bowl_team_short = str(inn.get("bowlingTeamShort", ""))

            for b in inn.get("batters", []):
                pid = str(b.get("playerId", ""))
                if not pid:
                    continue
                doc = ensure_player(
                    pid,
                    str(b.get("name", "Player")),
                    bat_team_id,
                    bat_team_name,
                    bat_team_short,
                )
                runs = int(b.get("runs", 0))
                balls = int(b.get("balls", 0))
                fours = int(b.get("fours", 0))
                sixes = int(b.get("sixes", 0))
                is_out = bool(b.get("isOut", False))

                entry = match_entries.setdefault(
                    pid,
                    {
                        "matchId": match_id,
                        "seasonId": str(match.get("seasonId") or "season-5"),
                        "matchNumber": int(match.get("matchNumber", 0)),
                        "stage": str(match.get("stage", "Group Stage")),
                        "status": status,
                        "startTime": str(match.get("startTime", "")),
                        "teamId": bat_team_id,
                        "teamShort": bat_team_short,
                        "opponentId": bowl_team_id,
                        "opponentName": bowl_team_name,
                        "opponentShort": bowl_team_short,
                        "result": match.get("result"),
                        "didWin": (
                            status == "completed"
                            and match.get("winnerTeamId") == bat_team_id
                        ),
                        "batted": False,
                        "runs": 0,
                        "balls": 0,
                        "fours": 0,
                        "sixes": 0,
                        "isOut": False,
                        "dismissal": None,
                        "bowled": False,
                        "ballsBowled": 0,
                        "oversBowled": "0.0",
                        "runsConceded": 0,
                        "wickets": 0,
                        "maidens": 0,
                    },
                )
                entry["batted"] = True
                entry["runs"] += runs
                entry["balls"] += balls
                entry["fours"] += fours
                entry["sixes"] += sixes
                entry["isOut"] = is_out
                if b.get("dismissal"):
                    entry["dismissal"] = b.get("dismissal")

                doc["inningsBatted"] += 1
                doc["runs"] += runs
                doc["ballsFaced"] += balls
                doc["fours"] += fours
                doc["sixes"] += sixes
                if not is_out:
                    doc["notOuts"] += 1
                if runs > doc["highScore"] or (
                    runs == doc["highScore"] and not is_out and not doc["highScoreNotOut"]
                ):
                    doc["highScore"] = runs
                    doc["highScoreNotOut"] = not is_out

            for bw in inn.get("bowlers", []):
                pid = str(bw.get("playerId", ""))
                if not pid:
                    continue
                b_balls = int(bw.get("balls", 0))
                b_runs = int(bw.get("runsConceded", 0))
                b_wkts = int(bw.get("wickets", 0))
                b_maidens = int(bw.get("maidens", 0))
                b_wides = int(bw.get("wides", 0))
                b_noballs = int(bw.get("noBalls", 0))
                if b_balls == 0 and b_runs == 0 and b_wkts == 0:
                    continue

                doc = ensure_player(
                    pid,
                    str(bw.get("name", "Player")),
                    bowl_team_id,
                    bowl_team_name,
                    bowl_team_short,
                )

                entry = match_entries.setdefault(
                    pid,
                    {
                        "matchId": match_id,
                        "seasonId": str(match.get("seasonId") or "season-5"),
                        "matchNumber": int(match.get("matchNumber", 0)),
                        "stage": str(match.get("stage", "Group Stage")),
                        "status": status,
                        "startTime": str(match.get("startTime", "")),
                        "teamId": bowl_team_id,
                        "teamShort": bowl_team_short,
                        "opponentId": bat_team_id,
                        "opponentName": bat_team_name,
                        "opponentShort": bat_team_short,
                        "result": match.get("result"),
                        "didWin": (
                            status == "completed"
                            and match.get("winnerTeamId") == bowl_team_id
                        ),
                        "batted": False,
                        "runs": 0,
                        "balls": 0,
                        "fours": 0,
                        "sixes": 0,
                        "isOut": False,
                        "dismissal": None,
                        "bowled": False,
                        "ballsBowled": 0,
                        "oversBowled": "0.0",
                        "runsConceded": 0,
                        "wickets": 0,
                        "maidens": 0,
                    },
                )
                entry["bowled"] = True
                entry["ballsBowled"] += b_balls
                entry["oversBowled"] = _format_overs(entry["ballsBowled"])
                entry["runsConceded"] += b_runs
                entry["wickets"] += b_wkts
                entry["maidens"] += b_maidens

                doc["inningsBowled"] += 1
                doc["ballsBowled"] += b_balls
                doc["runsConceded"] += b_runs
                doc["wickets"] += b_wkts
                doc["maidens"] += b_maidens
                doc["wides"] += b_wides
                doc["noBalls"] += b_noballs
                if b_wkts > doc["bestBowlingWickets"] or (
                    b_wkts == doc["bestBowlingWickets"]
                    and (doc["bestBowlingWickets"] == 0 or b_runs < doc["bestBowlingRuns"])
                ):
                    doc["bestBowlingWickets"] = b_wkts
                    doc["bestBowlingRuns"] = b_runs

        for pid, entry in match_entries.items():
            doc = players_by_id[pid]
            if match_id not in doc["_matchIds"]:
                doc["_matchIds"].add(match_id)
                doc["matchesPlayed"] += 1
            doc["history"].append(entry)

    now_iso = datetime.now(timezone.utc).isoformat()
    result: list[dict[str, Any]] = []
    for doc in players_by_id.values():
        doc.pop("_matchIds", None)
        dismissals = doc["inningsBatted"] - doc["notOuts"]
        doc["battingAverage"] = (
            round(doc["runs"] / dismissals, 2)
            if dismissals > 0
            else float(doc["runs"])
        )
        doc["strikeRate"] = (
            round((doc["runs"] / doc["ballsFaced"]) * 100, 2)
            if doc["ballsFaced"] > 0
            else 0.0
        )
        doc["oversBowled"] = _format_overs(doc["ballsBowled"])
        doc["economy"] = (
            round((doc["runsConceded"] * 6) / doc["ballsBowled"], 2)
            if doc["ballsBowled"] > 0
            else 0.0
        )
        # Most recent match first
        doc["history"] = list(reversed(doc["history"]))
        doc["updatedAt"] = now_iso
        result.append(doc)

    result.sort(key=lambda d: (d["teamName"], -d["runs"], -d["wickets"], d["name"]))
    return result


def _comparable_player_doc(doc: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in doc.items() if k not in ("_id", "updatedAt")}


async def sync_player_history(
    db: Any,
    team_ids: list[str] | None = None,
) -> list[dict[str, Any]]:
    """
    Recompute and persist changed player career stats and match-by-match histories
    into the MongoDB `player_history` collection using parallel reads/writes.

    When `team_ids` is provided, scope reads and writes to those teams and their
    matches (excluding heavy ball/snapshot arrays) to keep live ball scoring fast.
    """
    scoped_ids = [tid for tid in (team_ids or []) if tid]
    if scoped_ids:
        scoped_set = set(scoped_ids)
        teams, matches, existing_docs = await asyncio.gather(
            db["teams"].find({"id": {"$in": scoped_ids}}).to_list(length=500),
            db["matches"]
            .find(
                {
                    "$or": [
                        {"teamAId": {"$in": scoped_ids}},
                        {"teamBId": {"$in": scoped_ids}},
                    ]
                },
                {"balls": 0, "inningsSnapshots": 0},
            )
            .to_list(length=1000),
            db["player_history"]
            .find({"teamId": {"$in": scoped_ids}})
            .to_list(length=5000),
        )
        docs = [
            d
            for d in compute_player_history_docs(teams, matches)
            if d.get("teamId") in scoped_set
        ]
    else:
        teams, matches, existing_docs = await asyncio.gather(
            db["teams"].find({}).to_list(length=500),
            db["matches"]
            .find({}, {"balls": 0, "inningsSnapshots": 0})
            .to_list(length=1000),
            db["player_history"].find({}).to_list(length=5000),
        )
        docs = compute_player_history_docs(teams, matches)

    col = db["player_history"]
    existing_by_id = {
        str(d["playerId"]): d for d in existing_docs if d.get("playerId")
    }
    target_ids = {d["playerId"] for d in docs}

    write_tasks = [
        col.delete_one({"playerId": stale_id})
        for stale_id in existing_by_id.keys() - target_ids
    ]

    for doc in docs:
        pid = doc["playerId"]
        prev = existing_by_id.get(pid)
        if prev is None or _comparable_player_doc(prev) != _comparable_player_doc(doc):
            write_tasks.append(
                col.update_one({"playerId": pid}, {"$set": doc}, upsert=True)
            )

    if write_tasks:
        await asyncio.gather(*write_tasks)

    return docs
