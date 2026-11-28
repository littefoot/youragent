import os
import re
import math
from pathlib import Path
from typing import List, Dict, Any
import lancedb

from .. import config

class HybridSearchEngine:
    def __init__(self, workspace_dir: Path = config.WORKSPACE_DIR):
        self.workspace_dir = workspace_dir
        self.db_dir = self.workspace_dir / "kairos_agent" / "data" / "memory_lancedb"
        self.db_dir.parent.mkdir(parents=True, exist_ok=True)
        self.db = lancedb.connect(str(self.db_dir))
        self.table_name = "memory_chunks"

    def _get_files_to_index(self) -> List[Path]:
        files = []
        # Index MEMORY.md, TODO.md, USER.md, MOBILE_CHAT.md
        for name in ["MEMORY.md", "TODO.md", "USER.md", "MOBILE_CHAT.md"]:
            p = self.workspace_dir / name
            if p.exists():
                files.append(p)
        
        # Index memories/*.md & memories/**/*.md (including memories/briefs/*.md)
        memories_dir = self.workspace_dir / "memories"
        if memories_dir.exists():
            for p in memories_dir.rglob("*.md"):
                files.append(p)

        # Index notes/*.md & notes/**/*.md (Obsidian-style Notes System)
        notes_dir = self.workspace_dir / "notes"
        if notes_dir.exists():
            for p in notes_dir.rglob("*.md"):
                files.append(p)
                
        return files

    def index_all(self) -> int:
        """Reads and chunks all memory files into LanceDB table."""
        files = self._get_files_to_index()
        records = []
        
        for file_path in files:
            rel_path = file_path.relative_to(self.workspace_dir).as_posix()
            try:
                content = file_path.read_text(encoding="utf-8")
                # Split content into paragraphs/blocks (~200-400 chars)
                blocks = re.split(r'\n\n+', content)
                for i, block in enumerate(blocks):
                    block_text = block.strip()
                    if len(block_text) < 15:
                        continue
                    
                    records.append({
                        "id": f"{rel_path}:{i}",
                        "file": rel_path,
                        "text": block_text,
                        "chunk_index": i
                    })
            except Exception as e:
                print(f"Error reading {file_path}: {e}")

        if not records:
            return 0

        # Create or overwrite LanceDB table with default embedding model
        table = self.db.create_table(self.table_name, data=records, mode="overwrite")
        return len(records)

    def search_keyword(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        """Executes fast ripgrep/regex keyword search across memory markdown files."""
        files = self._get_files_to_index()
        results = []
        query_words = [w.lower() for w in re.findall(r'\w+', query)]
        if not query_words:
            return []

        for file_path in files:
            rel_path = file_path.relative_to(self.workspace_dir).as_posix()
            try:
                lines = file_path.read_text(encoding="utf-8").split("\n")
                for line_num, line in enumerate(lines, 1):
                    line_lower = line.lower()
                    matches = sum(1 for w in query_words if w in line_lower)
                    if matches > 0:
                        score = matches / len(query_words)
                        results.append({
                            "file": rel_path,
                            "line": line_num,
                            "text": line.strip(),
                            "score": score
                        })
            except Exception:
                continue

        results.sort(key=lambda x: x["score"], reverse=True)
        return results[:limit]

    def hybrid_search(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        """Executes Hybrid Search combining LanceDB vector search + Keyword search via RRF."""
        # 1. Ripgrep keyword search
        kw_results = self.search_keyword(query, limit=limit * 2)
        
        # 2. Vector search via LanceDB (if table exists)
        vector_results = []
        try:
            if self.table_name in self.db.table_names():
                table = self.db.open_table(self.table_name)
                # Query LanceDB FTS/Vector search
                v_res = table.search(query).limit(limit * 2).to_list()
                for r in v_res:
                    vector_results.append({
                        "file": r.get("file", ""),
                        "text": r.get("text", ""),
                        "score": 1.0 / (1.0 + r.get("_distance", 1.0))
                    })
        except Exception as e:
            print(f"LanceDB query warning: {e}")

        # 3. Merging via Reciprocal Rank Fusion (RRF)
        rrf_scores: Dict[str, Dict[str, Any]] = {}
        c = 60  # RRF constant

        for rank, item in enumerate(kw_results, 1):
            key = f"{item['file']}:{item['text'][:30]}"
            if key not in rrf_scores:
                rrf_scores[key] = {"file": item["file"], "text": item["text"], "score": 0.0, "match_type": "keyword"}
            rrf_scores[key]["score"] += 1.0 / (c + rank)

        for rank, item in enumerate(vector_results, 1):
            key = f"{item['file']}:{item['text'][:30]}"
            if key not in rrf_scores:
                rrf_scores[key] = {"file": item["file"], "text": item["text"], "score": 0.0, "match_type": "vector"}
            else:
                rrf_scores[key]["match_type"] = "hybrid"
            rrf_scores[key]["score"] += 1.0 / (c + rank)

        final_list = list(rrf_scores.values())
        final_list.sort(key=lambda x: x["score"], reverse=True)
        return final_list[:limit]
