"""
run_prod.py
===========

High-Level Intent:
------------------
Acts as the canonical production launcher wrapper for Kairos Agent runtime.
Delegates directly to `supervisor.py` which manages the FastAPI backend (:8000),
the Vite production preview UI (:5173), and the persistent Cloudflare Tunnel.

Mechanics & Logic Flow:
-----------------------
1. Resolves absolute path to `supervisor.py` within the workspace directory.
2. Invokes Python executing `supervisor.py`, forwarding any provided CLI arguments.
3. Ensures backward-compatibility for scripts or user commands calling `run_prod.py`.
"""

import os
import subprocess
import sys

def main():
    workspace_dir = os.path.dirname(os.path.abspath(__file__))
    supervisor_path = os.path.join(workspace_dir, "supervisor.py")
    
    # Execute supervisor.py with current Python interpreter
    cmd = [sys.executable, supervisor_path] + sys.argv[1:]
    try:
        sys.exit(subprocess.call(cmd))
    except KeyboardInterrupt:
        pass

if __name__ == "__main__":
    main()
