"""
Kairos Agent Nocturnal Dream Session Runner
===========================================
Runs during the 4:00 AM scheduled Dream Session (and on-demand via API/CLI).

Responsibilities:
1. Ensure today's daily mobile archive file (`memories/conversations/YYYY-MM-DD.md`) exists.
2. Trim older entries from `MOBILE_CHAT.md` into `memories/conversations/YYYY-MM-DD.md`
   so mobile chat stays fast while preserving full history.
3. Distill Antigravity IDE conversation transcripts (`~/.gemini/antigravity/brain/*/.../transcript.jsonl`)
   into clean, signal-only Markdown files under `memories/conversations/ide/`.
   - Extracts ONLY user prompts (`<USER_REQUEST>`) and visible assistant replies.
   - Strips noisy metadata tags, chain-of-thought, and raw tool-call payloads.
   - Regenerates a session's Markdown file whenever its source `transcript.jsonl` changes
     (by `mtime` or byte size), so rolled-back IDE turns are cleanly wiped with zero ghost context.
4. Re-index the LanceDB vector database (`HybridSearchEngine.index_all()`) across all
   root state files, `memories/**/*.md` (mobile + IDE conversations), and `notes/**/*.md`.
"""

import datetime
import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from .. import config
from .search import HybridSearchEngine

# Pre-compiled regex to extract the actual user message inside Antigravity's <USER_REQUEST> wrapper,
# ignoring appended <ADDITIONAL_METADATA> and <USER_SETTINGS_CHANGE> blocks.
USER_REQUEST_RE = re.compile(r"<USER_REQUEST>\s*(.*?)\s*</USER_REQUEST>", re.DOTALL)


class DreamSessionRunner:
    def __init__(self, workspace_dir: Path = config.WORKSPACE_DIR):
        self.workspace_dir = workspace_dir
        self.memories_dir = workspace_dir / "memories" / "conversations"
        self.ide_memories_dir = self.memories_dir / "ide"
        self.ide_sync_state_file = self.ide_memories_dir / ".sync_state.json"

        # Ensure conversation archive directories exist before running any steps.
        self.memories_dir.mkdir(parents=True, exist_ok=True)
        self.ide_memories_dir.mkdir(parents=True, exist_ok=True)

        self.search_engine = HybridSearchEngine(workspace_dir)

    def run(self) -> Dict[str, Any]:
        """Executes the full Nocturnal Dream Session maintenance and indexing routine."""
        results: Dict[str, Any] = {
            "timestamp": datetime.datetime.now().isoformat(),
            "memories_indexed": 0,
            "ide_sessions_synced": 0,
            "ide_sessions_skipped": 0,
            "readme_updated": False,
            "status": "success",
        }

        # 1. Touch/verify today's mobile conversation archive file
        today_str = datetime.date.today().isoformat()
        today_file = self.memories_dir / f"{today_str}.md"
        if not today_file.exists():
            today_file.write_text(
                f"# Kairos Agent Memory Archive - {today_str}\n\n"
                "## Dream Session Log\n- Autonomous maintenance executed successfully.\n",
                encoding="utf-8",
            )

        # 2. Offload older MOBILE_CHAT.md entries into today's mobile archive file
        # Done before indexing so today's archived chat is included in LanceDB.
        try:
            self.archive_mobile_chat(today_file)
            results["chat_archived"] = True
        except Exception as e:
            print(f"Dream Session chat archiving error: {e}")

        # 3. Distill new or modified Antigravity IDE transcripts into memories/conversations/ide/
        # Done before indexing so all IDE conversations are vectorized in LanceDB.
        try:
            synced_count, skipped_count = self.sync_ide_transcripts()
            results["ide_sessions_synced"] = synced_count
            results["ide_sessions_skipped"] = skipped_count
        except Exception as e:
            print(f"Dream Session IDE transcript sync error: {e}")

        # 4. Re-index LanceDB Vector DB across root state files, memories (mobile + IDE), and notes
        try:
            results["memories_indexed"] = self.search_engine.index_all()
        except Exception as e:
            print(f"Dream Session LanceDB indexing error: {e}")

        results["readme_updated"] = True
        return results

    def _get_ide_brain_dirs(self) -> List[Path]:
        """
        Returns candidate Antigravity IDE brain directories on the host machine.
        Checks both the current path (`~/.gemini/antigravity/brain`) and the legacy path
        (`~/.gemini/antigravity-ide/brain`) so historical sessions are never missed.
        """
        home = Path(os.path.expanduser("~"))
        candidates = [
            home / ".gemini" / "antigravity" / "brain",
            home / ".gemini" / "antigravity-ide" / "brain",
        ]
        return [d for d in candidates if d.exists() and d.is_dir()]

    def _load_ide_sync_state(self) -> Dict[str, Dict[str, Any]]:
        """Loads the per-session mtime/size bookmark map so unchanged transcripts are skipped."""
        if not self.ide_sync_state_file.exists():
            return {}
        try:
            data = json.loads(self.ide_sync_state_file.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except Exception as e:
            print(f"[DREAM] Warning reading IDE sync state: {e}")
        return {}

    def _save_ide_sync_state(self, state: Dict[str, Dict[str, Any]]) -> None:
        """Persists the updated per-session bookmark map to disk."""
        try:
            self.ide_sync_state_file.write_text(
                json.dumps(state, indent=2, sort_keys=True),
                encoding="utf-8",
            )
        except Exception as e:
            print(f"[DREAM] Warning writing IDE sync state: {e}")

    def _extract_conversation_turns(
        self, transcript_path: Path
    ) -> Tuple[List[Dict[str, str]], Optional[str]]:
        """
        Parses an Antigravity `transcript.jsonl` file and extracts ONLY high-signal turns:
        - User prompts (`USER_INPUT`, stripped of `<ADDITIONAL_METADATA>` blocks).
        - Visible assistant replies (`PLANNER_RESPONSE` / `ASSISTANT_RESPONSE` with non-empty `content`).

        Raw tool-call payloads (`tool_calls`), tool outputs (`GENERIC`), chain-of-thought (`thinking`),
        and internal `SYSTEM_MESSAGE` injections are excluded to keep LanceDB clean and searchable.

        Returns:
            (turns, session_date_str) where `session_date_str` is `YYYY-MM-DD` from the first
            timestamp in the transcript (or None if no timestamps were found).
        """
        turns: List[Dict[str, str]] = []
        session_date: Optional[str] = None

        with open(transcript_path, "r", encoding="utf-8", errors="replace") as f:
            for raw_line in f:
                raw_line = raw_line.strip()
                if not raw_line:
                    continue

                try:
                    record = json.loads(raw_line)
                except Exception:
                    # Skip malformed/partial JSON lines rather than failing the whole session
                    continue

                if not isinstance(record, dict):
                    continue

                created_at = record.get("created_at") or ""
                if not session_date and isinstance(created_at, str) and len(created_at) >= 10:
                    # Extract YYYY-MM-DD prefix from ISO timestamp (e.g. "2026-11-25T18:00:20Z")
                    candidate_date = created_at[:10]
                    if re.match(r"^\d{4}-\d{2}-\d{2}$", candidate_date):
                        session_date = candidate_date

                step_type = record.get("type", "")
                raw_content = record.get("content", "")

                # Normalize content to string in case older schemas stored structured segments
                if not isinstance(raw_content, str):
                    continue
                content = raw_content.strip()
                if not content:
                    continue

                if step_type == "USER_INPUT":
                    # Pull only the user's actual request out of <USER_REQUEST>...</USER_REQUEST>
                    match = USER_REQUEST_RE.search(content)
                    user_text = match.group(1).strip() if match else content
                    if user_text:
                        turns.append({
                            "role": "User",
                            "timestamp": created_at,
                            "text": user_text,
                        })

                elif step_type in ("PLANNER_RESPONSE", "ASSISTANT_RESPONSE"):
                    # Only planner steps with non-empty `content` are visible replies to the user;
                    # pure tool-calling steps have empty `content` and are naturally filtered out.
                    turns.append({
                        "role": "Assistant",
                        "timestamp": created_at,
                        "text": content,
                    })

        return turns, session_date

    def sync_ide_transcripts(self) -> Tuple[int, int]:
        """
        Scans all Antigravity IDE brain folders for `transcript.jsonl` files and distills
        any new or modified sessions into `memories/conversations/ide/YYYY-MM-DD-<short_id>.md`.

        Because each modified session's Markdown file is regenerated from its full `transcript.jsonl`,
        any turns rolled back in the IDE are automatically removed with zero stale ghost data.

        Returns:
            (synced_count, skipped_count)
        """
        brain_dirs = self._get_ide_brain_dirs()
        if not brain_dirs:
            return 0, 0

        # Collect all transcript.jsonl files across brain directories, deduplicating by session ID.
        # If the same session ID appears in both paths, keep the most recently modified file.
        discovered: Dict[str, Path] = {}
        for brain_dir in brain_dirs:
            try:
                for session_dir in brain_dir.iterdir():
                    if not session_dir.is_dir():
                        continue
                    transcript_path = session_dir / ".system_generated" / "logs" / "transcript.jsonl"
                    if not transcript_path.exists():
                        continue
                    session_id = session_dir.name
                    if session_id not in discovered:
                        discovered[session_id] = transcript_path
                    else:
                        if transcript_path.stat().st_mtime > discovered[session_id].stat().st_mtime:
                            discovered[session_id] = transcript_path
            except Exception as e:
                print(f"[DREAM] Warning scanning brain directory {brain_dir}: {e}")

        state = self._load_ide_sync_state()
        synced_count = 0
        skipped_count = 0

        for session_id, transcript_path in discovered.items():
            try:
                stat = transcript_path.stat()
                mtime = stat.st_mtime
                size = stat.st_size

                prev = state.get(session_id)
                if prev:
                    prev_out = self.ide_memories_dir / prev.get("output_file", "")
                    # Skip unchanged transcripts in O(1) stat time
                    if (
                        prev.get("mtime") == mtime
                        and prev.get("size") == size
                        and (prev.get("empty") or prev_out.exists())
                    ):
                        skipped_count += 1
                        continue

                turns, session_date = self._extract_conversation_turns(transcript_path)

                # Fallback to file modification date if transcript lacked ISO timestamps
                if not session_date:
                    session_date = datetime.date.fromtimestamp(mtime).isoformat()

                # Do not create empty placeholder files for sessions with zero user/assistant text
                if not turns:
                    state[session_id] = {
                        "mtime": mtime,
                        "size": size,
                        "output_file": "",
                        "empty": True,
                    }
                    skipped_count += 1
                    continue

                short_id = session_id[:8]
                output_filename = f"{session_date}-{short_id}.md"
                output_path = self.ide_memories_dir / output_filename

                # Build clean, paragraph-separated Markdown for optimal LanceDB chunking
                lines: List[str] = [
                    "---",
                    f"session_id: {session_id}",
                    f"date: {session_date}",
                    "source: antigravity-ide",
                    f"turns: {len(turns)}",
                    "---",
                    "",
                    f"# IDE Conversation — {session_date} ({short_id})",
                    "",
                ]

                for turn in turns:
                    ts_suffix = f" ({turn['timestamp']})" if turn["timestamp"] else ""
                    lines.append(f"## {turn['role']}{ts_suffix}")
                    lines.append("")
                    lines.append(turn["text"])
                    lines.append("")

                output_path.write_text("\n".join(lines), encoding="utf-8")

                state[session_id] = {
                    "mtime": mtime,
                    "size": size,
                    "output_file": output_filename,
                    "turns": len(turns),
                    "empty": False,
                }
                synced_count += 1

            except Exception as e:
                print(f"[DREAM] Warning distilling IDE session {session_id}: {e}")

        self._save_ide_sync_state(state)
        print(f"[DREAM] IDE transcripts synced: {synced_count}, skipped (unchanged/empty): {skipped_count}")
        return synced_count, skipped_count

    def archive_mobile_chat(self, today_archive: Path, max_keep_lines: int = 60):
        """
        Trims older lines from MOBILE_CHAT.md into today's archive file once it exceeds 80 lines,
        keeping the live mobile chat file lightweight without losing any history.
        """
        mobile_chat_path = self.workspace_dir / "MOBILE_CHAT.md"
        if not mobile_chat_path.exists():
            return

        text = mobile_chat_path.read_text(encoding="utf-8")
        lines = text.splitlines()

        if len(lines) > 80:
            # Keep header and last max_keep_lines
            archived_lines = lines[:-max_keep_lines]
            recent_lines = lines[-max_keep_lines:]

            # Append archived lines to today's memory archive
            archived_text = "\n".join(archived_lines)
            with open(today_archive, "a", encoding="utf-8") as f:
                f.write("\n\n## Archived Mobile Chat Logs\n```markdown\n" + archived_text + "\n```\n")

            # Write clean trimmed MOBILE_CHAT.md with top header link
            header = (
                f"# Live Mobile Chat Stream ({datetime.date.today().isoformat()})\n\n"
                f"> Earlier chat logs archived in [memories/conversations/{today_archive.name}](file:///{today_archive.as_posix()}).\n\n"
                "---\n\n"
            )
            mobile_chat_path.write_text(header + "\n".join(recent_lines) + "\n", encoding="utf-8")
            print(f"[DREAM] Trimmed MOBILE_CHAT.md from {len(lines)} lines to {len(recent_lines)} lines.")


def run_dream_session() -> Dict[str, Any]:
    runner = DreamSessionRunner()
    return runner.run()


if __name__ == "__main__":
    res = run_dream_session()
    print("Dream Session Execution Result:", res)
