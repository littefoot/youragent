import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Send, Terminal, Loader2, Paperclip, X, ChevronDown, ChevronUp, Brain, Cpu, FileText, ExternalLink, Download, AlertCircle } from "lucide-react";
import { getApiUrl } from "../App";

const InsideLinkContext = React.createContext(false);

interface Message {
  id?: number;
  role: "user" | "model";
  content: string;
  timestamp?: string;
  timestamp_sec?: number;
  toolLogs?: string[];
  isQueued?: boolean;
}

interface DemoScenario {
  id: string;
  name: string;
  badge: string;
  initialMessage: string;
  autoReply?: (userText: string) => string;
}

const DEMO_SCENARIOS: Record<string, DemoScenario> = {
  welcome: {
    id: "welcome",
    name: "Customer Onboarding (Welcome)",
    badge: "Fresh Out The Box Demo",
    initialMessage: "Hello! Welcome to the Kairos Agent dashboard, I'm fresh out the box (or the void hard to tell), tell me a little about yourself, what are your most important goals... and who am I?!",
    autoReply: (_userText: string) => `Nice to meet you! 🚀 I'm Kairos Agent — your autonomous, self-improving developer assistant running 24/7 inside your IDE. I'm connected to your local workspace, vector memory, and background daemons. Let's get to work!`
  },
  brief: {
    id: "brief",
    name: "Morning Daily Briefing",
    badge: "Executive Morning Brief Demo",
    initialMessage: `### ☀️ Kairos Daily Briefing — ${new Date().toISOString().split('T')[0]}

- **Overnight Maintenance**: Dream Session ✅ | Nightmare Audit ✅ (100% Secure)
- **Top Priorities (\`TODO.md\`)**:
- Publish Kairos Agent Landing Page on "Protoss" Website
- 3D Vector Space Representation of LanceDB Vector DB
- Open Design Architecture

What next?`,
    autoReply: (userText: string) => `Understood! Prioritizing: "${userText}". Execution queued in task worker daemon.`
  },
  cli: {
    id: "cli",
    name: "Command Center CLI",
    badge: "Command Center Simulator",
    initialMessage: `### ⚡ Kairos Autonomous Agency Control Center

All background services online & operational:
- **FastAPI Core API**: \`:8000\` (Listening on Tailscale mesh \`<YOUR_TAILSCALE_IP>\`)
- **React Web UI**: \`:5173\` (PWA Standalone & SSL Tunnel connected)
- **LanceDB Vector DB**: 702 memory chunks indexed
- **Task Daemon**: Ready for remote execution

Type a command like \`kairos run launch-campaign\` or ask a question!`,
    autoReply: (userText: string) => `[CLI TASK COMPLETED] ${userText}\n- Status: 200 OK\n- Runtime: 0.38s\n- Output logged to TODO.md`
  }
};

const renderMessageContent = (
  content: string, 
  baseUrl: string, 
  token: string, 
  onOpenFile?: (filepath: string) => void,
  isDark: boolean = false
) => {
  const imgRegex = /!\[(.*?)\]\((.*?)\)/g;
  const parts: { type: 'text' | 'image'; value?: string; alt?: string; url?: string }[] = [];
  let lastIndex = 0;
  let match;

  while ((match = imgRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: content.substring(lastIndex, match.index) });
    }
    let imgUrl = match[2];
    if (imgUrl.startsWith("/api/files/raw")) {
      imgUrl = `http://${baseUrl}${imgUrl}&token=${token}`;
    }
    parts.push({ type: 'image', alt: match[1], url: imgUrl });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    parts.push({ type: 'text', value: content.substring(lastIndex) });
  }

  if (parts.length === 0) {
    parts.push({ type: 'text', value: content });
  }

  return (
    <>
      {parts.map((part, i) => {
        if (part.type === 'image') {
          return (
            <div key={i} className="my-2 max-w-full overflow-hidden rounded-xl border border-slate-200 shadow-xs">
              <img
                src={part.url}
                alt={part.alt || "Uploaded attachment"}
                className="max-h-80 w-auto object-contain rounded-xl hover:opacity-95 transition-all bg-slate-950/5"
                loading="lazy"
              />
            </div>
          );
        }
        return (
          <ReactMarkdown
            key={i}
            urlTransform={(url) => url}
            remarkPlugins={[remarkGfm]}
            components={{
              p: ({ children }) => <p className="mb-2 last:mb-0 text-base leading-relaxed">{children}</p>,
              a: ({ href, children }) => {
                const target = href || (typeof children === 'string' ? children.trim() : '');
                if (!target) return <span>{children}</span>;

                const isPdf = target.toLowerCase().endsWith(".pdf") || target.toLowerCase().includes(".pdf?");
                if (isPdf) {
                  const cleanPdfPath = decodeURIComponent(target.replace(/^file:\/\/\/?/, ''));
                  const rawPdfUrl = getApiUrl(`/api/files/raw?filepath=${encodeURIComponent(cleanPdfPath)}`, baseUrl, token);
                  return (
                    <InsideLinkContext.Provider value={true}>
                      <a
                        href={rawPdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 font-medium transition-all text-left break-all cursor-pointer mx-0.5 px-2.5 py-1 rounded-lg border text-sm active:scale-95 shadow-2xs ${
                          isDark 
                            ? 'bg-rose-950/70 hover:bg-rose-900/90 text-rose-200 border-rose-700/80' 
                            : 'bg-rose-50 hover:bg-rose-100/90 text-rose-800 border-rose-200'
                        }`}
                        title="Open PDF in new tab"
                      >
                        <span className="text-xs">📕</span>
                        <span className="underline decoration-rose-300 hover:decoration-rose-600 font-semibold">{children}</span>
                        <span className="text-[11px] opacity-75 font-normal ml-0.5">↗</span>
                      </a>
                    </InsideLinkContext.Provider>
                  );
                }

                const isLocalFile = target.startsWith("file://") || 
                  target.endsWith(".md") || 
                  target.endsWith(".txt") || 
                  target.endsWith(".json") || 
                  target.endsWith(".ts") || 
                  target.endsWith(".tsx") || 
                  target.endsWith(".py") || 
                  target.endsWith(".html") || 
                  target.includes("/notes/") ||
                  target.includes("notes/") ||
                  target.includes("memories/");

                if (isLocalFile && onOpenFile) {
                  return (
                    <InsideLinkContext.Provider value={true}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onOpenFile(target);
                        }}
                        className={`inline-flex items-center gap-1.5 font-medium transition-all text-left break-all cursor-pointer mx-0.5 px-2 py-0.5 rounded-lg border text-sm active:scale-95 ${
                          isDark 
                            ? 'bg-slate-700 hover:bg-slate-600 text-slate-100 border-slate-600/80 shadow-2xs' 
                            : 'bg-slate-100 hover:bg-slate-200/90 text-slate-800 border-slate-300/80 shadow-2xs'
                        }`}
                        title="Tap to preview file in popup"
                      >
                        <span className="text-xs">📄</span>
                        <span className="underline decoration-slate-400/60 hover:decoration-slate-700">{children}</span>
                      </button>
                    </InsideLinkContext.Provider>
                  );
                }

                return (
                  <InsideLinkContext.Provider value={true}>
                    <a
                      href={target}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={isDark ? "text-indigo-200 hover:underline" : "text-slate-900 underline decoration-slate-400 hover:decoration-slate-700 font-medium"}
                    >
                      {children}
                    </a>
                  </InsideLinkContext.Provider>
                );
              },
              code: ({ className, children, ...props }) => {
                const isInline = !className;
                const isInsideLink = React.useContext(InsideLinkContext);
                const codeText = typeof children === "string" ? children.trim() : "";
                
                if (isInsideLink) {
                  return isInline ? (
                    <code className="font-mono text-xs font-semibold underline decoration-inherit bg-transparent" {...props}>
                      {children}
                    </code>
                  ) : (
                    <code {...props}>{children}</code>
                  );
                }
                
                const cleanCodeText = codeText.replace(/^[📕📄\s]+/, '').replace(/[\s↗]+$/, '').trim();
                if (isInline && cleanCodeText && cleanCodeText.toLowerCase().endsWith(".pdf")) {
                  const cleanPdfPath = decodeURIComponent(cleanCodeText.replace(/^file:\/\/\/?/, ''));
                  const rawPdfUrl = getApiUrl(`/api/files/raw?filepath=${encodeURIComponent(cleanPdfPath)}`, baseUrl, token);
                  return (
                    <a
                      href={rawPdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono transition-all border cursor-pointer active:scale-95 bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200"
                      title="Open PDF in new tab"
                    >
                      <span>📕</span>
                      <span className="underline decoration-rose-400 font-semibold">{cleanCodeText}</span>
                      <span className="text-[10px]">↗</span>
                    </a>
                  );
                }

                const isCodeFile = isInline && codeText && (
                  codeText.endsWith(".md") || 
                  codeText.endsWith(".json") || 
                  codeText.endsWith(".py") || 
                  codeText.endsWith(".ts") || 
                  codeText.endsWith(".tsx") || 
                  codeText.includes("notes/") ||
                  codeText.includes("memories/")
                );

                if (isCodeFile && onOpenFile) {
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onOpenFile(codeText);
                      }}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs sm:text-sm font-mono transition-all border cursor-pointer active:scale-95 ${
                        isDark
                          ? 'bg-slate-700/80 hover:bg-slate-700 text-slate-100 border-slate-600'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                      }`}
                      title="Tap to preview file"
                    >
                      <span className="text-[11px]">📄</span>
                      <span>{children}</span>
                    </button>
                  );
                }

                return isInline ? (
                  <code className="bg-slate-700/60 text-slate-100 px-1.5 py-0.5 rounded text-sm font-mono" {...props}>
                    {children}
                  </code>
                ) : (
                  <code className="block bg-slate-900 text-slate-100 p-3 rounded-xl text-sm font-mono overflow-x-auto my-2 border border-slate-700/60" {...props}>
                    {children}
                  </code>
                );
              },
              ul: ({ children }) => <ul className="list-disc list-inside my-2 space-y-1">{children}</ul>,
              ol: ({ children }) => <ol className="list-decimal list-inside my-2 space-y-1">{children}</ol>,
              li: ({ children }) => <li className="text-base">{children}</li>,
              h1: ({ children }) => <h1 className="text-xl font-bold my-2 text-slate-900">{children}</h1>,
              h2: ({ children }) => <h2 className="text-lg font-bold my-2 text-slate-900">{children}</h2>,
              h3: ({ children }) => <h3 className="text-base font-bold my-1 text-slate-800">{children}</h3>,
              blockquote: ({ children }) => (
                <blockquote className="border-l-4 border-slate-400 pl-3 my-2 text-slate-600 italic">
                  {children}
                </blockquote>
              )
            }}
          >
            {part.value || ""}
          </ReactMarkdown>
        );
      })}
    </>
  );
};

/**
 * formatMessageTimestamp
 * ======================
 * Formats a message timestamp into a clean, human-readable relative label:
 *   - "Today, 1:16 PM" for messages sent today
 *   - "Yesterday, 12:48 PM" for messages sent yesterday
 *   - "Nov 17, 12:48 PM" for earlier dates in the current calendar year
 *   - "Nov 17, 2025, 12:48 PM" for messages across previous years
 *
 * Handles both epoch seconds (`timestampSec`) and raw timestamp strings,
 * including ISO prefixes ("2026-11-19 01:16:00 PM") and bare times ("01:16:00 PM").
 */
export const formatMessageTimestamp = (rawTimestamp?: string, timestampSec?: number): string => {
  if (!rawTimestamp && !timestampSec) return "";

  let dateObj: Date | null = null;

  // 1. If explicit Unix epoch seconds are available, use directly
  if (timestampSec && timestampSec > 0) {
    dateObj = new Date(timestampSec * 1000);
  } else if (rawTimestamp) {
    const trimmed = rawTimestamp.trim();

    // Preserve strings that are already formatted with relative prefixes
    if (/^(today|yesterday|[a-z]{3}\s+\d{1,2})/i.test(trimmed)) {
      return trimmed;
    }

    // Try parsing "YYYY-MM-DD HH:MM:SS AM/PM"
    const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})[\sT]+(.+)$/);
    if (isoMatch) {
      const parsedIso = Date.parse(`${isoMatch[1]} ${isoMatch[2]}`);
      if (!isNaN(parsedIso)) {
        dateObj = new Date(parsedIso);
      }
    }

    // Fallback standard parse
    if (!dateObj) {
      const parsed = Date.parse(trimmed);
      if (!isNaN(parsed)) {
        dateObj = new Date(parsed);
      }
    }
  }

  // If a valid Date was resolved, format with relative day prefix
  if (dateObj && !isNaN(dateObj.getTime())) {
    const now = new Date();
    const isToday =
      dateObj.getFullYear() === now.getFullYear() &&
      dateObj.getMonth() === now.getMonth() &&
      dateObj.getDate() === now.getDate();

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
      dateObj.getFullYear() === yesterday.getFullYear() &&
      dateObj.getMonth() === yesterday.getMonth() &&
      dateObj.getDate() === yesterday.getDate();

    const timeStr = dateObj.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

    if (isToday) {
      return `Today, ${timeStr}`;
    }
    if (isYesterday) {
      return `Yesterday, ${timeStr}`;
    }

    const isCurrentYear = dateObj.getFullYear() === now.getFullYear();
    const dateStr = dateObj.toLocaleDateString([], {
      month: "short",
      day: "numeric",
      ...(isCurrentYear ? {} : { year: "numeric" }),
    });

    return `${dateStr}, ${timeStr}`;
  }

  // Fallback for bare time strings (e.g. "01:16:00 PM" -> "Today, 1:16 PM")
  if (rawTimestamp) {
    const trimmed = rawTimestamp.trim();
    if (/^(today|yesterday)/i.test(trimmed)) {
      return trimmed;
    }
    const cleanTime = trimmed.replace(/:(\d{2}):\d{2}\s+([AP]M)/i, ":$1 $2");
    return `Today, ${cleanTime}`;
  }

  return "";
};

const ChatMessageItem = React.memo(({ msg, baseUrl, token, onOpenFile }: { msg: Message; baseUrl: string; token: string; onOpenFile?: (filepath: string) => void }) => {
  const isDark = msg.role === "user";
  return (
    <div
      className={`flex flex-col ${
        isDark ? "items-end" : "items-start"
      }`}
    >
      <div
        className={`max-w-[94%] md:max-w-[85%] rounded-2xl px-4 py-3 text-base leading-relaxed break-words [word-break:break-word] overflow-hidden ${
          isDark
            ? "bg-slate-800 text-white rounded-tr-none shadow-xs"
            : "bg-white text-slate-800 rounded-tl-none border border-slate-200/80 shadow-xs"
        }`}
      >
        {renderMessageContent(msg.content, baseUrl, token, onOpenFile, isDark)}
      </div>

      {msg.timestamp && (
        <span className="text-xs text-slate-400 font-medium mt-1 px-1.5 tracking-tight">
          {formatMessageTimestamp(msg.timestamp, msg.timestamp_sec)}
        </span>
      )}

      {msg.isQueued && (
        <div className="mt-1 flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/80 font-mono shadow-2xs">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
          <span>Subway Mode: Queued locally</span>
        </div>
      )}
      
      {msg.toolLogs && msg.toolLogs.length > 0 && (
        <div className="mt-1.5 text-xs text-slate-600 bg-slate-100/80 p-2.5 rounded-xl border border-slate-200/60 max-w-[85%] font-mono space-y-0.5">
          <span className="font-medium text-slate-700">Tool Executions:</span>
          {msg.toolLogs.map((log, i) => (
            <p key={i} className="opacity-80">▸ {log}</p>
          ))}
        </div>
      )}
    </div>
  );
});

interface ChatProps {
  token: string;
  baseUrl: string;
  isActive?: boolean;
}

export const Chat: React.FC<ChatProps> = ({ token, baseUrl, isActive }) => {
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const cached = localStorage.getItem("kairos_chat_history_cache");
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);
  const [offlineQueue, setOfflineQueue] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("kairos_offline_queue");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const saveOfflineQueue = useCallback((queue: string[]) => {
    setOfflineQueue(queue);
    try {
      localStorage.setItem("kairos_offline_queue", JSON.stringify(queue));
    } catch (e) {
      console.warn("Failed to persist offline queue to localStorage:", e);
    }
  }, []);

  const [input, setInput] = useState(() => localStorage.getItem("kairos_chat_draft") || "");
  const [status, setStatus] = useState<"idle" | "thinking">("idle");
  const [uploading, setUploading] = useState(false);
  const [filePreview, setFilePreview] = useState<{
    path: string;
    filename: string;
    content: string;
    loading: boolean;
    error?: string;
  } | null>(null);

  const handleOpenFile = useCallback(async (filepath: string) => {
    const cleanPath = decodeURIComponent(filepath.replace(/^file:\/\/\/?/, ''));
    const parts = cleanPath.split(/[\\/]/);
    const filename = parts[parts.length - 1] || "Document";

    // If it's a PDF, set filePreview to open the in-app viewer modal
    if (cleanPath.toLowerCase().endsWith(".pdf")) {
      setFilePreview({
        path: cleanPath,
        filename,
        content: "",
        loading: false,
      });
      return;
    }

    setFilePreview({
      path: filepath,
      filename,
      content: "",
      loading: true,
    });

    try {
      const url = getApiUrl(`/api/files/read?filepath=${encodeURIComponent(filepath)}`, baseUrl, token);
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Failed to load file (${res.status} ${res.statusText})`);
      }
      const data = await res.json();
      setFilePreview({
        path: filepath,
        filename,
        content: data.content || "",
        loading: false,
      });
    } catch (err: any) {
      setFilePreview({
        path: filepath,
        filename,
        content: "",
        loading: false,
        error: err.message || "Failed to load document.",
      });
    }
  }, [baseUrl, token]);

  const [stagedImage, setStagedImage] = useState<{ raw_url: string; markdown: string } | null>(() => {
    try {
      const saved = localStorage.getItem("kairos_chat_staged_image");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem("kairos_chat_draft", input);
  }, [input]);

  useEffect(() => {
    if (stagedImage) {
      localStorage.setItem("kairos_chat_staged_image", JSON.stringify(stagedImage));
    } else {
      localStorage.removeItem("kairos_chat_staged_image");
    }
  }, [stagedImage]);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const userScrolledRef = useRef(false);
  const initialScrollDoneRef = useRef(false);

  const lastMessageIsModel = messages.length > 0 && messages[messages.length - 1].role === "model";
  const isAgentThinking = status === "thinking" && !lastMessageIsModel;

  // Demo Mode State
  const [isDemoMode] = useState<boolean>(false);
  const [activeScenarioId] = useState<string>("welcome");
  const [demoMessages, setDemoMessages] = useState<Message[]>([]);
  const [isDemoThinking, setIsDemoThinking] = useState<boolean>(false);

  const [ideStats, setIdeStats] = useState<{ ideTurns: number; estimatedTokens: number; sessionId: string }>({ ideTurns: 0, estimatedTokens: 0, sessionId: "" });

  // Message Pagination & Windowing (Default: last 24 messages)
  const [visibleCount, setVisibleCount] = useState<number>(24);
  const pendingScrollAnchorRef = useRef<{ prevScrollHeight: number; prevScrollTop: number } | null>(null);

  const handleLoadEarlier = useCallback(() => {
    if (containerRef.current) {
      pendingScrollAnchorRef.current = {
        prevScrollHeight: containerRef.current.scrollHeight,
        prevScrollTop: containerRef.current.scrollTop
      };
    }
    setVisibleCount((prev) => prev + 24);
  }, []);

  const handleLoadAll = useCallback(() => {
    if (containerRef.current) {
      pendingScrollAnchorRef.current = {
        prevScrollHeight: containerRef.current.scrollHeight,
        prevScrollTop: containerRef.current.scrollTop
      };
    }
    setVisibleCount(Number.MAX_SAFE_INTEGER);
  }, []);

  useLayoutEffect(() => {
    if (pendingScrollAnchorRef.current && containerRef.current) {
      const { prevScrollHeight, prevScrollTop } = pendingScrollAnchorRef.current;
      const newScrollHeight = containerRef.current.scrollHeight;
      const heightDiff = newScrollHeight - prevScrollHeight;
      containerRef.current.scrollTop = prevScrollTop + heightDiff;
      pendingScrollAnchorRef.current = null;
    }
  }, [visibleCount]);

  useEffect(() => {
    setVisibleCount(24);
  }, [activeScenarioId, ideStats.sessionId]);


  const fetchMessages = useCallback(async () => {
    try {
      const res = await fetch(getApiUrl("/api/chat/history", baseUrl, token));
      if (res.ok) {
        setIsOffline(false);
        const data = await res.json();
        const history: Message[] = data.messages || [];
        
        try {
          localStorage.setItem("kairos_chat_history_cache", JSON.stringify(history));
        } catch {
          // ignore quota
        }

        if (data.ide_turns !== undefined) {
          setIdeStats({
            ideTurns: data.ide_turns || 0,
            estimatedTokens: data.estimated_tokens || 0,
            sessionId: data.session_id || ""
          });
        }

        setMessages((prev) => {
          // Retain any queued Subway Mode messages not yet reflected on the server
          const queued = prev.filter((m) => m.isQueued);
          if (queued.length > 0) {
            const historyContents = new Set(history.map((m) => m.content));
            const stillQueued = queued.filter((q) => !historyContents.has(q.content));
            return [...history, ...stillQueued];
          }

          if (
            prev.length === history.length &&
            prev.length > 0 &&
            prev[prev.length - 1]?.content === history[history.length - 1]?.content
          ) {
            return prev;
          }
          return history;
        });

        if (history.length > 0 && history[history.length - 1].role === "model") {
          setStatus("idle");
        } else if (data.is_thinking !== undefined) {
          setStatus(data.is_thinking ? "thinking" : "idle");
        }
      } else {
        setIsOffline(true);
      }
    } catch (err) {
      setIsOffline(true);
      console.warn("Chat history fetch skipped (offline/subway):", err);
    }
  }, [baseUrl, token]);

  // Live SSE stream & thought tracking
  const [liveToolAction, setLiveToolAction] = useState<string>("");
  const [liveThoughtText, setLiveThoughtText] = useState<string>("");
  const [showThoughtAccordion, setShowThoughtAccordion] = useState<boolean>(false);
  const [elapsedThinkingTime, setElapsedThinkingTime] = useState<number>(0);

  // Timer while thinking
  useEffect(() => {
    let timer: any = null;
    if (isAgentThinking || isDemoThinking) {
      setElapsedThinkingTime(0);
      timer = setInterval(() => {
        setElapsedThinkingTime((t) => t + 1);
      }, 1000);
    } else {
      setElapsedThinkingTime(0);
      setLiveToolAction("");
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isAgentThinking, isDemoThinking]);

  // SSE Stream Listener
  useEffect(() => {
    const sseUrl = getApiUrl("/api/events/stream", baseUrl, token);
    let eventSource: EventSource | null = null;

    try {
      eventSource = new EventSource(sseUrl);
      eventSource.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data.type === "TRANSCRIPT_STEP" || data.type?.startsWith("TRANSCRIPT_")) {
            const payload = data.payload || data;
            if (payload.tool_calls && payload.tool_calls.length > 0) {
              const tool = payload.tool_calls[0];
              const argPreview = tool.args ? Object.values(tool.args)[0] : '';
              setLiveToolAction(`${tool.name || 'tool'}(${typeof argPreview === 'string' ? argPreview.slice(0, 35) : ''})`);
            } else if (payload.content) {
              setLiveThoughtText((prev) => (prev ? prev + "\n" : "") + payload.content.slice(0, 250));
            }
          } else if (data.type === "AGENT_RESPONSE" || data.type === "TOOL_COMPLETED") {
            fetchMessages();
          }
        } catch (err) {
          // JSON parse skip
        }
      };
    } catch (err) {
      console.warn("SSE connection skipped:", err);
    }

    return () => {
      if (eventSource) eventSource.close();
    };
  }, [baseUrl, token, fetchMessages]);

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 3000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  // Offline / Subway Mode Auto-Flush Queue Engine
  const isFlushingRef = useRef(false);

  const flushOfflineQueue = useCallback(async () => {
    if (isFlushingRef.current) return;
    try {
      const saved = localStorage.getItem("kairos_offline_queue");
      const queue: string[] = saved ? JSON.parse(saved) : [];
      if (queue.length === 0) return;

      isFlushingRef.current = true;
      const remaining: string[] = [];

      for (const prompt of queue) {
        try {
          const res = await fetch(getApiUrl("/api/chat/send", baseUrl, token), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt })
          });
          if (!res.ok) {
            remaining.push(prompt);
          } else {
            // Unmark queued in UI state
            setMessages((prev) =>
              prev.map((m) => (m.content === prompt ? { ...m, isQueued: false } : m))
            );
          }
        } catch {
          remaining.push(prompt);
          break; // Still offline, stop flushing
        }
      }

      saveOfflineQueue(remaining);
      if (remaining.length === 0) {
        setIsOffline(false);
        fetchMessages();
      }
    } finally {
      isFlushingRef.current = false;
    }
  }, [baseUrl, token, fetchMessages, saveOfflineQueue]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      flushOfflineQueue();
    };
    const handleOffline = () => {
      setIsOffline(true);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Periodically retry flushing queue if items are pending
    const queueInterval = setInterval(() => {
      if (navigator.onLine && offlineQueue.length > 0) {
        flushOfflineQueue();
      }
    }, 4000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(queueInterval);
    };
  }, [flushOfflineQueue, offlineQueue.length]);


  const scrollToBottom = (force = false) => {
    if (force || !userScrolledRef.current) {
      if (chatEndRef.current) {
        chatEndRef.current.scrollIntoView({ behavior: force ? "auto" : "smooth" });
      }
    }
  };

  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 80;
    userScrolledRef.current = !isAtBottom;
  };

  useEffect(() => {
    if (isActive) {
      userScrolledRef.current = false;
      setTimeout(() => scrollToBottom(true), 50);
      setTimeout(() => scrollToBottom(true), 250);
    }
  }, [isActive]);

  useEffect(() => {
    if (messages.length > 0) {
      if (!initialScrollDoneRef.current) {
        scrollToBottom(true);
        initialScrollDoneRef.current = true;
        setTimeout(() => scrollToBottom(true), 100);
        setTimeout(() => scrollToBottom(true), 400);
      } else {
        scrollToBottom(false);
      }
    }
  }, [messages.length, isAgentThinking]);

  // Fullscreen detection
  const [isFullscreenActive, setIsFullscreenActive] = useState<boolean>(!!document.fullscreenElement);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreenActive(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);



  const handleSend = async () => {
    let finalPrompt = input.trim();

    if (stagedImage) {
      finalPrompt = stagedImage.markdown + (finalPrompt ? "\n\n" + finalPrompt : "");
    }

    if (!finalPrompt) return;

    const isCurrentlyOffline = !navigator.onLine || isOffline;

    const nowEpoch = Math.floor(Date.now() / 1000);
    const userMessage: Message = {
      role: "user",
      content: finalPrompt,
      timestamp: formatMessageTimestamp(undefined, nowEpoch),
      timestamp_sec: nowEpoch,
      isQueued: isCurrentlyOffline
    };

    if (isDemoMode) {
      setDemoMessages((prev) => [...prev, userMessage]);
      setInput("");
      setStagedImage(null);
      localStorage.removeItem("kairos_chat_draft");
      localStorage.removeItem("kairos_chat_staged_image");
      setIsDemoThinking(true);
      userScrolledRef.current = false;
      setTimeout(() => scrollToBottom(true), 50);

      const scenario = DEMO_SCENARIOS[activeScenarioId];
      setTimeout(() => {
        setIsDemoThinking(false);
        const replyText = scenario && scenario.autoReply ? scenario.autoReply(finalPrompt) : "Understood!";
        const replyEpoch = Math.floor(Date.now() / 1000);
        const agentMsg: Message = {
          role: "model",
          content: replyText,
          timestamp: formatMessageTimestamp(undefined, replyEpoch),
          timestamp_sec: replyEpoch
        };
        setDemoMessages((prev) => [...prev, agentMsg]);
        setTimeout(() => scrollToBottom(true), 50);
      }, 700);

      return;
    }

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setStagedImage(null);
    localStorage.removeItem("kairos_chat_draft");
    localStorage.removeItem("kairos_chat_staged_image");
    userScrolledRef.current = false;
    setTimeout(() => scrollToBottom(true), 50);

    // If currently offline, queue immediately without throwing network alerts
    if (isCurrentlyOffline) {
      const nextQueue = [...offlineQueue, finalPrompt];
      saveOfflineQueue(nextQueue);
      return;
    }

    setStatus("thinking");

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const res = await fetch(getApiUrl("/api/chat/send", baseUrl, token), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: finalPrompt }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      setMessages((prev) =>
        prev.map((m) => (m.content === finalPrompt && m.isQueued ? { ...m, isQueued: false } : m))
      );
    } catch (err) {
      console.warn("Network dispatch failed. Queuing for Subway Mode:", err);
      setIsOffline(true);
      setStatus("idle");
      setMessages((prev) =>
        prev.map((m) => (m.content === finalPrompt ? { ...m, isQueued: true } : m))
      );
      const nextQueue = [...offlineQueue, finalPrompt];
      saveOfflineQueue(nextQueue);
    }
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(getApiUrl("/api/chat/upload_image", baseUrl, token), {
        method: "POST",
        body: formData
      });

      if (res.ok) {
        const data = await res.json();
        setStagedImage({
          raw_url: data.raw_url,
          markdown: data.markdown || `![Uploaded Image](${data.raw_url})`
        });
      } else {
        alert("Failed to upload image.");
      }
    } catch (err) {
      alert("Error uploading image: " + err);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const activeMessages = isDemoMode ? demoMessages : messages;
  const currentThinking = isDemoMode ? isDemoThinking : isAgentThinking;
  const userTurnCount = activeMessages.filter((m) => m.role === "user").length;

  const hasEarlierMessages = activeMessages.length > visibleCount;
  const hiddenCount = Math.max(0, activeMessages.length - visibleCount);
  const visibleMessages = hasEarlierMessages ? activeMessages.slice(-visibleCount) : activeMessages;

  const displayTurns = isDemoMode ? userTurnCount : (ideStats.ideTurns || userTurnCount);
  const tokenK = Math.round((ideStats.estimatedTokens || 0) / 1000);

  return (
    <div className="flex flex-col h-full min-h-0 bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-xs relative">
      {/* Top Header Bar */}
      <div className="shrink-0 px-3 py-2 bg-slate-50/80 border-b border-slate-200/80 flex justify-between items-center z-10 relative">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isOffline ? 'bg-amber-500 animate-pulse' : (isDemoMode && !isFullscreenActive) ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500 animate-pulse'}`} />
          <span className={`text-xs font-medium tracking-tight ${isOffline ? 'text-amber-700 font-semibold' : 'text-slate-600'}`}>
            {isOffline ? 'Subway Mode (Offline)' : (isDemoMode && !isFullscreenActive) ? `Demo: ${DEMO_SCENARIOS[activeScenarioId]?.badge}` : 'Mobile Chat Relay'}
          </span>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-all flex items-center gap-1 select-none ${
              displayTurns > 30 ? 'bg-red-50 text-red-600 border-red-200' :
              displayTurns > 15 ? 'bg-amber-50 text-amber-600 border-amber-200 shadow-2xs' :
              'bg-slate-100 text-slate-600 border-slate-200'
            }`}
            title={`IDE Session ${ideStats.sessionId ? '(' + ideStats.sessionId.slice(0, 8) + '...):' : ''} ${displayTurns} user turns (~${tokenK}k tokens) in active context window. (${userTurnCount} mobile prompts in current stream)`}
          >
            <span>⚡ {displayTurns} {displayTurns === 1 ? 'Turn' : 'Turns'}{tokenK > 0 && !isDemoMode ? ` (~${tokenK}k)` : ''}</span>
            {displayTurns > 30 && <span className="font-bold text-[9px] uppercase tracking-wider text-red-600">Heavy</span>}
            {displayTurns > 15 && displayTurns <= 30 && <span className="font-medium text-[9px] uppercase tracking-wider text-amber-600">Med</span>}
          </span>
        </div>
      </div>

      {/* Subway Mode / Offline Persistence Banner */}
      {(isOffline || offlineQueue.length > 0) && (
        <div className="bg-amber-50/95 border-b border-amber-200/90 px-3.5 py-2 text-xs text-amber-900 flex items-center justify-between gap-2 shadow-2xs z-20 shrink-0">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <span className="font-semibold shrink-0">Subway Mode:</span>
            <span className="truncate text-amber-800">
              {isOffline ? "Offline. Messages will queue locally and auto-send on reconnect." : "Reconnected. Syncing queued messages..."}
            </span>
          </div>
          {offlineQueue.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 font-mono font-bold text-[11px]">
                {offlineQueue.length} Queued
              </span>
              <button
                type="button"
                onClick={flushOfflineQueue}
                className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-medium text-[11px] shadow-2xs cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}
        </div>
      )}

      {/* Messages List Area */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-4 light-scrollbar"
      >
        {activeMessages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2 py-12">
            <Terminal size={36} className="text-slate-300 animate-pulse" />
            <p className="text-sm font-medium">No messages yet. Start pair programming with Kairos Agent!</p>
          </div>
        )}

        {hasEarlierMessages && (
          <div className="flex flex-col items-center justify-center gap-1.5 py-1 select-none">
            <button
              type="button"
              onClick={handleLoadEarlier}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/90 active:scale-95 border border-slate-300/80 shadow-2xs transition-all cursor-pointer"
            >
              <ChevronUp size={14} className="text-slate-500" />
              <span>Load previous {Math.min(24, hiddenCount)} messages ({hiddenCount} older)</span>
            </button>
            {hiddenCount > 24 && (
              <button
                type="button"
                onClick={handleLoadAll}
                className="text-[11px] font-medium text-slate-400 hover:text-indigo-600 transition-colors underline decoration-slate-300 hover:decoration-indigo-400 cursor-pointer"
              >
                Load all {activeMessages.length} messages
              </button>
            )}
          </div>
        )}
        
        {visibleMessages.map((msg, index) => {
          const key = msg.id !== undefined
            ? `msg-${msg.id}`
            : `${msg.role}-${msg.timestamp || ''}-${index}`;
          return (
            <ChatMessageItem key={key} msg={msg} baseUrl={baseUrl} token={token} onOpenFile={handleOpenFile} />
          );
        })}
        
        {currentThinking && (
          <div className="flex flex-col items-start space-y-2 max-w-[95%] sm:max-w-[85%]">
            <div className="bg-gradient-to-r from-purple-50 via-indigo-50/70 to-blue-50/50 border border-purple-200/80 rounded-2xl rounded-tl-none p-3 text-sm shadow-xs space-y-2 w-full">
              {/* Header Reasoning Pill */}
              <div
                className="flex items-center justify-between gap-3 cursor-pointer select-none"
                onClick={() => setShowThoughtAccordion(!showThoughtAccordion)}
              >
                <div className="flex items-center gap-2 text-purple-900 font-medium text-xs sm:text-sm">
                  <Brain size={15} className="text-purple-600 animate-pulse shrink-0" />
                  <span>Reasoning & Planning</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-purple-200/70 text-purple-800 font-mono">
                    {elapsedThinkingTime}s
                  </span>
                </div>
                <div className="flex items-center gap-1 text-xs text-purple-700 hover:text-purple-900 shrink-0">
                  <span>{showThoughtAccordion ? "Hide" : "Details"}</span>
                  <ChevronDown size={13} className={`transition-transform duration-200 ${showThoughtAccordion ? "rotate-180" : ""}`} />
                </div>
              </div>

              {/* Live Tool Activity Badge */}
              {liveToolAction ? (
                <div className="flex items-center gap-2 text-xs bg-white/80 border border-purple-200/60 px-2.5 py-1.5 rounded-xl font-mono text-slate-700 shadow-xs overflow-hidden">
                  <Cpu size={13} className="text-indigo-600 shrink-0 animate-spin" />
                  <span className="truncate">{liveToolAction}</span>
                </div>
              ) : elapsedThinkingTime > 90 ? (
                <div className="flex flex-col gap-1 text-xs text-amber-900 font-mono bg-amber-50/80 p-2.5 rounded-xl border border-amber-200/60">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertCircle size={13} className="text-amber-600 shrink-0" />
                    <span>Agent Response Queued ({elapsedThinkingTime}s)</span>
                  </div>
                  <span className="text-[11px] text-amber-700 leading-tight">
                    Prompt registered in workspace. Awaiting active IDE session turn.
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                  <Loader2 size={12} className="animate-spin text-purple-600 shrink-0" />
                  <span>Antigravity agent analyzing workspace...</span>
                </div>
              )}

              {/* Expandable Accordion Body */}
              {showThoughtAccordion && liveThoughtText && (
                <div className="pt-2 border-t border-purple-200/50 text-[11px] text-slate-700 font-mono bg-white/70 p-2.5 rounded-xl max-h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {liveThoughtText}
                </div>
              )}
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>


      {/* Input Box - Permanently Sticky at Bottom */}
      <div className="sticky bottom-0 z-20 p-2.5 sm:p-3.5 bg-white border-t border-slate-200/80 shrink-0 shadow-md">
        {/* Staged Image Preview Chip */}
        {stagedImage && (
          <div className="mb-2 flex items-center gap-2 bg-slate-100/90 border border-slate-200/80 p-1.5 px-2.5 rounded-xl w-fit shadow-xs">
            <img
              src={`http://${baseUrl}${stagedImage.raw_url}&token=${token}`}
              alt="Attachment Preview"
              className="w-9 h-9 object-cover rounded-lg border border-slate-200"
            />
            <span className="text-xs font-medium text-slate-700">Image Attached (Ready to Send)</span>
            <button
              onClick={() => setStagedImage(null)}
              className="p-1 hover:bg-slate-200/80 text-slate-400 hover:text-slate-700 rounded-lg transition-all ml-1"
              title="Remove image attachment"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="flex gap-2 bg-slate-50 rounded-xl border border-slate-200/80 p-2 focus-within:border-slate-400 focus-within:bg-white transition-all items-center">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            title="Attach Image / Take Photo"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-all shrink-0"
          >
            {uploading ? (
              <Loader2 size={18} className="animate-spin text-slate-600" />
            ) : (
              <Paperclip size={18} />
            )}
          </button>
          
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              const isTouchDevice = typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
              if (isTouchDevice) {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  handleSend();
                }
                // Plain Return key on mobile inserts a newline naturally!
              } else {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }
            }}
            placeholder="Send a prompt or attach an image..."
            className="flex-1 bg-transparent text-base text-slate-800 outline-none resize-none px-1 py-1 max-h-32 min-h-[38px] placeholder-slate-400"
          />
          
          <button
            onClick={handleSend}
            disabled={!input.trim() && !stagedImage}
            className="p-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-slate-900 text-white rounded-xl transition-all shrink-0 shadow-xs"
          >
            <Send size={16} />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageSelect}
            className="hidden"
          />
        </div>
      </div>

      {/* View-Only File Preview Popup Modal */}
      {filePreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden text-slate-800">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-200 bg-slate-50/90">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-lg bg-slate-200/70 border border-slate-300/60 flex items-center justify-center text-slate-700 shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="overflow-hidden">
                  <h3 className="font-semibold text-sm sm:text-base text-slate-900 truncate flex items-center gap-2">
                    <span>{filePreview.filename}</span>
                    <span className="text-[10px] font-mono uppercase bg-slate-200/80 text-slate-600 px-1.5 py-0.5 rounded border border-slate-300/80">
                      Read-Only
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate font-mono">
                    {filePreview.path.replace(/^file:\/\/\/?/, '')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={getApiUrl(`/api/files/download?filepath=${encodeURIComponent(filePreview.path.replace(/^file:\/\/\/?/, ''))}`, baseUrl, token)}
                  download={filePreview.filename}
                  className="p-1.5 sm:px-3 sm:py-1.5 text-xs text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs font-medium"
                  title="Download file to device"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </a>

                <a
                  href={getApiUrl(`/api/files/raw?filepath=${encodeURIComponent(filePreview.path.replace(/^file:\/\/\/?/, ''))}`, baseUrl, token)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 sm:px-3 sm:py-1.5 text-xs text-indigo-600 hover:text-indigo-800 bg-white hover:bg-indigo-50/80 border border-slate-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs font-medium"
                  title="Open file in new browser tab"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Open in Tab</span>
                </a>

                <button
                  type="button"
                  onClick={() => setFilePreview(null)}
                  className="p-1.5 sm:px-3 sm:py-1.5 text-xs text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  title="Close preview"
                >
                  <X className="w-4 h-4" />
                  <span className="hidden sm:inline">Close</span>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 font-sans text-sm sm:text-base leading-relaxed bg-white text-slate-800 selection:bg-slate-200">
              {filePreview.loading ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-3">
                  <Loader2 className="w-8 h-8 animate-spin text-slate-600" />
                  <p className="text-sm">Loading document preview...</p>
                </div>
              ) : filePreview.error ? (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                  <p className="font-semibold mb-1">Unable to view file</p>
                  <p className="opacity-90">{filePreview.error}</p>
                </div>
              ) : filePreview.filename.toLowerCase().endsWith(".pdf") ? (
                <div className="flex flex-col items-center justify-center p-2 sm:p-4 space-y-4">
                  <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-rose-50/80 border border-rose-200 rounded-xl text-left">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center text-rose-700 text-xl font-bold shadow-2xs">
                        📕
                      </div>
                      <div>
                        <h4 className="text-sm sm:text-base font-bold text-slate-900 break-all">{filePreview.filename}</h4>
                        <p className="text-xs text-slate-500 font-mono truncate max-w-xs sm:max-w-md">
                          {filePreview.path}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <a
                        href={getApiUrl(`/api/files/download?filepath=${encodeURIComponent(filePreview.path.replace(/^file:\/\/\/?/, ''))}`, baseUrl, token)}
                        download={filePreview.filename}
                        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs sm:text-sm rounded-xl shadow-xs transition-all active:scale-95 cursor-pointer"
                        title="Download PDF to device"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download PDF</span>
                      </a>
                      <a
                        href={getApiUrl(`/api/files/raw?filepath=${encodeURIComponent(filePreview.path.replace(/^file:\/\/\/?/, ''))}`, baseUrl, token)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-medium text-xs sm:text-sm rounded-xl shadow-xs transition-all active:scale-95 cursor-pointer"
                        title="Open PDF in new tab"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>Open Tab</span>
                      </a>
                    </div>
                  </div>
                  <div className="w-full h-[60vh] min-h-[350px] border border-slate-200 rounded-xl overflow-hidden shadow-2xs bg-slate-50">
                    <iframe
                      src={getApiUrl(`/api/files/raw?filepath=${encodeURIComponent(filePreview.path.replace(/^file:\/\/\/?/, ''))}`, baseUrl, token)}
                      className="w-full h-full border-0"
                      title={filePreview.filename}
                    />
                  </div>
                </div>
              ) : filePreview.filename.endsWith(".md") || filePreview.filename.endsWith(".txt") ? (
                <div className="prose max-w-none text-slate-800 leading-relaxed space-y-3">
                  <ReactMarkdown
                    urlTransform={(url) => url}
                    remarkPlugins={[remarkGfm]}
                    components={{
                      p: ({ children }) => <p className="mb-3 text-slate-700 leading-relaxed text-sm sm:text-base">{children}</p>,
                      h1: ({ children }) => <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-5 mb-3 border-b border-slate-200 pb-2">{children}</h1>,
                      h2: ({ children }) => <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-4 mb-2">{children}</h2>,
                      h3: ({ children }) => <h3 className="text-base sm:text-lg font-bold text-slate-800 mt-3 mb-1.5">{children}</h3>,
                      h4: ({ children }) => <h4 className="text-sm sm:text-base font-bold text-slate-800 mt-2 mb-1">{children}</h4>,
                      code: ({ className, children, ...props }) => {
                        const isInline = !className;
                        return isInline ? (
                          <code className="bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded text-xs sm:text-sm font-mono border border-slate-200/80" {...props}>
                            {children}
                          </code>
                        ) : (
                          <code className="block bg-slate-50 text-slate-800 p-3.5 rounded-xl text-xs sm:text-sm font-mono overflow-x-auto my-3 border border-slate-200 shadow-2xs" {...props}>
                            {children}
                          </code>
                        );
                      },
                      ul: ({ children }) => <ul className="list-disc list-inside space-y-1 text-slate-700 my-2 text-sm sm:text-base">{children}</ul>,
                      ol: ({ children }) => <ol className="list-decimal list-inside space-y-1 text-slate-700 my-2 text-sm sm:text-base">{children}</ol>,
                      li: ({ children }) => <li className="text-slate-700">{children}</li>,
                      blockquote: ({ children }) => (
                        <blockquote className="border-l-4 border-slate-300 pl-3.5 my-3 text-slate-600 italic bg-slate-50/80 py-2 rounded-r-lg">
                          {children}
                        </blockquote>
                      ),
                      table: ({ children }) => (
                        <div className="overflow-x-auto my-4 rounded-xl border border-slate-200">
                          <table className="w-full text-left border-collapse text-xs sm:text-sm">{children}</table>
                        </div>
                      ),
                      th: ({ children }) => <th className="bg-slate-50 p-2.5 font-semibold text-slate-800 border-b border-slate-200">{children}</th>,
                      td: ({ children }) => <td className="p-2.5 border-b border-slate-100 text-slate-700">{children}</td>,
                      hr: () => <hr className="border-slate-200 my-4" />,
                      a: ({ href, children }) => (
                        <a href={href} target="_blank" rel="noopener noreferrer" className="text-slate-900 underline font-medium hover:text-slate-700">
                          {children}
                        </a>
                      )
                    }}
                  >
                    {filePreview.content}
                  </ReactMarkdown>
                </div>
              ) : (
                <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-xs sm:text-sm overflow-x-auto whitespace-pre">
                  {filePreview.content}
                </pre>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-4 sm:px-6 py-2.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between text-xs text-slate-500">
              <span>{filePreview.filename.toLowerCase().endsWith(".pdf") ? "PDF Document" : filePreview.content ? `${filePreview.content.length.toLocaleString()} characters` : "Empty document"}</span>
              <button
                type="button"
                onClick={() => setFilePreview(null)}
                className="text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
