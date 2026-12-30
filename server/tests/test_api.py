import copy
import json
from types import SimpleNamespace
import pytest
from fastapi.testclient import TestClient

from app import auth as auth_module
from app.db import set_database_override
from app.main import app


class FakeCursor:
    def __init__(self, docs):
        self._docs = docs

    async def to_list(self, length=None):
        return copy.deepcopy(self._docs[:length] if length else self._docs)


class FakeCollection:
    def __init__(self):
        self.docs: list[dict] = []
        self._seq = 0

    def _matches(self, doc: dict, query: dict) -> bool:
        for k, v in query.items():
            if k == "$or":
                if not any(self._matches(doc, sub) for sub in v):
                    return False
            elif isinstance(v, dict) and "$in" in v:
                if doc.get(k) not in v["$in"]:
                    return False
            else:
                if doc.get(k) != v:
                    return False
        return True

    def find(self, query: dict, projection: dict | None = None):
        matched = [d for d in self.docs if self._matches(d, query)]
        if projection:
            excluded = {k for k, flag in projection.items() if flag == 0}
            if excluded:
                matched = [
                    {k: val for k, val in d.items() if k not in excluded}
                    for d in matched
                ]
        return FakeCursor(matched)

    async def find_one(self, query: dict):
        for d in self.docs:
            if self._matches(d, query):
                return copy.deepcopy(d)
        return None

    async def count_documents(self, query: dict) -> int:
        return sum(1 for d in self.docs if self._matches(d, query))

    async def insert_one(self, doc: dict):
        stored = copy.deepcopy(doc)
        if "_id" not in stored:
            self._seq += 1
            stored["_id"] = self._seq
        self.docs.append(stored)
        return SimpleNamespace(inserted_id=stored.get("_id"))

    async def insert_many(self, docs: list[dict]):
        ids = []
        for d in docs:
            stored = copy.deepcopy(d)
            if "_id" not in stored:
                self._seq += 1
                stored["_id"] = self._seq
            self.docs.append(stored)
            ids.append(stored.get("_id"))
        return SimpleNamespace(inserted_ids=ids)

    async def update_one(self, query: dict, update: dict, upsert: bool = False):
        for d in self.docs:
            if self._matches(d, query):
                self._apply_update(d, update)
                return SimpleNamespace(modified_count=1, upserted_id=None)
        if upsert:
            new_doc = copy.deepcopy(query)
            self._apply_update(new_doc, update, is_insert=True)
            if "_id" not in new_doc:
                self._seq += 1
                new_doc["_id"] = self._seq
            self.docs.append(new_doc)
            return SimpleNamespace(modified_count=0, upserted_id=new_doc["_id"])
        return SimpleNamespace(modified_count=0, upserted_id=None)

    async def find_one_and_update(self, query: dict, update: dict, return_document=None):
        for d in self.docs:
            if self._matches(d, query):
                self._apply_update(d, update)
                return copy.deepcopy(d)
        return None

    async def delete_one(self, query: dict):
        for idx, d in enumerate(self.docs):
            if self._matches(d, query):
                self.docs.pop(idx)
                return SimpleNamespace(deleted_count=1)
        return SimpleNamespace(deleted_count=0)

    def _apply_update(self, doc: dict, update: dict, is_insert: bool = False):
        if is_insert:
            for k, v in update.get("$setOnInsert", {}).items():
                doc[k] = copy.deepcopy(v)
        for k, v in update.get("$set", {}).items():
            doc[k] = copy.deepcopy(v)
        for k, v in update.get("$inc", {}).items():
            doc[k] = doc.get(k, 0) + v
        for k in update.get("$unset", {}).keys():
            doc.pop(k, None)
        for k, v in update.get("$push", {}).items():
            doc.setdefault(k, []).append(copy.deepcopy(v))


class FakeDB:
    def __init__(self):
        self.collections = {
            "seasons": FakeCollection(),
            "sponsors": FakeCollection(),
            "teams": FakeCollection(),
            "matches": FakeCollection(),
            "player_history": FakeCollection(),
            "match_summaries": FakeCollection(),
            "match_views": FakeCollection(),
        }

    def __getitem__(self, name: str) -> FakeCollection:
        return self.collections[name]


@pytest.fixture()
def client(monkeypatch):
    fake_db = FakeDB()
    set_database_override(fake_db)
    monkeypatch.setenv(
        "ALLOWED_EMAILS",
        "allowed@gmail.com,backup@gmail.com",
    )

    def fake_verify(token: str):
        if token == "valid-allowed":
            return {"email": "allowed@gmail.com", "email_verified": True}
        if token == "valid-wrong-email":
            return {"email": "stranger@gmail.com", "email_verified": True}
        if token == "valid-unverified":
            return {"email": "allowed@gmail.com", "email_verified": False}
        raise ValueError("Bad token")

    monkeypatch.setattr(auth_module, "verify_firebase_token", fake_verify)

    with TestClient(app) as tc:
        yield tc

    set_database_override(None)


def test_auth_rejections_and_public_reads(client: TestClient):
    # Public GET works without token
    res = client.get("/api/teams")
    assert res.status_code == 200
    assert res.json() == []
    assert "ETag" in res.headers

    # Missing token -> 401
    res = client.post("/api/admin/seed")
    assert res.status_code == 401

    # Invalid token -> 401
    res = client.post(
        "/api/admin/seed", headers={"Authorization": "Bearer invalid"}
    )
    assert res.status_code == 401

    # Unverified email -> 403
    res = client.post(
        "/api/admin/seed", headers={"Authorization": "Bearer valid-unverified"}
    )
    assert res.status_code == 403

    # Wrong email -> 403
    res = client.post(
        "/api/admin/seed", headers={"Authorization": "Bearer valid-wrong-email"}
    )
    assert res.status_code == 403

    # Allowed email -> 200
    res = client.post(
        "/api/admin/seed", headers={"Authorization": "Bearer valid-allowed"}
    )
    assert res.status_code == 200
    assert res.json()["seededTeams"] == 6

    # Second seed rejected with 409
    res2 = client.post(
        "/api/admin/seed", headers={"Authorization": "Bearer valid-allowed"}
    )
    assert res2.status_code == 409


def test_server_scoring_and_version_conflict(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    # Check ETag 304 behavior
    r1 = client.get("/api/matches")
    assert r1.status_code == 200
    etag = r1.headers["ETag"]
    r_304 = client.get("/api/matches", headers={"If-None-Match": etag})
    assert r_304.status_code == 304

    # Start upcoming match-4 (initial version = 1)
    start_res = client.post(
        "/api/matches/match-4/start",
        headers=headers,
        json={
            "tossWinner": "team-lga",
            "tossDecision": "bat",
            "battingFirst": "team-lga",
            "openers": ["lga-p1", "lga-p2"],
            "openingBowler": "mop-p8",
            "version": 1,
        },
    )
    assert start_res.status_code == 200
    match = start_res.json()
    assert match["status"] == "live"
    assert match["version"] == 2

    # Record a ball using version 2
    ball_res = client.post(
        "/api/matches/match-4/ball",
        headers=headers,
        json={"runsOffBat": 4, "version": 2},
    )
    assert ball_res.status_code == 200
    updated = ball_res.json()
    assert updated["version"] == 3
    assert updated["innings"][0]["runs"] == 4
    assert updated["innings"][0]["balls"] == 1

    # Stale write with old version 2 -> 409 Conflict
    stale_res = client.post(
        "/api/matches/match-4/ball",
        headers=headers,
        json={"runsOffBat": 6, "version": 2},
    )
    assert stale_res.status_code == 409

    # Undo ball with current version 3 -> back to 0/0 and version 4
    undo_res = client.post(
        "/api/matches/match-4/undo",
        headers=headers,
        json={"version": 3},
    )
    assert undo_res.status_code == 200
    undone = undo_res.json()
    assert undone["version"] == 4
    assert undone["innings"][0]["runs"] == 0
    assert undone["innings"][0]["balls"] == 0


def test_wide_additional_runs_api_and_undo(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    start_res = client.post(
        "/api/matches/match-4/start",
        headers=headers,
        json={
            "tossWinner": "team-lga",
            "tossDecision": "bat",
            "battingFirst": "team-lga",
            "openers": ["lga-p1", "lga-p2"],
            "openingBowler": "mop-p8",
            "version": 1,
        },
    )
    assert start_res.status_code == 200
    v = start_res.json()["version"]

    # Record wide + 2 additional runs = 3 extras, legal balls still 0, striker rotates
    wd_res = client.post(
        "/api/matches/match-4/ball",
        headers=headers,
        json={"extraType": "wide", "additionalRuns": 2, "version": v},
    )
    assert wd_res.status_code == 200
    m = wd_res.json()
    inn = m["innings"][0]
    assert inn["runs"] == 3
    assert inn["extras"]["wides"] == 3
    assert inn["balls"] == 0
    assert inn["bowlers"][0]["runsConceded"] == 3
    assert inn["strikerId"] == "lga-p2"

    # Undo restores 0/0 and original striker
    undo_res = client.post(
        "/api/matches/match-4/undo",
        headers=headers,
        json={"version": m["version"]},
    )
    assert undo_res.status_code == 200
    reverted = undo_res.json()["innings"][0]
    assert reverted["runs"] == 0
    assert reverted["extras"]["wides"] == 0
    assert reverted["strikerId"] == "lga-p1"


def test_mid_match_player_addition_first_and_second_innings(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    # Start match-4 in 1st innings (LGA batting, MOP bowling)
    start_res = client.post(
        "/api/matches/match-4/start",
        headers=headers,
        json={
            "tossWinner": "team-lga",
            "tossDecision": "bat",
            "battingFirst": "team-lga",
            "openers": ["lga-p1", "lga-p2"],
            "openingBowler": "mop-p8",
            "version": 1,
        },
    )
    assert start_res.status_code == 200
    v = start_res.json()["version"]

    # Score 4 runs first to verify stats stay intact
    b1 = client.post(
        "/api/matches/match-4/ball",
        headers=headers,
        json={"runsOffBat": 4, "version": v},
    )
    assert b1.status_code == 200

    # 1. Duplicate player rejected (case-insensitive)
    dup_res = client.post(
        "/api/teams/team-lga/players",
        headers=headers,
        json={"name": "kiran reddy", "role": "BAT"},
    )
    assert dup_res.status_code == 409

    # 2. Add 12th player to batting team (LGA) during 1st innings
    add_bat = client.post(
        "/api/teams/team-lga/players",
        headers=headers,
        json={"name": "Subbu Extra", "role": "BAT"},
    )
    assert add_bat.status_code == 200
    new_bat_id = add_bat.json()["id"]

    # 3. Add 12th player to bowling team (MOP) during 1st innings
    add_bowl = client.post(
        "/api/teams/team-mop/players",
        headers=headers,
        json={"name": "Raju Pacer", "role": "BOWL"},
    )
    assert add_bowl.status_code == 200
    new_bowl_id = add_bowl.json()["id"]

    # Verify match continues with stats unchanged and new players in selection lists
    m_after = client.get("/api/matches/match-4").json()
    inn1 = m_after["innings"][0]
    assert inn1["runs"] == 4
    assert inn1["balls"] == 1
    assert inn1["batters"][0]["runs"] == 4
    assert any(p["playerId"] == new_bat_id for p in inn1["battingOrder"])
    assert any(p["playerId"] == new_bowl_id for p in inn1["bowlingOrder"])

    # Select newly added player as next batter on wicket
    wkt_res = client.post(
        "/api/matches/match-4/ball",
        headers=headers,
        json={
            "isWicket": True,
            "wicketType": "bowled",
            "nextBatterId": new_bat_id,
            "version": m_after["version"],
        },
    )
    assert wkt_res.status_code == 200
    assert wkt_res.json()["innings"][0]["strikerId"] == new_bat_id

    # Select newly added player as bowler
    ch_res = client.post(
        "/api/matches/match-4/bowler",
        headers=headers,
        json={"bowlerId": new_bowl_id, "version": wkt_res.json()["version"]},
    )
    assert ch_res.status_code == 200
    assert ch_res.json()["innings"][0]["currentBowlerId"] == new_bowl_id

    # 4. Also test adding a player during 2nd innings (match-3 starts live in 2nd innings)
    m3_before = client.get("/api/matches/match-3").json()
    add_2nd = client.post(
        "/api/teams/team-dva/players",
        headers=headers,
        json={"name": "Chinna Late"},
    )
    assert add_2nd.status_code == 200
    new_2nd_id = add_2nd.json()["id"]

    m3_after = client.get("/api/matches/match-3").json()
    assert m3_after["innings"][1]["runs"] == m3_before["innings"][1]["runs"]
    assert any(
        p["playerId"] == new_2nd_id
        for p in m3_after["innings"][1]["battingOrder"]
    )


def test_extras_overthrows_sse_pubsub_and_second_innings_chase(client: TestClient):
    from app.pubsub import broker

    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    # Subscribe to SSE broker queues for match-3
    list_q = broker.subscribe_list()
    match_q = broker.subscribe_match("match-3")
    try:
        m3 = client.get("/api/matches/match-3").json()
        v = m3["version"]
        start_runs = m3["innings"][1]["runs"]

        # Record Leg Bye + Overthrow (2 + 1 = 3 leg byes)
        r1 = client.post(
            "/api/matches/match-3/ball",
            headers=headers,
            json={
                "deliveryType": "legbye",
                "completedRuns": 2,
                "overthrowRuns": 1,
                "version": v,
            },
        )
        assert r1.status_code == 200
        m_after = r1.json()
        inn2 = m_after["innings"][1]
        assert inn2["runs"] == start_runs + 3
        assert inn2["extras"]["legByes"] == 3
        assert inn2["recentBalls"][-1]["deliveryType"] == "legbye"
        assert inn2["recentBalls"][-1]["legByeRuns"] == 3

        # SSE broker received match_update and full match event
        assert not list_q.empty()
        assert not match_q.empty()
        sse_list_msg = list_q.get_nowait()
        sse_match_msg = match_q.get_nowait()
        assert "event: match_update" in sse_list_msg
        assert "event: match" in sse_match_msg
        assert '"legByeRuns":3' in sse_match_msg

        # Undo restores exact previous state
        undo_res = client.post(
            "/api/matches/match-3/undo",
            headers=headers,
            json={"version": m_after["version"]},
        )
        assert undo_res.status_code == 200
        assert undo_res.json()["innings"][1]["runs"] == start_runs
        assert undo_res.json()["innings"][1]["extras"].get("legByes", 0) == 0

        # Finish 2nd innings chase with a Bye + Overthrow
        needed = inn2["target"] - start_runs  # 99 - 54 = 45
        # Score 42 via 7 sixes, then finish chase with 1 Bye + 2 Overthrows = 3
        cur_v = undo_res.json()["version"]
        for _ in range(7):
            step = client.post(
                "/api/matches/match-3/ball",
                headers=headers,
                json={"deliveryType": "normal", "batterRuns": 6, "version": cur_v},
            )
            assert step.status_code == 200
            cur_v = step.json()["version"]

        assert needed == 45
        chase_end = client.post(
            "/api/matches/match-3/ball",
            headers=headers,
            json={
                "deliveryType": "bye",
                "completedRuns": 1,
                "overthrowRuns": 2,
                "version": cur_v,
            },
        )
        assert chase_end.status_code == 200
        finished = chase_end.json()
        assert finished["status"] == "completed"
        assert finished["innings"][1]["runs"] == 99
        assert finished["innings"][1]["isComplete"] is True
        assert "Devudu Vellampalli A won" in finished["result"]
    finally:
        broker.unsubscribe_list(list_q)
        broker.unsubscribe_match("match-3", match_q)


def test_runout_api_overthrow_crossed_validation_and_undo(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    start_res = client.post(
        "/api/matches/match-4/start",
        headers=headers,
        json={
            "tossWinner": "team-lga",
            "tossDecision": "bat",
            "battingFirst": "team-lga",
            "openers": ["lga-p1", "lga-p2"],
            "openingBowler": "mop-p8",
            "version": 1,
        },
    )
    assert start_res.status_code == 200
    v = start_res.json()["version"]

    # Reject non-active dismissedBatterId on run out -> 400
    bad_ro = client.post(
        "/api/matches/match-4/ball",
        headers=headers,
        json={
            "deliveryType": "normal",
            "isWicket": True,
            "wicketType": "runout",
            "dismissedBatterId": "lga-p5",
            "completedRuns": 0,
            "version": v,
        },
    )
    assert bad_ro.status_code == 400

    # Record Run Out with 1 completed run + 2 overthrow runs, non-striker lga-p2 dismissed
    good_ro = client.post(
        "/api/matches/match-4/ball",
        headers=headers,
        json={
            "deliveryType": "normal",
            "isWicket": True,
            "wicketType": "runout",
            "dismissedBatterId": "lga-p2",
            "completedRuns": 1,
            "overthrowRuns": 2,
            "crossedAtWicket": False,
            "nextBatterId": "lga-p3",
            "version": v,
        },
    )
    assert good_ro.status_code == 200
    m = good_ro.json()
    inn = m["innings"][0]
    assert inn["runs"] == 3
    assert inn["wickets"] == 1
    assert inn["balls"] == 1
    assert inn["strikerId"] == "lga-p3"
    assert inn["nonStrikerId"] == "lga-p1"
    last_ball = inn["recentBalls"][-1]
    assert last_ball["wicketType"] == "runout"
    assert last_ball["dismissedBatterId"] == "lga-p2"
    assert last_ball["completedRuns"] == 1
    assert last_ball["overthrowRuns"] == 2
    assert last_ball["chipLabel"] == "3+W"

    # Undo restores original score, zero wickets, original openers
    undo_res = client.post(
        "/api/matches/match-4/undo",
        headers=headers,
        json={"version": m["version"]},
    )
    assert undo_res.status_code == 200
    reverted = undo_res.json()["innings"][0]
    assert reverted["runs"] == 0
    assert reverted["wickets"] == 0
    assert reverted["balls"] == 0
    assert reverted["strikerId"] == "lga-p1"
    assert reverted["nonStrikerId"] == "lga-p2"


def test_bowling_order_includes_all_players_and_allows_any_squad_player(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    m3 = client.get("/api/matches/match-3").json()
    inn = m3["innings"][1]
    # All 11 Lingasamudram A players are in bowlingOrder
    assert len(inn["bowlingOrder"]) == 11

    # Pick an opener/batter (lga-p1) as bowler even if omitted from legacy bowlingOrder
    ch_res = client.post(
        "/api/matches/match-3/bowler",
        headers=headers,
        json={"bowlerId": "lga-p1", "version": m3["version"]},
    )
    assert ch_res.status_code == 200
    assert ch_res.json()["innings"][1]["currentBowlerId"] == "lga-p1"
    assert any(
        b["playerId"] == "lga-p1" for b in ch_res.json()["innings"][1]["bowlers"]
    )


def test_team_short_name_and_color_validation(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}

    bad_color = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Sivapuram", "village": "Sivapuram", "shortName": "SIV", "color": "not-a-hex"},
    )
    assert bad_color.status_code == 400

    created = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Sivapuram", "village": "Sivapuram", "shortName": "siv", "color": "#1e40af"},
    )
    assert created.status_code == 200
    team = created.json()
    assert team["shortName"] == "SIV"
    assert team["color"] == "#1E40AF"

    updated = client.put(
        f"/api/teams/{team['id']}",
        headers=headers,
        json={"name": "Sivapuram XI", "village": "Sivapuram", "shortName": "sivx", "color": "#b91c1c"},
    )
    assert updated.status_code == 200
    assert updated.json()["shortName"] == "SIVX"
    assert updated.json()["color"] == "#B91C1C"


def test_player_history_mongodb_storage_updates_and_undo(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    # All 66 seeded players exist in MongoDB player_history
    all_res = client.get("/api/players/history")
    assert all_res.status_code == 200
    all_players = all_res.json()
    assert len(all_players) == 66

    # Check an existing active player (Sandeep Chowdary: dva-p1)
    p1_res = client.get("/api/players/dva-p1/history")
    assert p1_res.status_code == 200
    p1 = p1_res.json()
    assert p1["runs"] == 22
    assert p1["matchesPlayed"] == 1
    assert p1["history"][0]["matchId"] == "match-3"

    # Unknown player returns 404
    assert client.get("/api/players/no-such-player/history").status_code == 404

    # Record a SIX on live match-3 -> player_history updates automatically
    m3 = client.get("/api/matches/match-3").json()
    b_res = client.post(
        "/api/matches/match-3/ball",
        headers=headers,
        json={"runsOffBat": 6, "version": m3["version"]},
    )
    assert b_res.status_code == 200
    p1_after = client.get("/api/players/dva-p1/history").json()
    assert p1_after["runs"] == 28
    assert p1_after["sixes"] == 2

    # Undo restores player_history back to 22
    undo_res = client.post(
        "/api/matches/match-3/undo",
        headers=headers,
        json={"version": b_res.json()["version"]},
    )
    assert undo_res.status_code == 200
    p1_reverted = client.get("/api/players/dva-p1/history").json()
    assert p1_reverted["runs"] == 22
    assert p1_reverted["sixes"] == 1


def test_match_summaries_mongodb_storage_on_completion_and_undo(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    # Historical completed matches (match-1, match-2) stored in match_summaries
    list_res = client.get("/api/matches/summaries")
    assert list_res.status_code == 200
    summaries = list_res.json()
    assert len(summaries) == 2
    assert [s["matchId"] for s in summaries] == ["match-1", "match-2"]
    assert summaries[0]["totals"]["totalRuns"] == 196
    assert summaries[0]["awards"]["manOfTheMatch"]["name"] == "Ramesh G"

    # Live match-3 is NOT yet in match_summaries
    assert client.get("/api/matches/match-3/summary").status_code == 404

    # Complete match-3 via end-match -> match_summaries stores full overall match data
    m3 = client.get("/api/matches/match-3").json()
    end_res = client.post(
        "/api/matches/match-3/end-match",
        headers=headers,
        json={"version": m3["version"]},
    )
    assert end_res.status_code == 200

    s3_res = client.get("/api/matches/match-3/summary")
    assert s3_res.status_code == 200
    s3 = s3_res.json()
    assert s3["matchId"] == "match-3"
    assert s3["totals"]["totalRuns"] == 152  # 98 + 54
    assert s3["totals"]["totalWickets"] == 7  # 5 + 2
    assert len(s3["innings"]) == 2
    assert s3["awards"]["bestBatter"]["name"] == "Kiran Reddy"

    # All 3 completed matches appear in summaries list
    assert len(client.get("/api/matches/summaries").json()) == 3


def test_health_endpoint_ok_and_503_when_db_down(monkeypatch):
    class HealthyDB(FakeDB):
        async def command(self, cmd: str):
            assert cmd == "ping"
            return {"ok": 1}

    set_database_override(HealthyDB())
    with TestClient(app) as tc:
        res_ok = tc.get("/health")
        assert res_ok.status_code == 200
        assert res_ok.json() == {"status": "ok", "database": "ok"}

    class FailingDB(FakeDB):
        async def command(self, cmd: str):
            raise RuntimeError("MongoDB connection timeout")

    set_database_override(FailingDB())
    with TestClient(app) as tc:
        res_err = tc.get("/health")
        assert res_err.status_code == 503
        assert res_err.json() == {"status": "error", "database": "unreachable"}

    set_database_override(None)


def test_deployment_config_parsing_cors_and_firebase_json(monkeypatch, tmp_path):
    from app.auth import parse_firebase_service_account
    from app.config import get_cors_origins, get_safe_config_summary

    # Inline JSON string (including escaped \\n in private_key and outer quotes)
    raw_sa = json.dumps(
        {
            "type": "service_account",
            "project_id": "dvppl-prod",
            "private_key": "-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n",
            "client_email": "firebase@dvppl-prod.iam.gserviceaccount.com",
        }
    )
    parsed, resolved_project = parse_firebase_service_account(f"'{raw_sa}'", "")
    assert isinstance(parsed, dict)
    assert parsed["project_id"] == "dvppl-prod"
    assert "\nABC\n" in parsed["private_key"]
    assert resolved_project == "dvppl-prod"

    # Existing file path also works
    sa_file = tmp_path / "sa.json"
    sa_file.write_text(raw_sa, encoding="utf-8")
    parsed_path, _ = parse_firebase_service_account(str(sa_file), "dvppl-d6eb7")
    assert parsed_path == str(sa_file)

    # Missing file path raises FileNotFoundError
    with pytest.raises(FileNotFoundError):
        parse_firebase_service_account(str(tmp_path / "missing.json"), "dvppl-d6eb7")

    # Comma-separated CORS_ORIGINS normalizes trailing slashes and preserves localhost
    monkeypatch.setenv(
        "CORS_ORIGINS",
        " https://dvppl.vercel.app/ , https://dvpplcricket.com ",
    )
    origins = get_cors_origins()
    assert "https://dvppl.vercel.app" in origins
    assert "https://dvpplcricket.com" in origins
    assert "https://dvp-live-score.buzz" in origins
    assert "https://www.dvp-live-score.buzz" in origins
    assert "http://localhost:5173" in origins

    # Safe config summary excludes secrets
    monkeypatch.setenv("MONGODB_URI", "mongodb+srv://user:secretpass@cluster.mongodb.net/")
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT_JSON", raw_sa)
    summary = get_safe_config_summary()
    assert summary["mongodb_mode"] == "mongodb+srv"
    assert summary["firebase_credentials_mode"] == "env-json"
    summary_text = json.dumps(summary)
    assert "secretpass" not in summary_text
    assert "BEGIN PRIVATE KEY" not in summary_text


def test_sse_proxy_headers_and_broker_shutdown(client: TestClient):
    import asyncio
    from app.main import stream_match, stream_matches
    from app.pubsub import broker

    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    async def verify_streams():
        # 1. /api/stream/matches headers + initial frame + graceful close_all
        broker.reopen()
        list_resp = await stream_matches()
        assert list_resp.media_type == "text/event-stream"
        assert list_resp.headers.get("cache-control") == "no-cache"
        assert list_resp.headers.get("x-accel-buffering") == "no"
        assert "keep-alive" in list_resp.headers.get("connection", "").lower()

        first_list = await list_resp.body_iterator.__anext__()
        assert "event: init" in first_list
        second_list = await list_resp.body_iterator.__anext__()
        assert "event: viewers" in second_list
        assert broker.close_all() == 1
        with pytest.raises(StopAsyncIteration):
            await list_resp.body_iterator.__anext__()

        # 2. /api/stream/matches/{match_id} headers + initial frame + graceful close_all
        broker.reopen()
        match_resp = await stream_match("match-3")
        assert match_resp.media_type == "text/event-stream"
        assert match_resp.headers.get("cache-control") == "no-cache"
        assert match_resp.headers.get("x-accel-buffering") == "no"
        assert "keep-alive" in match_resp.headers.get("connection", "").lower()

        first_match = await match_resp.body_iterator.__anext__()
        assert "event: match" in first_match
        assert broker.close_all() == 1
        with pytest.raises(StopAsyncIteration):
            await match_resp.body_iterator.__anext__()
        broker.reopen()

    asyncio.run(verify_streams())


def test_delete_team_endpoint_and_match_guard(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}

    t1 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Alpha XI", "village": "Alpha", "shortName": "ALP"},
    ).json()
    t2 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Beta XI", "village": "Beta", "shortName": "BET"},
    ).json()
    client.post(
        f"/api/teams/{t1['id']}/players",
        headers=headers,
        json={"name": "Alpha Opener", "role": "BAT"},
    )

    m = client.post(
        "/api/matches",
        headers=headers,
        json={
            "teamAId": t1["id"],
            "teamBId": t2["id"],
            "startTime": "2027-01-12T10:00:00+05:30",
        },
    ).json()

    # Blocked with 409 while fixture exists
    blocked = client.delete(f"/api/teams/{t1['id']}", headers=headers)
    assert blocked.status_code == 409

    # Delete fixture, then team delete succeeds and cleans player_history
    assert client.delete(f"/api/matches/{m['id']}", headers=headers).status_code == 200
    deleted = client.delete(f"/api/teams/{t1['id']}", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True}

    remaining_ids = [t["id"] for t in client.get("/api/teams").json()]
    assert t1["id"] not in remaining_ids
    assert t2["id"] in remaining_ids

    hist_team_ids = [p["teamId"] for p in client.get("/api/players/history").json()]
    assert t1["id"] not in hist_team_ids

    # Deleting missing team returns 404
    assert client.delete(f"/api/teams/{t1['id']}", headers=headers).status_code == 404


def test_player_captain_vc_and_wicketkeeper_flags(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}

    team = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Warriors", "village": "Warriors", "shortName": "WAR"},
    ).json()

    p1 = client.post(
        f"/api/teams/{team['id']}/players",
        headers=headers,
        json={
            "name": "Leader One",
            "role": "BAT",
            "isCaptain": True,
            "isWicketkeeper": True,
        },
    ).json()
    assert p1["isCaptain"] is True
    assert p1["isWicketkeeper"] is True

    p2 = client.post(
        f"/api/teams/{team['id']}/players",
        headers=headers,
        json={
            "name": "Deputy Two",
            "role": "AR",
            "isViceCaptain": True,
        },
    ).json()
    assert p2["isViceCaptain"] is True

    # Reassign Captain to p2 -> p1 loses isCaptain automatically
    upd = client.put(
        f"/api/teams/{team['id']}/players/{p2['id']}",
        headers=headers,
        json={
            "name": "Deputy Two",
            "role": "AR",
            "isCaptain": True,
            "isViceCaptain": False,
            "isWicketkeeper": False,
        },
    )
    assert upd.status_code == 200
    roster = {p["id"]: p for p in upd.json()["players"]}
    assert roster[p1["id"]].get("isCaptain") is False
    assert roster[p1["id"]].get("isWicketkeeper") is True
    assert roster[p2["id"]].get("isCaptain") is True

    # Verify player_history reflects C and WK flags
    h1 = client.get(f"/api/players/{p1['id']}/history").json()
    h2 = client.get(f"/api/players/{p2['id']}/history").json()
    assert h1["isWicketkeeper"] is True
    assert h1["isCaptain"] is False
    assert h2["isCaptain"] is True


def test_match_view_counter_and_sse_broadcast(client: TestClient):
    from app.pubsub import broker

    q = broker.subscribe_list()
    try:
        # Initially 0 total views
        initial = client.get("/api/matches/match-live-1/views")
        assert initial.status_code == 200
        assert initial.json()["totalViews"] == 0
        assert initial.json()["liveViewers"] >= 1

        # Public POST increments totalViews in MongoDB and broadcasts SSE viewers event
        v1 = client.post("/api/matches/match-live-1/view")
        assert v1.status_code == 200
        assert v1.json()["totalViews"] == 1

        v2 = client.post("/api/matches/match-live-1/view")
        assert v2.status_code == 200
        assert v2.json()["totalViews"] == 2

        latest = client.get("/api/matches/match-live-1/views")
        assert latest.json()["totalViews"] == 2

        msg1 = q.get_nowait()
        assert "event: viewers" in msg1
        assert '"totalViews":1' in msg1
    finally:
        broker.unsubscribe_list(q)


def test_dedupe_player_history_keeps_newest_and_survives_startup_index_error(caplog):
    import asyncio
    import logging
    from pymongo.errors import DuplicateKeyError
    from app.db import ensure_indexes
    from scripts.dedupe_player_history import dedupe_player_history

    class IndexAwareCollection(FakeCollection):
        def __init__(self, name: str, fail_unique_on_dupes: bool = False):
            super().__init__()
            self.name = name
            self.fail_unique_on_dupes = fail_unique_on_dupes
            self.created_indexes: list[tuple[str, bool]] = []

        async def create_index(self, field: str, unique: bool = False, **_kwargs):
            if self.fail_unique_on_dupes and unique:
                seen = set()
                for d in self.docs:
                    val = d.get(field)
                    if val in seen:
                        raise DuplicateKeyError(
                            f"E11000 duplicate key error collection: dvppl.{self.name} index: {field}_1 dup key: {{ {field}: {val!r} }}"
                        )
                    seen.add(val)
            self.created_indexes.append((field, unique))
            return f"{field}_1"

    class IndexAwareFakeDB(FakeDB):
        def __init__(self):
            super().__init__()
            self.collections = {
                "seasons": IndexAwareCollection("seasons"),
                "sponsors": IndexAwareCollection("sponsors"),
                "teams": IndexAwareCollection("teams"),
                "matches": IndexAwareCollection("matches"),
                "player_history": IndexAwareCollection(
                    "player_history", fail_unique_on_dupes=True
                ),
                "player_history_dupes_backup": IndexAwareCollection(
                    "player_history_dupes_backup"
                ),
                "match_summaries": IndexAwareCollection("match_summaries"),
                "match_views": IndexAwareCollection("match_views"),
            }

    db = IndexAwareFakeDB()
    ph = db["player_history"]

    async def seed_dupes():
        await ph.insert_one({"_id": 10, "playerId": "dup-p1", "name": "Old Copy", "runs": 5})
        await ph.insert_one({"_id": 20, "playerId": "dup-p1", "name": "New Copy", "runs": 42})
        await ph.insert_one({"_id": 30, "playerId": "ok-p2", "name": "Clean", "runs": 18})

    asyncio.run(seed_dupes())

    # 1. Startup ensure_indexes must NOT raise when DuplicateKeyError occurs on player_history.playerId
    set_database_override(db)
    try:
        with caplog.at_level(logging.INFO, logger="dvppl.db"):
            idx_summary = asyncio.run(ensure_indexes())

        assert "player_history.playerId" in idx_summary["skipped"]
        assert "teams.id" in idx_summary["created"]
        assert "matches.id" in idx_summary["created"]
        assert any(
            "player_history" in rec.message and "playerId" in rec.message
            for rec in caplog.records
            if rec.levelno >= logging.WARNING
        )

        # 2. Dry-run dedupe detects duplicate group without modifying collections
        dry_res = asyncio.run(dedupe_player_history(db, apply=False))
        assert dry_res["dry_run"] is True
        assert dry_res["duplicate_groups"] == {"dup-p1": 2}
        assert dry_res["deleted"] == 0
        assert len(ph.docs) == 3
        assert len(db["player_history_dupes_backup"].docs) == 0

        # 3. Full FastAPI startup lifespan must succeed without crashing even while dupes exist
        with TestClient(app) as tc:
            assert tc.get("/health").status_code == 200

        # 4. Re-seed dupes cleanly and run --apply dedupe -> backs up older, keeps newest (_id=20), builds index
        ph.docs.clear()
        asyncio.run(seed_dupes())
        apply_res = asyncio.run(dedupe_player_history(db, apply=True))
    finally:
        set_database_override(None)

    assert apply_res["dry_run"] is False
    assert apply_res["backed_up"] == 1
    assert apply_res["deleted"] == 1
    assert apply_res["index_result"] == "playerId_1"

    kept_dup = [d for d in ph.docs if d["playerId"] == "dup-p1"]
    assert len(kept_dup) == 1
    assert kept_dup[0]["_id"] == 20
    assert kept_dup[0]["runs"] == 42

    backup_docs = db["player_history_dupes_backup"].docs
    assert len(backup_docs) == 1
    assert backup_docs[0]["originalId"] == 10
    assert backup_docs[0]["runs"] == 5
    assert ("playerId", True) in ph.created_indexes


def test_lifespan_does_not_block_port_binding_on_slow_db(monkeypatch):
    import asyncio
    import time
    import app.main as main_mod

    async def slow_indexes():
        await asyncio.sleep(5.0)
        return {"created": [], "skipped": []}

    monkeypatch.setattr(main_mod, "ensure_indexes", slow_indexes)
    set_database_override(FakeDB())
    try:
        started = time.monotonic()
        with TestClient(app) as tc:
            elapsed = time.monotonic() - started
            assert elapsed < 1.0
            assert tc.get("/health").status_code == 200
    finally:
        set_database_override(None)


def test_root_route_summary_upsert_and_scoped_sync(client: TestClient):
    import asyncio
    from app.match_summary import sync_match_summaries, sync_single_match_summary
    from app.player_history import sync_player_history

    root_res = client.get("/")
    assert root_res.status_code == 200
    assert root_res.json() == {
        "service": "dvppl-api",
        "status": "ok",
        "health": "/health",
    }

    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    # Complete match-3 on the final ball or end-match, then undo last ball -> summary created & deleted
    m3 = client.get("/api/matches/match-3").json()
    b_res = client.post(
        "/api/matches/match-3/ball",
        headers=headers,
        json={"runsOffBat": 1, "version": m3["version"]},
    )
    assert b_res.status_code == 200

    end_res = client.post(
        "/api/matches/match-3/end-match",
        headers=headers,
        json={"version": b_res.json()["version"]},
    )
    assert end_res.status_code == 200
    assert client.get("/api/matches/match-3/summary").status_code == 200

    # Undo reverts completed match back to live and deletes match_summaries entry
    undo_res = client.post(
        "/api/matches/match-3/undo",
        headers=headers,
        json={"version": end_res.json()["version"]},
    )
    assert undo_res.status_code == 200
    assert client.get("/api/matches/match-3/summary").status_code == 404

    # Re-sync summaries uses upsert cleanly without duplicating match-1 / match-2
    from app.db import get_database

    db = get_database()
    asyncio.run(sync_match_summaries(db))
    asyncio.run(sync_single_match_summary(db, client.get("/api/matches/match-1").json()))
    m1_summaries = [d for d in db["match_summaries"].docs if d["matchId"] == "match-1"]
    assert len(m1_summaries) == 1

    # Scoped player_history sync leaves unrelated teams untouched
    scoped = asyncio.run(sync_player_history(db, team_ids=["team-dva", "team-lga"]))
    assert all(d["teamId"] in {"team-dva", "team-lga"} for d in scoped)
    assert client.get("/api/players/mop-p1/history").status_code == 200


def test_seasons_crud_match_assignment_and_sse_broadcast(client: TestClient):
    from app.pubsub import broker

    # Public read auto-bootstraps default Season 5 (2026, active)
    initial = client.get("/api/seasons")
    assert initial.status_code == 200
    seasons_list = initial.json()
    assert len(seasons_list) == 1
    assert seasons_list[0]["id"] == "season-5"
    assert seasons_list[0]["name"] == "Season 5"
    assert seasons_list[0]["year"] == 2026
    assert seasons_list[0]["status"] == "active"

    # Unauthenticated season creation rejected
    assert (
        client.post(
            "/api/seasons",
            json={"name": "Season 6", "year": 2027, "status": "upcoming"},
        ).status_code
        == 401
    )

    headers = {"Authorization": "Bearer valid-allowed"}
    t1 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Alpha XI", "village": "Alpha", "shortName": "ALP"},
    ).json()
    t2 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Beta XI", "village": "Beta", "shortName": "BET"},
    ).json()

    # Creating teams auto-adds them to currently active Season 5
    s5_after_teams = client.get("/api/seasons").json()[0]
    assert t1["id"] in s5_after_teams["teamIds"]
    assert t2["id"] in s5_after_teams["teamIds"]

    # Create next year's Season 6 via Admin and subscribe to SSE list channel
    q = broker.subscribe_list()
    try:
        create_s6 = client.post(
            "/api/seasons",
            headers=headers,
            json={
                "name": "Season 6",
                "year": 2027,
                "status": "upcoming",
                "description": "Next year 2027 edition",
                "teamIds": [t1["id"], t2["id"]],
            },
        )
        assert create_s6.status_code == 200
        s6 = create_s6.json()
        assert s6["name"] == "Season 6"
        assert s6["year"] == 2027
        assert s6["status"] == "upcoming"

        sse_msg = q.get_nowait()
        assert "event: seasons_update" in sse_msg
        assert "Season 6" in sse_msg
    finally:
        broker.unsubscribe_list(q)

    # Duplicate season name rejected with 409
    assert (
        client.post(
            "/api/seasons",
            headers=headers,
            json={"name": "season 6", "year": 2027, "status": "upcoming"},
        ).status_code
        == 409
    )

    # Fixture scheduled for Season 6 starts at matchNumber=1 inside Season 6 and supports tournament stages
    s6_match = client.post(
        "/api/matches",
        headers=headers,
        json={
            "teamAId": t1["id"],
            "teamBId": t2["id"],
            "startTime": "2027-01-15T09:30:00+05:30",
            "seasonId": s6["id"],
            "stage": "Quarter-final - 1",
        },
    )
    assert s6_match.status_code == 200
    assert s6_match.json()["seasonId"] == s6["id"]
    assert s6_match.json()["matchNumber"] == 1
    assert s6_match.json()["stage"] == "Quarter-final - 1"

    upd_stage = client.put(
        f"/api/matches/{s6_match.json()['id']}",
        headers=headers,
        json={
            "teamAId": t1["id"],
            "teamBId": t2["id"],
            "startTime": "2027-01-15T09:30:00+05:30",
            "seasonId": s6["id"],
            "stage": "Group semi-final -1",
        },
    )
    assert upd_stage.status_code == 200
    assert upd_stage.json()["stage"] == "Group semi-final -1"

    # Cannot delete a season while it still has fixtures
    del_blocked = client.delete(f"/api/seasons/{s6['id']}", headers=headers)
    assert del_blocked.status_code == 409

    # Setting Season 6 active automatically transitions Season 5 to completed
    promote = client.put(
        f"/api/seasons/{s6['id']}",
        headers=headers,
        json={
            "name": "Season 6",
            "year": 2027,
            "status": "active",
            "description": "Live 2027 edition",
            "teamIds": [t1["id"], t2["id"]],
        },
    )
    assert promote.status_code == 200
    all_after_promote = {s["id"]: s for s in client.get("/api/seasons").json()}
    assert all_after_promote[s6["id"]]["status"] == "active"
    assert all_after_promote["season-5"]["status"] == "completed"

    # Delete fixture then delete Season 6 succeeds cleanly and falls back active to Season 5
    assert client.delete(f"/api/matches/{s6_match.json()['id']}", headers=headers).status_code == 200
    assert client.delete(f"/api/seasons/{s6['id']}", headers=headers).status_code == 200
    remaining = client.get("/api/seasons").json()
    assert len(remaining) == 1
    assert remaining[0]["id"] == "season-5"
    assert remaining[0]["status"] == "active"


def test_sponsors_crud_validation_and_sse_broadcast(client: TestClient):
    from app.pubsub import broker

    # Default partners (including Sathish Mobiles banner) bootstrap automatically
    initial = client.get("/api/sponsors")
    assert initial.status_code == 200
    defaults = initial.json()
    assert len(defaults) == 3
    assert defaults[0]["name"] == "Sathish Mobiles"
    assert defaults[0]["imageUrl"] == "/sponsors/sathish-mobiles.jpg"

    # Unauthenticated create rejected
    assert (
        client.post(
            "/api/sponsors",
            json={"name": "Ad 4", "label": "Associate"},
        ).status_code
        == 401
    )

    headers = {"Authorization": "Bearer valid-allowed"}

    # Invalid javascript: URL rejected
    bad_img = client.post(
        "/api/sponsors",
        headers=headers,
        json={"name": "Bad Ad", "imageUrl": "javascript:alert(1)"},
    )
    assert bad_img.status_code == 400

    # Valid partner ad creation + SSE broadcast
    q = broker.subscribe_list()
    try:
        created = client.post(
            "/api/sponsors",
            headers=headers,
            json={
                "name": "Sri Sai Electronics",
                "label": "Co-Sponsor",
                "tagline": "TVs & Appliances",
                "imageUrl": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
                "handle": "@srisaivgr",
            },
        )
        assert created.status_code == 200
        ad4 = created.json()
        assert ad4["name"] == "Sri Sai Electronics"
        assert ad4["order"] == 4

        sse_msg = q.get_nowait()
        assert "event: sponsors_update" in sse_msg
        assert "Sri Sai Electronics" in sse_msg
    finally:
        broker.unsubscribe_list(q)

    # Update order & clear imageUrl cleanly
    upd = client.put(
        f"/api/sponsors/{ad4['id']}",
        headers=headers,
        json={
            "name": "Sri Sai Electronics",
            "label": "Gold Sponsor",
            "tagline": "Updated Tag",
            "imageUrl": "",
            "order": 2,
        },
    )
    assert upd.status_code == 200
    assert upd.json()["label"] == "Gold Sponsor"
    assert "imageUrl" not in upd.json()

    # Delete added ad cleanly
    assert client.delete(f"/api/sponsors/{ad4['id']}", headers=headers).status_code == 200
    after_del = client.get("/api/sponsors").json()
    assert len(after_del) == 3


def test_chronological_match_numbering_on_crud_and_startup(client: TestClient, monkeypatch):
    import asyncio
    from app.main import _run_startup_tasks
    from app.db import get_database

    headers = {"Authorization": "Bearer valid-allowed"}

    t1 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Leela 11s", "shortName": "LSM", "color": "#0B3D2E", "village": "Vellampalli"},
    ).json()
    t2 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Dakkili", "shortName": "DKL", "color": "#C8242B", "village": "Dakkili"},
    ).json()

    # Schedule out of chronological order: 15 Jan 1 PM -> 15 Jan 9 AM -> 10 Jan 9 AM
    m_late = client.post(
        "/api/matches",
        headers=headers,
        json={
            "teamAId": t1["id"],
            "teamBId": t2["id"],
            "startTime": "2027-01-15T13:00:00+05:30",
            "stage": "League",
        },
    ).json()
    assert m_late["matchNumber"] == 1

    m_mid = client.post(
        "/api/matches",
        headers=headers,
        json={
            "teamAId": t2["id"],
            "teamBId": t1["id"],
            "startTime": "2027-01-15T09:00:00+05:30",
            "stage": "League",
        },
    ).json()
    assert m_mid["matchNumber"] == 1

    m_early = client.post(
        "/api/matches",
        headers=headers,
        json={
            "teamAId": t2["id"],
            "teamBId": t1["id"],
            "startTime": "2027-01-10T09:00:00+05:30",
            "stage": "League",
        },
    ).json()
    assert m_early["matchNumber"] == 1

    listed = client.get("/api/matches").json()
    assert [(m["id"], m["matchNumber"]) for m in listed] == [
        (m_early["id"], 1),
        (m_mid["id"], 2),
        (m_late["id"], 3),
    ]

    # Updating startTime of m_early to 20 Jan shifts it to Match 3
    upd = client.put(
        f"/api/matches/{m_early['id']}",
        headers=headers,
        json={
            "teamAId": t2["id"],
            "teamBId": t1["id"],
            "startTime": "2027-01-20T09:00:00+05:30",
            "stage": "League",
        },
    )
    assert upd.status_code == 200
    assert upd.json()["matchNumber"] == 3

    listed_after_update = client.get("/api/matches").json()
    assert [(m["id"], m["matchNumber"]) for m in listed_after_update] == [
        (m_mid["id"], 1),
        (m_late["id"], 2),
        (m_early["id"], 3),
    ]

    # Deleting the middle match compacts remaining numbers cleanly to 1 and 2
    assert client.delete(f"/api/matches/{m_late['id']}", headers=headers).status_code == 200
    listed_after_delete = client.get("/api/matches").json()
    assert [(m["id"], m["matchNumber"]) for m in listed_after_delete] == [
        (m_mid["id"], 1),
        (m_early["id"], 2),
    ]

    # Out-of-order legacy DB records auto-heal on startup sync
    db = get_database()
    asyncio.run(
        db["matches"].update_one({"id": m_mid["id"]}, {"$set": {"matchNumber": 9}})
    )
    asyncio.run(
        db["matches"].update_one({"id": m_early["id"]}, {"$set": {"matchNumber": 1}})
    )
    asyncio.run(_run_startup_tasks())

    healed = client.get("/api/matches").json()
    assert [(m["id"], m["matchNumber"]) for m in healed] == [
        (m_mid["id"], 1),
        (m_early["id"], 2),
    ]


def test_revert_live_match_to_upcoming_clears_state_and_broadcasts(client: TestClient):
    from app.pubsub import broker

    headers = {"Authorization": "Bearer valid-allowed"}
    client.post("/api/admin/seed", headers=headers)

    # Cannot revert an upcoming match or completed match
    assert (
        client.post(
            "/api/matches/match-4/revert-to-upcoming",
            json={"version": 1},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/matches/match-4/revert-to-upcoming",
            headers=headers,
            json={"version": 1},
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/matches/match-1/revert-to-upcoming",
            headers=headers,
            json={"version": 1},
        ).status_code
        == 400
    )

    # Start match-4 accidentally and record a delivery
    start_res = client.post(
        "/api/matches/match-4/start",
        headers=headers,
        json={
            "tossWinner": "team-lga",
            "tossDecision": "bat",
            "battingFirst": "team-lga",
            "openers": ["lga-p1", "lga-p2"],
            "openingBowler": "mop-p8",
            "version": 1,
        },
    )
    assert start_res.status_code == 200
    v = start_res.json()["version"]

    ball_res = client.post(
        "/api/matches/match-4/ball",
        headers=headers,
        json={"runsOffBat": 6, "version": v},
    )
    assert ball_res.status_code == 200
    v2 = ball_res.json()["version"]

    # Stale version returns 409
    assert (
        client.post(
            "/api/matches/match-4/revert-to-upcoming",
            headers=headers,
            json={"version": v},
        ).status_code
        == 409
    )

    # Revert live match back to upcoming and check SSE broadcast + cleared fields
    q = broker.subscribe_list()
    try:
        rev_res = client.post(
            "/api/matches/match-4/revert-to-upcoming",
            headers=headers,
            json={"version": v2},
        )
        assert rev_res.status_code == 200
        rev_data = rev_res.json()
        assert rev_data["status"] == "upcoming"
        assert rev_data["innings"] == []
        assert rev_data["balls"] == []
        assert rev_data["inningsSnapshots"] == {}
        assert rev_data.get("tossWinner") is None
        assert rev_data.get("tossDecision") is None

        sse_msg = q.get_nowait()
        assert "event: match_update" in sse_msg
        assert '"status": "upcoming"' in sse_msg or '"status":"upcoming"' in sse_msg
    finally:
        broker.unsubscribe_list(q)

    # Can restart match-4 cleanly afterward
    restart_res = client.post(
        "/api/matches/match-4/start",
        headers=headers,
        json={
            "tossWinner": "team-mop",
            "tossDecision": "bowl",
            "battingFirst": "team-lga",
            "openers": ["lga-p1", "lga-p2"],
            "openingBowler": "mop-p8",
            "version": rev_data["version"],
        },
    )
    assert restart_res.status_code == 200
    assert restart_res.json()["status"] == "live"


def test_fixture_group_abcd_create_update_and_clear(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}

    t1 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Team One", "shortName": "T1", "village": "V1"},
    ).json()
    t2 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Team Two", "shortName": "T2", "village": "V2"},
    ).json()

    # Reject invalid group
    bad = client.post(
        "/api/matches",
        headers=headers,
        json={
            "teamAId": t1["id"],
            "teamBId": t2["id"],
            "startTime": "2027-01-12T09:00:00+05:30",
            "stage": "League",
            "group": "Z",
        },
    )
    assert bad.status_code == 400

    # Accepts A/B/C/D (and normalizes "Group B" -> "B")
    created = client.post(
        "/api/matches",
        headers=headers,
        json={
            "teamAId": t1["id"],
            "teamBId": t2["id"],
            "startTime": "2027-01-12T09:00:00+05:30",
            "stage": "League",
            "group": "Group B",
        },
    )
    assert created.status_code == 200
    m = created.json()
    assert m["group"] == "B"

    # Update to C, then clear back to None via ""
    upd = client.put(
        f"/api/matches/{m['id']}",
        headers=headers,
        json={
            "teamAId": t1["id"],
            "teamBId": t2["id"],
            "startTime": "2027-01-12T09:00:00+05:30",
            "stage": "Round 2",
            "group": "C",
        },
    )
    assert upd.status_code == 200
    assert upd.json()["group"] == "C"

    cleared = client.put(
        f"/api/matches/{m['id']}",
        headers=headers,
        json={
            "teamAId": t1["id"],
            "teamBId": t2["id"],
            "startTime": "2027-01-12T09:00:00+05:30",
            "stage": "Final",
            "group": "",
        },
    )
    assert cleared.status_code == 200
    assert "group" not in cleared.json()


def test_per_season_team_groups_persistence_and_isolation(client: TestClient):
    headers = {"Authorization": "Bearer valid-allowed"}

    t1 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Club Alpha", "shortName": "ALP", "village": "V1"},
    ).json()
    t2 = client.post(
        "/api/teams",
        headers=headers,
        json={"name": "Club Bravo", "shortName": "BRV", "village": "V2"},
    ).json()

    # Season 5 default updates teamGroups cleanly (normalizes "Group A" -> "A")
    upd_s5 = client.put(
        "/api/seasons/season-5",
        headers=headers,
        json={
            "name": "Season 5",
            "year": 2026,
            "status": "active",
            "teamIds": [t1["id"], t2["id"]],
            "teamGroups": {t1["id"]: "Group A", t2["id"]: "B"},
        },
    )
    assert upd_s5.status_code == 200
    assert upd_s5.json()["teamGroups"] == {t1["id"]: "A", t2["id"]: "B"}

    # Season 6 assigns different groups independently
    s6 = client.post(
        "/api/seasons",
        headers=headers,
        json={
            "name": "Season 6",
            "year": 2027,
            "status": "upcoming",
            "teamIds": [t1["id"], t2["id"]],
            "teamGroups": {t1["id"]: "D", t2["id"]: "C"},
        },
    )
    assert s6.status_code == 200
    assert s6.json()["teamGroups"] == {t1["id"]: "D", t2["id"]: "C"}

    # Invalid group inside teamGroups rejected with 400
    bad_s6 = client.put(
        f"/api/seasons/{s6.json()['id']}",
        headers=headers,
        json={
            "name": "Season 6",
            "year": 2027,
            "status": "upcoming",
            "teamIds": [t1["id"]],
            "teamGroups": {t1["id"]: "Group X"},
        },
    )
    assert bad_s6.status_code == 400

    # Season 5 remains intact
    all_seasons = {s["id"]: s for s in client.get("/api/seasons").json()}
    assert all_seasons["season-5"]["teamGroups"] == {t1["id"]: "A", t2["id"]: "B"}
    assert all_seasons[s6.json()["id"]]["teamGroups"] == {t1["id"]: "D", t2["id"]: "C"}








