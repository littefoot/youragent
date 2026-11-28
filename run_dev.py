import subprocess
import sys
import os
import time
import signal

def run():
    print("=== Starting Kairos Agent Development Workspace ===")
    
    # 1. Start Python Backend Daemon
    backend_proc = subprocess.Popen(
        [sys.executable, "-m", "kairos_agent.main", "--host", "0.0.0.0", "--port", "8000"],
        env=os.environ.copy()
    )
    
    # 2. Start Frontend Vite Dev Server (Exposed to host for remote devices)
    npm_cmd = "npm.cmd" if os.name == "nt" else "npm"
    frontend_proc = subprocess.Popen(
        [npm_cmd, "run", "dev", "--", "--host", "0.0.0.0"],
        cwd=os.path.join(os.path.dirname(__file__), "web-ui"),
        env=os.environ.copy()
    )
    
    print("\nWorkspace is bootup!")
    print("Backend API running at http://0.0.0.0:8000")
    print("Frontend UI running at http://0.0.0.0:5173")
    print("Press Ctrl+C to terminate both servers...\n")
    
    try:
        while True:
            # Auto-restart backend if terminated unexpectedly
            if backend_proc.poll() is not None:
                print("[WARNING] Backend process exited. Auto-restarting backend daemon...")
                backend_proc = subprocess.Popen(
                    [sys.executable, "-m", "kairos_agent.main", "--host", "0.0.0.0", "--port", "8000"],
                    env=os.environ.copy()
                )
            
            # Auto-restart frontend if terminated unexpectedly
            if frontend_proc.poll() is not None:
                print("[WARNING] Frontend process exited. Auto-restarting Vite dev server...")
                frontend_proc = subprocess.Popen(
                    [npm_cmd, "run", "dev", "--", "--host", "0.0.0.0"],
                    cwd=os.path.join(os.path.dirname(__file__), "web-ui"),
                    env=os.environ.copy()
                )
            time.sleep(2)
    except KeyboardInterrupt:
        print("\nStopping workspace servers...")
    finally:
        # Terminate processes
        backend_proc.terminate()
        frontend_proc.terminate()
        
        # Wait for termination
        backend_proc.wait()
        frontend_proc.wait()
        print("Workspace stopped.")

if __name__ == "__main__":
    run()
