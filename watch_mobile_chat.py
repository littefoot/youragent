#!/usr/bin/env python3
"""
watch_mobile_chat.py
====================

High-Level Intent:
------------------
Monitors `MOBILE_CHAT.md` for incoming mobile/tablet prompts and exits with
status code `0` as soon as a pending prompt (`[Awaiting IDE Agent Response...]`)
is detected for the active session, waking the Antigravity IDE agent loop.

Singleton & Stale-Watcher Protection:
-------------------------------------
To prevent zombie or duplicate `watch_mobile_chat.py` processes from accumulating
across turns or sessions:
  1. Writes the latest active watcher PID into `.mobile_watcher.pid`.
  2. On startup, terminates any older `watch_mobile_chat.py` OS process recorded
     in `.mobile_watcher.pid` (if still alive) so only 1 OS process polls disk.
"""

import os
import signal
import sys
import time

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CHAT_FILE = os.path.join(BASE_DIR, "MOBILE_CHAT.md")
SESSION_FILE = os.path.join(BASE_DIR, "SESSION_ID.txt")
PID_FILE = os.path.join(BASE_DIR, ".mobile_watcher.pid")


def claim_singleton_pid_slot() -> None:
    """
    Ensure only one OS-level `watch_mobile_chat.py` process actively polls at a time.
    If an older watcher PID is recorded in `.mobile_watcher.pid`, terminate it before
    recording the current process PID (`os.getpid()`).
    """
    current_pid = os.getpid()
    if os.path.exists(PID_FILE):
        try:
            with open(PID_FILE, "r", encoding="utf-8") as f:
                old_pid_str = f.read().strip()
            if old_pid_str.isdigit():
                old_pid = int(old_pid_str)
                if old_pid != current_pid:
                    os.kill(old_pid, signal.SIGTERM)
        except Exception:
            # Process already exited or permission denied; safe to ignore
            pass

    try:
        with open(PID_FILE, "w", encoding="utf-8") as f:
            f.write(str(current_pid))
    except Exception:
        pass


def get_active_session_id():
    """Read the currently bound active session ID from `SESSION_ID.txt`."""
    if os.path.exists(SESSION_FILE):
        try:
            with open(SESSION_FILE, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#"):
                        return line
        except Exception:
            pass
    return None


def is_session_active(bound_session_id):
    """Return True if `bound_session_id` matches the active session in `SESSION_ID.txt`."""
    active_id = get_active_session_id()
    if not active_id:
        return True
    if not bound_session_id or bound_session_id != active_id:
        return False
    return True


def has_pending_user_prompt():
    """Check the last 3 non-empty lines of `MOBILE_CHAT.md` for the awaiting-response marker."""
    if not os.path.exists(CHAT_FILE):
        return False
    try:
        with open(CHAT_FILE, "r", encoding="utf-8") as f:
            content = f.read().strip()
        lines = [line.strip() for line in content.splitlines() if line.strip()]
        if not lines:
            return False
        for line in lines[-3:]:
            if line in ("*⏳ [Awaiting IDE Agent Response...]*", "[Awaiting IDE Agent Response...]"):
                return True
        return False
    except Exception:
        return False


def main():
    claim_singleton_pid_slot()
    bound_session_id = sys.argv[1].strip() if len(sys.argv) > 1 else None
    active_id = get_active_session_id()

    print(
        f"Monitoring {CHAT_FILE} for incoming mobile prompts "
        f"(PID: {os.getpid()}, Bound: {bound_session_id}, Active: {active_id})..."
    )
    sys.stdout.flush()

    # If this watcher process is NOT bound to the currently active session, sleep quietly
    if not is_session_active(bound_session_id):
        print(f"[DEEP SLEEP] Session {bound_session_id} is inactive (Active: {active_id}). Sleeping infinitely.")
        sys.stdout.flush()
        while True:
            time.sleep(3600)

    # If a pending prompt is present at startup, trigger exit ONLY if active session matches
    if has_pending_user_prompt():
        print(f"EVENT_TRIGGER: Pending prompt detected for active session ({bound_session_id})! Exiting watcher.")
        sys.stdout.flush()
        sys.exit(0)

    # Poll file content for [Awaiting IDE Agent Response...] tag
    while True:
        time.sleep(0.5)
        if not is_session_active(bound_session_id):
            print(f"[DEEP SLEEP] Active session changed to {get_active_session_id()}. Sleeping infinitely.")
            sys.stdout.flush()
            while True:
                time.sleep(3600)

        if has_pending_user_prompt():
            print(f"EVENT_TRIGGER: New pending mobile prompt detected for active session ({bound_session_id})! Exiting watcher.")
            sys.stdout.flush()
            sys.exit(0)


if __name__ == "__main__":
    main()
