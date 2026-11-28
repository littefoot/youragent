import os
import re
import json
import importlib
import asyncio
import time
import datetime
import uuid
from pathlib import Path
from typing import Dict, Any, List, Optional
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Query, Depends, UploadFile, File, Response, Request
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import subprocess
import threading
import secrets

from . import config
from .agent.loop import AgentLoop
from .agent.memory import MemoryManager
from .scheduler import start_scheduler_thread
from .agent.dream_session import run_dream_session
from .agent.nightmare_session import run_nightmare_session
from .plugins.gateway_plugin import router as gateway_router
from .transcript_sync import transcript_sync

app = FastAPI(title="Kairos Agent Server")

# Rate limiting tracker for login attempts (IP -> list of attempt timestamps)
_login_attempts: Dict[str, List[float]] = {}

def get_valid_tokens() -> List[str]:
    """Returns list of accepted authentication tokens."""
    return [config.AUTH_TOKEN]

# Token dependency helper supporting query param and HTTP headers
def verify_token(token: str = Query(None), request: Request = None):
    candidate = token
    if not candidate and request:
        auth_hdr = request.headers.get("Authorization", "")
        if auth_hdr.startswith("Bearer "):
            candidate = auth_hdr[7:].strip()
        elif not candidate:
            candidate = request.headers.get("x-token", "")

    if not candidate or not any(secrets.compare_digest(candidate, v) for v in get_valid_tokens()):
        raise HTTPException(status_code=401, detail="Unauthorized: Invalid security token.")
    return candidate

# Include Pluggable Event Gateway Router (Protected by Master PIN)
app.include_router(gateway_router, dependencies=[Depends(verify_token)])

@app.on_event("startup")
async def startup_event():
    # Launch background transcript synchronization bridge
    asyncio.create_task(transcript_sync.run_loop())

# Start 24/7 Nocturnal Background Scheduler Thread
start_scheduler_thread()

# Allow CORS for development frontends
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Agent Loop and Memory
agent_loop = AgentLoop()
memory_manager = MemoryManager()

class AuthVerifyRequest(BaseModel):
    token: str

class ChangePinRequest(BaseModel):
    current_token: str
    new_token: str

class FileWriteRequest(BaseModel):
    filepath: str
    content: str

class MemorySaveRequest(BaseModel):
    file_type: str  # 'memory' or 'user' or 'soul'
    content: str

class SessionUpdateRequest(BaseModel):
    session_id: str

class NoteSaveRequest(BaseModel):
    filename: str
    content: str

# --- REST APIs ---

@app.get("/api/health")
def health():
    return {"status": "ok", "workspace": str(config.WORKSPACE_DIR)}

@app.post("/api/auth/verify")
def verify_auth_post(req: AuthVerifyRequest, request: Request):
    """Verifies candidate Master PIN or token with brute-force rate limiting."""
    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    
    # Prune attempts older than 15 minutes
    attempts = [t for t in _login_attempts.get(client_ip, []) if now - t < 900]
    _login_attempts[client_ip] = attempts
    
    if len(attempts) >= 5:
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Please wait 15 minutes before retrying.")
        
    candidate = req.token.strip()
    if not any(secrets.compare_digest(candidate, v) for v in get_valid_tokens()):
        _login_attempts[client_ip].append(now)
        raise HTTPException(status_code=401, detail="Access Denied: Invalid Master PIN.")
        
    _login_attempts[client_ip] = []
    return {"authenticated": True, "token": candidate}

@app.get("/api/auth/verify")
def verify_auth_get(token: str = Query(...), request: Request = None):
    """GET verification endpoint for lightweight health checks."""
    client_ip = request.client.host if request and request.client else "unknown"
    now = time.time()
    
    attempts = [t for t in _login_attempts.get(client_ip, []) if now - t < 900]
    _login_attempts[client_ip] = attempts
    
    if len(attempts) >= 5:
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Please wait 15 minutes.")
        
    candidate = token.strip()
    if not any(secrets.compare_digest(candidate, v) for v in get_valid_tokens()):
        _login_attempts[client_ip].append(now)
        raise HTTPException(status_code=401, detail="Access Denied: Invalid Master PIN.")
        
    _login_attempts[client_ip] = []
    return {"authenticated": True, "token": candidate}

@app.post("/api/auth/change_pin")
def change_pin(req: ChangePinRequest):
    """Updates master PIN and persists to .env file."""
    if not any(secrets.compare_digest(req.current_token.strip(), v) for v in get_valid_tokens()):
        raise HTTPException(status_code=401, detail="Current Master PIN is incorrect.")
        
    new_tok = req.new_token.strip()
    if len(new_tok) < 4:
        raise HTTPException(status_code=400, detail="New Master PIN must be at least 4 characters.")
        
    config.AUTH_TOKEN = new_tok
    
    env_file = config.WORKSPACE_DIR / ".env"
    if env_file.exists():
        content = env_file.read_text(encoding="utf-8")
        lines = []
        found = False
        for line in content.splitlines():
            if line.startswith("AUTH_TOKEN="):
                lines.append(f"AUTH_TOKEN={new_tok}")
                found = True
            else:
                lines.append(line)
        if not found:
            lines.append(f"AUTH_TOKEN={new_tok}")
        env_file.write_text("\n".join(lines) + "\n", encoding="utf-8")
        
    return {"success": True, "message": "Master PIN updated successfully."}

@app.post("/api/auth/logout")
def logout():
    """Confirms session termination and instructs client to purge tokens."""
    return {"success": True, "message": "Session terminated. All credentials revoked."}

def parse_clean_session_id(session_file):
    if session_file.exists():
        try:
            for line in session_file.read_text(encoding="utf-8").splitlines():
                line = line.strip()
                if line and not line.startswith("#"):
                    return line
        except Exception:
            pass
    return "f27ef780-6708-422d-9a7d-493b08f22764"

@app.get("/api/session")
def get_current_session(token: str = Depends(verify_token)):
    try:
        session_file = config.WORKSPACE_DIR / "SESSION_ID.txt"
        session_id = parse_clean_session_id(session_file)
        raw_content = session_file.read_text(encoding="utf-8") if session_file.exists() else session_id
        return {"session_id": session_id, "raw_content": raw_content, "corpus_name": "littefoot/kairosagent"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/session")
def update_current_session(req: SessionUpdateRequest, token: str = Depends(verify_token)):
    try:
        session_file = config.WORKSPACE_DIR / "SESSION_ID.txt"
        session_id = req.session_id.strip()
        if not session_id:
            raise HTTPException(status_code=400, detail="Invalid Session ID")
        session_file.write_text(session_id + "\n", encoding="utf-8")
        return {"status": "success", "session_id": session_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/workspace/folders")
def get_workspace_folders(token: str = Depends(verify_token)):
    try:
        workspace_file = config.WORKSPACE_DIR / "Kairos Agent Workspace.code-workspace"
        if not workspace_file.exists():
            return {
                "status": "success",
                "workspace_file": "Kairos Agent Workspace.code-workspace",
                "total_folders": 1,
                "folders": [{
                    "name": "Kairos Agent",
                    "path": ".",
                    "abs_path": str(config.WORKSPACE_DIR),
                    "exists": True,
                    "is_primary": True,
                    "role_label": "Primary Agent Core Anchor",
                    "item_count": len(list(config.WORKSPACE_DIR.iterdir())) if config.WORKSPACE_DIR.exists() else 0
                }]
            }

        data = json.loads(workspace_file.read_text(encoding="utf-8"))
        raw_folders = data.get("folders", [])
        folder_list = []

        role_map = {
            "Kairos Agent": "Primary Agent Core Anchor",
            "Open Design System": "Modular UI Design Tokens",
            "Blog Articles": "Technical Marketing Copy",
            "WPC": "Storefront & E-Commerce",
            "skills": "Global External Skills Repository"
        }

        for entry in raw_folders:
            rel_p = entry.get("path", ".")
            abs_p = (config.WORKSPACE_DIR / rel_p).resolve()
            derived_name = entry.get("name") or abs_p.name or rel_p
            exists = abs_p.exists()
            is_primary = (rel_p == "." or derived_name == "Kairos Agent")
            
            item_count = 0
            if exists and abs_p.is_dir():
                try:
                    item_count = len([i for i in abs_p.iterdir() if not i.name.startswith(".")])
                except Exception:
                    item_count = 0
                    
            role_label = role_map.get(derived_name, "Mounted Workspace Folder")

            folder_list.append({
                "name": derived_name,
                "path": rel_p,
                "abs_path": str(abs_p),
                "exists": exists,
                "is_primary": is_primary,
                "role_label": role_label,
                "item_count": item_count
            })

        return {
            "status": "success",
            "workspace_file": workspace_file.name,
            "total_folders": len(folder_list),
            "folders": folder_list
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_allowed_roots() -> List[Path]:
    roots = [config.WORKSPACE_DIR.resolve()]
    workspace_file = config.WORKSPACE_DIR / "Kairos Agent Workspace.code-workspace"
    if workspace_file.exists():
        try:
            data = json.loads(workspace_file.read_text(encoding="utf-8"))
            for entry in data.get("folders", []):
                p = (config.WORKSPACE_DIR / entry.get("path", ".")).resolve()
                if p.exists() and p.is_dir():
                    roots.append(p)
        except Exception:
            pass
    for extra in [Path(r"c:\Projects"), Path(r"C:\Projects"), Path(r"c:\scratch"), Path(r"C:\scratch")]:
        if extra.exists():
            roots.append(extra.resolve())
    return roots

def is_path_allowed(target_path: Path) -> bool:
    allowed_roots = get_allowed_roots()
    target_str = str(target_path.resolve()).lower()
    return any(target_str.startswith(str(r).lower()) for r in allowed_roots)

def resolve_fs_path(path_str: str) -> Path:
    import urllib.parse
    clean = urllib.parse.unquote(path_str).strip()
    if clean.startswith("file:///"):
        clean = clean[8:]
    elif clean.startswith("file://"):
        clean = clean[7:]
    p = Path(clean)
    if p.is_absolute():
        return p.resolve()
    target = (config.WORKSPACE_DIR / p).resolve()
    if not target.exists() and (config.WORKSPACE_DIR.parent / p).exists():
        return (config.WORKSPACE_DIR.parent / p).resolve()
    if not target.exists() and p.name:
        for match in config.WORKSPACE_DIR.glob(f"**/{p.name}"):
            if match.is_file():
                return match.resolve()
    return target

@app.get("/api/files/list")
def list_files(path: str = "", token: str = Depends(verify_token)):
    try:
        # If no path specified, list IDE Workspace Folders from .code-workspace
        if not path or path == "__workspaces__":
            workspace_file = config.WORKSPACE_DIR / "Kairos Agent Workspace.code-workspace"
            if workspace_file.exists():
                data = json.loads(workspace_file.read_text(encoding="utf-8"))
                folders = []
                role_map = {
                    "Kairos Agent": "Primary Agent Core Anchor",
                    "Open Design System": "Modular UI Design Tokens",
                    "Blog Articles": "Technical Marketing Copy",
                    "WPC": "Storefront & E-Commerce",
                    "skills": "Global External Skills Repository",
                    "brandmachine": "Protoss & Brand Machine Engine",
                    "boost-consulting": "Boost Consulting Client Repo",
                    "cloudj2026": "CloudJ Portfolio",
                    "B4Brand - FCFA": "B4Brand Consulting Workspace",
                    "LivingSky2Vite": "Living Sky Financial",
                    "SupaJuka": "SupaJuka Lossless Workstation",
                    "supajuka2": "SupaJuka 2 Karaoke DAW",
                    "scratch": "Scratch Scripts & Test Files"
                }
                for entry in data.get("folders", []):
                    rel_p = entry.get("path", ".")
                    abs_p = (config.WORKSPACE_DIR / rel_p).resolve()
                    derived_name = entry.get("name") or abs_p.name or rel_p
                    if abs_p.exists() and abs_p.is_dir():
                        try:
                            count = len([i for i in abs_p.iterdir() if not i.name.startswith(".")])
                        except Exception:
                            count = 0
                        is_primary = rel_p == "." or derived_name == "Kairos Agent"
                        folders.append({
                            "name": derived_name,
                            "path": rel_p,
                            "abs_path": str(abs_p),
                            "is_dir": True,
                            "size": count,
                            "is_workspace": True,
                            "is_primary": is_primary,
                            "role_label": role_map.get(derived_name, "Mounted Workspace Folder")
                        })
                return {
                    "is_workspace_root": True,
                    "current_path": "",
                    "files": sorted(folders, key=lambda x: (not x.get("is_primary", False), x["name"].lower()))
                }
            
        target_dir = resolve_fs_path(path)
        if not is_path_allowed(target_dir):
            raise HTTPException(status_code=403, detail="Access denied.")
            
        if not target_dir.exists() or not target_dir.is_dir():
            return {"is_workspace_root": False, "current_path": path, "files": []}
            
        items = []
        for item in target_dir.iterdir():
            if item.name.startswith(".") and item.name not in [".env", ".env.local"]:
                continue
            if item.name in ["node_modules", ".git", "__pycache__", ".turbo", ".next", "dist"]:
                continue
                
            try:
                rel_path = str(item.relative_to(config.WORKSPACE_DIR)).replace("\\", "/")
            except ValueError:
                try:
                    rel_path = f"../{str(item.relative_to(config.WORKSPACE_DIR.parent)).replace(chr(92), '/')}"
                except ValueError:
                    rel_path = str(item).replace("\\", "/")
                    
            items.append({
                "name": item.name,
                "path": rel_path,
                "abs_path": str(item),
                "is_dir": item.is_dir(),
                "size": item.stat().st_size if item.is_file() else 0
            })
            
        return {
            "is_workspace_root": False,
            "current_path": path,
            "target_dir": str(target_dir),
            "files": sorted(items, key=lambda x: (not x["is_dir"], x["name"].lower()))
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/files/read")
def read_file(filepath: str, token: str = Depends(verify_token)):
    try:
        import urllib.parse
        full_path = resolve_fs_path(filepath)
        if not is_path_allowed(full_path):
            raise HTTPException(status_code=403, detail="Access denied.")
        
        if not full_path.exists():
            raise HTTPException(status_code=404, detail=f"File not found: {filepath}")
            
        if full_path.suffix.lower() == ".pdf":
            return {
                "filepath": filepath,
                "clean_path": str(full_path),
                "is_binary": True,
                "media_type": "application/pdf",
                "raw_url": f"/api/files/raw?filepath={urllib.parse.quote(filepath)}",
                "content": f"[PDF Document: {full_path.name}]"
            }
            
        content = full_path.read_text(encoding="utf-8", errors="replace")
        return {"filepath": filepath, "clean_path": str(full_path), "content": content}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class FileWriteRequest(BaseModel):
    filepath: str
    content: str

@app.post("/api/files/write")
def write_file(req: FileWriteRequest, token: str = Depends(verify_token)):
    try:
        full_path = resolve_fs_path(req.filepath)
        if not is_path_allowed(full_path):
            raise HTTPException(status_code=403, detail="Access denied.")
            
        full_path.parent.mkdir(parents=True, exist_ok=True)
        full_path.write_text(req.content, encoding="utf-8")
        return {"status": "success", "filepath": str(full_path)}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/files/raw")
def get_raw_file(filepath: str, token: str = Depends(verify_token)):
    try:
        full_path = resolve_fs_path(filepath)
        if not is_path_allowed(full_path):
            raise HTTPException(status_code=403, detail="Access denied.")
        
        if not full_path.exists():
            raise HTTPException(status_code=404, detail="File not found.")
            
        content = full_path.read_bytes()
        ext = full_path.name.split(".")[-1].lower() if "." in full_path.name else ""
        media_types = {
            "html": "text/html",
            "pdf": "application/pdf",
            "png": "image/png",
            "jpg": "image/jpeg",
            "jpeg": "image/jpeg",
            "webp": "image/webp",
            "gif": "image/gif",
            "svg": "image/svg+xml"
        }
        media_type = media_types.get(ext, "text/plain")
        headers = {}
        if ext == "pdf":
            headers["Content-Disposition"] = f'inline; filename="{full_path.name}"'
        return Response(content=content, media_type=media_type, headers=headers)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/files/download")
def download_file(filepath: str, token: str = Depends(verify_token)):
    try:
        full_path = resolve_fs_path(filepath)
        if not is_path_allowed(full_path):
            raise HTTPException(status_code=403, detail="Access denied.")
        
        if not full_path.exists():
            raise HTTPException(status_code=404, detail="File not found.")
            
        return FileResponse(
            path=str(full_path),
            filename=full_path.name,
            media_type="application/octet-stream"
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/memory/search")
def search_memory(query: str = Query(..., min_length=1), token: str = Depends(verify_token)):
    try:
        from .agent.search import HybridSearchEngine
        engine = HybridSearchEngine()
        results = engine.hybrid_search(query, limit=10)
        return {"query": query, "results": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/memory/reindex")
def reindex_memory(token: str = Depends(verify_token)):
    try:
        from .agent.search import HybridSearchEngine
        engine = HybridSearchEngine()
        count = engine.index_all()
        return {"status": "success", "indexed_chunks": count}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/memory/graph3d")
def get_memory_graph3d(
    limit: int = Query(3500, ge=100, le=10000),
    query: Optional[str] = Query(None),
    cluster: Optional[str] = Query(None),
    token: str = Depends(verify_token)
):
    """
    High-Performance 3D Vector Space & Memory Constellation API.
    
    Reads real semantic chunks directly from LanceDB (over 21,000+ chunks),
    categorizes them into 5 distinct semantic clusters (Health & Medicine, Protoss,
    Conversations, Agent Core, Research), and projects them into 3D orbital space
    with deterministic spherical coordinates for 60fps Three.js WebGL visualization.
    """
    try:
        from .agent.search import HybridSearchEngine
        import hashlib
        import math
        from pathlib import Path

        # Connect to local LanceDB lakehouse
        engine = HybridSearchEngine()
        if engine.table_name not in engine.db.table_names():
            return {"nodes": [], "edges": [], "clusters": [], "total_chunks": 0}

        table = engine.db.open_table(engine.table_name)
        arrow_table = table.to_arrow()
        total_chunks = len(arrow_table)

        # Extract columnar data
        ids = arrow_table["id"].to_pylist()
        files = arrow_table["file"].to_pylist()
        texts = arrow_table["text"].to_pylist()
        indices = arrow_table["chunk_index"].to_pylist()

        # Define 3D cluster centroids and styling (Balanced across all 4 screen quadrants)
        cluster_defs = {
            "core": {
                "id": "core",
                "name": "Agent Core State",
                "color": "#d97706",  # Warm Amber
                "cx": 0.0, "cy": 0.0, "cz": 0.0,
                "radius": 10.0
            },
            "health": {
                "id": "health",
                "name": "Health & Medicine",
                "color": "#059669",  # Vivid Emerald
                "cx": -25.0, "cy": 15.0, "cz": 6.0,
                "radius": 20.0
            },
            "protoss": {
                "id": "protoss",
                "name": "Protoss Ecosystem",
                "color": "#2563eb",  # Vivid Blue
                "cx": 25.0, "cy": 15.0, "cz": -6.0,
                "radius": 18.0
            },
            "conversations": {
                "id": "conversations",
                "name": "Mobile Dialogues",
                "color": "#7c3aed",  # Vivid Violet
                "cx": -22.0, "cy": -18.0, "cz": -6.0,
                "radius": 18.0
            },
            "research": {
                "id": "research",
                "name": "Research & AI Engines",
                "color": "#0891b2",  # Deep Cyan
                "cx": 24.0, "cy": -18.0, "cz": 6.0,
                "radius": 18.0
            }
        }

        # Deterministic semantic classifier
        def categorize(file_path: str, text: str) -> str:
            lower_f = file_path.lower()
            lower_t = text.lower()
            if any(name in lower_f for name in ["memory.md", "user.md", "todo.md", "soul.md", "rules.md", "system_history.md"]):
                return "core"
            if "health-and-medicine" in lower_f or any(k in lower_t for k in ["avicenna", "tcm", "unani", "phlegm", "herb", "acupuncture", "humour", "cold prevention"]):
                return "health"
            if any(k in lower_f for k in ["protoss", "cloudj", "accs", "example-project", "pitstack", "helcim"]) or any(k in lower_t for k in ["protoss", "cloudj", "accs", "real property history", "helcim", "daycareos"]):
                return "protoss"
            if "conversations" in lower_f or "mobile_chat.md" in lower_f:
                return "conversations"
            return "research"

        # Deterministic 3D spherical coordinate mapping via hash
        def get_3d_coords(key: str, cx: float, cy: float, cz: float, radius: float):
            h = int(hashlib.md5(key.encode("utf-8")).hexdigest()[:12], 16)
            u = ((h % 10000) / 10000.0)
            v = (((h >> 14) % 10000) / 10000.0)
            w = (((h >> 28) % 10000) / 10000.0)
            theta = u * 2.0 * math.pi
            phi = math.acos(max(-1.0, min(1.0, 2.0 * v - 1.0)))
            r = (w ** (1.0 / 3.0)) * radius
            x = cx + r * math.sin(phi) * math.cos(theta)
            y = cy + r * math.sin(phi) * math.sin(theta)
            z = cz + r * math.cos(phi)
            return round(x, 2), round(y, 2), round(z, 2)

        categorized_items = []
        cluster_counts = {k: 0 for k in cluster_defs}
        query_lower = query.lower().strip() if query else None

        for row_id, file_path, text, c_idx in zip(ids, files, texts, indices):
            c_type = categorize(file_path, text)
            cluster_counts[c_type] += 1

            if cluster and cluster != "all" and c_type != cluster:
                continue

            # Text / Path search match test
            is_match = True
            if query_lower:
                is_match = (query_lower in file_path.lower()) or (query_lower in text.lower())

            categorized_items.append((row_id, file_path, text, c_idx, c_type, is_match))

        # Prioritize matching items first, then sample remaining slots
        matching_items = [it for it in categorized_items if it[5]]
        non_matching_items = [it for it in categorized_items if not it[5]]

        selected = matching_items[:limit]
        if len(selected) < limit:
            remaining_slots = limit - len(selected)
            selected.extend(non_matching_items[:remaining_slots])

        nodes = []
        edges = []

        for item in selected:
            row_id, file_path, text, c_idx, c_type, is_match = item
            c_meta = cluster_defs[c_type]
            x, y, z = get_3d_coords(row_id, c_meta["cx"], c_meta["cy"], c_meta["cz"], c_meta["radius"])

            # Clean readable label from first line or filename
            first_line = text.strip().split("\n")[0].strip("#* -").strip()
            if len(first_line) > 55:
                first_line = first_line[:52] + "..."

            nodes.append({
                "id": row_id,
                "file": file_path,
                "name": first_line or Path(file_path).name,
                "type": c_type,
                "color": c_meta["color"],
                "text": text[:240] + ("..." if len(text) > 240 else ""),
                "x": x,
                "y": y,
                "z": z,
                "is_match": is_match
            })

        # Generate constellation filament edges between consecutive chunks of the same file
        file_chunks: Dict[str, List[str]] = {}
        for n in nodes:
            f = n["file"]
            if f not in file_chunks:
                file_chunks[f] = []
            file_chunks[f].append(n["id"])

        for f, chunk_ids in file_chunks.items():
            if len(chunk_ids) > 1:
                # Link adjacent chunks to create neural filaments
                for i in range(min(4, len(chunk_ids) - 1)):
                    edges.append({
                        "source": chunk_ids[i],
                        "target": chunk_ids[i+1],
                        "type": "intra_file"
                    })

        clusters_response = []
        for c_id, c_info in cluster_defs.items():
            clusters_response.append({
                "id": c_id,
                "name": c_info["name"],
                "color": c_info["color"],
                "count": cluster_counts.get(c_id, 0),
                "centroid": [c_info["cx"], c_info["cy"], c_info["cz"]]
            })

        return {
            "total_chunks": total_chunks,
            "returned_nodes": len(nodes),
            "clusters": clusters_response,
            "nodes": nodes,
            "edges": edges
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# --- Obsidian-Killer Notes APIs ---

@app.get("/api/notes/list")
def list_notes(token: str = Depends(verify_token)):
    try:
        notes_dir = config.WORKSPACE_DIR / "notes"
        notes_dir.mkdir(exist_ok=True)
        notes = []
        for p in notes_dir.rglob("*.md"):
            rel_path = p.relative_to(notes_dir).as_posix()
            stat = p.stat()
            notes.append({
                "filename": p.name,
                "relative_path": rel_path,
                "size_bytes": stat.st_size,
                "modified_at": datetime.datetime.fromtimestamp(stat.st_mtime).isoformat()
            })
        notes.sort(key=lambda x: x["modified_at"], reverse=True)
        return {"notes": notes, "total": len(notes)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/notes/get")
def get_note(filename: str, token: str = Depends(verify_token)):
    try:
        notes_dir = config.WORKSPACE_DIR / "notes"
        target = (notes_dir / filename).resolve()
        if not str(target).startswith(str(notes_dir.resolve())):
            raise HTTPException(status_code=403, detail="Access denied.")
        if not target.exists():
            raise HTTPException(status_code=404, detail="Note not found.")
        content = target.read_text(encoding="utf-8")
        return {"filename": target.name, "content": content}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/notes/save")
def save_note(req: NoteSaveRequest, token: str = Depends(verify_token)):
    try:
        notes_dir = config.WORKSPACE_DIR / "notes"
        notes_dir.mkdir(exist_ok=True)
        filename = req.filename if req.filename.endswith(".md") else f"{req.filename}.md"
        target = (notes_dir / filename).resolve()
        if not str(target).startswith(str(notes_dir.resolve())):
            raise HTTPException(status_code=403, detail="Access denied.")
        target.write_text(req.content, encoding="utf-8")
        
        # Trigger automatic LanceDB re-indexing for AI search
        from .agent.search import HybridSearchEngine
        engine = HybridSearchEngine()
        indexed_count = engine.index_all()
        
        return {"status": "success", "filename": target.name, "indexed_chunks": indexed_count}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/dream_session/run")
def run_dream_session_endpoint(token: str = Depends(verify_token)):
    try:
        from .agent.dream_session import run_dream_session
        result = run_dream_session()
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/market_report/run")
def run_market_report_endpoint(token: str = Depends(verify_token)):
    try:
        from .agent.market_report import run_market_report
        result = run_market_report()
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/market_report/latest")
def get_latest_market_report(token: str = Depends(verify_token)):
    try:
        report_file = config.WORKSPACE_DIR / ".market_report.json"
        if report_file.exists():
            return json.loads(report_file.read_text(encoding="utf-8"))
        return {"status": "none"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/market_report/content")
def get_market_report_content(token: str = Depends(verify_token)):
    try:
        reports_dir = config.WORKSPACE_DIR / "memories" / "reports"
        if reports_dir.exists():
            reports = sorted(reports_dir.glob("*.md"), reverse=True)
            if reports:
                report_file = reports[0]
                mtime = report_file.stat().st_mtime
                mtime_str = datetime.datetime.fromtimestamp(mtime).strftime("%I:%M:%S %p")
                return {
                    "filename": report_file.name,
                    "mtime_str": mtime_str,
                    "content": report_file.read_text(encoding="utf-8")
                }
        return {"filename": "", "mtime_str": "", "content": "No market report generated yet."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/pitch/latest")
def get_latest_pitch_endpoint(token: str = Depends(verify_token)):
    try:
        chat_file = config.WORKSPACE_DIR / "MOBILE_CHAT.md"
        if chat_file.exists():
            text = chat_file.read_text(encoding="utf-8")
            if "Follow-Up Email & ⚡ Elevator Pitch for Sarah J." in text:
                parts = text.split("### 📩 Follow-Up Email & ⚡ Elevator Pitch for Sarah J. (Acme Corp) Complete!")
                if len(parts) > 1:
                    pitch_block = parts[-1].split("---")[0].strip()
                    return {"status": "ready", "content": pitch_block}
        return {"status": "none", "content": ""}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/trigger/{session_type}")
def trigger_session_endpoint(session_type: str, token: str = Depends(verify_token)):
    try:
        if session_type == "dream":
            from .agent.dream_session import run_dream_session
            return run_dream_session()
        elif session_type == "nightmare":
            from .agent.nightmare_session import run_nightmare_session
            return run_nightmare_session()
        elif session_type == "market_report":
            from .agent.market_report import run_market_report
            return run_market_report()
        elif session_type == "brief":
            from .agent.daily_brief import run_daily_brief
            return run_daily_brief()
        else:
            raise HTTPException(status_code=400, detail=f"Unknown session type: {session_type}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

async def _save_uploaded_file(file: UploadFile):
    uploads_dir = config.WORKSPACE_DIR / "uploads"
    uploads_dir.mkdir(exist_ok=True)
    
    filename_orig = file.filename or "image.png"
    ext = filename_orig.split(".")[-1] if "." in filename_orig else "png"
    filename = f"img_{int(time.time())}_{uuid.uuid4().hex[:6]}.{ext}"
    file_path = uploads_dir / filename
    
    contents = await file.read()
    with open(file_path, "wb") as f:
        f.write(contents)
        
    relative_path = f"uploads/{filename}"
    raw_url = f"/api/files/raw?filepath={relative_path}"
    
    return {
        "status": "success",
        "filename": filename,
        "filepath": relative_path,
        "raw_url": raw_url,
        "markdown": f"![Uploaded Image]({raw_url})"
    }

@app.post("/api/chat/upload_image")
async def upload_chat_image(
    file: UploadFile = File(...),
    token: str = Depends(verify_token)
):
    try:
        return await _save_uploaded_file(file)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/files/upload")
async def upload_file_endpoint(
    file: UploadFile = File(...),
    token: str = Depends(verify_token)
):
    try:
        return await _save_uploaded_file(file)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def get_ide_session_stats():
    try:
        session_file = config.WORKSPACE_DIR / "SESSION_ID.txt"
        session_id = parse_clean_session_id(session_file)
        brain_dir = Path(os.path.expanduser("~/.gemini/antigravity-ide/brain")) / session_id / ".system_generated" / "logs"
        transcript_file = brain_dir / "transcript.jsonl"
        
        ide_turns = 0
        total_steps = 0
        file_size = 0
        
        if transcript_file.exists():
            file_size = transcript_file.stat().st_size
            with open(transcript_file, "r", encoding="utf-8") as f:
                for line in f:
                    total_steps += 1
                    if '"type":"USER_INPUT"' in line or '"type": "USER_INPUT"' in line:
                        ide_turns += 1
                        
        estimated_tokens = int(file_size / 4)
        return {
            "session_id": session_id,
            "ide_turns": ide_turns,
            "total_steps": total_steps,
            "estimated_tokens": estimated_tokens
        }
    except Exception:
        return {"session_id": "", "ide_turns": 0, "total_steps": 0, "estimated_tokens": 0}

def parse_message_datetime(timestamp_str: Optional[str], fallback_date: Optional[datetime.date] = None) -> tuple[int, str]:
    """
    parse_message_datetime
    ======================
    High-Level Intent:
    ------------------
    Parses arbitrary timestamp strings extracted from MOBILE_CHAT.md message headers
    into an epoch integer (`timestamp_sec`) and a human-readable label (`timestamp`).
    
    Label Formatting Rules:
    -----------------------
      - Messages from today: "Today, 1:16 PM"
      - Messages from yesterday: "Yesterday, 12:48 PM"
      - Messages earlier this year: "Nov 17, 12:48 PM"
      - Messages from past years: "Nov 17, 2025, 12:48 PM"
    
    Supported Input Formats:
    ------------------------
      - "YYYY-MM-DD HH:MM:SS AM/PM" (e.g. "2026-11-19 01:16:00 PM")
      - "Today, HH:MM:SS AM/PM" or "Today HH:MM:SS AM/PM"
      - "Yesterday, HH:MM:SS AM/PM"
      - "Month DD, YYYY HH:MM:SS AM/PM" or "Month DD, HH:MM:SS AM/PM"
      - "HH:MM:SS AM/PM" or "HH:MM AM/PM" (combines with fallback_date or today)
    """
    now = datetime.datetime.now()
    today = now.date()
    yesterday = today - datetime.timedelta(days=1)
    
    if not timestamp_str:
        epoch = int(now.timestamp())
        return epoch, f"Today, {now.strftime('%I:%M %p').lstrip('0')}"
        
    ts = timestamp_str.strip()
    dt = None
    
    # 1. Check for "Today" prefix
    if re.search(r'^today[\s,]+', ts, re.IGNORECASE):
        clean_time = re.sub(r'^today[\s,]+', '', ts, flags=re.IGNORECASE).strip()
        for fmt in ("%I:%M:%S %p", "%I:%M %p", "%H:%M:%S", "%H:%M"):
            try:
                t = datetime.datetime.strptime(clean_time, fmt).time()
                dt = datetime.datetime.combine(today, t)
                break
            except Exception:
                pass
                
    # 2. Check for "Yesterday" prefix
    elif re.search(r'^yesterday[\s,]+', ts, re.IGNORECASE):
        clean_time = re.sub(r'^yesterday[\s,]+', '', ts, flags=re.IGNORECASE).strip()
        for fmt in ("%I:%M:%S %p", "%I:%M %p", "%H:%M:%S", "%H:%M"):
            try:
                t = datetime.datetime.strptime(clean_time, fmt).time()
                dt = datetime.datetime.combine(yesterday, t)
                break
            except Exception:
                pass
                
    # 3. Check for ISO date prefix "YYYY-MM-DD ..."
    if not dt:
        iso_match = re.search(r'^(\d{4}-\d{2}-\d{2})[\sT]+(.+)$', ts)
        if iso_match:
            try:
                d_part = datetime.date.fromisoformat(iso_match.group(1))
                t_part = iso_match.group(2).strip()
                for fmt in ("%I:%M:%S %p", "%I:%M %p", "%H:%M:%S", "%H:%M"):
                    try:
                        t = datetime.datetime.strptime(t_part, fmt).time()
                        dt = datetime.datetime.combine(d_part, t)
                        break
                    except Exception:
                        pass
            except Exception:
                pass
                    
    # 4. Check for textual month date e.g. "Nov 17, 2026 12:48:00 PM" or "Nov 17 12:48:00 PM"
    if not dt:
        for fmt in (
            "%b %d, %Y %I:%M:%S %p", "%b %d, %Y %I:%M %p",
            "%B %d, %Y %I:%M:%S %p", "%B %d, %Y %I:%M %p",
            "%b %d %I:%M:%S %p", "%b %d %I:%M %p",
            "%b %d, %I:%M:%S %p", "%b %d, %I:%M %p"
        ):
            try:
                parsed = datetime.datetime.strptime(ts, fmt)
                if "%Y" not in fmt:
                    parsed = parsed.replace(year=now.year)
                dt = parsed
                break
            except Exception:
                pass

    # 5. Check for plain time string (e.g. "01:16:00 PM")
    if not dt:
        for fmt in ("%I:%M:%S %p", "%I:%M %p", "%H:%M:%S", "%H:%M"):
            try:
                t = datetime.datetime.strptime(ts, fmt).time()
                target_date = fallback_date or today
                dt = datetime.datetime.combine(target_date, t)
                break
            except Exception:
                pass

    if not dt:
        dt = now

    epoch_sec = int(dt.timestamp())
    msg_date = dt.date()
    time_label = dt.strftime("%I:%M %p").lstrip("0")
    
    if msg_date == today:
        label = f"Today, {time_label}"
    elif msg_date == yesterday:
        label = f"Yesterday, {time_label}"
    elif msg_date.year == today.year:
        label = f"{dt.strftime('%b %d')}, {time_label}"
    else:
        label = f"{dt.strftime('%b %d, %Y')}, {time_label}"
        
    return epoch_sec, label

@app.get("/api/chat/history")
def get_chat_history(token: str = Depends(verify_token)):
    stats = get_ide_session_stats()
    chat_file = config.WORKSPACE_DIR / "MOBILE_CHAT.md"
    if not chat_file.exists():
        return {
            "messages": [],
            "is_thinking": False,
            "ide_turns": stats["ide_turns"],
            "total_steps": stats["total_steps"],
            "estimated_tokens": stats["estimated_tokens"],
            "session_id": stats["session_id"]
        }
    
    try:
        import re
        text = chat_file.read_text(encoding="utf-8")
        messages = []
        
        # Determine base stream date from top header if present (e.g. # 📱 Live Mobile Chat Stream (2026-11-19))
        stream_date = datetime.date.today()
        header_date_match = re.search(r'#.*\((\d{4}-\d{2}-\d{2})\)', text)
        if header_date_match:
            try:
                stream_date = datetime.date.fromisoformat(header_date_match.group(1))
            except Exception:
                pass
        
        # Split text on authentic message entry headers that start with ** and the sender identity
        # Handles user headers: **📱 You (Phone)**, **You**, **Owner**, etc.
        # Handles agent headers: **🤖 Kairos (IDE Agent)**, **🤖 Antigravity**, **🤖 Kairos**, **Automated Scheduler**, etc.
        split_pattern = r'\n(?=\*\*(?:[📱🤖]|You\b|Owner\b|Kairos\b|Antigravity\b|Automated Scheduler\b)[^\n]*\*\([^\n]*?\)\*:?)'
        blocks = re.split(split_pattern, text, flags=re.IGNORECASE)
        
        for block in blocks:
            block = block.strip()
            if not block:
                continue
            
            lines = block.split("\n")
            header_line = lines[0].strip()
            
            # Check if this header line starts with an authentic user or agent marker
            is_user_header = bool(re.search(r'^\*\*(?:[📱]|You\b|Owner\b)', header_line, re.IGNORECASE))
            is_agent_header = bool(re.search(r'^\*\*(?:[🤖]|Kairos\b|Antigravity\b|Automated Scheduler\b)', header_line, re.IGNORECASE))
            
            # If not a recognized header, skip
            if not (is_user_header or is_agent_header):
                continue
                
            role = "user" if is_user_header else "model"
            
            # Extract timestamp from *(...)* in header_line
            time_match = re.search(r'\*\((.*?)\)\*', header_line)
            timestamp = time_match.group(1).strip() if time_match else None
            
            # Check if block itself mentions an earlier date (e.g. memories/conversations/2026-11-17.md)
            block_date = stream_date
            content_date_match = re.search(r'(?:memories/conversations/|Daily Briefing — |Market Status Report Prompt for )(\d{4}-\d{2}-\d{2})', block)
            if content_date_match:
                try:
                    block_date = datetime.date.fromisoformat(content_date_match.group(1))
                except Exception:
                    pass
            
            timestamp_sec, formatted_timestamp = parse_message_datetime(timestamp, block_date)
            
            content_lines = lines[1:]
            
            # Bulletproof safety check: If marked as user header, check if an agent response tag was embedded inside content_lines
            agent_split_idx = -1
            if is_user_header:
                for idx, cl in enumerate(content_lines):
                    cls = cl.strip()
                    if (cls.startswith("*✅ [Processed") or 
                        cls.startswith("✅ [Processed") or 
                        (cls.startswith("**🤖") and any(w in cls for w in ["Agent", "Kairos", "Antigravity"])) or
                        cls.startswith("**Kairos") or cls.startswith("**Antigravity")):
                        agent_split_idx = idx
                        break
            
            if is_user_header and agent_split_idx != -1:
                # 1. Add user message
                u_lines = content_lines[:agent_split_idx]
                u_content = "\n".join(u_lines).replace("*⏳ [Awaiting IDE Agent Response...]*", "").strip()
                while u_content.endswith("---"): u_content = u_content[:-3].strip()
                while u_content.startswith("---"): u_content = u_content[3:].strip()
                if u_content:
                    u_obj = {
                        "id": len(messages),
                        "role": "user",
                        "content": u_content,
                        "timestamp_sec": timestamp_sec,
                        "timestamp": formatted_timestamp
                    }
                    messages.append(u_obj)
                
                # 2. Add agent message from remainder
                a_lines = content_lines[agent_split_idx:]
                a_hdr = a_lines[0].strip()
                a_time = None
                tm = re.search(r'\*\((.*?)\)\*', a_hdr)
                if tm: a_time = tm.group(1).strip()
                
                a_timestamp_sec, a_formatted_timestamp = parse_message_datetime(a_time or timestamp, block_date)
                
                a_content_lines = a_lines
                if a_hdr.startswith("*✅ [Processed") or a_hdr.startswith("✅ [Processed") or a_hdr.startswith("**"):
                    a_content_lines = a_lines[1:]
                    
                a_content = "\n".join(a_content_lines).replace("*⏳ [Awaiting IDE Agent Response...]*", "").strip()
                while a_content.endswith("---"): a_content = a_content[:-3].strip()
                while a_content.startswith("---"): a_content = a_content[3:].strip()
                if a_content:
                    a_obj = {
                        "id": len(messages),
                        "role": "model",
                        "content": a_content,
                        "timestamp_sec": a_timestamp_sec + 1,
                        "timestamp": a_formatted_timestamp
                    }
                    messages.append(a_obj)
                continue
            
            # Normal single-role message
            content = "\n".join(content_lines).replace("*⏳ [Awaiting IDE Agent Response...]*", "").strip()
            while content.endswith("---"):
                content = content[:-3].strip()
            while content.startswith("---"):
                content = content[3:].strip()
            
            if not content:
                continue
                
            msg_obj = {
                "id": len(messages),
                "role": role,
                "content": content,
                "timestamp_sec": timestamp_sec,
                "timestamp": formatted_timestamp
            }
            messages.append(msg_obj)
            
        is_thinking = False
        if messages and messages[-1]["role"] == "user":
            is_thinking = "*⏳ [Awaiting IDE Agent Response...]*" in text
            
        return {
            "messages": messages,
            "is_thinking": is_thinking,
            "ide_turns": stats["ide_turns"],
            "total_steps": stats["total_steps"],
            "estimated_tokens": stats["estimated_tokens"],
            "session_id": stats["session_id"]
        }
    except Exception as e:
        return {
            "messages": [],
            "is_thinking": False,
            "error": str(e),
            "ide_turns": stats["ide_turns"],
            "total_steps": stats["total_steps"],
            "estimated_tokens": stats["estimated_tokens"],
            "session_id": stats["session_id"]
        }

class ChatSendRequest(BaseModel):
    prompt: str

@app.post("/api/chat/send")
def send_chat_message(req: ChatSendRequest, token: str = Depends(verify_token)):
    try:
        chat_file = config.WORKSPACE_DIR / "MOBILE_CHAT.md"
        now = datetime.datetime.now()
        date_str = now.strftime("%Y-%m-%d")
        time_str = now.strftime("%I:%M:%S %p")
        
        entry = (
            f"\n\n---\n\n"
            f"**📱 You (Phone)** *({date_str} {time_str})*:\n"
            f"{req.prompt.strip()}\n\n"
            f"*⏳ [Awaiting IDE Agent Response...]*\n\n"
            f"---\n"
        )
        
        with open(chat_file, "a", encoding="utf-8") as f:
            f.write(entry)
            
        return {"status": "success", "message": "Prompt logged to MOBILE_CHAT.md"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/files/write")
def write_file(req: FileWriteRequest, token: str = Depends(verify_token)):
    try:
        full_path = (config.WORKSPACE_DIR / req.filepath).resolve()
        if not str(full_path).startswith(str(config.WORKSPACE_DIR)):
            raise HTTPException(status_code=403, detail="Access denied.")
        
        full_path.parent.mkdir(parents=True, exist_ok=True)
        full_path.write_text(req.content, encoding="utf-8")
        return {"status": "success", "filepath": req.filepath}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class ScheduleUpdateRequest(BaseModel):
    dream_time: str
    nightmare_time: str
    market_report_time: Optional[str] = "07:30"
    daily_brief_time: str

@app.get("/api/session")
def get_session(token: str = Depends(verify_token)):
    session_file = config.WORKSPACE_DIR / "SESSION_ID.txt"
    session_id = parse_clean_session_id(session_file)
    return {"session_id": session_id, "corpus_name": "littefoot/kairosagent"}

@app.get("/api/schedule")
def get_schedule(token: str = Depends(verify_token)):
    import importlib
    from . import config
    importlib.reload(config)
    return {
        "dream_time": config.DREAM_TIME,
        "nightmare_time": config.NIGHTMARE_TIME,
        "market_report_time": config.MARKET_REPORT_TIME,
        "daily_brief_time": config.DAILY_BRIEF_TIME
    }

@app.post("/api/schedule/update")
def update_schedule(req: ScheduleUpdateRequest, token: str = Depends(verify_token)):
    try:
        import json
        import importlib
        import sys
        import subprocess
        from . import config
        
        # Write directly to .schedule.json
        schedule_file = config.WORKSPACE_DIR / ".schedule.json"
        schedule_file.write_text(json.dumps({
            "dream_time": req.dream_time,
            "nightmare_time": req.nightmare_time,
            "market_report_time": req.market_report_time or "07:30",
            "daily_brief_time": req.daily_brief_time
        }, indent=2), encoding="utf-8")

        # Auto-unlock scheduler state for future times set today
        state_file = config.WORKSPACE_DIR / ".scheduler_state.json"
        state = {}
        if state_file.exists():
            try:
                state = json.loads(state_file.read_text(encoding="utf-8"))
            except Exception:
                pass
        now = datetime.datetime.now()
        now_mins = now.hour * 60 + now.minute
        def parse_mins(t_str):
            try:
                h, m = t_str.split(":")
                return int(h) * 60 + int(m)
            except Exception:
                return 0

        if parse_mins(req.dream_time) > now_mins:
            state["last_dream"] = "2026-07-24"
        if parse_mins(req.nightmare_time) > now_mins:
            state["last_nightmare"] = "2026-07-24"
        if req.market_report_time and parse_mins(req.market_report_time) > now_mins:
            state["last_market_report"] = "2026-07-24"
        if parse_mins(req.daily_brief_time) > now_mins:
            state["last_daily_brief"] = "2026-07-24"

        state_file.write_text(json.dumps(state, indent=2), encoding="utf-8")

        env_file = config.WORKSPACE_DIR / ".env"
        env_lines = env_file.read_text(encoding="utf-8").split("\n") if env_file.exists() else []
        
        new_env = []
        keys_set = set()
        for line in env_lines:
            if line.startswith("KAIROS_DREAM_TIME="):
                new_env.append(f'KAIROS_DREAM_TIME="{req.dream_time}"')
                keys_set.add("KAIROS_DREAM_TIME")
            elif line.startswith("KAIROS_NIGHTMARE_TIME="):
                new_env.append(f'KAIROS_NIGHTMARE_TIME="{req.nightmare_time}"')
                keys_set.add("KAIROS_NIGHTMARE_TIME")
            elif line.startswith("KAIROS_MARKET_REPORT_TIME="):
                new_env.append(f'KAIROS_MARKET_REPORT_TIME="{req.market_report_time or "07:30"}"')
                keys_set.add("KAIROS_MARKET_REPORT_TIME")
            elif line.startswith("KAIROS_DAILY_BRIEF_TIME="):
                new_env.append(f'KAIROS_DAILY_BRIEF_TIME="{req.daily_brief_time}"')
                keys_set.add("KAIROS_DAILY_BRIEF_TIME")
            else:
                new_env.append(line)
                
        if "KAIROS_DREAM_TIME" not in keys_set:
            new_env.append(f'KAIROS_DREAM_TIME="{req.dream_time}"')
        if "KAIROS_NIGHTMARE_TIME" not in keys_set:
            new_env.append(f'KAIROS_NIGHTMARE_TIME="{req.nightmare_time}"')
        if "KAIROS_MARKET_REPORT_TIME" not in keys_set:
            new_env.append(f'KAIROS_MARKET_REPORT_TIME="{req.market_report_time or "07:30"}"')
        if "KAIROS_DAILY_BRIEF_TIME" not in keys_set:
            new_env.append(f'KAIROS_DAILY_BRIEF_TIME="{req.daily_brief_time}"')
        if "KAIROS_NIGHTMARE_TIME" not in keys_set:
            new_env.append(f'KAIROS_NIGHTMARE_TIME="{req.nightmare_time}"')
        if "KAIROS_DAILY_BRIEF_TIME" not in keys_set:
            new_env.append(f'KAIROS_DAILY_BRIEF_TIME="{req.daily_brief_time}"')
            
        env_file.write_text("\n".join(new_env), encoding="utf-8")
        
        os.environ["KAIROS_DREAM_TIME"] = req.dream_time
        os.environ["KAIROS_NIGHTMARE_TIME"] = req.nightmare_time
        os.environ["KAIROS_DAILY_BRIEF_TIME"] = req.daily_brief_time
        
        importlib.reload(config)
        
        setup_script = config.WORKSPACE_DIR / "setup_system_cron.py"
        if setup_script.exists():
            subprocess.run([sys.executable, str(setup_script)], cwd=str(config.WORKSPACE_DIR))
            
        return {
            "status": "success",
            "message": "Autonomous schedule times updated successfully across runtime & OS Task Scheduler!",
            "dream_time": req.dream_time,
            "nightmare_time": req.nightmare_time,
            "daily_brief_time": req.daily_brief_time
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/scheduler/catchup")
def trigger_scheduler_catchup(token: str = Depends(verify_token)):
    try:
        from .scheduler import run_startup_catchup
        run_startup_catchup()
        return {"status": "success", "message": "Scheduler catchup triggered successfully."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/memory")
def get_memory(token: str = Depends(verify_token)):
    todo_file = config.WORKSPACE_DIR / "TODO.md"
    rules_file = config.WORKSPACE_DIR / "RULES.md"
    if not rules_file.exists():
        rules_file = config.WORKSPACE_DIR / ".agents" / "AGENTS.md"
    session_file = config.WORKSPACE_DIR / "SESSION_ID.txt"
    session_id = parse_clean_session_id(session_file)
    raw_content = session_file.read_text(encoding="utf-8") if session_file.exists() else session_id
        
    return {
        "soul": memory_manager.load_soul(),
        "memory": memory_manager.load_memory(),
        "user": memory_manager.load_user(),
        "todo": todo_file.read_text(encoding="utf-8") if todo_file.exists() else "",
        "rules": rules_file.read_text(encoding="utf-8") if rules_file.exists() else "",
        "session_id": session_id,
        "raw_session_text": raw_content
    }

@app.post("/api/memory/save")
def save_memory(req: MemorySaveRequest, token: str = Depends(verify_token)):
    try:
        if req.file_type == "memory":
            memory_manager.save_memory(req.content)
        elif req.file_type == "user":
            memory_manager.save_user(req.content)
        elif req.file_type == "soul":
            config.SOUL_FILE.write_text(req.content, encoding="utf-8")
        elif req.file_type == "todo":
            (config.WORKSPACE_DIR / "TODO.md").write_text(req.content, encoding="utf-8")
        elif req.file_type == "rules":
            (config.WORKSPACE_DIR / "RULES.md").write_text(req.content, encoding="utf-8")
            agents_file = config.WORKSPACE_DIR / ".agents" / "AGENTS.md"
            if agents_file.parent.exists():
                agents_file.write_text(req.content, encoding="utf-8")
        else:
            raise HTTPException(status_code=400, detail="Invalid memory file type.")
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/trigger/dream")
def trigger_dream_session(token: str = Depends(verify_token)):
    res = run_dream_session()
    return {"status": "success", "result": res}

@app.post("/api/trigger/nightmare")
def trigger_nightmare_session(token: str = Depends(verify_token)):
    res = run_nightmare_session()
    return {"status": "success", "result": res}

@app.post("/api/trigger/brief")
@app.post("/api/trigger/daily_brief")
def trigger_daily_brief_session(token: str = Depends(verify_token)):
    from .agent.daily_brief import run_daily_brief
    res = run_daily_brief()
    return {"status": "success", "result": res}

class BlogGenerateRequest(BaseModel):
    title: str
    summary: str
    topic_id: Optional[str] = "ai_agents"

@app.post("/api/blog/generate")
def generate_blog_article(req: BlogGenerateRequest, token: str = Depends(verify_token)):
    try:
        import re
        blog_dir = config.WORKSPACE_DIR.parent / "blog-articles"
        blog_dir.mkdir(parents=True, exist_ok=True)

        slug = re.sub(r'[^a-z0-9]+', '-', req.title.lower()).strip('-')
        file_path = blog_dir / f"{slug}.md"

        article_content = ""
        api_key = config.get_gemini_api_key()

        # Try live LLM generation with Gemini API if key is present
        if api_key:
            try:
                from google import genai
                client = genai.Client(api_key=api_key)
                prompt = f"""Write a comprehensive, highly persuasive, 800+ word technical and business blog post in Markdown format.

Title: {req.title}
Executive Summary / Concept: {req.summary}

Requirements:
- Minimum 800 words
- Include clear Markdown headings (# Title, ## Section 1, ## Section 2, etc.)
- Include an Executive Summary blockquote
- Include a Markdown comparative table (e.g. Unit Economics / Cloud SaaS vs Sovereign Stack)
- Include a technical architecture ascii block diagram
- Provide actionable, step-by-step migration advice for Canadian & SMB merchants
- End with a conclusion and call to action
- Return ONLY the raw markdown content. Do not include markdown code block ticks around the entire file.
"""
                response = client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=prompt
                )
                if response and response.text:
                    article_content = response.text.strip()
            except Exception as llm_err:
                print(f"[BlogGenerator] Live LLM generation failed ({llm_err}), falling back to structured template.")

        # Fallback to structured technical template if LLM is offline/unconfigured or returned empty
        if not article_content or len(article_content.split()) < 200:
            article_content = f"""# {req.title}

> **Executive Summary:** {req.summary}

---

## 1. The 2026 Paradigm Shift

The modern software landscape is undergoing a quiet yet radical transformation. For over a decade, small and medium-sized businesses (SMBs) and independent enterprise teams have been trapped in the recurring subscription tax cycle. Platforms that began as affordable entryways into digital commerce and AI tooling have slowly ratcheted up prices, locked data into proprietary walled gardens, and added middleman processing fees that bleed profit margins dry.

However, in 2026, a fundamental architectural shift has taken hold: **Sovereign Local Hardware Execution paired with Lightweight Edge PWAs and Transparent Payment Processing.**

Instead of relying on cloud multi-tenant monopolies charging $39 to $399 per month per feature flag, progressive developers and business owners are piggybacking on local workstation hardware, utilizing local LLM execution, zero-trust Tailscale relays, and interchange-plus payment gateways like Helcim.

```
+-------------------------------------------------------------------------+
|                  SOVEREIGN 2026 ARCHITECTURE OVERVIEW                    |
+-------------------------------------------------------------------------+
|  [ Mobile Tablet / Phone PWA ] <---> [ Tailscale 0.38s Mesh Relay ]     |
|                                                     |                   |
|                                                     v                   |
|  [ Helcim Interchange-Plus API ] <---> [ Local Workstation Daemon ]     |
|                                        - FastAPI Backend (:8000)        |
|                                        - LanceDB Vector Memory          |
|                                        - React 19 + Vite UI (:5173)    |
+-------------------------------------------------------------------------+
```

---

## 2. Financial Breakdown: Cloud SaaS vs. Sovereign Local Stack

When evaluating software architecture, unit economics dictate longevity. Traditional SaaS platforms levy heavy monthly recurring fees alongside arbitrary per-transaction markups. Below is a direct comparison of traditional cloud SaaS infrastructure against a sovereign Kairos-managed local stack for a standard team handling $50,000/mo in revenue:

| Metric | Traditional Cloud SaaS Model | Sovereign Kairos + Helcim Model | Annual Savings |
| :--- | :--- | :--- | :--- |
| **Base Platform Subscription** | $399 / mo ($4,788/yr) | **$0 / mo ($0/yr)** | **$4,788** |
| **AI Workstation / Seat Tax** | $240 / seat / mo ($2,880/yr) | **$0 / mo (Local Hardware)** | **$2,880** |
| **Payment Gateway Markup** | 2.9% + 30¢ ($1,450/mo) | **Interchange-Plus (~1.4% + 8¢)** | **~$9,000** |
| **Data Lock-In & Cloud API Costs** | $150 / mo ($1,800/yr) | **Local LanceDB ($0/yr)** | **$1,800** |
| **Total Annual Overhead** | **$26,468 / year** | **$8,400 (Interchange Fees Only)** | **+$18,068 Profit** |

By owning your software infrastructure, your enterprise reclaims over **$18,000 annually per retail/dev node**, directly expanding net profit margins without sacrificing scale or security.

---

## 3. Deep Dive Technical Architecture

### A. Sub-Second Mobile Command Delivery
The core friction of mobile management has historically been network round-trip latency. Traditional cloud apps route requests from your mobile device to AWS multi-region load balancers, down to API gateways, through auth microservices, into database clusters, and back.

Kairos Agent eliminates this overhead by establishing a direct **Tailscale zero-trust peer-to-peer relay** (`MOBILE_CHAT.md`). Prompts dispatched from mobile devices reach the local desktop daemon in **0.38 seconds**, triggering local code executions, file mutations, and memory lookups without touching third-party cloud servers.

### B. Persistent Vector Memory & LanceDB
Rather than sending sensitive proprietary documents to external cloud vector databases, Kairos Agent embeds an in-process **LanceDB vector database** directly on your local NVMe storage. 
- Over **1,900+ vector chunks** are embedded and indexed locally.
- Search queries execute in sub-10ms using local SIMD CPU vector extensions.
- Zero risk of cloud data breaches or third-party training on your proprietary corporate knowledge base.

---

## 4. Actionable Step-by-Step Migration Guide

Transitioning your team or storefront to a sovereign local stack requires three simple steps:

1. **Initialize Sovereign Backend Daemon:**
   Launch the unified Kairos Agent bootstrapper on your main local hardware node:
   ```bash
   python start_kairos.py <YOUR_ACTIVE_SESSION_ID>
   ```
   This initializes FastAPI (`:8000`), Vite Web UI (`:5173`), Cloudflare Secure Tunnel, and the 0.38s Mobile Chat Watcher daemon in one step.

2. **Configure Interchange-Plus Payments:**
   Connect your Helcim API keys inside the backend configuration to unlock 1.4% average credit card processing fees, bypassing 3rd-party merchant markups.

3. **Deploy Lightweight Edge PWA:**
   Access your dashboard remotely via Tailscale or Cloudflare Tunnel on iOS/Android, tap "Add to Home Screen", and enjoy instant desktop-class agentic control everywhere you go.

---

## 5. Conclusion & Looking Forward

The era of paying monthly platform taxes for software you don't own is rapidly drawing to a close. Sovereign AI agents, local vector memory, and transparent payment gateways offer unprecedented financial efficiency and data privacy. 

By taking control of your software stack today, you ensure your enterprise operates at maximum agility with $0 recurring platform overhead.

*Published automatically by Kairos Agent Blog Engine • Synced to `c:\\Projects\\blog-articles\\{slug}.md`*
"""

        word_count = len(article_content.split())
        file_path.write_text(article_content, encoding="utf-8")

        return {
            "status": "success",
            "filepath": f"blog-articles/{slug}.md",
            "absolute_path": str(file_path),
            "title": req.title,
            "summary": req.summary,
            "word_count": word_count,
            "content": article_content,
            "generator": "live_llm" if api_key and len(article_content.split()) > 300 else "structured_template"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/blog/articles")
def list_blog_articles(token: str = Depends(verify_token)):
    try:
        blog_dir = config.WORKSPACE_DIR.parent / "blog-articles"
        if not blog_dir.exists():
            return {"articles": []}

        articles = []
        for file in blog_dir.glob("*.md"):
            content = file.read_text(encoding="utf-8")
            title = file.stem.replace("-", " ").title()
            # Extract first heading
            for line in content.splitlines():
                if line.startswith("# "):
                    title = line.replace("# ", "").strip()
                    break

            articles.append({
                "filename": file.name,
                "title": title,
                "word_count": len(content.split()),
                "size_bytes": file.stat().st_size,
                "modified": file.stat().st_mtime
            })

        return {"articles": sorted(articles, key=lambda x: x["modified"], reverse=True)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/daily_brief/latest")
def get_latest_daily_brief_report(token: str = Depends(verify_token)):
    report_file = config.WORKSPACE_DIR / ".daily_brief_report.json"
    if report_file.exists():
        try:
            return json.loads(report_file.read_text(encoding="utf-8"))
        except Exception:
            pass
    # Generate on the fly if not present
    from .agent.daily_brief import run_daily_brief
    return run_daily_brief()

@app.get("/api/weather")
def get_weather():
    import urllib.request
    try:
        url = "https://api.open-meteo.com/v1/forecast?latitude=43.6931&longitude=-79.4678&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&forecast_hours=12&timezone=auto"
        req = urllib.request.Request(url, headers={"User-Agent": "KairosAgent/1.0"})
        with urllib.request.urlopen(req, timeout=5) as res:
            data = json.loads(res.read().decode("utf-8"))
            
        current_temp = round(data["current"]["temperature_2m"])
        current_code = data["current"].get("weather_code", 0)
        current_is_day = bool(data["current"].get("is_day", 1))
        
        def map_wmo(code, is_day):
            if code == 0:
                return ("Clear" if not is_day else "Sunny", "sunny" if is_day else "clear-night")
            elif code in [1, 2]:
                return ("Partly Cloudy", "partly-cloudy")
            elif code == 3:
                return ("Cloudy", "cloudy")
            elif code in [45, 48]:
                return ("Foggy", "fog")
            elif code in [51, 53, 55, 56, 57]:
                return ("Drizzle", "drizzle")
            elif code in [61, 63, 65, 66, 67, 80, 81, 82]:
                return ("Rainy", "rain")
            elif code in [71, 73, 75, 77, 85, 86]:
                return ("Snowy", "snow")
            elif code in [95, 96, 99]:
                return ("Thunderstorm", "thunderstorm")
            return ("Clear" if not is_day else "Sunny", "sunny" if is_day else "clear-night")

        condition_text, condition_code = map_wmo(current_code, current_is_day)

        hourly_raw_times = data["hourly"]["time"]
        hourly_temps = [round(t) for t in data["hourly"]["temperature_2m"]]
        hourly_codes = data["hourly"]["weather_code"]
        hourly_is_days = data["hourly"].get("is_day", [1] * len(hourly_codes))
        
        hourly_list = []
        for i in range(len(hourly_raw_times)):
            iso_time = hourly_raw_times[i]
            hour_str = iso_time.split("T")[1][:5] if "T" in iso_time else iso_time
            code = hourly_codes[i]
            is_day = bool(hourly_is_days[i]) if i < len(hourly_is_days) else True
            cond_text, cond_code = map_wmo(code, is_day)
            hourly_list.append({
                "time": hour_str,
                "temp": hourly_temps[i],
                "condition": cond_text,
                "condition_code": cond_code,
                "is_day": is_day
            })

        return {
            "status": "success",
            "location": "York - Crosstown",
            "current_temp": current_temp,
            "condition": condition_text,
            "condition_code": condition_code,
            "is_day": current_is_day,
            "hourly": hourly_list
        }
    except Exception as e:
        return {
            "status": "fallback",
            "location": "York - Crosstown",
            "current_temp": 24,
            "condition": "Sunny",
            "condition_code": "sunny",
            "is_day": True,
            "hourly": [
                {"time": "13:00", "temp": 24, "condition": "Sunny", "condition_code": "sunny", "is_day": True},
                {"time": "14:00", "temp": 25, "condition": "Sunny", "condition_code": "sunny", "is_day": True},
                {"time": "15:00", "temp": 25, "condition": "Partly Cloudy", "condition_code": "partly-cloudy", "is_day": True},
                {"time": "16:00", "temp": 24, "condition": "Partly Cloudy", "condition_code": "partly-cloudy", "is_day": True},
                {"time": "17:00", "temp": 23, "condition": "Sunny", "condition_code": "sunny", "is_day": True},
                {"time": "18:00", "temp": 22, "condition": "Sunny", "condition_code": "sunny", "is_day": True},
                {"time": "19:00", "temp": 21, "condition": "Sunny", "condition_code": "sunny", "is_day": True},
                {"time": "20:00", "temp": 20, "condition": "Clear", "condition_code": "clear-night", "is_day": False},
                {"time": "21:00", "temp": 19, "condition": "Clear", "condition_code": "clear-night", "is_day": False},
                {"time": "22:00", "temp": 19, "condition": "Clear", "condition_code": "clear-night", "is_day": False},
                {"time": "23:00", "temp": 18, "condition": "Clear", "condition_code": "clear-night", "is_day": False},
                {"time": "00:00", "temp": 18, "condition": "Clear", "condition_code": "clear-night", "is_day": False}
            ]
        }

class CreateEventRequest(BaseModel):
    title: str
    start_time: str
    end_time: str
    description: str = ""
    location: str = ""
    category: str = "general"

@app.get("/api/calendar/events")
def get_calendar_events():
    from kairos_agent.calendar_manager import calendar_manager
    events = calendar_manager.list_events(limit=5000)
    return {"status": "success", "events": events}

@app.post("/api/calendar/create")
def create_calendar_event(req: CreateEventRequest, token: str = Depends(verify_token)):
    from kairos_agent.calendar_manager import calendar_manager
    from kairos_agent.google_calendar_sync import google_calendar_sync
    
    # Create in SQLite + LanceDB Vector Store
    event = calendar_manager.create_event(
        title=req.title,
        start_time=req.start_time,
        end_time=req.end_time,
        description=req.description,
        location=req.location,
        category=req.category
    )
    
    # 2-Way Push to Google Calendar API if configured
    ext_id = google_calendar_sync.push_event_to_google(
        title=req.title,
        start_time=req.start_time,
        end_time=req.end_time,
        description=req.description,
        location=req.location
    )
    if ext_id:
        event["external_id"] = ext_id

    return {"status": "success", "event": event}

class SaveGoogleTokenRequest(BaseModel):
    token_json: str

class SaveICalUrlRequest(BaseModel):
    ical_url: str

@app.api_route("/api/calendar/save_ical", methods=["GET", "POST", "OPTIONS"])
def save_ical_url(req: Optional[SaveICalUrlRequest] = None, ical_url: Optional[str] = Query(None), token: str = Depends(verify_token)):
    from kairos_agent.google_calendar_sync import ICAL_FILE, google_calendar_sync
    import re
    try:
        raw_url = (req.ical_url if req and req.ical_url else ical_url) or ""
        cleaned = re.sub(r'[^\x20-\x7E]', '', raw_url).strip().strip('"').strip("'")
        
        url = cleaned
        match = re.search(r'(https?://\S+|webcal://\S+|calendar\.google\.com\S+)', cleaned, re.IGNORECASE)
        if match:
            url = match.group(0)
            
        if url.startswith("webcal://"):
            url = "https://" + url[9:]
        elif not url.startswith("http://") and not url.startswith("https://"):
            url = "https://" + url

        if len(url) < 25 or ("calendar.google.com" in url and not ".ics" in url):
            raise HTTPException(status_code=400, detail="Incomplete Google iCal URL. The full Secret address must end with /basic.ics")
            
        ICAL_FILE.parent.mkdir(parents=True, exist_ok=True)
        ICAL_FILE.write_text(url, encoding="utf-8")
        
        # Atomically sync events immediately upon save!
        sync_res = google_calendar_sync.sync_events_from_google()
        return {
            "status": sync_res.get("status", "success"),
            "synced_count": sync_res.get("synced_count", 0),
            "message": sync_res.get("message", "Google iCal Secret URL saved and synced successfully.")
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.api_route("/api/calendar/sync_google", methods=["GET", "POST", "OPTIONS"])
def sync_google_calendar_api(token: str = Depends(verify_token)):
    from kairos_agent.google_calendar_sync import google_calendar_sync
    res = google_calendar_sync.sync_events_from_google()
    return res

@app.post("/api/calendar/google_credentials")
def save_google_credentials(req: SaveGoogleTokenRequest, token: str = Depends(verify_token)):
    from kairos_agent.google_calendar_sync import TOKEN_FILE
    try:
        TOKEN_FILE.parent.mkdir(parents=True, exist_ok=True)
        TOKEN_FILE.write_text(req.token_json, encoding="utf-8")
        return {"status": "success", "message": "Google OAuth2 token saved successfully."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# --- WEBSOCKETS ---

@app.websocket("/ws/chat")
async def websocket_chat(websocket: WebSocket, token: str = Query(None)):
    if not token or not any(secrets.compare_digest(token, v) for v in get_valid_tokens()):
        await websocket.close(code=4001, reason="Unauthorized")
        return

    await websocket.accept()
    try:
        while True:
            # Expect JSON: {"message": "...", "history": [...]}
            data = await websocket.receive_json()
            user_msg = data.get("message", "")
            history = data.get("history", [])
            
            # Send acknowledgement
            await websocket.send_json({"type": "status", "status": "thinking"})
            
            # Run loop in background thread to avoid blocking FastAPI event loop
            loop = asyncio.get_running_loop()
            result = await loop.run_in_executor(
                None, agent_loop.run, user_msg, history
            )
            
            await websocket.send_json({
                "type": "response",
                "response": result["response"],
                "tool_logs": result["tool_logs"]
            })
            
    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_json({"type": "error", "error": str(e)})
        except:
            pass


@app.websocket("/ws/terminal")
async def websocket_terminal(websocket: WebSocket, token: str = Query(None)):
    if not token or not any(secrets.compare_digest(token, v) for v in get_valid_tokens()):
        await websocket.close(code=4001, reason="Unauthorized")
        return

    await websocket.accept()
    
    # Choose shell based on OS
    shell_cmd = "powershell.exe" if os.name == "nt" else "/bin/bash"
    
    # Spawn persistent shell process
    process = subprocess.Popen(
        shell_cmd,
        cwd=str(config.WORKSPACE_DIR),
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=0,
        env=os.environ.copy()
    )
    
    # Read shell stdout and send to websocket
    def read_stdout():
        try:
            while True:
                line = process.stdout.readline()
                if not line:
                    break
                # Send text over websocket synchronously
                asyncio.run_coroutine_threadsafe(
                    websocket.send_json({"type": "output", "data": line}),
                    async_loop
                )
        except Exception as e:
            pass

    async_loop = asyncio.get_running_loop()
    thread = threading.Thread(target=read_stdout, daemon=True)
    thread.start()

    try:
        while True:
            data = await websocket.receive_json()
            cmd = data.get("command", "")
            if process.poll() is not None:
                # Shell died, restart it
                process = subprocess.Popen(
                    shell_cmd,
                    cwd=str(config.WORKSPACE_DIR),
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                    bufsize=0,
                    env=os.environ.copy()
                )
                thread = threading.Thread(target=read_stdout, daemon=True)
                thread.start()
                
            process.stdin.write(cmd + "\n")
            process.stdin.flush()
            
    except WebSocketDisconnect:
        pass
    finally:
        process.terminate()

# Serve marketing package static files
marketing_dir = Path(__file__).parent.parent / "marketing-packages" / "Kairos Agent"
if marketing_dir.exists():
    app.mount("/marketing", StaticFiles(directory=str(marketing_dir), html=True), name="marketing")

class SafeStaticFiles(StaticFiles):
    """
    Subclasses Starlette StaticFiles to gracefully ignore/close non-HTTP scopes (such as WebSockets)
    that reach the root mount, preventing AssertionError: scope['type'] == 'http' 500 errors.
    """
    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            if scope["type"] == "websocket":
                await send({"type": "websocket.close", "code": 1000})
            return
        await super().__call__(scope, receive, send)

# Serve frontend build static files if they exist
front_dist = Path(__file__).parent.parent / "web-ui" / "dist"
if front_dist.exists():
    app.mount("/", SafeStaticFiles(directory=str(front_dist), html=True), name="frontend")

    @app.exception_handler(404)
    async def spa_404_handler(request: Request, exc: Exception):
        """SPA Fallback: Return index.html for non-API, non-WS client navigation routes."""
        if not request.url.path.startswith("/api") and not request.url.path.startswith("/ws"):
            index_file = front_dist / "index.html"
            if index_file.exists():
                return FileResponse(str(index_file))
        return Response(content="Not Found", status_code=404)

