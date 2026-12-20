from __future__ import annotations

import argparse
import asyncio
import copy
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from motor.motor_asyncio import AsyncIOMotorClient

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from app.config import get_mongodb_db, get_mongodb_uri  # noqa: E402


def _sort_key_by_id(doc: dict[str, Any]) -> tuple[int, Any]:
    raw_id = doc.get("_id")
    if isinstance(raw_id, int):
        return (0, raw_id)
    return (1, str(raw_id))


async def dedupe_player_history(
    db: Any,
    *,
    apply: bool = False,
) -> dict[str, Any]:
    """
    Find duplicate playerId entries in player_history, optionally back up and delete
    older duplicates (keeping largest _id per playerId), and build unique playerId index.
    """
    col = db["player_history"]
    backup_col = db["player_history_dupes_backup"]

    all_docs = await col.find({}).to_list(length=50000)
    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for doc in all_docs:
        pid = str(doc.get("playerId", "")).strip()
        if pid:
            groups[pid].append(doc)

    duplicate_groups: dict[str, int] = {}
    extras_to_remove: list[dict[str, Any]] = []

    for pid in sorted(groups.keys()):
        group = groups[pid]
        if len(group) > 1:
            duplicate_groups[pid] = len(group)
            print(f"Duplicate playerId={pid} count={len(group)}")
            try:
                ordered = sorted(group, key=lambda d: d.get("_id"))
            except TypeError:
                ordered = sorted(group, key=_sort_key_by_id)
            # Keep the newest document (largest _id); mark older ones for removal
            extras_to_remove.extend(ordered[:-1])

    if not duplicate_groups:
        print("No duplicate playerId documents found in player_history.")

    if not apply:
        print(
            f"DRY_RUN=True: {len(duplicate_groups)} duplicate group(s), "
            f"{len(extras_to_remove)} extra document(s) would be backed up and deleted. "
            "Pass --apply to execute changes."
        )
        return {
            "dry_run": True,
            "duplicate_groups": duplicate_groups,
            "backed_up": 0,
            "deleted": 0,
            "index_result": None,
        }

    backed_up = 0
    deleted = 0
    if extras_to_remove:
        now_iso = datetime.now(timezone.utc).isoformat()
        backup_docs: list[dict[str, Any]] = []
        for extra in extras_to_remove:
            bdoc = copy.deepcopy(extra)
            orig_id = bdoc.pop("_id", None)
            bdoc["originalId"] = orig_id
            bdoc["backedUpAt"] = now_iso
            backup_docs.append(bdoc)

        await backup_col.insert_many(backup_docs)
        backed_up = len(backup_docs)
        print(
            f"Backed up {backed_up} duplicate document(s) to player_history_dupes_backup."
        )

        for extra in extras_to_remove:
            if "_id" in extra:
                res = await col.delete_one({"_id": extra["_id"]})
                deleted += int(getattr(res, "deleted_count", 0))
        print(f"Deleted {deleted} duplicate document(s) from player_history.")

    index_result = await col.create_index("playerId", unique=True)
    print(f"Created unique index on player_history.playerId -> {index_result}")

    return {
        "dry_run": False,
        "duplicate_groups": duplicate_groups,
        "backed_up": backed_up,
        "deleted": deleted,
        "index_result": index_result,
    }


async def _run_cli(apply: bool) -> int:
    uri = get_mongodb_uri()
    db_name = get_mongodb_db()
    client = AsyncIOMotorClient(uri, serverSelectionTimeoutMS=5000)
    try:
        db = client[db_name]
        print(f"Connected to MongoDB db={db_name} | DRY_RUN={not apply}")
        await dedupe_player_history(db, apply=apply)
        return 0
    finally:
        client.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Deduplicate player_history by playerId and ensure unique index."
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Backup duplicates to player_history_dupes_backup, delete extras, and build unique index.",
    )
    args = parser.parse_args(argv)
    return asyncio.run(_run_cli(apply=args.apply))


if __name__ == "__main__":
    raise SystemExit(main())
