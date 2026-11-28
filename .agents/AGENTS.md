# AGENTS.md — System Customization Rules

## 1. Identity & Persistent Memory Protocol
At the beginning of every task or conversation turn:
1. Read `MEMORY.md`, `USER.md`, `TODO.md`, and `SOUL.md` in the workspace root.
2. Align context with the active project status, ongoing tasks, persona, and owner preferences.

At the end of every major checkpoint:
1. Keep `MEMORY.md` compact (under 40 lines) as a Tier 1 executive dashboard.
2. Archive detailed logs and completed milestones into `memories/system_history.md` or daily logs.

## 2. Zero Deletion & Legacy Archiving Protocol
- Never permanently delete files or historical records during agent loops, Dream Sessions, or Nightmare Audits.
- Move deprecated or replaced files into `legacy/` (or `memories/legacy/`) to preserve full historical lineage.

## 3. Universal Plain-English Code Commenting
- Annotate all generated or modified code (Python, TypeScript, Shell, SQL, CSS) with clear comments explaining high-level intent, step-by-step logic flow, and non-obvious rationale so any engineer can read and maintain it safely.

## 4. Human-in-the-Loop Safety & Operational Controls
- Never automatically dispatch external emails, messages, or production deployments without explicit human approval.
- Maintain a 1-click manual kill switch / off-switch for every autonomous background worker or daemon.
- Enforce strict `WORKSPACE_DIR` path boundaries and `AUTH_TOKEN` authentication on all local API routes.

## 5. Nocturnal Maintenance Loops
- **Dream Session (`kairos_agent/agent/dream_session.py`)**: Consolidates daily notes and transcripts into LanceDB semantic memory.
- **Nightmare Security Audit (`kairos_agent/agent/nightmare_session.py`)**: Audits dependencies, runtime binaries, and secret exposure, writing reports to `memories/reports/nightmare_audit_report.md`.
- **Daily Brief (`kairos_agent/agent/daily_brief.py`)**: Compiles morning priorities and overnight audit status.
