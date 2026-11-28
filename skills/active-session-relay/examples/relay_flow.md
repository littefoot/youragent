# Example: Active Session Relay Workflow

```mermaid
sequenceDiagram
    participant Mobile as Mobile UI / Phone
    participant Server as FastAPI Server (:8000)
    participant Chat as MOBILE_CHAT.md
    participant Watcher as watch_mobile_chat.py
    participant Agent as Active IDE Session

    Mobile->>Server: POST /api/chat/send
    Server->>Chat: Append prompt + [Awaiting IDE Agent...]
    Watcher->>Chat: Detect status tag
    Watcher->>Watcher: Check SESSION_ID.txt == bound_id
    alt Active Session
        Watcher-->>Agent: sys.exit(0) [Triggers Wakeup]
        Agent->>Chat: Append Agent Response
        Agent->>Watcher: Launch fresh watcher
    else Inactive Session
        Watcher->>Watcher: time.sleep(3600) [Deep Sleep]
    end
```
