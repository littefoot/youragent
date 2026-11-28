---
name: active-session-relay
description: Complete unified protocol and architecture for mobile session switching, sub-second prompt relaying, active session validation, and single-brain execution gating across IDE chat windows.
---

# Active Session Switching & Mobile Relay Unified Skill Protocol

## Overview
This unified skill documents the end-to-end architecture for switching to fresh chat context windows remotely from the Mobile UI or Desktop IDE while maintaining zero-latency, sub-second prompt execution without waking up inactive chat sessions.

---

## 1. Dynamic Session Switching Architecture

### Host & Mobile Sync
- **`SESSION_ID.txt`**: Workspace root file containing the active session UUID on Line 1, followed by a historical log/papertrail of all past session IDs (adhering to Rule 6 Zero Deletion & Legacy Archiving Protocol). `watch_mobile_chat.py` parses the first non-comment UUID.
- **`POST /api/session` Endpoint**: Mobile Dashboard tab sends `/api/session` requests to dynamically update `SESSION_ID.txt` on the host node.
- **Continuous Context Inheritance**: Because Kairos Agent state is stored in persistent workspace files (`MEMORY.md`, `USER.md`, `TODO.md`, and LanceDB vector DB), switching chat windows starts a fresh chat history while preserving 100% of past context and preferences!

---

## 2. Sub-Second Mobile Prompt Relay

### Stream File (`MOBILE_CHAT.md`)
- Append-only stream file used for phone/tablet chat communications over Tailscale mesh.
- When a user sends a prompt via Mobile Web UI, it appends the prompt along with the status tag `*⏳ [Awaiting IDE Agent Response...]*`.

### Reactive Listener (`watch_mobile_chat.py`)
- Arming command executed at the end of every turn:
  ```bash
  python watch_mobile_chat.py 31e2a2ee-ae5e-485d-ae95-5d65c13af918
  ```
- Polling loop checks `MOBILE_CHAT.md` every 0.5s for the awaiting status tag.

---

## 3. Session Isolation & Deep Sleep Protocol

### The Task Completion Message Mechanism
In Google Antigravity IDE, whenever *any* background task (`run_command`) terminates, the IDE delivers a task completion message to that task's parent conversation ID—waking up that window!

### The Deep Sleep Solution
Before exiting, `watch_mobile_chat.py` verifies its `bound_session_id` against `SESSION_ID.txt`:
```python
def is_session_active(bound_session_id):
    active_id = get_active_session_id()
    if not active_id:
        return True
    if not bound_session_id or bound_session_id != active_id:
        return False
    return True
```

- **Active Session Match (`bound_session_id == active_id`)**:
  Exits with code 0 (`sys.exit(0)`), triggering an instant task completion event that wakes up the active IDE chat window.

- **Inactive / Legacy Session (`bound_session_id != active_id`)**:
  Logs `Session X is inactive. Entering deep sleep.` and loops `time.sleep(3600)` infinitely without exiting. Because it **never terminates**, the IDE **never delivers a task completion message**, ensuring legacy chat windows stay 100% dormant!

---

## Folder Structure Summary
- **Main Skill File**: `skills/active-session-relay/active-session-relay-skill.md`
- **Sequence Diagram Example**: `skills/active-session-relay/examples/relay_flow.md`
- **Pitfall Analysis**: `skills/active-session-relay/pitfalls/unbound_fallback_bug.md`
- **Artifacts**: `skills/active-session-relay/artifacts/`
