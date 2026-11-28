import { useState, useEffect } from "react";
import { Dashboard } from "./components/Dashboard";
import { Chat } from "./components/Chat";
import { Editor } from "./components/Editor";
import { Terminal } from "./components/Terminal";
import { MemoryManager } from "./components/MemoryManager";
import {
  LayoutDashboard,
  MessageSquare,
  FileCode,
  Terminal as TermIcon,
  Compass,
  Settings,
  ShieldCheck,
  ShieldAlert,
  Cpu,
  Maximize,
  Minimize,
  Lock
} from "lucide-react";
import { LockScreen } from "./components/LockScreen";

export const getApiUrl = (path: string, baseUrl: string, token?: string) => {
  const scheme = window.location.protocol === "https:" ? "https" : "http";
  const formattedBase = baseUrl.startsWith("http://") || baseUrl.startsWith("https://")
    ? baseUrl
    : `${scheme}://${baseUrl}`;
  const sep = path.includes("?") ? "&" : "?";
  const tokenParam = token ? `${sep}token=${token}` : "";
  return `${formattedBase}${path}${tokenParam}`;
};

export function App() {
  const [activeTab, setActiveTab] = useState<"dashboard" | "chat" | "editor" | "terminal" | "memory">(() => {
    try {
      const saved = localStorage.getItem("kairos_active_tab");
      if (saved && ["dashboard", "chat", "editor", "terminal", "memory"].includes(saved)) {
        return saved as "dashboard" | "chat" | "editor" | "terminal" | "memory";
      }
    } catch {
      // ignore
    }
    return "dashboard";
  });
  const [baseUrl, setBaseUrl] = useState<string>(() => {
    const saved = localStorage.getItem("kairos_base_url");
    if (saved && !saved.includes("trycloudflare.com") && !saved.includes(":8000")) return saved;
    if (window.location.hostname.includes("trycloudflare.com") || window.location.port === "" || window.location.protocol === "https:") {
      return window.location.host;
    }
    return `${window.location.hostname}:8000`;
  });
  const [token, setToken] = useState<string>(() => {
    return localStorage.getItem("kairos_token") || sessionStorage.getItem("kairos_token") || "";
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return !!(localStorage.getItem("kairos_token") || sessionStorage.getItem("kairos_token"));
  });
  const [showConfig, setShowConfig] = useState(false);
  const [isServerHealthy, setIsServerHealthy] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Validate stored credentials on startup
  useEffect(() => {
    const verifyInitialAuth = async () => {
      const stored = localStorage.getItem("kairos_token") || sessionStorage.getItem("kairos_token");
      if (!stored) {
        setIsAuthenticated(false);
        return;
      }
      try {
        const res = await fetch(getApiUrl("/api/auth/verify", baseUrl, stored));
        if (res.ok) {
          setIsAuthenticated(true);
        } else {
          localStorage.removeItem("kairos_token");
          sessionStorage.removeItem("kairos_token");
          setToken("");
          setIsAuthenticated(false);
        }
      } catch {
        // If offline (subway mode), keep authenticated if stored token exists
        if (stored) {
          setIsAuthenticated(true);
        }
      }
    };
    verifyInitialAuth();
  }, [baseUrl]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
      }
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(getApiUrl("/api/auth/logout", baseUrl, token), { method: "POST" });
    } catch {}
    localStorage.removeItem("kairos_token");
    sessionStorage.removeItem("kairos_token");
    setToken("");
    setIsAuthenticated(false);
  };

  useEffect(() => {
    localStorage.setItem("kairos_base_url", baseUrl);
  }, [baseUrl]);

  useEffect(() => {
    try {
      localStorage.setItem("kairos_active_tab", activeTab);
    } catch {}
  }, [activeTab]);

  useEffect(() => {
    if (token) {
      localStorage.setItem("kairos_token", token);
    }
  }, [token]);

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 5000);
    return () => clearInterval(interval);
  }, [baseUrl, token]);

  useEffect(() => {
    const handleBlur = (e: FocusEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        window.scrollTo(0, 0);
      }
    };
    window.addEventListener("focusout", handleBlur);
    return () => window.removeEventListener("focusout", handleBlur);
  }, []);

  const checkHealth = async () => {
    try {
      // Validate server connectivity and authorization token in parallel
      const [resHealth, resAuth] = await Promise.all([
        fetch(getApiUrl("/api/health", baseUrl)),
        token
          ? fetch(getApiUrl("/api/auth/verify", baseUrl, token))
          : Promise.resolve({ ok: false, status: 401 } as Response)
      ]);
      setIsServerHealthy(resHealth.ok);

      // If token is revoked or invalidated by host, immediately evict session
      if (resAuth.status === 401) {
        localStorage.removeItem("kairos_token");
        sessionStorage.removeItem("kairos_token");
        setToken("");
        setIsAuthenticated(false);
      }
    } catch {
      setIsServerHealthy(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <LockScreen
        baseUrl={baseUrl}
        onUnlock={(validToken) => {
          setToken(validToken);
          setIsAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col bg-[#f8fafc] text-slate-800 font-sans antialiased overflow-hidden overscroll-none">
      {/* Unified Permanent Top Header with Integrated Navigation Tabs */}
      <header className="shrink-0 z-40 px-2.5 sm:px-5 py-2 sm:py-2.5 bg-white/95 backdrop-blur-md border-b border-slate-200/80 flex justify-between items-center shadow-xs gap-1.5 sm:gap-2">
        {/* Brand Logo */}
        <div
          onClick={() => setActiveTab("dashboard")}
          className="flex items-center gap-2 cursor-pointer group select-none shrink-0"
          title="Return to Executive Dashboard"
        >
          <div className="p-1.5 bg-slate-100 group-hover:bg-slate-200/80 rounded-xl border border-slate-200 text-slate-700 transition-all">
            <Cpu size={18} className="animate-pulse text-slate-800" />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-xs font-bold tracking-widest uppercase text-slate-900 group-hover:text-cyan-600 transition-colors">
              Kairos OS
            </h1>
            <p className="text-[10px] text-slate-500 font-medium">Persistent Agent</p>
          </div>
        </div>

        {/* Integrated Navigation Tabs Bar */}
        <nav className="flex items-center gap-1 sm:gap-1.5 bg-slate-100/90 p-1 rounded-2xl border border-slate-200/80 shadow-inner">
          <button
            onClick={() => setActiveTab("dashboard")}
            title="Executive Dashboard"
            className={`p-2 sm:px-3 sm:py-1.5 rounded-xl transition-all flex items-center gap-1.5 text-xs font-semibold ${
              activeTab === "dashboard"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
            }`}
          >
            <LayoutDashboard size={16} />
            <span className="hidden md:inline">Dashboard</span>
          </button>
          <button
            onClick={() => setActiveTab("chat")}
            title="Chat Loop"
            className={`p-2 sm:px-3 sm:py-1.5 rounded-xl transition-all flex items-center gap-1.5 text-xs font-semibold ${
              activeTab === "chat"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
            }`}
          >
            <MessageSquare size={16} />
            <span className="hidden md:inline">Chat</span>
          </button>
          <button
            onClick={() => setActiveTab("editor")}
            title="File Editor"
            className={`p-2 sm:px-3 sm:py-1.5 rounded-xl transition-all flex items-center gap-1.5 text-xs font-semibold ${
              activeTab === "editor"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
            }`}
          >
            <FileCode size={16} />
            <span className="hidden md:inline">Editor</span>
          </button>
          <button
            onClick={() => setActiveTab("terminal")}
            title="Shell Console"
            className={`p-2 sm:px-3 sm:py-1.5 rounded-xl transition-all flex items-center gap-1.5 text-xs font-semibold ${
              activeTab === "terminal"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
            }`}
          >
            <TermIcon size={16} />
            <span className="hidden md:inline">Terminal</span>
          </button>
          <button
            onClick={() => setActiveTab("memory")}
            title="Soul & Memory"
            className={`p-2 sm:px-3 sm:py-1.5 rounded-xl transition-all flex items-center gap-1.5 text-xs font-semibold ${
              activeTab === "memory"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
            }`}
          >
            <Compass size={16} />
            <span className="hidden md:inline">Memory</span>
          </button>
        </nav>

        {/* Server status & settings toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center text-xs">
            {isServerHealthy ? (
              <span className="flex items-center gap-1 text-emerald-800 font-medium bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px]">
                <ShieldCheck size={12} className="text-emerald-600" /> <span className="hidden sm:inline">Online</span>
              </span>
            ) : (
              <span className="flex items-center gap-1 text-rose-800 font-medium bg-rose-50 border border-rose-200/80 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px]">
                <ShieldAlert size={12} className="text-rose-600" /> <span className="hidden sm:inline">Offline</span>
              </span>
            )}
          </div>
          <button
            onClick={handleLogout}
            title="Lock Node (Clear Credentials)"
            className="p-1.5 bg-slate-100 hover:bg-slate-200/70 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 transition-all flex items-center gap-1 text-[11px] font-medium"
          >
            <Lock size={15} />
            <span className="hidden sm:inline">Lock</span>
          </button>
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen" : "Enter Native Fullscreen (Hide Address Bar)"}
            className="p-1.5 bg-slate-100 hover:bg-slate-200/70 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 transition-all flex items-center gap-1 text-[11px] font-medium"
          >
            {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
            <span className="hidden sm:inline">{isFullscreen ? "Exit" : "Fullscreen"}</span>
          </button>
          <button
            onClick={() => setShowConfig(!showConfig)}
            title="Connection Settings"
            className="p-1.5 bg-slate-100 hover:bg-slate-200/70 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 transition-all"
          >
            <Settings size={15} />
          </button>
        </div>
      </header>

      {/* Main Panel Content */}
      <main className={`flex-1 overflow-hidden flex flex-col relative min-h-0 ${activeTab === "memory" ? "p-1 sm:p-2" : "p-2 sm:p-3 md:p-5 gap-3 md:gap-4"}`}>
        {/* Connection Setup Overlay Modal */}
        {showConfig && (
          <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-xs z-30 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 shadow-xl space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Connection Settings</h2>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Server Address
                </label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="e.g. localhost:8000"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:border-slate-400 focus:bg-white outline-none transition-all"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Security Auth Token
                </label>
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Auth Token"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:border-slate-400 focus:bg-white outline-none transition-all"
                />
              </div>
              <button
                onClick={() => {
                  setShowConfig(false);
                  checkHealth();
                }}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 rounded-xl text-xs transition-all shadow-sm"
              >
                Save & Connect
              </button>
            </div>
          </div>
        )}

        {/* Tab content viewer (Zero Unmounting State Preservation) */}
        <div className="flex-1 min-h-0 relative flex flex-col overflow-hidden">
          <div className={activeTab === "dashboard" ? "flex-1 flex flex-col min-h-0 h-full overflow-hidden" : "hidden"}>
            <Dashboard token={token} baseUrl={baseUrl} />
          </div>
          <div className={activeTab === "chat" ? "flex-1 flex flex-col min-h-0 h-full overflow-hidden" : "hidden"}>
            <Chat token={token} baseUrl={baseUrl} isActive={activeTab === "chat"} />
          </div>
          <div className={activeTab === "editor" ? "flex-1 flex flex-col min-h-0 h-full overflow-hidden" : "hidden"}>
            <Editor token={token} baseUrl={baseUrl} />
          </div>
          <div className={activeTab === "terminal" ? "flex-1 flex flex-col min-h-0 h-full overflow-hidden" : "hidden"}>
            <Terminal token={token} baseUrl={baseUrl} />
          </div>
          <div className={activeTab === "memory" ? "flex-1 flex flex-col min-h-0 h-full overflow-hidden" : "hidden"}>
            <MemoryManager token={token} baseUrl={baseUrl} />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
