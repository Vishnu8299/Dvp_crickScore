from typing import Any
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from .config import get_mongodb_db, get_mongodb_uri

_client: AsyncIOMotorClient | None = None
_db_override: Any | None = None


def set_database_override(db: Any | None) -> None:
    global _db_override
    _db_override = db


def get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(get_mongodb_uri(), serverSelectionTimeoutMS=5000)
    return _client


def get_database() -> Any:
    if _db_override is not None:
        return _db_override
    return get_client()[get_mongodb_db()]


async def ensure_indexes() -> None:
    if _db_override is not None:
        return
    db: AsyncIOMotorDatabase = get_database()
    await db["teams"].create_index("id", unique=True)
    await db["matches"].create_index("id", unique=True)
    await db["matches"].create_index("status")
    await db["matches"].create_index("startsAt")
    await db["player_history"].create_index("playerId", unique=True)
    await db["player_history"].create_index("teamId")
    await db["match_summaries"].create_index("matchId", unique=True)
    await db["match_summaries"].create_index("matchNumber")
    await db["match_views"].create_index("matchId", unique=True)


async def close_client() -> None:
    global _client
    if _client is not None:
        _client.close()
        _client = None
