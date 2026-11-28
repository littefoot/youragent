# NIGHTMARE.md — Nocturnal Security & Self-Healing Protocol

> **Canonical Protocol Specification (Read-Only Reference)**
> Live automated vulnerability scan outputs are written to `memories/reports/nightmare_audit_report.md` so this specification is never overwritten.

## 1. Mission & Architectural Role
The **Nightmare Protocol** (`kairos_agent/agent/nightmare_session.py` + `kairos_agent/agent/vulnerability_daemon.py`) is the adversarial security and self-healing subsystem. Scheduled nightly following the Dream Session and supplemented by a periodic vulnerability daemon, it probes the local runtime, configured workspace repositories, and endpoints for exploitable weaknesses.

## 2. Core Audit Pillars
1. **Runtime Engine & Binary CVE Checks**: Verifies local Node.js, Python, and tunnel binaries against active security advisories.
2. **Workspace Dependency Audits (`npm audit` / Python)**: Scans configured project directories in `kairos_agent/agent/vulnerability_daemon.py` for high/critical dependency vulnerabilities.
3. **Workspace Boundary & Auth Guards**: Enforces `WORKSPACE_DIR` containment and `AUTH_TOKEN` gating on all mutating routes in `kairos_agent/web_server.py`, and checks for accidental `.env` or key exposure.
4. **Endpoint Header Hygiene**: Verifies HSTS, `X-Content-Type-Options: nosniff`, and clickjacking defenses on configured production domains.

## 3. Output & Escalation Routing
- **Live Scan Report**: Written to `memories/reports/nightmare_audit_report.md`.
- **Mobile Alerting**: Critical findings append an alert summary to `MOBILE_CHAT.md`.
- **Morning Brief Integration**: `kairos_agent/agent/daily_brief.py` surfaces unresolved security findings at 08:00 AM.
