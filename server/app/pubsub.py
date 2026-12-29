import asyncio
import json
from typing import Any


def to_match_summary(match: dict[str, Any]) -> dict[str, Any]:
    """
    Lightweight match payload for list-level SSE stream (excludes heavy undo snapshots/ball history).
    """
    summary = {
        k: v
        for k, v in match.items()
        if k not in ("_id", "balls", "inningsSnapshots", "startsAt")
    }
    return summary


def sanitize_match_full(match: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in match.items() if k not in ("_id", "startsAt")}


class MatchBroker:
    def __init__(self) -> None:
        self._list_subscribers: set[asyncio.Queue[str | None]] = set()
        self._match_subscribers: dict[str, set[asyncio.Queue[str | None]]] = {}
        self._closed = False
        self._loop: asyncio.AbstractEventLoop | None = None

    @property
    def is_closed(self) -> bool:
        return self._closed

    def reopen(self) -> None:
        self._closed = False

    def _capture_loop(self) -> None:
        try:
            self._loop = asyncio.get_running_loop()
        except RuntimeError:
            pass

    def subscribe_list(self) -> asyncio.Queue[str | None]:
        self._capture_loop()
        q: asyncio.Queue[str | None] = asyncio.Queue(maxsize=100)
        if self._closed:
            q.put_nowait(None)
        else:
            self._list_subscribers.add(q)
        return q

    def unsubscribe_list(self, q: asyncio.Queue[str | None]) -> None:
        self._list_subscribers.discard(q)

    def subscribe_match(self, match_id: str) -> asyncio.Queue[str | None]:
        self._capture_loop()
        q: asyncio.Queue[str | None] = asyncio.Queue(maxsize=100)
        if self._closed:
            q.put_nowait(None)
        else:
            self._match_subscribers.setdefault(match_id, set()).add(q)
        return q

    def unsubscribe_match(self, match_id: str, q: asyncio.Queue[str | None]) -> None:
        subs = self._match_subscribers.get(match_id)
        if subs:
            subs.discard(q)
            if not subs:
                self._match_subscribers.pop(match_id, None)

    @staticmethod
    def _push_close_sentinel(q: asyncio.Queue[str | None]) -> None:
        if q.full():
            try:
                q.get_nowait()
            except asyncio.QueueEmpty:
                pass
        q.put_nowait(None)

    def close_all(self) -> int:
        """Signal all active SSE subscriber queues to close gracefully during shutdown."""
        self._closed = True
        queues = list(self._list_subscribers)
        for subs in list(self._match_subscribers.values()):
            queues.extend(subs)

        self._list_subscribers.clear()
        self._match_subscribers.clear()

        if not queues:
            return 0

        running_loop: asyncio.AbstractEventLoop | None = None
        try:
            running_loop = asyncio.get_running_loop()
        except RuntimeError:
            pass

        if self._loop and self._loop.is_running() and running_loop is not self._loop:
            for q in queues:
                self._loop.call_soon_threadsafe(self._push_close_sentinel, q)
        else:
            for q in queues:
                self._push_close_sentinel(q)
        return len(queues)

    @staticmethod
    def format_sse(event: str, data: Any) -> str:
        payload = json.dumps(data, separators=(",", ":"))
        return f"event: {event}\ndata: {payload}\n\n"

    def publish_match(self, match_doc: dict[str, Any]) -> None:
        full_doc = sanitize_match_full(match_doc)
        summary_doc = to_match_summary(match_doc)
        match_id = full_doc["id"]

        list_msg = self.format_sse("match_update", summary_doc)
        for q in list(self._list_subscribers):
            if q.full():
                try:
                    q.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            q.put_nowait(list_msg)

        match_msg = self.format_sse("match", full_doc)
        for q in list(self._match_subscribers.get(match_id, ())):
            if q.full():
                try:
                    q.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            q.put_nowait(match_msg)

    def publish_match_deleted(self, match_id: str) -> None:
        list_msg = self.format_sse("match_deleted", {"id": match_id})
        for q in list(self._list_subscribers):
            if q.full():
                try:
                    q.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            q.put_nowait(list_msg)

    def publish_seasons(self, seasons: list[dict[str, Any]]) -> None:
        msg = self.format_sse("seasons_update", seasons)
        for q in list(self._list_subscribers):
            if q.full():
                try:
                    q.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            q.put_nowait(msg)

    def publish_sponsors(self, sponsors: list[dict[str, Any]]) -> None:
        msg = self.format_sse("sponsors_update", sponsors)
        for q in list(self._list_subscribers):
            if q.full():
                try:
                    q.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            q.put_nowait(msg)

    def active_viewer_count(self, match_id: str) -> int:
        return len(self._list_subscribers) + len(
            self._match_subscribers.get(match_id, ())
        )

    def publish_viewers(self, match_id: str, total_views: int) -> None:
        payload = {
            "matchId": match_id,
            "totalViews": total_views,
            "liveViewers": self.active_viewer_count(match_id),
        }
        msg = self.format_sse("viewers", payload)
        for q in list(self._list_subscribers):
            if q.full():
                try:
                    q.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            q.put_nowait(msg)
        for q in list(self._match_subscribers.get(match_id, ())):
            if q.full():
                try:
                    q.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            q.put_nowait(msg)


broker = MatchBroker()
