# =============================================================================
# app/utils/websocket_manager.py
# =============================================================================
# WebSocket Connection Manager for live exam leaderboard.
#
# DESIGN PATTERN: Connection Registry (in-process pub/sub).
#   - A dictionary maps exam_id → set of active WebSocket connections.
#   - When any student submits, we broadcast the updated leaderboard to ALL
#     connected clients watching that exam — in real time.
#   - In v1 (monolith), this works perfectly. In v2 (multi-instance), replace
#     with Redis pub/sub to broadcast across multiple API server instances.
#
# THREAD SAFETY: FastAPI runs in async event loop — all access to active_connections
# happens in the same thread, so a plain dict is safe here.
# =============================================================================

from fastapi import WebSocket
import logging
import json

logger = logging.getLogger(__name__)


class ConnectionManager:
    """
    Manages WebSocket connections grouped by exam room.

    Usage:
        manager = ConnectionManager()              # singleton in main.py
        await manager.connect(ws, exam_id)         # on WS connect
        manager.disconnect(ws, exam_id)            # on WS disconnect
        await manager.broadcast_to_exam(exam_id, data)  # on new submission
    """

    def __init__(self):
        # { exam_id: set of WebSocket objects }
        self.active_connections: dict[str, set[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, exam_id: str) -> None:
        """Accept a new WebSocket connection and register it under the exam room."""
        await websocket.accept()
        if exam_id not in self.active_connections:
            self.active_connections[exam_id] = set()
        self.active_connections[exam_id].add(websocket)
        logger.info(
            "WS connected: exam=%s | total connections=%d",
            exam_id,
            len(self.active_connections[exam_id]),
        )

    def disconnect(self, websocket: WebSocket, exam_id: str) -> None:
        """Remove a disconnected WebSocket from the exam room."""
        if exam_id in self.active_connections:
            self.active_connections[exam_id].discard(websocket)
            # Clean up empty rooms
            if not self.active_connections[exam_id]:
                del self.active_connections[exam_id]
        logger.info("WS disconnected: exam=%s", exam_id)

    async def broadcast_to_exam(self, exam_id: str, data: list | dict) -> None:
        """
        Send JSON data to all connected clients in an exam room.
        Disconnected clients are removed automatically on send failure.
        """
        if exam_id not in self.active_connections:
            return  # Nobody watching this exam

        payload = json.dumps({
            "type": "leaderboard_update",
            "data": data,
        })

        dead_connections = set()  # Track failed sends for cleanup

        for connection in self.active_connections[exam_id]:
            try:
                await connection.send_text(payload)
            except Exception as e:
                logger.warning("Failed to send to WS client: %s", e)
                dead_connections.add(connection)

        # Remove dead connections
        for dead in dead_connections:
            self.active_connections[exam_id].discard(dead)

    def get_room_size(self, exam_id: str) -> int:
        """Return current number of watchers for an exam."""
        return len(self.active_connections.get(exam_id, set()))


# ---------------------------------------------------------------------------
# Global singleton — imported by routers/exams.py and app/main.py
# ---------------------------------------------------------------------------
ws_manager = ConnectionManager()
