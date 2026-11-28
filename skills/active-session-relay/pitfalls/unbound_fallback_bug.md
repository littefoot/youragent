# Pitfall: Unbound Session Fallback Bug

## Gotcha
If `is_session_active(bound_session_id)` falls back to `True` when `bound_session_id` is `None` or omitted, legacy watcher scripts launched without arguments will evaluate as active and wake up old chat sessions.

## Prevention
Always enforce strict matching against `SESSION_ID.txt`:
```python
if not bound_session_id or bound_session_id != active_id:
    return False
```
And enter infinite deep sleep (`time.sleep(3600)`) so the background process never terminates or triggers task completion messages.
