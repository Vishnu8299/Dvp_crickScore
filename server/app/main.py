from __future__ import annotations

import asyncio
import copy
import hashlib
import json
import logging
import re
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field
from pymongo import ReturnDocument

from .auth import require_allowed_scorer
from .config import get_cors_origins, get_safe_config_summary
from .db import close_client, ensure_indexes, get_database
from .match_summary import sync_match_summaries, sync_single_match_summary
from .player_history import sync_player_history
from .pubsub import broker, sanitize_match_full, to_match_summary
from .sample_seed import get_seed_data, parse_starts_at
from .scoring import (
    apply_ball,
    compute_result_text,
    create_fresh_innings,
    ensure_bowler_on_innings,
)


def _make_short_name(name: str) -> str:
    words = [w for w in re.sub(r"[^a-zA-Z0-9\s]", "", name.strip()).split() if w]
    if len(words) >= 2:
        return "".join(w[0].upper() for w in words[:3])
    return (words[0] if words else "TM")[:3].upper()


def _sanitize_team(doc: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in doc.items() if k != "_id"}


def _etag_response(
    payload: Any,
    if_none_match: str | None,
) -> Response:
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True)
    etag = f'"{hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]}"'
    headers = {
        "ETag": etag,
        "Cache-Control": "public, max-age=2, must-revalidate",
    }
    if if_none_match == etag:
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
    return JSONResponse(content=payload, headers=headers)


# ============================================================================
# Pydantic Models
# ============================================================================

class TeamCreate(BaseModel):
    name: str = Field(min_length=1)
    village: str = Field(min_length=1)
    shortName: str | None = None
    color: str | None = None


class TeamUpdate(BaseModel):
    name: str = Field(min_length=1)
    village: str = Field(min_length=1)
    shortName: str | None = None
    color: str | None = None


class PlayerCreate(BaseModel):
    name: str = Field(min_length=1)
    role: Literal["BAT", "BOWL", "AR", "WK"] = "BAT"
    isCaptain: bool = False
    isViceCaptain: bool = False
    isWicketkeeper: bool = False


class PlayerUpdate(BaseModel):
    name: str = Field(min_length=1)
    role: Literal["BAT", "BOWL", "AR", "WK"]
    isCaptain: bool = False
    isViceCaptain: bool = False
    isWicketkeeper: bool = False


class MatchCreate(BaseModel):
    teamAId: str = Field(min_length=1)
    teamBId: str = Field(min_length=1)
    startTime: str = Field(min_length=1)
    seasonId: str | None = None
    venue: str | None = None
    stage: str | None = None
    group: str | None = None


class MatchUpdate(BaseModel):
    teamAId: str = Field(min_length=1)
    teamBId: str = Field(min_length=1)
    startTime: str = Field(min_length=1)
    seasonId: str | None = None
    venue: str | None = None
    stage: str | None = None
    group: str | None = None


class SeasonCreate(BaseModel):
    name: str = Field(min_length=1)
    year: int = Field(ge=2000, le=2100)
    status: Literal["active", "upcoming", "completed"] = "upcoming"
    description: str | None = None
    teamIds: list[str] = Field(default_factory=list)
    teamGroups: dict[str, str] = Field(default_factory=dict)


class SeasonUpdate(BaseModel):
    name: str = Field(min_length=1)
    year: int = Field(ge=2000, le=2100)
    status: Literal["active", "upcoming", "completed"] = "upcoming"
    description: str | None = None
    teamIds: list[str] = Field(default_factory=list)
    teamGroups: dict[str, str] = Field(default_factory=dict)


class SponsorCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    label: str = Field(default="Tournament Partner", max_length=80)
    tagline: str | None = Field(default=None, max_length=200)
    imageUrl: str | None = None
    linkUrl: str | None = None
    handle: str | None = Field(default=None, max_length=80)
    order: int | None = None


class SponsorUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    label: str = Field(default="Tournament Partner", max_length=80)
    tagline: str | None = Field(default=None, max_length=200)
    imageUrl: str | None = None
    linkUrl: str | None = None
    handle: str | None = Field(default=None, max_length=80)
    order: int | None = None


class StartMatchPayload(BaseModel):
    tossWinner: str
    tossDecision: Literal["bat", "bowl"]
    battingFirst: str
    openers: tuple[str, str]
    openingBowler: str
    version: int | None = None


class StartSecondInningsPayload(BaseModel):
    openers: tuple[str, str]
    openingBowler: str
    version: int | None = None


class BallPayload(BaseModel):
    deliveryType: Literal["normal", "wide", "noball", "bye", "legbye"] | None = None
    runsOffBat: int | None = Field(default=None, ge=0, le=12)
    batterRuns: int | None = Field(default=None, ge=0, le=12)
    completedRuns: int | None = Field(default=None, ge=0, le=12)
    overthrowRuns: int | None = Field(default=None, ge=0, le=12)
    crossedAtThrow: bool | None = None
    crossedAtWicket: bool | None = None
    extraType: str | None = None
    extraRuns: int | None = Field(default=None, ge=1, le=12)
    additionalRuns: int | None = Field(default=None, ge=0, le=12)
    isWicket: bool = False
    wicketType: str | None = None
    dismissedBatterId: str | None = None
    fielderId: str | None = None
    fielderName: str | None = None
    nextBatterId: str | None = None
    commentary: str | None = None
    version: int | None = None


class VersionOnlyPayload(BaseModel):
    version: int | None = None


class ChangeBowlerPayload(BaseModel):
    bowlerId: str
    version: int | None = None


# ============================================================================
# App & Lifecycle
# ============================================================================

logger = logging.getLogger("dvppl.server")
if not logger.handlers:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )


DEFAULT_SEASON_ID = "season-5"


def _sort_seasons(seasons: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(
        seasons,
        key=lambda s: (
            int(s.get("year", 0)),
            str(s.get("createdAt", "")),
            str(s.get("name", "")),
        ),
    )


async def _ensure_default_season(db: Any) -> list[dict[str, Any]]:
    existing = await db["seasons"].find({}).to_list(length=200)
    if existing:
        return _sort_seasons([_sanitize_team(s) for s in existing])

    team_docs = await db["teams"].find({}).to_list(length=500)
    default_season = {
        "id": DEFAULT_SEASON_ID,
        "name": "Season 5",
        "year": 2026,
        "status": "active",
        "description": "Official T10 Village Cricket League — 2026",
        "teamIds": [str(t["id"]) for t in team_docs if t.get("id")],
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    try:
        await db["seasons"].update_one(
            {"id": DEFAULT_SEASON_ID},
            {"$setOnInsert": default_season},
            upsert=True,
        )
    except Exception:
        if await db["seasons"].count_documents({"id": DEFAULT_SEASON_ID}) == 0:
            await db["seasons"].update_one(
                {"id": DEFAULT_SEASON_ID},
                {"$set": default_season},
                upsert=True,
            )
    refreshed = await db["seasons"].find({}).to_list(length=200)
    return _sort_seasons([_sanitize_team(s) for s in refreshed])


async def _get_active_or_default_season_id(db: Any) -> str:
    seasons = await _ensure_default_season(db)
    active = next((s for s in seasons if s.get("status") == "active"), None)
    if active:
        return str(active["id"])
    return str(seasons[0]["id"]) if seasons else DEFAULT_SEASON_ID


DEFAULT_SPONSORS: list[dict[str, Any]] = [
    {
        "id": "sponsor-sathish-mobiles",
        "name": "Sathish Mobiles",
        "label": "Powered By",
        "tagline": "Your Ultimate Mobile Destination! Smartphones • Deals • Accessories",
        "imageUrl": "/sponsors/sathish-mobiles.jpg",
        "handle": "@sathishmobilesvgr",
        "order": 1,
    },
    {
        "id": "sponsor-vidya-sagar",
        "name": "Vidya Sagar",
        "label": "Match Sponsor",
        "tagline": "Official DVPPL Tournament Partner",
        "order": 2,
    },
    {
        "id": "sponsor-satish",
        "name": "Satish",
        "label": "Tournament Sponsor",
        "tagline": "Supporting Village Cricket",
        "order": 3,
    },
]


def _sort_sponsors(sponsors: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(
        sponsors,
        key=lambda sp: (int(sp.get("order", 999)), str(sp.get("createdAt", "")), str(sp.get("name", ""))),
    )


def _parse_starts_at_or_400(start_time: str) -> datetime:
    cleaned = (start_time or "").strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="startTime is required.")
    try:
        return parse_starts_at(cleaned)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid startTime format.") from exc


def _normalize_match_group(raw: str | None) -> str | None:
    cleaned = (raw or "").strip()
    if not cleaned or cleaned.lower() == "none":
        return None
    upper = cleaned.upper()
    if upper.startswith("GROUP "):
        upper = upper[6:].strip()
    if upper in ("A", "B", "C", "D"):
        return upper
    raise HTTPException(status_code=400, detail="Group must be A, B, C, or D.")


def _normalize_team_groups(
    raw: dict[str, str] | None,
    allowed_team_ids: set[str] | None = None,
) -> dict[str, str]:
    normalized: dict[str, str] = {}
    for team_id, grp in (raw or {}).items():
        clean_tid = str(team_id or "").strip()
        if not clean_tid:
            continue
        if allowed_team_ids is not None and clean_tid not in allowed_team_ids:
            continue
        grp_val = _normalize_match_group(grp)
        if grp_val:
            normalized[clean_tid] = grp_val
    return normalized


def _match_sort_key(match_doc: dict[str, Any]) -> tuple[datetime, int, str]:
    raw_time = match_doc.get("startTime")
    parsed_dt: datetime | None = None
    if isinstance(raw_time, str) and raw_time.strip():
        try:
            parsed_dt = parse_starts_at(raw_time.strip())
        except ValueError:
            parsed_dt = None
    if parsed_dt is None:
        starts_at = match_doc.get("startsAt")
        if isinstance(starts_at, datetime):
            parsed_dt = (
                starts_at.replace(tzinfo=timezone.utc)
                if starts_at.tzinfo is None
                else starts_at.astimezone(timezone.utc)
            )
    if parsed_dt is None:
        parsed_dt = datetime.max.replace(tzinfo=timezone.utc)
    try:
        current_num = int(match_doc.get("matchNumber", 999999))
    except (TypeError, ValueError):
        current_num = 999999
    return (parsed_dt, current_num, str(match_doc.get("id", "")))


async def _renumber_season_matches(
    db: Any,
    season_ids: list[str] | None = None,
    *,
    broadcast: bool = True,
) -> list[dict[str, Any]]:
    """Renumber matches 1..N within each season in ascending chronological order."""
    all_matches = await db["matches"].find({}).to_list(length=1000)
    by_season: dict[str, list[dict[str, Any]]] = {}
    for m in all_matches:
        sid = (m.get("seasonId") or DEFAULT_SEASON_ID)
        if season_ids is not None and sid not in season_ids:
            continue
        by_season.setdefault(sid, []).append(m)

    updated_docs: list[dict[str, Any]] = []
    for matches_in_season in by_season.values():
        ordered = sorted(matches_in_season, key=_match_sort_key)
        for new_num, m in enumerate(ordered, start=1):
            try:
                old_num = int(m.get("matchNumber", 0))
            except (TypeError, ValueError):
                old_num = 0
            if old_num == new_num:
                continue
            updated = await db["matches"].find_one_and_update(
                {"id": m["id"]},
                {"$set": {"matchNumber": new_num}, "$inc": {"version": 1}},
                return_document=ReturnDocument.AFTER,
            )
            if updated:
                updated_docs.append(updated)
                if broadcast:
                    broker.publish_match(updated)
    return updated_docs


async def _ensure_default_sponsors(db: Any) -> list[dict[str, Any]]:
    existing = await db["sponsors"].find({}).to_list(length=100)
    if existing:
        return _sort_sponsors([_sanitize_team(sp) for sp in existing])

    now_iso = datetime.now(timezone.utc).isoformat()
    for base in DEFAULT_SPONSORS:
        doc = {**base, "createdAt": now_iso}
        try:
            await db["sponsors"].update_one(
                {"id": doc["id"]},
                {"$setOnInsert": doc},
                upsert=True,
            )
        except Exception:
            if await db["sponsors"].count_documents({"id": doc["id"]}) == 0:
                await db["sponsors"].update_one(
                    {"id": doc["id"]},
                    {"$set": doc},
                    upsert=True,
                )
    refreshed = await db["sponsors"].find({}).to_list(length=100)
    return _sort_sponsors([_sanitize_team(sp) for sp in refreshed])


def _validate_sponsor_image_url(raw: str | None) -> str | None:
    cleaned = (raw or "").strip()
    if not cleaned:
        return None
    if cleaned.startswith(("/sponsors/", "/assets/", "https://", "http://")):
        return cleaned
    if re.match(
        r"^data:image/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$",
        cleaned,
    ):
        if len(cleaned) > 1_600_000:
            raise HTTPException(
                status_code=400,
                detail="Ad image is too large (max ~1.2 MB). Please use a smaller or compressed image.",
            )
        return cleaned
    raise HTTPException(
        status_code=400,
        detail="Sponsor imageUrl must be a valid https/http URL, /sponsors/ path, or base64 image.",
    )


def _validate_sponsor_link_url(raw: str | None) -> str | None:
    cleaned = (raw or "").strip()
    if not cleaned:
        return None
    if cleaned.startswith(("https://", "http://")):
        return cleaned
    raise HTTPException(
        status_code=400,
        detail="Sponsor linkUrl must start with http:// or https://.",
    )


async def _run_startup_tasks() -> None:
    try:
        await ensure_indexes()
    except Exception as exc:
        logger.warning("Startup index build skipped or failed: %s", exc)
    try:
        db = get_database()
        await _ensure_default_season(db)
        await _ensure_default_sponsors(db)
        await _renumber_season_matches(db, broadcast=False)
        await sync_player_history(db)
        await sync_match_summaries(db)
    except Exception as exc:
        logger.warning("Startup sync skipped or failed: %s", type(exc).__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    broker.reopen()
    logger.info("Starting DVPPL API | config=%s", json.dumps(get_safe_config_summary()))
    # Run DB index creation and collection sync in the background so Uvicorn
    # binds $PORT immediately and never hits platform port-scan timeouts.
    startup_task = asyncio.create_task(_run_startup_tasks())
    try:
        yield
    finally:
        if not startup_task.done():
            startup_task.cancel()
            try:
                await startup_task
            except asyncio.CancelledError:
                pass
        closed_streams = broker.close_all()
        logger.info("Shutting down DVPPL API | closed_sse_streams=%d", closed_streams)
        await close_client()


app = FastAPI(title="DVPPL Cricket API", lifespan=lifespan)

app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root() -> dict[str, str]:
    return {"service": "dvppl-api", "status": "ok", "health": "/health"}


@app.get("/health")
async def health() -> Response:
    db = get_database()
    ping_fn = getattr(db, "command", None)
    if callable(ping_fn):
        try:
            await asyncio.wait_for(ping_fn("ping"), timeout=3.0)
        except Exception:
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={"status": "error", "database": "unreachable"},
            )
    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={"status": "ok", "database": "ok"},
    )


# ============================================================================
# Public Read Endpoints
# ============================================================================

@app.get("/api/seasons")
async def list_seasons(if_none_match: str | None = Header(default=None)) -> Response:
    db = get_database()
    seasons = await _ensure_default_season(db)
    return _etag_response(seasons, if_none_match)


@app.get("/api/sponsors")
async def list_sponsors(if_none_match: str | None = Header(default=None)) -> Response:
    db = get_database()
    sponsors = await _ensure_default_sponsors(db)
    return _etag_response(sponsors, if_none_match)


@app.get("/api/teams")
async def list_teams(if_none_match: str | None = Header(default=None)) -> Response:
    db = get_database()
    docs = await db["teams"].find({}).to_list(length=500)
    teams = sorted(
        [_sanitize_team(d) for d in docs],
        key=lambda t: t["name"],
    )
    return _etag_response(teams, if_none_match)


@app.get("/api/matches")
async def list_matches(if_none_match: str | None = Header(default=None)) -> Response:
    db = get_database()
    docs = await db["matches"].find({}).to_list(length=500)
    matches = sorted(
        [sanitize_match_full(d) for d in docs],
        key=_match_sort_key,
    )
    return _etag_response(matches, if_none_match)


@app.get("/api/matches/summaries")
async def list_match_summaries(
    if_none_match: str | None = Header(default=None),
) -> Response:
    db = get_database()
    docs = await db["match_summaries"].find({}).to_list(length=1000)
    if not docs and (await db["matches"].count_documents({"status": "completed"})) > 0:
        docs = await sync_match_summaries(db)
    cleaned = sorted(
        [_sanitize_team(d) for d in docs],
        key=_match_sort_key,
    )
    return _etag_response(cleaned, if_none_match)


@app.get("/api/matches/{match_id}/summary")
async def get_match_summary(
    match_id: str,
    if_none_match: str | None = Header(default=None),
) -> Response:
    db = get_database()
    doc = await db["match_summaries"].find_one({"matchId": match_id})
    if not doc and (await db["matches"].count_documents({"id": match_id, "status": "completed"})) > 0:
        await sync_match_summaries(db)
        doc = await db["match_summaries"].find_one({"matchId": match_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Match summary not found.")
    return _etag_response(_sanitize_team(doc), if_none_match)


@app.get("/api/matches/{match_id}/views")
async def get_match_views_endpoint(match_id: str) -> dict[str, Any]:
    db = get_database()
    doc = await db["match_views"].find_one({"matchId": match_id})
    total_views = int(doc.get("totalViews", 0)) if doc else 0
    return {
        "matchId": match_id,
        "totalViews": total_views,
        "liveViewers": broker.active_viewer_count(match_id),
    }


@app.post("/api/matches/{match_id}/view")
async def record_match_view_endpoint(match_id: str) -> dict[str, Any]:
    db = get_database()
    doc = await db["match_views"].find_one_and_update(
        {"matchId": match_id},
        {"$inc": {"totalViews": 1}},
        return_document=ReturnDocument.AFTER,
    )
    if doc is None:
        try:
            await db["match_views"].insert_one({"matchId": match_id, "totalViews": 1})
            total_views = 1
        except Exception:
            doc = await db["match_views"].find_one_and_update(
                {"matchId": match_id},
                {"$inc": {"totalViews": 1}},
                return_document=ReturnDocument.AFTER,
            )
            total_views = int(doc.get("totalViews", 1)) if doc else 1
    else:
        total_views = int(doc.get("totalViews", 1))

    broker.publish_viewers(match_id, total_views)
    return {
        "matchId": match_id,
        "totalViews": total_views,
        "liveViewers": max(1, broker.active_viewer_count(match_id)),
    }


@app.get("/api/matches/{match_id}")
async def get_match(
    match_id: str,
    if_none_match: str | None = Header(default=None),
) -> Response:
    db = get_database()
    doc = await db["matches"].find_one({"id": match_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Match not found.")
    return _etag_response(sanitize_match_full(doc), if_none_match)


@app.get("/api/players/history")
async def list_player_history(
    if_none_match: str | None = Header(default=None),
) -> Response:
    db = get_database()
    docs = await db["player_history"].find({}).to_list(length=5000)
    if not docs and (await db["teams"].count_documents({})) > 0:
        docs = await sync_player_history(db)
    cleaned = sorted(
        [_sanitize_team(d) for d in docs],
        key=lambda d: (-int(d.get("runs", 0)), -int(d.get("wickets", 0)), str(d.get("name", ""))),
    )
    return _etag_response(cleaned, if_none_match)


@app.get("/api/players/{player_id}/history")
async def get_player_history(
    player_id: str,
    if_none_match: str | None = Header(default=None),
) -> Response:
    db = get_database()
    doc = await db["player_history"].find_one({"playerId": player_id})
    if not doc and (await db["player_history"].count_documents({})) == 0:
        await sync_player_history(db)
        doc = await db["player_history"].find_one({"playerId": player_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Player history not found.")
    return _etag_response(_sanitize_team(doc), if_none_match)


# ============================================================================
# SSE Real-Time Endpoints
# ============================================================================

@app.get("/api/stream/matches")
async def stream_matches() -> StreamingResponse:
    db = get_database()
    docs = await db["matches"].find({}).to_list(length=500)
    initial_list = sorted(
        [to_match_summary(d) for d in docs],
        key=_match_sort_key,
    )
    live_ids = [m["id"] for m in initial_list if m.get("status") == "live"]
    views_by_match: dict[str, int] = {}
    if live_ids:
        view_docs = (
            await db["match_views"]
            .find({"matchId": {"$in": live_ids}})
            .to_list(length=len(live_ids))
        )
        views_by_match = {
            str(v.get("matchId", "")): int(v.get("totalViews", 0))
            for v in view_docs
        }

    async def event_generator():
        q = broker.subscribe_list()
        try:
            yield broker.format_sse("init", initial_list)
            for lid in live_ids:
                t_views = views_by_match.get(lid, 0)
                yield broker.format_sse(
                    "viewers",
                    {
                        "matchId": lid,
                        "totalViews": t_views,
                        "liveViewers": max(1, broker.active_viewer_count(lid)),
                    },
                )
            while not broker.is_closed:
                try:
                    msg = await asyncio.wait_for(q.get(), timeout=15.0)
                    if msg is None:
                        break
                    yield msg
                except asyncio.TimeoutError:
                    yield ": heartbeat\n\n"
        except asyncio.CancelledError:
            return
        finally:
            broker.unsubscribe_list(q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/stream/matches/{match_id}")
async def stream_match(match_id: str) -> StreamingResponse:
    db = get_database()
    doc = await db["matches"].find_one({"id": match_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Match not found.")

    initial_match = sanitize_match_full(doc)

    async def event_generator():
        q = broker.subscribe_match(match_id)
        try:
            yield broker.format_sse("match", initial_match)
            while not broker.is_closed:
                try:
                    msg = await asyncio.wait_for(q.get(), timeout=15.0)
                    if msg is None:
                        break
                    yield msg
                except asyncio.TimeoutError:
                    yield ": heartbeat\n\n"
        except asyncio.CancelledError:
            return
        finally:
            broker.unsubscribe_match(match_id, q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ============================================================================
# Admin Endpoints (Protected)
# ============================================================================

@app.post("/api/admin/seed", dependencies=[Depends(require_allowed_scorer)])
async def seed_database() -> dict[str, Any]:
    db = get_database()
    existing_count = await db["teams"].count_documents({})
    if existing_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Teams collection is not empty.",
        )

    teams, matches = get_seed_data()
    if teams:
        await db["teams"].insert_many(teams)
    if matches:
        await db["matches"].insert_many(matches)
        for m in matches:
            broker.publish_match(m)

    seed_team_ids = [str(t["id"]) for t in teams]
    seasons = await _ensure_default_season(db)
    s5 = next((s for s in seasons if s.get("id") == DEFAULT_SEASON_ID), None)
    if s5 is not None:
        merged_ids = list(dict.fromkeys([*(s5.get("teamIds") or []), *seed_team_ids]))
        await db["seasons"].update_one(
            {"id": DEFAULT_SEASON_ID},
            {"$set": {"teamIds": merged_ids}},
        )
        updated_seasons = await _ensure_default_season(db)
        broker.publish_seasons(updated_seasons)

    await sync_player_history(db)
    await sync_match_summaries(db)
    return {"seededTeams": len(teams), "seededMatches": len(matches)}


def _slugify_season_id(name: str, year: int) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")
    base = slug or f"season-{year}"
    return base[:40]


@app.post("/api/seasons", dependencies=[Depends(require_allowed_scorer)])
async def create_season(payload: SeasonCreate) -> dict[str, Any]:
    db = get_database()
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Season name is required.")

    existing = await _ensure_default_season(db)
    if any(s["name"].strip().lower() == name.lower() for s in existing):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Season '{name}' already exists.",
        )

    candidate_id = _slugify_season_id(name, payload.year)
    if any(s["id"] == candidate_id for s in existing):
        candidate_id = f"{candidate_id}-{int(time.time()) % 10000}"

    if payload.status == "active":
        for s in existing:
            if s.get("status") == "active":
                await db["seasons"].update_one(
                    {"id": s["id"]},
                    {"$set": {"status": "completed"}},
                )

    clean_team_ids = list(dict.fromkeys([tid for tid in payload.teamIds if tid]))
    clean_team_groups = _normalize_team_groups(
        payload.teamGroups,
        set(clean_team_ids) if clean_team_ids else None,
    )
    for tid in clean_team_groups:
        if tid not in clean_team_ids:
            clean_team_ids.append(tid)

    season_doc = {
        "id": candidate_id,
        "name": name,
        "year": int(payload.year),
        "status": payload.status,
        "description": (payload.description or "").strip(),
        "teamIds": clean_team_ids,
        "teamGroups": clean_team_groups,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    await db["seasons"].insert_one(copy.deepcopy(season_doc))
    updated_seasons = await _ensure_default_season(db)
    broker.publish_seasons(updated_seasons)
    return season_doc


@app.put("/api/seasons/{season_id}", dependencies=[Depends(require_allowed_scorer)])
async def update_season(season_id: str, payload: SeasonUpdate) -> dict[str, Any]:
    db = get_database()
    existing = await db["seasons"].find_one({"id": season_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Season not found.")

    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Season name is required.")

    all_seasons = await db["seasons"].find({}).to_list(length=200)
    if any(
        s["id"] != season_id and s["name"].strip().lower() == name.lower()
        for s in all_seasons
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Season '{name}' already exists.",
        )

    if payload.status == "active":
        for s in all_seasons:
            if s["id"] != season_id and s.get("status") == "active":
                await db["seasons"].update_one(
                    {"id": s["id"]},
                    {"$set": {"status": "completed"}},
                )

    clean_team_ids = list(dict.fromkeys([tid for tid in payload.teamIds if tid]))
    clean_team_groups = _normalize_team_groups(
        payload.teamGroups,
        set(clean_team_ids) if clean_team_ids else None,
    )
    for tid in clean_team_groups:
        if tid not in clean_team_ids:
            clean_team_ids.append(tid)

    patch = {
        "name": name,
        "year": int(payload.year),
        "status": payload.status,
        "description": (payload.description or "").strip(),
        "teamIds": clean_team_ids,
        "teamGroups": clean_team_groups,
    }
    updated = await db["seasons"].find_one_and_update(
        {"id": season_id},
        {"$set": patch},
        return_document=ReturnDocument.AFTER,
    )
    updated_seasons = await _ensure_default_season(db)
    broker.publish_seasons(updated_seasons)
    return _sanitize_team(updated)


@app.delete("/api/seasons/{season_id}", dependencies=[Depends(require_allowed_scorer)])
async def delete_season(season_id: str) -> dict[str, bool]:
    db = get_database()
    existing = await db["seasons"].find_one({"id": season_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Season not found.")

    linked_match = await db["matches"].find_one({"seasonId": season_id})
    if linked_match or (
        season_id == DEFAULT_SEASON_ID
        and any(
            not m.get("seasonId")
            for m in await db["matches"].find({}).to_list(length=500)
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete a season that has matches. Delete its fixtures first.",
        )

    all_seasons = await db["seasons"].find({}).to_list(length=200)
    if len(all_seasons) <= 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one season must remain in the tournament.",
        )

    await db["seasons"].delete_one({"id": season_id})
    remaining = await _ensure_default_season(db)
    if not any(s.get("status") == "active" for s in remaining) and remaining:
        await db["seasons"].update_one(
            {"id": remaining[-1]["id"]},
            {"$set": {"status": "active"}},
        )
        remaining = await _ensure_default_season(db)
    broker.publish_seasons(remaining)
    return {"deleted": True}


@app.post("/api/sponsors", dependencies=[Depends(require_allowed_scorer)])
async def create_sponsor(payload: SponsorCreate) -> dict[str, Any]:
    db = get_database()
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Partner name is required.")

    existing = await _ensure_default_sponsors(db)
    max_order = max((int(s.get("order", 0)) for s in existing), default=0)
    sponsor_id = f"sponsor-{int(time.time() * 1000)}-{uuid.uuid4().hex[:4]}"
    doc: dict[str, Any] = {
        "id": sponsor_id,
        "name": name,
        "label": (payload.label or "Tournament Partner").strip(),
        "order": int(payload.order) if payload.order is not None else max_order + 1,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    if payload.tagline and payload.tagline.strip():
        doc["tagline"] = payload.tagline.strip()
    if payload.handle and payload.handle.strip():
        doc["handle"] = payload.handle.strip()
    image_url = _validate_sponsor_image_url(payload.imageUrl)
    if image_url:
        doc["imageUrl"] = image_url
    link_url = _validate_sponsor_link_url(payload.linkUrl)
    if link_url:
        doc["linkUrl"] = link_url

    await db["sponsors"].insert_one(copy.deepcopy(doc))
    updated = await _ensure_default_sponsors(db)
    broker.publish_sponsors(updated)
    return doc


@app.put("/api/sponsors/{sponsor_id}", dependencies=[Depends(require_allowed_scorer)])
async def update_sponsor(sponsor_id: str, payload: SponsorUpdate) -> dict[str, Any]:
    db = get_database()
    existing = await db["sponsors"].find_one({"id": sponsor_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Sponsor not found.")

    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Partner name is required.")

    patch: dict[str, Any] = {
        "name": name,
        "label": (payload.label or "Tournament Partner").strip(),
        "order": int(payload.order)
        if payload.order is not None
        else int(existing.get("order", 1)),
    }
    unset_fields: dict[str, str] = {}

    if payload.tagline and payload.tagline.strip():
        patch["tagline"] = payload.tagline.strip()
    else:
        unset_fields["tagline"] = ""

    if payload.handle and payload.handle.strip():
        patch["handle"] = payload.handle.strip()
    else:
        unset_fields["handle"] = ""

    image_url = _validate_sponsor_image_url(payload.imageUrl)
    if image_url:
        patch["imageUrl"] = image_url
    else:
        unset_fields["imageUrl"] = ""

    link_url = _validate_sponsor_link_url(payload.linkUrl)
    if link_url:
        patch["linkUrl"] = link_url
    else:
        unset_fields["linkUrl"] = ""

    update_op: dict[str, Any] = {"$set": patch}
    if unset_fields:
        update_op["$unset"] = unset_fields

    updated_doc = await db["sponsors"].find_one_and_update(
        {"id": sponsor_id},
        update_op,
        return_document=ReturnDocument.AFTER,
    )
    updated_list = await _ensure_default_sponsors(db)
    broker.publish_sponsors(updated_list)
    return _sanitize_team(updated_doc)


@app.delete("/api/sponsors/{sponsor_id}", dependencies=[Depends(require_allowed_scorer)])
async def delete_sponsor(sponsor_id: str) -> dict[str, bool]:
    db = get_database()
    res = await db["sponsors"].delete_one({"id": sponsor_id})
    if getattr(res, "deleted_count", 1) == 0:
        raise HTTPException(status_code=404, detail="Sponsor not found.")
    remaining = await db["sponsors"].find({}).to_list(length=100)
    sorted_remaining = _sort_sponsors([_sanitize_team(sp) for sp in remaining])
    broker.publish_sponsors(sorted_remaining)
    return {"deleted": True}


def _normalize_team_color(color: str | None, fallback: str = "#0B3D2E") -> str:
    raw = (color or "").strip()
    if not raw:
        return fallback
    import re
    if not re.fullmatch(r"#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})", raw):
        raise HTTPException(
            status_code=400,
            detail="Team color must be a valid hex code like #0B3D2E.",
        )
    if len(raw) == 4:
        return f"#{raw[1]*2}{raw[2]*2}{raw[3]*2}".upper()
    return raw.upper()


@app.post("/api/teams", dependencies=[Depends(require_allowed_scorer)])
async def create_team(payload: TeamCreate) -> dict[str, Any]:
    db = get_database()
    name = payload.name.strip()
    village = payload.village.strip()
    if not name or not village:
        raise HTTPException(status_code=400, detail="Team name and village are required.")

    short_name = (payload.shortName or _make_short_name(name)).strip().upper()[:4]
    color = _normalize_team_color(payload.color)
    team_id = f"team-{int(time.time() * 1000)}-{uuid.uuid4().hex[:4]}"
    team_doc = {
        "id": team_id,
        "name": name,
        "shortName": short_name,
        "color": color,
        "village": village,
        "players": [],
    }
    await db["teams"].insert_one(copy.deepcopy(team_doc))
    # Auto-register newly created teams into the currently active season
    seasons = await _ensure_default_season(db)
    active_season = next((s for s in seasons if s.get("status") == "active"), None)
    if active_season is not None:
        next_ids = list(dict.fromkeys([*(active_season.get("teamIds") or []), team_id]))
        await db["seasons"].update_one(
            {"id": active_season["id"]},
            {"$set": {"teamIds": next_ids}},
        )
        broker.publish_seasons(await _ensure_default_season(db))
    await sync_player_history(db)
    return team_doc


@app.put("/api/teams/{team_id}", dependencies=[Depends(require_allowed_scorer)])
async def update_team(team_id: str, payload: TeamUpdate) -> dict[str, Any]:
    db = get_database()
    existing = await db["teams"].find_one({"id": team_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Team not found.")

    name = payload.name.strip()
    village = payload.village.strip()
    short_name = (
        payload.shortName or existing.get("shortName") or _make_short_name(name)
    ).strip().upper()[:4]
    color = _normalize_team_color(
        payload.color,
        fallback=str(existing.get("color") or "#0B3D2E"),
    )

    updated = await db["teams"].find_one_and_update(
        {"id": team_id},
        {"$set": {"name": name, "village": village, "shortName": short_name, "color": color}},
        return_document=ReturnDocument.AFTER,
    )

    related = await db["matches"].find(
        {"$or": [{"teamAId": team_id}, {"teamBId": team_id}]}
    ).to_list(length=500)

    for m in related:
        patch: dict[str, Any] = {}
        if m["teamAId"] == team_id:
            patch["teamAName"] = name
            patch["teamAShort"] = short_name
        if m["teamBId"] == team_id:
            patch["teamBName"] = name
            patch["teamBShort"] = short_name
        if patch:
            updated_match = await db["matches"].find_one_and_update(
                {"id": m["id"]},
                {"$set": patch, "$inc": {"version": 1}},
                return_document=ReturnDocument.AFTER,
            )
            if updated_match:
                broker.publish_match(updated_match)

    await sync_player_history(db)
    return _sanitize_team(updated)


@app.delete("/api/teams/{team_id}", dependencies=[Depends(require_allowed_scorer)])
async def delete_team(team_id: str) -> dict[str, bool]:
    db = get_database()
    existing = await db["teams"].find_one({"id": team_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Team not found.")

    linked_match = await db["matches"].find_one(
        {"$or": [{"teamAId": team_id}, {"teamBId": team_id}]}
    )
    if linked_match:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete team while it has matches. Delete its fixtures first.",
        )

    await db["teams"].delete_one({"id": team_id})
    seasons = await db["seasons"].find({}).to_list(length=200)
    seasons_changed = False
    for s in seasons:
        t_ids = list(s.get("teamIds") or [])
        if team_id in t_ids:
            seasons_changed = True
            await db["seasons"].update_one(
                {"id": s["id"]},
                {"$set": {"teamIds": [tid for tid in t_ids if tid != team_id]}},
            )
    if seasons_changed:
        broker.publish_seasons(await _ensure_default_season(db))
    await sync_player_history(db)
    return {"deleted": True}


def _append_player_to_innings_dict(
    inn: dict[str, Any],
    team_id: str,
    player_entry: dict[str, str],
) -> tuple[dict[str, Any], bool]:
    changed = False
    updated = copy.deepcopy(inn)
    if updated.get("battingTeamId") == team_id:
        bat_order = list(updated.get("battingOrder", []))
        if not any(p["playerId"] == player_entry["playerId"] for p in bat_order):
            bat_order.append(player_entry)
            updated["battingOrder"] = bat_order
            changed = True
    if updated.get("bowlingTeamId") == team_id:
        bowl_order = list(updated.get("bowlingOrder", []))
        if not any(p["playerId"] == player_entry["playerId"] for p in bowl_order):
            bowl_order.append(player_entry)
            updated["bowlingOrder"] = bowl_order
            changed = True
    return updated, changed


@app.post(
    "/api/teams/{team_id}/players",
    dependencies=[Depends(require_allowed_scorer)],
)
async def add_player(team_id: str, payload: PlayerCreate) -> dict[str, Any]:
    db = get_database()
    existing = await db["teams"].find_one({"id": team_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Team not found.")

    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Player name is required.")

    existing_players = existing.get("players", [])
    if any(p["name"].strip().lower() == clean_name.lower() for p in existing_players):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f'Player "{clean_name}" is already in this team.',
        )

    player: dict[str, Any] = {
        "id": f"{team_id}-p-{int(time.time() * 1000)}-{uuid.uuid4().hex[:3]}",
        "name": clean_name,
        "role": payload.role,
    }
    if payload.isCaptain:
        player["isCaptain"] = True
    if payload.isViceCaptain:
        player["isViceCaptain"] = True
    if payload.isWicketkeeper or payload.role == "WK":
        player["isWicketkeeper"] = True

    updated_players = []
    for p in existing_players:
        copied = copy.deepcopy(p)
        if payload.isCaptain and copied.get("isCaptain"):
            copied["isCaptain"] = False
        if payload.isViceCaptain and copied.get("isViceCaptain"):
            copied["isViceCaptain"] = False
        updated_players.append(copied)
    updated_players.append(player)

    await db["teams"].update_one(
        {"id": team_id},
        {"$set": {"players": updated_players}},
    )

    # Sync newly registered player into any active live match for this team
    player_entry = {"playerId": player["id"], "name": player["name"]}
    live_matches = await db["matches"].find({"status": "live"}).to_list(length=100)
    for m in live_matches:
        if m.get("teamAId") != team_id and m.get("teamBId") != team_id:
            continue
        new_innings_list = []
        any_changed = False
        for inn in m.get("innings", []):
            upd_inn, chg = _append_player_to_innings_dict(inn, team_id, player_entry)
            new_innings_list.append(upd_inn)
            any_changed = any_changed or chg

        new_snapshots = copy.deepcopy(m.get("inningsSnapshots") or {})
        for snap_key, snap_inn in list(new_snapshots.items()):
            upd_snap, chg = _append_player_to_innings_dict(
                snap_inn, team_id, player_entry
            )
            new_snapshots[snap_key] = upd_snap
            any_changed = any_changed or chg

        if any_changed:
            updated_match = await db["matches"].find_one_and_update(
                {"id": m["id"], "version": int(m.get("version", 1))},
                {
                    "$set": {
                        "innings": new_innings_list,
                        "inningsSnapshots": new_snapshots,
                    },
                    "$inc": {"version": 1},
                },
                return_document=ReturnDocument.AFTER,
            )
            if updated_match:
                broker.publish_match(updated_match)

    await sync_player_history(db)
    return player


@app.put(
    "/api/teams/{team_id}/players/{player_id}",
    dependencies=[Depends(require_allowed_scorer)],
)
async def update_player(
    team_id: str,
    player_id: str,
    payload: PlayerUpdate,
) -> dict[str, Any]:
    db = get_database()
    existing = await db["teams"].find_one({"id": team_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Team not found.")

    players = existing.get("players", [])
    updated_players = []
    found = False
    for p in players:
        if p["id"] == player_id:
            found = True
            next_p = {
                "id": p["id"],
                "name": payload.name.strip(),
                "role": payload.role,
                "isCaptain": bool(payload.isCaptain),
                "isViceCaptain": bool(payload.isViceCaptain),
                "isWicketkeeper": bool(payload.isWicketkeeper or payload.role == "WK"),
            }
            updated_players.append(next_p)
        else:
            copied = copy.deepcopy(p)
            if payload.isCaptain and copied.get("isCaptain"):
                copied["isCaptain"] = False
            if payload.isViceCaptain and copied.get("isViceCaptain"):
                copied["isViceCaptain"] = False
            updated_players.append(copied)

    if not found:
        raise HTTPException(status_code=404, detail="Player not found.")

    updated_team = await db["teams"].find_one_and_update(
        {"id": team_id},
        {"$set": {"players": updated_players}},
        return_document=ReturnDocument.AFTER,
    )
    await sync_player_history(db)
    return _sanitize_team(updated_team)


@app.delete(
    "/api/teams/{team_id}/players/{player_id}",
    dependencies=[Depends(require_allowed_scorer)],
)
async def delete_player(team_id: str, player_id: str) -> dict[str, bool]:
    db = get_database()
    existing = await db["teams"].find_one({"id": team_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Team not found.")

    updated_players = [p for p in existing.get("players", []) if p["id"] != player_id]
    await db["teams"].update_one(
        {"id": team_id},
        {"$set": {"players": updated_players}},
    )
    await sync_player_history(db)
    return {"deleted": True}


@app.post("/api/matches", dependencies=[Depends(require_allowed_scorer)])
async def create_match(payload: MatchCreate) -> dict[str, Any]:
    if payload.teamAId == payload.teamBId:
        raise HTTPException(status_code=400, detail="A team cannot play against itself.")

    db = get_database()
    team_a = await db["teams"].find_one({"id": payload.teamAId})
    team_b = await db["teams"].find_one({"id": payload.teamBId})
    if not team_a or not team_b:
        raise HTTPException(status_code=404, detail="Team not found.")

    seasons = await _ensure_default_season(db)
    season_id = (payload.seasonId or "").strip()
    if season_id:
        if not any(s["id"] == season_id for s in seasons):
            raise HTTPException(status_code=404, detail="Season not found.")
    else:
        season_id = await _get_active_or_default_season_id(db)

    existing_matches = await db["matches"].find({}).to_list(length=500)
    season_matches = [
        m for m in existing_matches
        if (m.get("seasonId") or DEFAULT_SEASON_ID) == season_id
    ]
    max_num = max((int(m.get("matchNumber", 0)) for m in season_matches), default=0)

    starts_at = _parse_starts_at_or_400(payload.startTime)
    group_val = _normalize_match_group(payload.group)

    match_id = f"match-{int(time.time() * 1000)}-{uuid.uuid4().hex[:4]}"
    match_doc: dict[str, Any] = {
        "id": match_id,
        "seasonId": season_id,
        "matchNumber": max_num + 1,
        "stage": (payload.stage or "League").strip(),
        "status": "upcoming",
        "teamAId": team_a["id"],
        "teamAName": team_a["name"],
        "teamAShort": team_a["shortName"],
        "teamBId": team_b["id"],
        "teamBName": team_b["name"],
        "teamBShort": team_b["shortName"],
        "venue": (payload.venue or "DVPPL Ground, Vellampalli").strip(),
        "startTime": payload.startTime,
        "startsAt": starts_at,
        "innings": [],
        "currentInningsIndex": 0,
        "balls": [],
        "inningsSnapshots": {},
        "version": 1,
    }
    if group_val:
        match_doc["group"] = group_val
    await db["matches"].insert_one(copy.deepcopy(match_doc))
    renumbered = await _renumber_season_matches(db, [season_id], broadcast=True)
    final_doc = next((d for d in renumbered if d["id"] == match_id), None)
    if final_doc is None:
        broker.publish_match(match_doc)
        final_doc = match_doc
    if renumbered:
        await asyncio.gather(
            sync_player_history(db),
            sync_match_summaries(db),
        )
    return sanitize_match_full(final_doc)


@app.put("/api/matches/{match_id}", dependencies=[Depends(require_allowed_scorer)])
async def update_match(match_id: str, payload: MatchUpdate) -> dict[str, Any]:
    if payload.teamAId == payload.teamBId:
        raise HTTPException(status_code=400, detail="A team cannot play against itself.")

    db = get_database()
    existing = await db["matches"].find_one({"id": match_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Match not found.")

    team_a = await db["teams"].find_one({"id": payload.teamAId})
    team_b = await db["teams"].find_one({"id": payload.teamBId})
    if not team_a or not team_b:
        raise HTTPException(status_code=404, detail="Team not found.")

    old_season_id = existing.get("seasonId") or DEFAULT_SEASON_ID
    starts_at = _parse_starts_at_or_400(payload.startTime)
    patch: dict[str, Any] = {
        "teamAId": team_a["id"],
        "teamAName": team_a["name"],
        "teamAShort": team_a["shortName"],
        "teamBId": team_b["id"],
        "teamBName": team_b["name"],
        "teamBShort": team_b["shortName"],
        "startTime": payload.startTime,
        "startsAt": starts_at,
    }
    if payload.seasonId and payload.seasonId.strip():
        target_season = payload.seasonId.strip()
        seasons = await _ensure_default_season(db)
        if not any(s["id"] == target_season for s in seasons):
            raise HTTPException(status_code=404, detail="Season not found.")
        patch["seasonId"] = target_season
    if payload.venue and payload.venue.strip():
        patch["venue"] = payload.venue.strip()
    if payload.stage and payload.stage.strip():
        patch["stage"] = payload.stage.strip()

    unset_fields: dict[str, Any] = {}
    if payload.group is not None:
        group_val = _normalize_match_group(payload.group)
        if group_val:
            patch["group"] = group_val
        else:
            unset_fields["group"] = ""

    update_ops: dict[str, Any] = {"$set": patch, "$inc": {"version": 1}}
    if unset_fields:
        update_ops["$unset"] = unset_fields

    updated = await db["matches"].find_one_and_update(
        {"id": match_id},
        update_ops,
        return_document=ReturnDocument.AFTER,
    )
    new_season_id = updated.get("seasonId") or DEFAULT_SEASON_ID
    target_seasons = list(dict.fromkeys([old_season_id, new_season_id]))
    renumbered = await _renumber_season_matches(db, target_seasons, broadcast=True)
    final_doc = next((d for d in renumbered if d["id"] == match_id), None)
    if final_doc is None:
        broker.publish_match(updated)
        final_doc = updated
    await asyncio.gather(
        sync_player_history(db),
        sync_match_summaries(db),
    )
    return sanitize_match_full(final_doc)


@app.delete("/api/matches/{match_id}", dependencies=[Depends(require_allowed_scorer)])
async def delete_match(match_id: str) -> dict[str, bool]:
    db = get_database()
    existing = await db["matches"].find_one({"id": match_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Match not found.")
    old_season_id = existing.get("seasonId") or DEFAULT_SEASON_ID
    res = await db["matches"].delete_one({"id": match_id})
    if getattr(res, "deleted_count", 1) == 0:
        raise HTTPException(status_code=404, detail="Match not found.")
    broker.publish_match_deleted(match_id)
    await _renumber_season_matches(db, [old_season_id], broadcast=True)
    await asyncio.gather(
        sync_player_history(db),
        sync_match_summaries(db),
    )
    return {"deleted": True}


# ============================================================================
# Scorer Endpoints (Protected + Optimistic Concurrency Version Check)
# ============================================================================

async def _load_match_and_check_version(
    db: Any,
    match_id: str,
    expected_version: int | None,
) -> tuple[dict[str, Any], int]:
    match = await db["matches"].find_one({"id": match_id})
    if not match:
        raise HTTPException(status_code=404, detail="Match not found.")
    current_version = int(match.get("version", 1))
    if expected_version is not None and current_version != expected_version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Stale match version: expected {expected_version}, current is {current_version}.",
        )
    return match, current_version


async def _atomic_update_match(
    db: Any,
    match_id: str,
    current_version: int,
    set_fields: dict[str, Any],
    unset_fields: dict[str, Any] | None = None,
    previous_status: str | None = None,
) -> dict[str, Any]:
    update_doc: dict[str, Any] = {
        "$set": set_fields,
        "$inc": {"version": 1},
    }
    if unset_fields:
        update_doc["$unset"] = unset_fields

    updated = await db["matches"].find_one_and_update(
        {"id": match_id, "version": current_version},
        update_doc,
        return_document=ReturnDocument.AFTER,
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Concurrent modification detected. Refresh and retry.",
        )
    broker.publish_match(updated)
    team_ids = [str(updated.get("teamAId", "")), str(updated.get("teamBId", ""))]
    await asyncio.gather(
        sync_player_history(db, team_ids=team_ids),
        sync_single_match_summary(
            db,
            updated,
            was_completed=(previous_status == "completed"),
        ),
    )
    return sanitize_match_full(updated)


@app.post(
    "/api/matches/{match_id}/start",
    dependencies=[Depends(require_allowed_scorer)],
)
async def start_match_endpoint(
    match_id: str,
    payload: StartMatchPayload,
) -> dict[str, Any]:
    db = get_database()
    match, current_version = await _load_match_and_check_version(
        db, match_id, payload.version
    )

    team_a = await db["teams"].find_one({"id": match["teamAId"]})
    team_b = await db["teams"].find_one({"id": match["teamBId"]})
    if not team_a or not team_b:
        raise HTTPException(status_code=404, detail="Match teams not found.")

    batting_team = team_a if payload.battingFirst == team_a["id"] else team_b
    bowling_team = team_b if batting_team["id"] == team_a["id"] else team_a

    toss_team = next(
        (
            t
            for t in (team_a, team_b)
            if t["id"] == payload.tossWinner or t["name"] == payload.tossWinner
        ),
        None,
    )

    try:
        first_innings = create_fresh_innings(
            innings_number=1,
            batting_team=batting_team,
            bowling_team=bowling_team,
            openers=list(payload.openers),
            opening_bowler_id=payload.openingBowler,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return await _atomic_update_match(
        db,
        match_id,
        current_version,
        set_fields={
            "status": "live",
            "tossWinner": toss_team["name"] if toss_team else payload.tossWinner,
            "tossDecision": payload.tossDecision,
            "innings": [first_innings],
            "currentInningsIndex": 0,
            "balls": [],
            "inningsSnapshots": {"0": copy.deepcopy(first_innings)},
        },
        unset_fields={"result": "", "winnerTeamId": ""},
    )


@app.post(
    "/api/matches/{match_id}/second-innings",
    dependencies=[Depends(require_allowed_scorer)],
)
async def start_second_innings_endpoint(
    match_id: str,
    payload: StartSecondInningsPayload,
) -> dict[str, Any]:
    db = get_database()
    match, current_version = await _load_match_and_check_version(
        db, match_id, payload.version
    )
    innings_list = match.get("innings", [])
    if len(innings_list) < 1:
        raise HTTPException(status_code=400, detail="First innings has not started.")

    first_innings = innings_list[0]
    batting_team = await db["teams"].find_one({"id": first_innings["bowlingTeamId"]})
    bowling_team = await db["teams"].find_one({"id": first_innings["battingTeamId"]})
    if not batting_team or not bowling_team:
        raise HTTPException(status_code=404, detail="Match teams not found.")

    try:
        second_innings = create_fresh_innings(
            innings_number=2,
            batting_team=batting_team,
            bowling_team=bowling_team,
            openers=list(payload.openers),
            opening_bowler_id=payload.openingBowler,
            target=int(first_innings["runs"]) + 1,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    snapshots = copy.deepcopy(match.get("inningsSnapshots") or {"0": first_innings})
    snapshots["1"] = copy.deepcopy(second_innings)

    return await _atomic_update_match(
        db,
        match_id,
        current_version,
        set_fields={
            "status": "live",
            "innings": [first_innings, second_innings],
            "currentInningsIndex": 1,
            "inningsSnapshots": snapshots,
        },
    )


@app.post(
    "/api/matches/{match_id}/ball",
    dependencies=[Depends(require_allowed_scorer)],
)
async def record_ball_endpoint(
    match_id: str,
    payload: BallPayload,
) -> dict[str, Any]:
    db = get_database()
    match, current_version = await _load_match_and_check_version(
        db, match_id, payload.version
    )

    innings_idx = int(match.get("currentInningsIndex", 0))
    innings_list = list(match.get("innings", []))
    if innings_idx >= len(innings_list):
        raise HTTPException(status_code=400, detail="No active innings.")

    current_innings = innings_list[innings_idx]
    if current_innings.get("isComplete"):
        raise HTTPException(status_code=400, detail="Current innings is already complete.")

    effective_type = payload.deliveryType or payload.extraType or "normal"
    if payload.additionalRuns is not None and effective_type != "wide":
        raise HTTPException(
            status_code=400,
            detail="additionalRuns is only valid on wide deliveries.",
        )

    if payload.isWicket and payload.wicketType == "runout":
        active_ids = {
            current_innings.get("strikerId"),
            current_innings.get("nonStrikerId"),
        }
        if payload.dismissedBatterId and payload.dismissedBatterId not in active_ids:
            raise HTTPException(
                status_code=400,
                detail="Dismissed batter must be either the current striker or non-striker.",
            )
    elif payload.crossedAtWicket:
        raise HTTPException(
            status_code=400,
            detail="crossedAtWicket is only valid on run-out wickets.",
        )

    ball_input = {
        k: v
        for k, v in payload.model_dump(exclude={"version"}).items()
        if v is not None
    }
    if ball_input.get("fielderId") and not ball_input.get("fielderName"):
        b_team = await db["teams"].find_one({"id": current_innings.get("bowlingTeamId")})
        if b_team:
            fp = next(
                (p for p in b_team.get("players", []) if p.get("id") == ball_input["fielderId"]),
                None,
            )
            if fp:
                ball_input["fielderName"] = fp.get("name")

    try:
        updated_innings = apply_ball(current_innings, ball_input)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    snapshots = copy.deepcopy(match.get("inningsSnapshots") or {})
    if str(innings_idx) not in snapshots:
        snapshots[str(innings_idx)] = copy.deepcopy(current_innings)

    balls = list(match.get("balls", []))
    balls.append(
        {
            "inningsIndex": innings_idx,
            "bowlerId": current_innings["currentBowlerId"],
            "ball": ball_input,
        }
    )

    innings_list[innings_idx] = updated_innings
    set_fields: dict[str, Any] = {
        "innings": innings_list,
        "balls": balls,
        "inningsSnapshots": snapshots,
    }

    if updated_innings.get("isComplete") and updated_innings.get("inningsNumber") == 2:
        result_text, winner_id = compute_result_text({**match, "innings": innings_list})
        set_fields["status"] = "completed"
        set_fields["result"] = result_text
        if winner_id:
            set_fields["winnerTeamId"] = winner_id

    return await _atomic_update_match(db, match_id, current_version, set_fields)


@app.post(
    "/api/matches/{match_id}/undo",
    dependencies=[Depends(require_allowed_scorer)],
)
async def undo_ball_endpoint(
    match_id: str,
    payload: VersionOnlyPayload,
) -> dict[str, Any]:
    db = get_database()
    match, current_version = await _load_match_and_check_version(
        db, match_id, payload.version
    )

    innings_idx = int(match.get("currentInningsIndex", 0))
    balls = list(match.get("balls", []))

    remove_pos = -1
    for i in range(len(balls) - 1, -1, -1):
        if int(balls[i].get("inningsIndex", -1)) == innings_idx:
            remove_pos = i
            break

    if remove_pos == -1:
        raise HTTPException(status_code=400, detail="No ball history to undo.")

    balls.pop(remove_pos)
    snapshots = match.get("inningsSnapshots") or {}
    base_snapshot = snapshots.get(str(innings_idx))
    if not base_snapshot:
        raise HTTPException(status_code=400, detail="Missing innings snapshot for undo.")

    bowling_team = await db["teams"].find_one({"id": base_snapshot.get("bowlingTeamId")})
    team_player_names = {
        p["id"]: p["name"] for p in (bowling_team or {}).get("players", [])
    }

    rebuilt = copy.deepcopy(base_snapshot)
    for entry in balls:
        if int(entry.get("inningsIndex", -1)) != innings_idx:
            continue
        rebuilt = ensure_bowler_on_innings(
            rebuilt,
            entry["bowlerId"],
            team_player_names.get(entry["bowlerId"]),
        )
        rebuilt = apply_ball(rebuilt, entry["ball"])

    innings_list = list(match.get("innings", []))
    innings_list[innings_idx] = rebuilt

    return await _atomic_update_match(
        db,
        match_id,
        current_version,
        set_fields={
            "status": "live",
            "innings": innings_list,
            "balls": balls,
        },
        unset_fields={"result": "", "winnerTeamId": ""},
        previous_status=match.get("status"),
    )


@app.post(
    "/api/matches/{match_id}/bowler",
    dependencies=[Depends(require_allowed_scorer)],
)
async def change_bowler_endpoint(
    match_id: str,
    payload: ChangeBowlerPayload,
) -> dict[str, Any]:
    db = get_database()
    match, current_version = await _load_match_and_check_version(
        db, match_id, payload.version
    )

    innings_idx = int(match.get("currentInningsIndex", 0))
    innings_list = list(match.get("innings", []))
    if innings_idx >= len(innings_list):
        raise HTTPException(status_code=400, detail="No active innings.")

    active_inn = innings_list[innings_idx]
    bowler_name: str | None = None
    if not any(
        b.get("playerId") == payload.bowlerId
        for b in active_inn.get("bowlingOrder", [])
    ):
        bowling_team = await db["teams"].find_one(
            {"id": active_inn.get("bowlingTeamId")}
        )
        if bowling_team:
            team_player = next(
                (p for p in bowling_team.get("players", []) if p.get("id") == payload.bowlerId),
                None,
            )
            if team_player:
                bowler_name = team_player.get("name")

    innings_list[innings_idx] = ensure_bowler_on_innings(
        active_inn, payload.bowlerId, bowler_name
    )

    return await _atomic_update_match(
        db,
        match_id,
        current_version,
        set_fields={"innings": innings_list},
    )


@app.post(
    "/api/matches/{match_id}/end-innings",
    dependencies=[Depends(require_allowed_scorer)],
)
async def end_innings_endpoint(
    match_id: str,
    payload: VersionOnlyPayload,
) -> dict[str, Any]:
    db = get_database()
    match, current_version = await _load_match_and_check_version(
        db, match_id, payload.version
    )

    innings_idx = int(match.get("currentInningsIndex", 0))
    innings_list = list(match.get("innings", []))
    if innings_idx >= len(innings_list):
        raise HTTPException(status_code=400, detail="No active innings.")

    innings_list[innings_idx] = {**innings_list[innings_idx], "isComplete": True}
    set_fields: dict[str, Any] = {"innings": innings_list}

    if innings_list[innings_idx].get("inningsNumber") == 2:
        result_text, winner_id = compute_result_text({**match, "innings": innings_list})
        set_fields["status"] = "completed"
        set_fields["result"] = result_text
        if winner_id:
            set_fields["winnerTeamId"] = winner_id

    return await _atomic_update_match(db, match_id, current_version, set_fields)


@app.post(
    "/api/matches/{match_id}/end-match",
    dependencies=[Depends(require_allowed_scorer)],
)
async def end_match_endpoint(
    match_id: str,
    payload: VersionOnlyPayload,
) -> dict[str, Any]:
    db = get_database()
    match, current_version = await _load_match_and_check_version(
        db, match_id, payload.version
    )

    innings_idx = int(match.get("currentInningsIndex", 0))
    innings_list = list(match.get("innings", []))
    if innings_idx < len(innings_list):
        innings_list[innings_idx] = {**innings_list[innings_idx], "isComplete": True}

    result_text, winner_id = compute_result_text({**match, "innings": innings_list})
    set_fields: dict[str, Any] = {
        "innings": innings_list,
        "status": "completed",
        "result": result_text,
    }
    if winner_id:
        set_fields["winnerTeamId"] = winner_id

    return await _atomic_update_match(db, match_id, current_version, set_fields)


@app.post(
    "/api/matches/{match_id}/revert-to-upcoming",
    dependencies=[Depends(require_allowed_scorer)],
)
async def revert_match_to_upcoming_endpoint(
    match_id: str,
    payload: VersionOnlyPayload,
) -> dict[str, Any]:
    db = get_database()
    match, current_version = await _load_match_and_check_version(
        db, match_id, payload.version
    )
    if match.get("status") != "live":
        raise HTTPException(
            status_code=400,
            detail="Only a live match can be reverted to upcoming.",
        )

    return await _atomic_update_match(
        db,
        match_id,
        current_version,
        set_fields={
            "status": "upcoming",
            "innings": [],
            "currentInningsIndex": 0,
            "balls": [],
            "inningsSnapshots": {},
        },
        unset_fields={
            "tossWinner": "",
            "tossDecision": "",
            "result": "",
            "winnerTeamId": "",
        },
        previous_status="live",
    )
