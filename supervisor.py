"""
Kairos Agent Unified Process Supervisor & Watchdog
Manages, monitors, and auto-heals FastAPI Backend (:8000) and Vite Web UI (:5173) with zombie port pre-clearing and 3s crash recovery.
"""
import asyncio
import os
import sys
import time
import subprocess
import signal
from pathlib import Path

WORKSPACE_DIR = Path(__file__).parent.resolve()
WEB_UI_DIR = WORKSPACE_DIR / "web-ui"

# Prepend patched user-space Node.js directory (v26.12.1+) to PATH if present
# so Vite and all child Node processes run on the CVE-2026-111497 patched engine.
USER_NODE_DIR = Path.home() / "AppData" / "Local" / "Programs" / "nodejs"
if USER_NODE_DIR.exists():
    os.environ["PATH"] = f"{USER_NODE_DIR}{os.pathsep}{os.environ.get('PATH', '')}"

def kill_process_on_port(port: int):
    """Checks for and kills any zombie process bound to the specified TCP port on Windows."""
    if os.name != "nt":
        return

    try:
        # Check netstat for listening PID
        output = subprocess.check_output(f"netstat -ano -p tcp | findstr :{port}", shell=True, text=True, stderr=subprocess.DEVNULL)
        lines = [l.strip() for l in output.splitlines() if "LISTENING" in l]
        for line in lines:
            parts = line.split()
            if len(parts) >= 5:
                pid = parts[-1]
                if pid and pid != "0" and int(pid) != os.getpid():
                    print(f"[Supervisor] ⚠️ Stale process detected on port :{port} (PID {pid}). Terminating...")
                    subprocess.run(f"taskkill /F /PID {pid}", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:
        # No process listening or error querying
        pass

# Define the core runtime services managed by the supervisor.
# Each entry specifies the display name, TCP port to pre-clear (if applicable),
# the command array to execute, and the working directory.
SERVICES = [
    {
        "name": "FastAPI Backend & Event Bus",
        "port": 8000,
        "cmd": [sys.executable, "-m", "kairos_agent.main", "--host", "0.0.0.0", "--port", "8000"],
        "cwd": WORKSPACE_DIR
    },
    {
        "name": "Vite Production Preview (Tailscale)",
        "port": 5173,
        "cmd": ["npm.cmd" if os.name == "nt" else "npm", "run", "preview", "--", "--host", "0.0.0.0", "--port", "5173"],
        "cwd": WEB_UI_DIR
    }
]

# Dynamically register the permanent Cloudflare Tunnel (kairos.protoss.ca) if present
# so that mobile PWA HTTPS connectivity is continuously monitored and auto-restarted.
CF_EXE = WORKSPACE_DIR / "cloudflared.exe"
CF_CONFIG = WORKSPACE_DIR / "tunnel_config.yml"
if CF_EXE.exists() and CF_CONFIG.exists():
    SERVICES.append({
        "name": "Cloudflare Tunnel (kairos.protoss.ca)",
        "port": 20241,  # Default cloudflared local metrics port
        "cmd": [str(CF_EXE), "tunnel", "--config", str(CF_CONFIG), "run", "kairos"],
        "cwd": WORKSPACE_DIR,
        "log_file": WORKSPACE_DIR / "cloudflared.log"
    })

async def supervise_service(service: dict, shutdown_event: asyncio.Event):
    """
    Monitors and auto-restarts a single service in an asynchronous loop.
    If the child process exits unexpectedly while shutdown_event is not set,
    waits 3 seconds and respawns the service automatically.
    """
    name = service["name"]
    port = service.get("port")
    cwd = str(service.get("cwd", WORKSPACE_DIR))
    cmd = service["cmd"]
    log_file_path = service.get("log_file")

    while not shutdown_event.is_set():
        if port:
            kill_process_on_port(port)

        print(f"\033[36m[Supervisor] 🚀 Launching {name}...\033[0m")
        log_handle = None
        try:
            # Route output to a dedicated log file if configured (e.g., cloudflared.log)
            # to keep the main supervisor console clean and readable.
            if log_file_path:
                log_handle = open(log_file_path, "a", encoding="utf-8", errors="replace")
                proc = await asyncio.create_subprocess_exec(
                    *cmd,
                    cwd=cwd,
                    env=os.environ.copy(),
                    stdout=log_handle,
                    stderr=subprocess.STDOUT
                )
            else:
                proc = await asyncio.create_subprocess_exec(
                    *cmd,
                    cwd=cwd,
                    env=os.environ.copy()
                )

            # Wait for either process termination or shutdown event
            wait_task = asyncio.create_task(proc.wait())
            shutdown_task = asyncio.create_task(shutdown_event.wait())

            done, pending = await asyncio.wait(
                [wait_task, shutdown_task],
                return_when=asyncio.FIRST_COMPLETED
            )

            for task in pending:
                task.cancel()

            if shutdown_event.is_set():
                print(f"[Supervisor] Stopping {name}...")
                try:
                    proc.terminate()
                    await proc.wait()
                except Exception:
                    pass
                break

            # If it exited unexpectedly, auto-restart
            returncode = proc.returncode
            print(f"\033[33m[Supervisor] ⚠️ {name} exited with code {returncode}. Auto-restarting in 3s...\033[0m")
            await asyncio.sleep(3)

        except Exception as e:
            print(f"\033[31m[Supervisor] Error running {name}: {e}. Retrying in 3s...\033[0m")
            await asyncio.sleep(3)
        finally:
            if log_handle:
                try:
                    log_handle.close()
                except Exception:
                    pass

async def main():
    print("=" * 70)
    print("\033[32m🌟 KAIROS AGENT UNIFIED RUNTIME SUPERVISOR\033[0m")
    print(f"Workspace: {WORKSPACE_DIR}")
    print(f"Tailscale Mesh Web UI:    http://<YOUR_TAILSCALE_IP>:5173")
    print(f"Tailscale Mesh Backend:   http://<YOUR_TAILSCALE_IP>:8000")
    print(f"Public HTTPS PWA Tunnel:  https://kairos.protoss.ca")
    print(f"SSE Event Stream:         http://<YOUR_TAILSCALE_IP>:8000/api/events/stream")
    print("=" * 70)

    shutdown_event = asyncio.Event()

    def handle_signal():
        print("\n[Supervisor] Shutdown signal received. Stopping all child services...")
        shutdown_event.set()

    # Pre-flight port clears
    for s in SERVICES:
        if s.get("port"):
            kill_process_on_port(s["port"])

    tasks = [asyncio.create_task(supervise_service(s, shutdown_event)) for s in SERVICES]

    try:
        await asyncio.gather(*tasks)
    except (KeyboardInterrupt, asyncio.CancelledError):
        handle_signal()
        await asyncio.gather(*tasks, return_exceptions=True)

if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\n[Supervisor] Clean shutdown completed.")
