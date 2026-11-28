import os
import json
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from .env file with override
load_dotenv(override=True)

# Workspace config
WORKSPACE_DIR = Path(os.getenv("WORKSPACE_DIR", Path.cwd())).resolve()

# Server config
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))
AUTH_TOKEN = os.getenv("AUTH_TOKEN", "kairos-secret-token")  # Token-based security

def get_gemini_api_key() -> str:
    load_dotenv(override=True)
    return os.getenv("GEMINI_API_KEY", "")

# LLM Config
GEMINI_API_KEY = get_gemini_api_key()

# Telegram Integration (optional)
TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID", "")

# Identity Files
SOUL_FILE = WORKSPACE_DIR / "SOUL.md"
MEMORY_FILE = WORKSPACE_DIR / "MEMORY.md"
USER_FILE = WORKSPACE_DIR / "USER.md"
SKILLS_DIR = WORKSPACE_DIR / "skills"  # Internal agent skills
EXTERNAL_SKILLS_DIR = Path(os.getenv("EXTERNAL_SKILLS_DIR", WORKSPACE_DIR.parent / "skills")).resolve()  # External global skills (on demand)


# Load Schedule Times from .schedule.json or .env fallback
SCHEDULE_FILE = WORKSPACE_DIR / ".schedule.json"
def load_schedule():
    d_time, n_time, m_time, b_time = "05:00", "05:05", "07:30", "08:00"
    if SCHEDULE_FILE.exists():
        try:
            data = json.loads(SCHEDULE_FILE.read_text(encoding="utf-8"))
            d_time = data.get("dream_time", d_time)
            n_time = data.get("nightmare_time", n_time)
            m_time = data.get("market_report_time", m_time)
            b_time = data.get("daily_brief_time", b_time)
        except Exception:
            pass
    return (
        os.getenv("KAIROS_DREAM_TIME", d_time),
        os.getenv("KAIROS_NIGHTMARE_TIME", n_time),
        os.getenv("KAIROS_MARKET_REPORT_TIME", m_time),
        os.getenv("KAIROS_DAILY_BRIEF_TIME", b_time)
    )

DREAM_TIME, NIGHTMARE_TIME, MARKET_REPORT_TIME, DAILY_BRIEF_TIME = load_schedule()


