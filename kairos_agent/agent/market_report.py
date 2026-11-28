import os
import json
import datetime
import urllib.request
import urllib.parse
import re
import html
from pathlib import Path
from typing import Dict, Any, List

from .. import config

def fetch_live_snippets(query: str, max_results: int = 2) -> List[str]:
    """Fetches real-time web search snippets via DuckDuckGo HTML without external API key dependency."""
    try:
        url = f"https://html.duckduckgo.com/html/?q={urllib.parse.quote(query)}"
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            content = resp.read().decode("utf-8", errors="ignore")
            snippets = re.findall(r'class="result__snippet[^"]*"[^>]*>(.*?)</a>', content, re.DOTALL)
            clean_list = []
            for s in snippets[:max_results]:
                text = re.sub(r'<[^>]+>', '', s)
                text = html.unescape(text).strip()
                if text and len(text) > 20:
                    clean_list.append(text)
            return clean_list
    except Exception as e:
        print(f"[WARN] Live web search query '{query}' failed: {e}")
        return []

class MarketReportRunner:
    def __init__(self, workspace_dir: Path = config.WORKSPACE_DIR):
        self.workspace_dir = workspace_dir
        self.mobile_chat_file = workspace_dir / "MOBILE_CHAT.md"
        self.reports_dir = workspace_dir / "memories" / "reports"
        self.report_file = workspace_dir / ".market_report.json"
        
        # Ensure the market reports directory exists; conversation archiving is handled exclusively by DreamSessionRunner.
        self.reports_dir.mkdir(parents=True, exist_ok=True)

    def fetch_live_industry_report(self) -> Dict[str, Any]:
        """Queries live search online to dynamically construct current market trends."""
        ai_snippets = fetch_live_snippets("AI agent swarms Model Context Protocol MCP local hardware 2026")
        app_snippets = fetch_live_snippets("React 19 Vite 6 PWA vector memory local LLM 2026")
        saas_snippets = fetch_live_snippets("SaaS subscription seats vs local hardware payment rails 2026")

        ai_trend = ai_snippets[0] if ai_snippets else "Stateless Model Context Protocol (MCP) & Local Hardware Nodes."
        app_trend = app_snippets[0] if app_snippets else "React 19 & Vite 6 PWA architecture with local LanceDB vector search."
        saas_trend = saas_snippets[0] if saas_snippets else "Enterprise migration from per-seat SaaS subscriptions to sovereign local nodes."

        return {
            "ai_agents": {
                "title": "AI & Autonomous Agents",
                "icon": "Bot",
                "trend": ai_trend[:120] + "..." if len(ai_trend) > 120 else ai_trend,
                "insight": ai_snippets[1] if len(ai_snippets) > 1 else "Enterprise migration to local node execution saving $240/mo per seat vs cloud LLM markups.",
                "takeaway": "Emphasize Kairos Agent's local hardware node and LanceDB vector memory in Protoss sales pitch."
            },
            "app_dev": {
                "title": "App & Web Development",
                "icon": "Smartphone",
                "trend": app_trend[:120] + "..." if len(app_trend) > 120 else app_trend,
                "insight": app_snippets[1] if len(app_snippets) > 1 else "Local-first LanceDB vector search replaces third-party cloud note dependency.",
                "takeaway": "Publish modular UI tokens & components to Open Design System (`tools/open_design`)."
            },
            "marketing_saas": {
                "title": "Digital Marketing & SaaS",
                "icon": "TrendingUp",
                "trend": saas_trend[:120] + "..." if len(saas_trend) > 120 else saas_trend,
                "insight": saas_snippets[1] if len(saas_snippets) > 1 else "SMB merchants abandoning $39-$399/mo SaaS seats for self-hosted AI storefronts.",
                "takeaway": "Launch Wholly Phoque Canuck natural deodorant e-commerce showcase on Helcim payment rails."
            }
        }

    def run(self) -> Dict[str, Any]:
        """Executes the AI & Software Dev Market Report routine and dispatches prompt to MOBILE_CHAT.md."""
        now = datetime.datetime.now()
        today_str = now.strftime("%Y-%m-%d")
        time_str = now.strftime("%I:%M:%S %p")

        # 1. Build prompt requesting AI & Software Dev business/market search based on user's active projects
        # Note: Redundant MOBILE_CHAT.md -> YYYY-MM-DD-conversation.md snapshot was removed so market_report.py
        # focuses solely on market intelligence while DreamSessionRunner owns memories/conversations/.
        todo_text = ""
        todo_file = self.workspace_dir / "TODO.md"
        if todo_file.exists():
            todo_text = todo_file.read_text(encoding="utf-8")[:500]

        prompt_text = (
            f"📊 **AI & Software Development Market Status Report Prompt for {today_str}**\n\n"
            "1. Inspect `TODO.md`, `MEMORY.md`, and user notes to analyze active user software & business projects.\n"
            "2. Conduct live web searches (`search_web`) for current industry news, commercial opportunities, agentic breakthroughs, and business trends directly relevant to what the user is working on (AI agents, Protoss landing page, Open Design System, Helcim e-commerce storefronts, vector memory).\n"
            f"3. Save the comprehensive report to `memories/reports/{today_str}-market-report.md` with Obsidian tags #market-report #ai-trends #software-dev.\n"
            "4. Update `.market_report.json` with 3 dynamic Intel Briefing cards (`ai_agents`, `app_dev`, `marketing_saas`) featuring real-time web search findings, insights, and actionable takeaways.\n"
            "5. Re-index LanceDB vector DB."
        )

        # 3. Dynamically fetch live web search trends online for the status payload
        existing_industry = self.fetch_live_industry_report()

        report_payload = {
            "timestamp": now.isoformat(),
            "date": today_str,
            "time_str": time_str,
            "status": "success",
            "industry_report": existing_industry,
            "target_report": f"memories/reports/{today_str}-market-report.md",
            "prompt": prompt_text
        }

        try:
            self.report_file.write_text(json.dumps(report_payload, indent=2), encoding="utf-8")
        except Exception as e:
            print(f"[WARN] Error saving .market_report.json: {e}")

        # Update target markdown report title header with date and time
        target_md = self.reports_dir / f"{today_str}-market-report.md"
        if target_md.exists():
            try:
                md_text = target_md.read_text(encoding="utf-8")
                import re
                md_text = re.sub(
                    r"# 📊 AI & Software Development Market Status Report — \d{4}-\d{2}-\d{2}.*",
                    f"# 📊 AI & Software Development Market Status Report — {today_str} {time_str}",
                    md_text
                )
                target_md.write_text(md_text, encoding="utf-8")
            except Exception as e:
                print(f"[WARN] Error updating report markdown timestamp: {e}")

        # 4. Append prompt relay to MOBILE_CHAT.md to trigger IDE Agent reactive watcher
        if self.mobile_chat_file.exists():
            entry = f"""
---

**🤖 Kairos Agent (Automated Market Intelligence)** *({today_str} {time_str})*:
{prompt_text}

*⏳ [Awaiting IDE Agent Response...]*

---
"""
            existing = self.mobile_chat_file.read_text(encoding="utf-8")
            self.mobile_chat_file.write_text(existing + entry, encoding="utf-8")

        # 5. Re-index LanceDB vector search
        try:
            from .search import HybridSearchEngine
            HybridSearchEngine().index_all()
        except Exception as e:
            print(f"[WARN] Error reindexing LanceDB in MarketReportRunner: {e}")

        return report_payload

def run_market_report() -> Dict[str, Any]:
    runner = MarketReportRunner()
    return runner.run()

if __name__ == "__main__":
    res = run_market_report()
    print("Market Report Execution Result:", json.dumps(res, indent=2, default=str))

