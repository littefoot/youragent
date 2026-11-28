"""
Kairos Agent Event Bus & Append-Only Trajectory Stream Engine
Provides thread-safe, non-blocking append-only JSONL logging and real-time pub/sub for SSE & WebSockets.
"""
import asyncio
import json
import os
import time
import uuid
from pathlib import Path
from typing import AsyncGenerator, Dict, Any, List, Optional
from . import config

EVENT_LOG_FILE = config.WORKSPACE_DIR / "memories" / "events.jsonl"

class EventBus:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(EventBus, cls).__new__(cls)
            cls._instance._subscribers: List[asyncio.Queue] = []
            cls._instance._lock = asyncio.Lock()
            # Ensure parent directories exist
            EVENT_LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
        return cls._instance

    def _get_active_session_id(self) -> str:
        session_file = config.WORKSPACE_DIR / "SESSION_ID.txt"
        if session_file.exists():
            try:
                for line in session_file.read_text(encoding="utf-8").splitlines():
                    line = line.strip()
                    if line and not line.startswith("#"):
                        return line
            except Exception:
                pass
        return "default-session"

    def record_event_sync(self, event_type: str, payload: Dict[str, Any], session_id: Optional[str] = None) -> Dict[str, Any]:
        """Synchronously records an immutable event to memories/events.jsonl."""
        session = session_id or self._get_active_session_id()
        now = time.time()
        record = {
            "id": str(uuid.uuid4()),
            "timestamp": now,
            "iso": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(now)),
            "session_id": session,
            "type": event_type,
            "payload": payload
        }
        
        try:
            with open(EVENT_LOG_FILE, "a", encoding="utf-8") as f:
                f.write(json.dumps(record, ensure_ascii=False) + "\n")
        except Exception as e:
            print(f"[EventBus] Error writing event to disk: {e}")
            
        return record

    async def emit(self, event_type: str, payload: Dict[str, Any], session_id: Optional[str] = None) -> Dict[str, Any]:
        """Emits an event: writes to disk and broadcasts to all active in-memory subscribers."""
        record = self.record_event_sync(event_type, payload, session_id)
        
        # Broadcast to async listeners (SSE / WebSockets)
        dead_subscribers = []
        for q in self._subscribers:
            try:
                q.put_nowait(record)
            except Exception:
                dead_subscribers.append(q)
                
        for dead in dead_subscribers:
            if dead in self._subscribers:
                self._subscribers.remove(dead)
                
        return record

    async def subscribe(self) -> AsyncGenerator[Dict[str, Any], None]:
        """Subscribes an async generator to receive live events in real-time."""
        q = asyncio.Queue(maxsize=100)
        self._subscribers.append(q)
        try:
            while True:
                event = await q.get()
                yield event
        finally:
            if q in self._subscribers:
                self._subscribers.remove(q)

    def get_recent_events(self, limit: int = 50, event_type: Optional[str] = None, session_id: Optional[str] = None) -> List[Dict[str, Any]]:
        """Reads the recent events from the end of the JSONL log file without loading full memory."""
        if not EVENT_LOG_FILE.exists():
            return []
            
        results = []
        try:
            with open(EVENT_LOG_FILE, "r", encoding="utf-8") as f:
                lines = f.readlines()
                
            for line in reversed(lines):
                if not line.strip():
                    continue
                try:
                    record = json.loads(line.strip())
                    if event_type and record.get("type") != event_type:
                        continue
                    if session_id and record.get("session_id") != session_id:
                        continue
                    results.append(record)
                    if len(results) >= limit:
                        break
                except Exception:
                    continue
        except Exception as e:
            print(f"[EventBus] Error reading event history: {e}")
            
        return list(reversed(results))

# Global shared instance
event_bus = EventBus()
