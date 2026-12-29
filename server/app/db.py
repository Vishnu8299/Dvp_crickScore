import logging
from typing import Any
from motor.motor_asyncio import AsyncIOMotorClient
from .config import get_mongodb_db, get_mongodb_uri

logger = logging.getLogger("dvppl.db")

_client: AsyncIOMotorClient | None = None
_db_override: Any | None = None

INDEX_SPECS: list[tuple[str, str, dict[str, Any]]] = [
    ("seasons", "id", {"unique": True}),
    ("seasons", "year", {}),
    ("sponsors", "id", {"unique": True}),
    ("sponsors", "order", {}),
    ("teams", "id", {"unique": True}),
    ("matches", "id", {"unique": True}),
    ("matches", "seasonId", {}),
    ("matches", "status", {}),
    ("matches", "startsAt", {}),
    ("player_history", "playerId", {"unique": True}),
    ("player_history", "teamId", {}),
    ("match_summaries", "matchId", {"unique": True}),
    ("match_summaries", "matchNumber", {}),
    ("match_views", "matchId", {"unique": True}),
]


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


async def ensure_indexes() -> dict[str, list[str]]:
    db: Any = get_database()
    if _db_override is not None and not callable(
        getattr(db["teams"], "create_index", None)
    ):
        return {"created": [], "skipped": []}

    created: list[str] = []
    skipped: list[str] = []

    for coll_name, field_name, kwargs in INDEX_SPECS:
        index_label = f"{coll_name}.{field_name}"
        try:
            await db[coll_name].create_index(field_name, **kwargs)
            created.append(index_label)
        except Exception as exc:
            logger.warning(
                "Skipping failed index build on collection=%s index=%s (unique=%s): %s",
                coll_name,
                field_name,
                bool(kwargs.get("unique", False)),
                exc,
            )
            skipped.append(index_label)

    logger.info(
        "Startup indexes summary | created=%s | skipped=%s",
        created,
        skipped,
    )
    return {"created": created, "skipped": skipped}


async def close_client() -> None:
    global _client
    if _client is not None:
        _client.close()
        _client = None
