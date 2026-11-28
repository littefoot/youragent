"""
Kairos Event Gateway Plugin
Provides real-time SSE streaming, unified chat intake, dual-write backward compatibility, and conversation archiving.
"""
import asyncio
import json
import time
from pathlib import Path
from typing import Optional, Dict, Any, List
from fastapi import APIRouter, Request, HTTPException, Query
from fastapi.responses import StreamingResponse, JSONResponse
from pydantic import BaseModel

from .. import config
from ..event_bus import event_bus
from ..transcript_sync import transcript_sync

router = APIRouter()

class ChatPromptRequest(BaseModel):
    prompt: str
    sender: Optional[str] = "User"
    session_id: Optional[str] = None

@router.get("/api/events/stream")
async def stream_events(request: Request):
    """
    Server-Sent Events (SSE) endpoint for live streaming to Tailscale web/mobile clients.
    Yields structured JSON records in real-time with automatic keepalive heartbeat.
    """
    async def event_generator():
        subscriber = event_bus.subscribe()
        try:
            # Yield initial connection confirmation
            init_payload = {
                "type": "GATEWAY_CONNECTED",
                "timestamp": time.time(),
                "active_session": transcript_sync.get_active_session_id()
            }
            yield f"data: {json.dumps(init_payload)}\n\n"
            
            while True:
                # Check if client disconnected
                if await request.is_disconnected():
                    break
                    
                try:
                    # Wait for next event or 15s timeout for heartbeat
                    event = await asyncio.wait_for(subscriber.__anext__(), timeout=15.0)
                    yield f"data: {json.dumps(event)}\n\n"
                except (StopAsyncIteration, GeneratorExit):
                    break
                except asyncio.TimeoutError:
                    # Heartbeat ping
                    yield f": keepalive {time.time()}\n\n"
        except (asyncio.CancelledError, GeneratorExit, StopAsyncIteration):
            pass

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )

@router.get("/api/events/history")
async def get_event_history(limit: int = Query(50, ge=1, le=500), event_type: Optional[str] = None):
    """Returns recent events from the append-only event stream."""
    events = event_bus.get_recent_events(limit=limit, event_type=event_type)
    return {"status": "ok", "count": len(events), "events": events}

@router.post("/api/chat/submit")
async def submit_chat_prompt(req: ChatPromptRequest):
    """
    Receives prompt from Tailscale client.
    1. Appends to memories/events.jsonl via EventBus
    2. Dual-writes to MOBILE_CHAT.md & PENDING_PROMPTS.md for backward compatibility
    3. Broadcasts event over SSE stream
    """
    if not req.prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt cannot be empty")

    session_id = req.session_id or transcript_sync.get_active_session_id()
    now_iso = time.strftime("%Y-%m-%d %H:%M:%S", time.localtime())

    # 1. Emit to EventBus (Append-only JSONL)
    event_payload = {
        "sender": req.sender,
        "text": req.prompt,
        "timestamp_str": now_iso
    }
    record = await event_bus.emit("USER_PROMPT", event_payload, session_id=session_id)

    # 2. Dual-Write to MOBILE_CHAT.md for backward compatibility
    chat_file = config.WORKSPACE_DIR / "MOBILE_CHAT.md"
    try:
        append_text = f"\n\n**[{now_iso}] {req.sender}:**\n{req.prompt}\n\n*⏳ [Awaiting IDE Agent Response...]*\n"
        if chat_file.exists():
            with open(chat_file, "a", encoding="utf-8") as f:
                f.write(append_text)
        else:
            with open(chat_file, "w", encoding="utf-8") as f:
                f.write(f"# Kairos Mobile Chat Log\n{append_text}")
    except Exception as e:
        print(f"[GatewayPlugin] Error dual-writing to MOBILE_CHAT.md: {e}")

    # 3. Dual-Write to PENDING_PROMPTS.md
    pending_file = config.WORKSPACE_DIR / "PENDING_PROMPTS.md"
    try:
        with open(pending_file, "w", encoding="utf-8") as f:
            f.write(f"[{now_iso}] {req.prompt}\n")
    except Exception as e:
        print(f"[GatewayPlugin] Error writing PENDING_PROMPTS.md: {e}")

    return {
        "status": "ok",
        "message_id": record["id"],
        "session_id": session_id,
        "timestamp": record["iso"]
    }

@router.get("/api/conversations")
async def list_conversations():
    """Lists all conversation sessions mirrored in sovereign storage."""
    conversations_dir = config.WORKSPACE_DIR / "memories" / "conversations"
    if not conversations_dir.exists():
        return {"status": "ok", "conversations": []}

    results = []
    for p in conversations_dir.glob("*.jsonl"):
        stat = p.stat()
        results.append({
            "session_id": p.stem,
            "filename": p.name,
            "size_bytes": stat.st_size,
            "last_modified": stat.st_mtime,
            "is_active": p.stem == transcript_sync.get_active_session_id()
        })

    results.sort(key=lambda x: x["last_modified"], reverse=True)
    return {"status": "ok", "conversations": results}

@router.get("/api/conversations/{session_id}")
async def get_conversation_details(session_id: str, limit: int = Query(100, ge=1, le=1000)):
    """Retrieves the full trajectory steps for a specific conversation session."""
    target = config.WORKSPACE_DIR / "memories" / "conversations" / f"{session_id}.jsonl"
    if not target.exists():
        raise HTTPException(status_code=404, detail="Conversation session not found")

    steps = []
    try:
        with open(target, "r", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    try:
                        steps.append(json.loads(line.strip()))
                    except Exception:
                        pass
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reading conversation file: {e}")

    return {
        "status": "ok",
        "session_id": session_id,
        "total_steps": len(steps),
        "steps": steps[-limit:]
    }
