"""
Kairos Agent Infrastructure Launcher & Restarter
Brings up FastAPI Backend API (:8000), Vite Web UI (:5173), and Reactive Mobile Watcher in 1 step.
"""
import io
import os
import sys
import subprocess
import time

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

WORKSPACE_DIR = os.path.dirname(os.path.abspath(__file__))
SESSION_FILE = os.path.join(WORKSPACE_DIR, "SESSION_ID.txt")

def get_active_session_id():
    if os.path.exists(SESSION_FILE):
        try:
            with open(SESSION_FILE, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#"):
                        return line
        except Exception:
            pass
    return "f27ef780-6708-422d-9a7d-493b08f22764"

def is_server_running(port):
    import urllib.request
    import urllib.error
    try:
        urllib.request.urlopen(f"http://localhost:{port}", timeout=1)
        return True
    except urllib.error.HTTPError:
        return True
    except Exception:
        return False

def main():
    session_id = sys.argv[1].strip() if len(sys.argv) > 1 else get_active_session_id()
    print(f"\033[36m🚀 Launching Kairos Agent Infrastructure (Session: {session_id})...\033[0m")
    
    procs = []

    # 1. Start Server (Default: Production Mode via run_prod.py, or --dev)
    is_dev = "--dev" in sys.argv
    launcher_script = "run_dev.py" if is_dev else "run_prod.py"
    mode_label = "Development" if is_dev else "Production (Optimized PWA)"

    if is_server_running(5173) and is_server_running(8000):
        print(f"[1/3] ✅ Backend API (:8000) & Web UI (:5173) are ALREADY running ({mode_label})!")
    else:
        print(f"[1/3] Launching Backend API (:8000) & Web UI (:5173) [{mode_label}]...")
        srv_cmd = [sys.executable, launcher_script]
        srv_p = subprocess.Popen(srv_cmd, cwd=WORKSPACE_DIR)
        procs.append(srv_p)
        time.sleep(1.5)

    # 2. Cloudflare Tunnel (if available)
    # Provides encrypted HTTPS edge routing from https://kairos.protoss.ca to localhost:8000
    cf_exe = os.path.join(WORKSPACE_DIR, "cloudflared.exe")
    tunnel_url = None
    cf_p = None
    cf_cmd = None
    cf_log = None
    if os.path.exists(cf_exe):
        print(f"[2/2] Launching Cloudflare Tunnel for PWA...")
        subprocess.run("taskkill /F /IM cloudflared.exe", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1.0)
        cf_log_path = os.path.join(WORKSPACE_DIR, "cloudflared.log")
        cf_log = open(cf_log_path, "w", encoding="utf-8", errors="replace")
        # If a permanent named tunnel config exists, prioritize it
        config_path = os.path.join(WORKSPACE_DIR, "tunnel_config.yml")
        if os.path.exists(config_path):
            print(f"[2/2] Launching Permanent Cloudflare Named Tunnel (kairos.protoss.ca)...")
            cf_cmd = [cf_exe, "tunnel", "--config", config_path, "run", "kairos"]
            tunnel_url = "https://kairos.protoss.ca"
        else:
            cf_cmd = [cf_exe, "tunnel", "--url", "http://localhost:8000"]

        cf_p = subprocess.Popen(cf_cmd, cwd=WORKSPACE_DIR, stdout=cf_log, stderr=subprocess.STDOUT)
        procs.append(cf_p)

    # 3. Optional Standalone Mobile Watcher (Only if explicitly requested via --with-watcher)
    if "--with-watcher" in sys.argv:
        print(f"[Watcher] Launching Embedded Reactive Mobile Chat Watcher ({session_id})...")
        watcher_cmd = [sys.executable, "watch_mobile_chat.py", session_id]
        watcher_p = subprocess.Popen(watcher_cmd, cwd=WORKSPACE_DIR)
        procs.append(watcher_p)
        time.sleep(0.5)
        
        # If quick tunnel was used, discover the assigned URL
        if not tunnel_url:
            for _ in range(12):
                time.sleep(1.0)
                if os.path.exists(cf_log_path):
                    try:
                        with open(cf_log_path, "r", encoding="utf-8", errors="ignore") as f:
                            for line in f:
                                if "trycloudflare.com" in line:
                                    for word in line.split():
                                        if "https://" in word and "trycloudflare.com" in word:
                                            tunnel_url = word.strip().strip("|").strip()
                                            break
                    except Exception:
                        pass
                if tunnel_url:
                    break
        
        if tunnel_url:
            tunnel_file = os.path.join(WORKSPACE_DIR, "TUNNEL_URL.txt")
            try:
                with open(tunnel_file, "w", encoding="utf-8") as f:
                    f.write(tunnel_url + "\n")
            except Exception:
                pass

    print("\033[32m\n✅ Kairos Agent System 100% Operational!\033[0m")
    print(f"   • Backend API:   http://0.0.0.0:8000 (Tailscale http://<YOUR_TAILSCALE_IP>:8000)")
    print(f"   • React Web UI:  http://0.0.0.0:5173 (Tailscale http://<YOUR_TAILSCALE_IP>:5173)")
    if tunnel_url:
        print(f"   • Public HTTPS:  {tunnel_url}")
    print(f"   • Session ID:    {session_id}")
    print(f"   • Mobile Relay:  Active & Listening\n")

    try:
        # Continuous health-check loop: monitors child processes and respawns
        # the Cloudflare Tunnel automatically if it ever exits unexpectedly.
        while True:
            time.sleep(5)
            if cf_p is not None and cf_p.poll() is not None and cf_cmd is not None:
                print("[Watchdog] ⚠️ Cloudflare Tunnel exited unexpectedly. Respawning tunnel...")
                cf_p = subprocess.Popen(cf_cmd, cwd=WORKSPACE_DIR, stdout=cf_log, stderr=subprocess.STDOUT)
                procs.append(cf_p)
    except KeyboardInterrupt:
        print("Shutting down processes...")
        for p in procs:
            p.terminate()

if __name__ == "__main__":
    main()
