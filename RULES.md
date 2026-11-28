# RULES.md — System Rules Pointer

> Canonical system customization rules reside in [`.agents/AGENTS.md`](.agents/AGENTS.md).

## Critical Development Standards
1. **Universal Plain-English Code Commenting**:
   - Every script, route handler, algorithm, and UI component (TypeScript, JavaScript, Python, SQL, Shell, HTML/CSS) should include clear comments explaining high-level purpose, step-by-step mechanics, and non-obvious rationale.
2. **Zero Deletion**:
   - Archive outdated files to `legacy/` rather than permanently deleting them.
3. **Human-in-the-Loop Safety**:
   - Stage external messages and deployments for owner approval before dispatch.
