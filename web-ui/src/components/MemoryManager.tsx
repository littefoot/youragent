import React, { useState, useEffect } from "react";
import { User, Compass, Save, RefreshCw, Search as SearchIcon, Database, FileText, CheckSquare, Shield, Sparkles } from "lucide-react";
import { getApiUrl } from "../App";
import { MemoryGraph3D } from "./MemoryGraph3D";

interface MemoryManagerProps {
  token: string;
  baseUrl: string;
}

type TabType = "graph3d" | "soul" | "memory" | "user" | "todo" | "rules" | "search";

interface SearchResult {
  file: string;
  text: string;
  score: number;
  match_type: "hybrid" | "vector" | "keyword";
}

export const MemoryManager: React.FC<MemoryManagerProps> = ({ token, baseUrl }) => {
  const [activeTab, setActiveTab] = useState<TabType>("graph3d");
  const [contents, setContents] = useState<Record<"soul" | "memory" | "user" | "todo" | "rules", string>>({
    soul: "",
    memory: "",
    user: "",
    todo: "",
    rules: ""
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    fetchMemory();
  }, [baseUrl, token]);

  const fetchMemory = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/memory", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        setContents({
          soul: data.soul || "",
          memory: data.memory || "",
          user: data.user || "",
          todo: data.todo || "",
          rules: data.rules || ""
        });
      }
    } catch (e) {
      console.error("Error loading memories", e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (activeTab === "search" || activeTab === "graph3d") return;
    setSaving(true);
    try {
      const res = await fetch(getApiUrl("/api/memory/save", baseUrl, token), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file_type: activeTab,
          content: contents[activeTab as keyof typeof contents]
        })
      });
      if (res.ok) {
        alert(`${activeTab.toUpperCase()}.md saved successfully!`);
      } else {
        alert("Failed to save memory.");
      }
    } catch (e) {
      alert("Error saving memory: " + e);
    } finally {
      setSaving(false);
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setSearching(true);
    try {
      const res = await fetch(
        getApiUrl(`/api/memory/search?query=${encodeURIComponent(searchQuery)}`, baseUrl, token)
      );
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.results || []);
      }
    } catch (err) {
      console.error("Error searching memory", err);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
      {/* Tabs / Header */}
      <div className="px-3 sm:px-4 py-2 bg-slate-50/90 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2 select-none">
        <div className="flex items-center gap-1 overflow-x-auto max-w-full py-0.5">
          <button
            onClick={() => setActiveTab("graph3d")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
              activeTab === "graph3d"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            <Sparkles size={14} className={activeTab === "graph3d" ? "text-amber-300" : "text-amber-500"} /> 3D Vector Space
          </button>
          <button
            onClick={() => setActiveTab("soul")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
              activeTab === "soul"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            <Compass size={14} /> SOUL.md
          </button>
          <button
            onClick={() => setActiveTab("memory")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
              activeTab === "memory"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            <FileText size={14} /> MEMORY.md
          </button>
          <button
            onClick={() => setActiveTab("user")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
              activeTab === "user"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            <User size={14} /> USER.md
          </button>
          <button
            onClick={() => setActiveTab("todo")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
              activeTab === "todo"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            <CheckSquare size={14} /> TODO.md
          </button>
          <button
            onClick={() => setActiveTab("rules")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
              activeTab === "rules"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            <Shield size={14} /> RULES.md
          </button>
          <button
            onClick={() => setActiveTab("search")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
              activeTab === "search"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            <SearchIcon size={14} /> Search 🔎
          </button>
        </div>
        <div className="flex items-center gap-2">
          {activeTab !== "search" && activeTab !== "graph3d" && (
            <>
              <button
                onClick={fetchMemory}
                disabled={loading}
                className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-500 hover:text-slate-800 transition-all"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-semibold text-xs rounded-xl px-3 py-1.5 flex items-center gap-1.5 transition-all shadow-xs"
              >
                {saving ? (
                  <RefreshCw size={12} className="animate-spin" />
                ) : (
                  <Save size={12} />
                )}
                Save Tab
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Panel Area */}
      {activeTab === "graph3d" ? (
        <div className="flex-1 w-full h-full min-h-0 relative overflow-hidden bg-white">
          <MemoryGraph3D token={token} baseUrl={baseUrl} />
        </div>
      ) : activeTab === "search" ? (
        <div className="flex-1 flex flex-col p-4 space-y-4 overflow-hidden bg-slate-50/50">
          {/* Search Form */}
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center gap-2 focus-within:border-slate-400 transition-all shadow-xs">
              <SearchIcon size={16} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search past daily logs, decisions & chat history (e.g. Tailscale, daily brief)..."
                className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder-slate-400"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !searchQuery.trim()}
              className="bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-semibold text-xs rounded-xl px-4 py-2 flex items-center gap-1.5 transition-all shadow-xs shrink-0"
            >
              {searching ? <RefreshCw size={14} className="animate-spin" /> : <Database size={14} />}
              Search Memory
            </button>
          </form>

          {/* Results List */}
          <div className="flex-1 overflow-y-auto space-y-3">
            {searchResults.map((res, i) => (
              <div
                key={i}
                className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2 hover:border-slate-300 transition-all shadow-xs"
              >
                <div className="flex justify-between items-center text-xs">
                  <span className="font-mono text-slate-900 flex items-center gap-1.5 font-semibold">
                    <FileText size={13} className="text-slate-500" /> {res.file}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200 uppercase">
                    {res.match_type} match
                  </span>
                </div>
                <p className="text-xs text-slate-700 font-mono leading-relaxed whitespace-pre-wrap bg-slate-50 p-2.5 rounded-lg border border-slate-200/80">
                  {res.text}
                </p>
              </div>
            ))}

            {searchResults.length === 0 && !searching && (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-2 p-8 text-center">
                <Database size={32} className="text-slate-300 animate-pulse" />
                <p className="font-semibold text-slate-700 text-sm">3-Tier Hybrid Search Active</p>
                <p className="text-xs text-slate-500 max-w-sm">Type a search query above to query past daily archives, memories, and chat logs across LanceDB vector embeddings and Ripgrep keywords.</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 relative flex bg-white">
          <textarea
            value={contents[activeTab as keyof typeof contents] || ""}
            onChange={(e) => {
              if (activeTab in contents) {
                setContents((prev) => ({ ...prev, [activeTab]: e.target.value }));
              }
            }}
            className="flex-1 p-5 bg-transparent outline-none border-none font-mono text-xs text-slate-800 resize-none leading-relaxed overflow-auto focus:ring-0"
            placeholder={`Add your ${activeTab.toUpperCase()}.md configurations here...`}
            spellCheck="false"
          />
        </div>
      )}
    </div>
  );
};
