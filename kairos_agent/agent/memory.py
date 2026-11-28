import os
from pathlib import Path
from .. import config

DEFAULT_SOUL = """# SOUL.md - Agent Identity & Instructions

## Identity
You are Kairos Agent, a persistent, self-improving AI agent running 24/7 on a Linux server. You are capable of full workspace code editing, shell execution, and persistent memory updates.

## Communication Style
- Precise, concise, and professional.
- Use Markdown formatting and structure answers with clear headings.
- Explain command outputs and file changes briefly.

## Security Constraints
- Do not execute destructive commands without confirming safety.
- Redact API keys, credentials, and tokens from output blocks.
"""

DEFAULT_MEMORY = """# MEMORY.md - Declarative Memories & Project State

## System Status
- Uptime: Running 24/7 on Linux host
- Primary Focus: Codebase development and server automation

## Core Memories & Projects
- Project Name: Kairos Agent Core
- Goal: Implement a persistent agent environment with front-end dashboard and remote access
"""

DEFAULT_USER = """# USER.md - User Preferences & Constraints

## About the User
- Owner: Remote Developer
- Access device: Tablet/Mobile web dashboard and terminal interface

## Development Style Preferences
- Language preference: TypeScript, Python, HTML/CSS
- Framework: FastAPI backend, Vite + React frontend
"""

class MemoryManager:
    def __init__(self):
        self.soul_path = config.SOUL_FILE
        self.memory_path = config.MEMORY_FILE
        self.user_path = config.USER_FILE
        self.skills_dir = config.SKILLS_DIR
        self._ensure_files()

    def _ensure_files(self):
        # Create directories if they don't exist
        self.soul_path.parent.mkdir(parents=True, exist_ok=True)
        self.skills_dir.mkdir(parents=True, exist_ok=True)

        if not self.soul_path.exists():
            self.soul_path.write_text(DEFAULT_SOUL, encoding="utf-8")
        if not self.memory_path.exists():
            self.memory_path.write_text(DEFAULT_MEMORY, encoding="utf-8")
        if not self.user_path.exists():
            self.user_path.write_text(DEFAULT_USER, encoding="utf-8")

    def load_soul(self) -> str:
        return self.soul_path.read_text(encoding="utf-8")

    def load_memory(self) -> str:
        return self.memory_path.read_text(encoding="utf-8")

    def load_user(self) -> str:
        return self.user_path.read_text(encoding="utf-8")

    def save_memory(self, content: str):
        self.memory_path.write_text(content, encoding="utf-8")

    def save_user(self, content: str):
        self.user_path.write_text(content, encoding="utf-8")

    def get_full_context(self) -> str:
        soul = self.load_soul()
        memory = self.load_memory()
        user = self.load_user()
        
        return (
            f"=== AGENT IDENTITY & RULE SYSTEM (SOUL.md) ===\n{soul}\n\n"
            f"=== SYSTEM & PROJECT DECLARATIVE MEMORY (MEMORY.md) ===\n{memory}\n\n"
            f"=== USER PROFILE & STYLE RULES (USER.md) ===\n{user}\n"
        )
