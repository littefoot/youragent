# [Your] AI — Local, Private, Forever AI Agent

A persistent, self-hosted AI assistant that runs on your own hardware with local markdown memory, a LanceDB vector vault, mobile web UI, and human-in-the-loop oversight.

## Three Modes of Operation
1. **Mode 1 — Cloud-Assisted ($0 DIY):** Runs on any existing laptop or mini-PC using encrypted API bridges (Claude, ChatGPT, Gemini) with local memory and mobile control.
2. **Mode 2 — Hybrid Local + Cloud:** 8GB+ RAM (32GB recommended) + local GPU for offline OCR, embeddings, and quantized local models (Qwen, Gemma).
3. **Mode 3 — 100% Local Air-Gapped:** 128GB+ unified memory hardware running frontier open-weight models with zero external cloud calls.

## Quick Start

```bash
# 1. Copy environment template and add your local settings
cp .env.example .env

# 2. Install Python dependencies
pip install -e .

# 3. Install & build the mobile/desktop Web UI
cd web-ui && npm install && npm run build && cd ..

# 4. Launch the unified runtime supervisor (API :8000 + Web UI :5173)
python supervisor.py
```

## Core Files
- `MEMORY.md` — Compact executive state dashboard (under 40 lines).
- `USER.md` — Your preferences, hardware specs, and workflow rules.
- `TODO.md` — Daily priorities reviewed during your morning brief.
- `SOUL.md` — Agent persona, communication tone, and safety guardrails.
- `kairos_agent/` — FastAPI backend, LanceDB vector engine, scheduler, and agent loops.
- `web-ui/` — Light-themed mobile & desktop PWA interface (Dashboard, Chat, Editor, Terminal, 3D Memory Graph).

## Privacy First
Personal memory folders (`memories/`, `notes/`, `data/`, `.env`, `*.db`) are pre-ignored in `.gitignore` so your private data stays strictly on your own disk.
