import argparse
import uvicorn
from . import config

def main():
    parser = argparse.ArgumentParser(description="Kairos Agent - Persistent AI Agent Daemon")
    parser.add_argument("--host", default=config.HOST, help="Host to bind the server to")
    parser.add_argument("--port", type=int, default=config.PORT, help="Port to run the server on")
    parser.add_argument("--token", default=config.AUTH_TOKEN, help="Security token for API and WebSocket authentication")
    parser.add_argument("--workspace", default=str(config.WORKSPACE_DIR), help="Root path of the agent workspace")
    parser.add_argument("--gemini-key", default=config.GEMINI_API_KEY, help="Gemini API Key")

    args = parser.parse_args()

    # Update config values based on arguments
    config.HOST = args.host
    config.PORT = args.port
    config.AUTH_TOKEN = args.token
    config.WORKSPACE_DIR = config.Path(args.workspace).resolve()
    config.GEMINI_API_KEY = args.gemini_key

    # Re-initialize path constants just in case workspace changed
    config.SOUL_FILE = config.WORKSPACE_DIR / "SOUL.md"
    config.MEMORY_FILE = config.WORKSPACE_DIR / "MEMORY.md"
    config.USER_FILE = config.WORKSPACE_DIR / "USER.md"
    config.SKILLS_DIR = config.WORKSPACE_DIR / "skills"

    # Pre-create files
    from .agent.memory import MemoryManager
    MemoryManager()

    print("=" * 60)
    print(f"Starting Kairos Agent Daemon")
    print(f"Workspace: {config.WORKSPACE_DIR}")
    print(f"Server URL: http://{config.HOST}:{config.PORT}")
    masked_token = (
        ("*" * (len(config.AUTH_TOKEN) - 2) + config.AUTH_TOKEN[-2:])
        if len(config.AUTH_TOKEN) > 2
        else "****"
    )
    print(f"Auth Token: {masked_token} (loaded from .env)")
    if config.GEMINI_API_KEY:
        print("Gemini API Key: CONFIGURED")
    else:
        print("Gemini API Key: MISSING (Set GEMINI_API_KEY environment variable)")
    print("=" * 60)

    uvicorn.run("kairos_agent.web_server:app", host=config.HOST, port=config.PORT, reload=False)

if __name__ == "__main__":
    main()
