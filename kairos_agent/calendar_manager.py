import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Dict, Any, Optional
from kairos_agent import config

DB_PATH = config.WORKSPACE_DIR / "data" / "calendar.db"

class CalendarManager:
    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _get_connection(self):
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self):
        with self._get_connection() as conn:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS events (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    description TEXT DEFAULT '',
                    start_time TEXT NOT NULL,
                    end_time TEXT NOT NULL,
                    location TEXT DEFAULT '',
                    category TEXT DEFAULT 'general',
                    source TEXT DEFAULT 'local',
                    external_id TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
            """)
            conn.commit()

    def create_event(
        self,
        title: str,
        start_time: str,
        end_time: str,
        description: str = "",
        location: str = "",
        category: str = "general",
        source: str = "local",
        external_id: str = ""
    ) -> Dict[str, Any]:
        event_id = str(uuid.uuid4())
        now_iso = datetime.now(timezone.utc).isoformat()

        with self._get_connection() as conn:
            conn.execute(
                """
                INSERT INTO events (id, title, description, start_time, end_time, location, category, source, external_id, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (event_id, title, description, start_time, end_time, location, category, source, external_id, now_iso, now_iso)
            )
            conn.commit()

        event = {
            "id": event_id,
            "title": title,
            "description": description,
            "start_time": start_time,
            "end_time": end_time,
            "location": location,
            "category": category,
            "source": source,
            "external_id": external_id,
            "created_at": now_iso,
            "updated_at": now_iso
        }

        # Embed into LanceDB vector memory for long-term AI semantic search years from now
        self._embed_into_vector_memory(event)
        return event

    def list_events(self, limit: int = 5000) -> List[Dict[str, Any]]:
        with self._get_connection() as conn:
            cursor = conn.execute("SELECT * FROM events GROUP BY title, start_time ORDER BY start_time ASC LIMIT ?", (limit,))
            rows = cursor.fetchall()
            return [dict(row) for row in rows]

    def delete_event(self, event_id: str) -> bool:
        with self._get_connection() as conn:
            cursor = conn.execute("DELETE FROM events WHERE id = ?", (event_id,))
            conn.commit()
            return cursor.rowcount > 0

    def _embed_into_vector_memory(self, event: Dict[str, Any]):
        try:
            from kairos_agent.agent.memory import memory_manager
            text_representation = f"Calendar Event: {event['title']} | Date: {event['start_time']} to {event['end_time']} | Location: {event['location']} | Description: {event['description']} | Category: {event['category']}"
            memory_manager.add_memory_chunk(text_representation)
        except Exception as e:
            print(f"[CalendarManager] Vector embedding warning: {e}")

calendar_manager = CalendarManager()
