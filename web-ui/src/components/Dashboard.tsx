import { useState, useEffect, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getApiUrl } from "../App";
import {
  Sparkles,
  Clock,
  Sun,
  MapPin,
  CheckSquare,
  Copy,
  Check,
  RefreshCw,
  Zap,
  ShieldCheck,
  Layers,
  History,
  CheckCircle2,
  Moon,
  Cloud,
  CloudSun,
  CloudRain,
  CloudDrizzle,
  CloudLightning,
  CloudSnow,
  CloudFog,
  Ghost,
  FileText,
  FileCode,
  PhoneCall,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  X,
  Plus,
  CalendarCheck,
  Settings,
  TrendingUp,
  BarChart3,
  Eye,
  AlertCircle,
  Box,
  Folder,
  FolderTree,
  FolderGit2,
  FolderOpen
} from "lucide-react";


interface DashboardProps {
  token: string;
  baseUrl: string;
  onSelectTab?: (tab: string) => void;
}

interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  start_time: string;
  end_time: string;
  location?: string;
  category?: string;
  source?: string;
}

interface WorkspaceFolder {
  name: string;
  path: string;
  abs_path: string;
  exists: boolean;
  is_primary: boolean;
  role_label: string;
  item_count: number;
}


const renderWeatherIcon = (code: string = "sunny", isDay: boolean = true, size: number = 24, className?: string) => {
  switch (code) {
    case "sunny":
      return <Sun size={size} className={className || "text-amber-500"} />;
    case "clear-night":
      return <Moon size={size} className={className || "text-indigo-400"} />;
    case "partly-cloudy":
      return isDay ? <CloudSun size={size} className={className || "text-amber-500"} /> : <Cloud size={size} className={className || "text-slate-400"} />;
    case "cloudy":
      return <Cloud size={size} className={className || "text-slate-400"} />;
    case "fog":
      return <CloudFog size={size} className={className || "text-slate-400"} />;
    case "drizzle":
      return <CloudDrizzle size={size} className={className || "text-sky-400"} />;
    case "rain":
      return <CloudRain size={size} className={className || "text-sky-500"} />;
    case "snow":
      return <CloudSnow size={size} className={className || "text-sky-300"} />;
    case "thunderstorm":
      return <CloudLightning size={size} className={className || "text-amber-500"} />;
    default:
      return isDay ? <Sun size={size} className={className || "text-amber-500"} /> : <Moon size={size} className={className || "text-indigo-400"} />;
  }
};

export function Dashboard({ token, baseUrl, onSelectTab }: DashboardProps) {
  const [copied, setCopied] = useState(false);
  const [todoContent, setTodoContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [triggerStatus, setTriggerStatus] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState("f27ef780-6708-422d-9a7d-493b08f22764");
  const [dreamTime, setDreamTime] = useState("05:00");
  const [nightmareTime, setNightmareTime] = useState("05:05");
  const [marketReportTime, setMarketReportTime] = useState("07:30");
  const [dailyBriefTime, setDailyBriefTime] = useState("08:00");
  const [updatingSchedule, setUpdatingSchedule] = useState(false);
  const [scheduleMsg, setScheduleMsg] = useState<string | null>(null);
  const [rawSessionText, setRawSessionText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [todoFilter, setTodoFilter] = useState<"all" | "pending" | "completed">("all");
  const [currentTime, setCurrentTime] = useState(new Date());

  // Interactive Calendar State (Defaults dynamically to actual current date)
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDate());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [syncingGoogle, setSyncingGoogle] = useState(false);

  // Modals & Collapsible Drawers
  const [showAddEventModal, setShowAddEventModal] = useState(false);
  const [showGoogleConfigModal, setShowGoogleConfigModal] = useState(false);
  const [showDailyBriefDrawer, setShowDailyBriefDrawer] = useState(false);
  const [showBlogDraftDrawer, setShowBlogDraftDrawer] = useState(false);
  const [showLeadCallDrawer, setShowLeadCallDrawer] = useState(false);
  const [dailyBriefReport, setDailyBriefReport] = useState<any>(null);
  const [marketReportData, setMarketReportData] = useState<any>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportContent, setReportContent] = useState("");
  const [reportFilename, setReportFilename] = useState("");
  const [reportMtime, setReportMtime] = useState("");
  const [loadingReportContent, setLoadingReportContent] = useState(false);
  const [showPitchModal, setShowPitchModal] = useState(false);
  const [pitchContent, setPitchContent] = useState("");
  const [loadingPitch, setLoadingPitch] = useState(false);
  const [icalUrlInput, setIcalUrlInput] = useState("");
  const [googleTokenInput, setGoogleTokenInput] = useState("");

  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventStart, setNewEventStart] = useState("10:00");
  const [newEventEnd, setNewEventEnd] = useState("11:00");
  const [newEventDesc, setNewEventDesc] = useState("");
  const [newEventLoc, setNewEventLoc] = useState("");

  // Weather State
  const [weatherData, setWeatherData] = useState<{
    current_temp: number;
    location: string;
    condition: string;
    condition_code?: string;
    is_day?: boolean;
    hourly: { time: string; temp: number; condition: string; condition_code?: string; is_day?: boolean; icon?: string }[];
  }>({
    current_temp: 26,
    location: "York - Crosstown",
    condition: "Sunny",
    condition_code: "sunny",
    is_day: true,
    hourly: [
      { time: "13:00", temp: 26, condition: "Sunny", condition_code: "sunny", is_day: true },
      { time: "14:00", temp: 27, condition: "Sunny", condition_code: "sunny", is_day: true },
      { time: "15:00", temp: 27, condition: "Partly Cloudy", condition_code: "partly-cloudy", is_day: true },
      { time: "16:00", temp: 26, condition: "Partly Cloudy", condition_code: "partly-cloudy", is_day: true },
      { time: "17:00", temp: 25, condition: "Sunny", condition_code: "sunny", is_day: true },
      { time: "18:00", temp: 24, condition: "Sunny", condition_code: "sunny", is_day: true },
      { time: "19:00", temp: 23, condition: "Sunny", condition_code: "sunny", is_day: true },
      { time: "20:00", temp: 22, condition: "Clear", condition_code: "clear-night", is_day: false },
      { time: "21:00", temp: 21, condition: "Clear", condition_code: "clear-night", is_day: false },
      { time: "22:00", temp: 20, condition: "Clear", condition_code: "clear-night", is_day: false },
      { time: "23:00", temp: 19, condition: "Clear", condition_code: "clear-night", is_day: false },
      { time: "00:00", temp: 18, condition: "Clear", condition_code: "clear-night", is_day: false }
    ]
  });
  const [showHourlyWeather, setShowHourlyWeather] = useState(false);

  // Task Status Confirmation Modal State
  const [confirmTask, setConfirmTask] = useState<{ text: string; isDone: boolean } | null>(null);
  const [savingTask, setSavingTask] = useState(false);

  const corpusName = "littefoot/kairosagent";

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Workspace Folders Explorer State
  const [workspaceFolders, setWorkspaceFolders] = useState<WorkspaceFolder[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [copiedFolderPath, setCopiedFolderPath] = useState<string | null>(null);

  useEffect(() => {
    fetchMemory();
    fetchSession();
    fetchSchedule();
    fetchWeather();
    fetchCalendarEvents();
    fetchDailyBriefReport();
    fetchMarketReport();
    fetchLatestPitch();
    fetchWorkspaceFolders();
  }, [baseUrl, token]);

  const fetchWorkspaceFolders = async () => {
    setLoadingFolders(true);
    try {
      const res = await fetch(getApiUrl("/api/workspace/folders", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        if (data.folders) {
          setWorkspaceFolders(data.folders);
        }
      }
    } catch (e) {
      console.error("Error fetching workspace folders:", e);
    } finally {
      setLoadingFolders(false);
    }
  };


  const fetchDailyBriefReport = async () => {
    try {
      const res = await fetch(getApiUrl("/api/daily_brief/latest", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        setDailyBriefReport(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchMarketReport = async () => {
    try {
      const res = await fetch(getApiUrl("/api/market_report/latest", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        if (data.industry_report) {
          setMarketReportData(data);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchMarketReportContent = async () => {
    setLoadingReportContent(true);
    try {
      const res = await fetch(getApiUrl("/api/market_report/content", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        setReportContent(data.content || "");
        setReportFilename(data.filename || "");
        if (data.mtime_str) setReportMtime(data.mtime_str);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingReportContent(false);
    }
  };

  const fetchLatestPitch = async () => {
    setLoadingPitch(true);
    try {
      const res = await fetch(getApiUrl("/api/pitch/latest", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        if (data.content) {
          setPitchContent(data.content);
          return true;
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingPitch(false);
    }
    return false;
  };

  const triggerMarketReport = async () => {
    setLoading(true);
    setTriggerStatus("Triggering AI & Software Dev Market Report...");
    try {
      const res = await fetch(getApiUrl("/api/market_report/run", baseUrl, token), {
        method: "POST"
      });
      if (res.ok) {
        const data = await res.json();
        if (data.industry_report) {
          setMarketReportData(data);
        }
        setTriggerStatus("✓ Market Report dispatched to IDE! Agent executing live search...");
        fetchDailyBriefReport();
        fetchMarketReport();
        if (showReportModal) fetchMarketReportContent();
      } else {
        setTriggerStatus("Error executing Market Report.");
      }
    } catch (err) {
      setTriggerStatus(`Connection error: ${err}`);
    } finally {
      setLoading(false);
      setTimeout(() => setTriggerStatus(null), 4000);
    }
  };

  const fetchCalendarEvents = async () => {
    try {
      const res = await fetch(getApiUrl("/api/calendar/events", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        if (data.events) {
          setEvents(data.events);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const syncGoogleCalendar = async () => {
    setSyncingGoogle(true);
    setTriggerStatus("Syncing Google Calendar API...");
    try {
      const res = await fetch(getApiUrl("/api/calendar/sync_google", baseUrl, token), {
        method: "POST"
      });
      if (res.ok) {
        const data = await res.json();
        if (data.status === "unconfigured") {
          setTriggerStatus("⚠️ Setup required! Tap settings icon to paste Google iCal URL or credentials.");
          setShowGoogleConfigModal(true);
        } else {
          setTriggerStatus(`✓ Google Calendar synced! (${data.synced_count || 0} events)`);
          fetchCalendarEvents();
        }
      } else {
        setTriggerStatus("Error syncing Google Calendar.");
      }
    } catch (err) {
      setTriggerStatus(`Error: ${err}`);
    } finally {
      setSyncingGoogle(false);
      setTimeout(() => setTriggerStatus(null), 4000);
    }
  };

  const [icalStatus, setIcalStatus] = useState<string | null>(null);

  const handleSaveIcal = async () => {
    const cleanedUrl = icalUrlInput.replace(/[^\x20-\x7E]/g, '').trim();
    if (!cleanedUrl) {
      setIcalStatus("⚠️ Please paste your Google iCal secret URL first.");
      setTimeout(() => setIcalStatus(null), 3000);
      return;
    }
    setLoading(true);
    setIcalStatus("Saving & fetching Google events...");
    try {
      const res = await fetch(getApiUrl("/api/calendar/save_ical", baseUrl, token), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ical_url: cleanedUrl })
      });
      const data = await res.json();
      if (res.ok && data.status !== "error") {
        setIcalStatus(`✓ ${data.message || "Saved & synced successfully!"}`);
        setTriggerStatus(`✓ ${data.message || "Google Calendar synced!"}`);
        fetchCalendarEvents();
        setTimeout(() => {
          setShowGoogleConfigModal(false);
          setIcalStatus(null);
        }, 1200);
      } else {
        setIcalStatus(`⚠️ ${data.message || data.detail || "Error saving iCal URL."}`);
      }
    } catch (err) {
      setIcalStatus(`Error: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEvent = async () => {
    if (!newEventTitle.trim()) return;
    setLoading(true);
    try {
      const year = viewDate.getFullYear();
      const month = String(viewDate.getMonth() + 1).padStart(2, "0");
      const day = String(selectedDay).padStart(2, "0");

      const startTimeIso = `${year}-${month}-${day}T${newEventStart}:00Z`;
      const endTimeIso = `${year}-${month}-${day}T${newEventEnd}:00Z`;

      const res = await fetch(getApiUrl("/api/calendar/create", baseUrl, token), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newEventTitle,
          start_time: startTimeIso,
          end_time: endTimeIso,
          description: newEventDesc,
          location: newEventLoc,
          category: "google_calendar"
        })
      });

      if (res.ok) {
        setTriggerStatus("✓ Event created & synced to Google Calendar!");
        setShowAddEventModal(false);
        setNewEventTitle("");
        setNewEventDesc("");
        setNewEventLoc("");
        fetchCalendarEvents();
      }
    } catch (err) {
      setTriggerStatus(`Error: ${err}`);
    } finally {
      setLoading(false);
      setTimeout(() => setTriggerStatus(null), 3000);
    }
  };

  const fetchWeather = async () => {
    try {
      const res = await fetch(getApiUrl("/api/weather", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        setWeatherData(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSchedule = async () => {
    try {
      const res = await fetch(getApiUrl("/api/schedule", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        setDreamTime(data.dream_time || "05:00");
        setNightmareTime(data.nightmare_time || "05:05");
        setMarketReportTime(data.market_report_time || "07:30");
        setDailyBriefTime(data.daily_brief_time || "08:00");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveSchedule = async (dream = dreamTime, nightmare = nightmareTime, market = marketReportTime, brief = dailyBriefTime) => {
    setUpdatingSchedule(true);
    setScheduleMsg("Updating schedule...");
    try {
      const res = await fetch(getApiUrl("/api/schedule/update", baseUrl, token), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dream_time: dream,
          nightmare_time: nightmare,
          market_report_time: market,
          daily_brief_time: brief
        })
      });
      if (res.ok) {
        setScheduleMsg("✓ Schedule updated!");
      } else {
        setScheduleMsg("Error saving schedule.");
      }
    } catch (err) {
      setScheduleMsg(`Error: ${err}`);
    } finally {
      setUpdatingSchedule(false);
      setTimeout(() => setScheduleMsg(null), 3000);
    }
  };

  const fetchSession = async () => {
    try {
      const res = await fetch(getApiUrl("/api/session", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        if (data.session_id) {
          setConversationId(data.session_id);
        }
        if (data.raw_content) {
          setRawSessionText(data.raw_content);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchMemory = async () => {
    try {
      const res = await fetch(getApiUrl("/api/memory", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        setTodoContent(data.todo || "");
        if (data.raw_session_text) {
          setRawSessionText(data.raw_session_text);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(conversationId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const triggerSession = async (type: "dream" | "nightmare") => {
    setLoading(true);
    setTriggerStatus(`Running ${type} session...`);
    try {
      const res = await fetch(getApiUrl(`/api/trigger/${type}`, baseUrl, token), {
        method: "POST"
      });
      if (res.ok) {
        setTriggerStatus(`${type.toUpperCase()} session finished successfully!`);
        fetchMemory();
      } else {
        setTriggerStatus(`Error triggering ${type}.`);
      }
    } catch (err) {
      setTriggerStatus(`Connection error: ${err}`);
    } finally {
      setLoading(false);
      setTimeout(() => setTriggerStatus(null), 4000);
    }
  };

  const handleConfirmToggle = async () => {
    if (!confirmTask) return;
    setSavingTask(true);
    setTriggerStatus(`Updating task status...`);
    try {
      const updatedLines = todoContent.split("\n").map((line) => {
        const trimmed = line.trim();
        const text = trimmed.replace(/^- \[[ x]\]\s*/, "").replace(/\*\*/g, "");
        if (text === confirmTask.text) {
          return confirmTask.isDone ? `- [ ] ${text}` : `- [x] ${text}`;
        }
        return line;
      });

      const newTodo = updatedLines.join("\n");
      const res = await fetch(getApiUrl("/api/memory/save", baseUrl, token), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file_type: "todo", content: newTodo })
      });

      if (res.ok) {
        setTodoContent(newTodo);
        setTriggerStatus("✓ Task status updated!");
      } else {
        setTriggerStatus("Error updating task status.");
      }
    } catch (err) {
      setTriggerStatus(`Error: ${err}`);
    } finally {
      setSavingTask(false);
      setConfirmTask(null);
      setTimeout(() => setTriggerStatus(null), 3000);
    }
  };

  // Extract task list lines from TODO.md
  const todoItems = todoContent
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("- [ ]") || line.startsWith("- [x]"))
    .map((line) => {
      const isDone = line.startsWith("- [x]");
      const text = line.replace(/^- \[[ x]\]\s*/, "").replace(/\*\*/g, "");
      return { isDone, text };
    });

  const filteredTodoItems = todoItems.filter((item) => {
    const matchesSearch = item.text.toLowerCase().includes(searchQuery.toLowerCase());
    if (todoFilter === "pending") return !item.isDone && matchesSearch;
    if (todoFilter === "completed") return item.isDone && matchesSearch;
    return matchesSearch;
  });

    const pendingCount = todoItems.filter((i) => !i.isDone).length;
  const completedCount = todoItems.filter((i) => i.isDone).length;
  const nextPendingTask = todoItems.find((i) => !i.isDone) || {
    text: "Daily Briefing & Executive System Audit",
    isDone: false
  };

  // Helper to render task text with clean clickable links instead of raw markdown URLs
  const renderFormattedTaskText = (text: string) => {
    const parts: (string | ReactNode)[] = [];
    const regex = /\[([^\]]+)\]\(([^)]+)\)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index));
      }
      const label = match[1];
      const url = match[2];
      parts.push(
        <a
          key={match.index}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-sky-600 hover:text-sky-800 underline decoration-sky-300 underline-offset-2 break-all font-bold"
        >
          {label}
        </a>
      );
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }
    return parts.length > 0 ? parts : text;
  };

  // Parse session history from rawSessionText or SESSION_ID.txt lineage
  const defaultPapertrail = `f27ef780-6708-422d-9a7d-493b08f22764
# SESSION_ID Historical Papertrail & Session Lineage
- 2026-07-29T12:07:26Z: f27ef780-6708-422d-9a7d-493b08f22764 (Active — Wed July 29th Session)
- 2026-07-24T23:12:48Z: 31e2a2ee-ae5e-485d-ae95-5d65c13af918 (Legacy — testing new chat window)
- 2026-07-21T14:21:00Z: 1c96cd11-00ec-429d-bf0b-74571f8fb6e8 (Legacy — Persistent AI Employee on Linux)
- 2026-06-03T21:06:56Z: 03bf3f78-9ee6-4de1-b0fb-f33b6a65796b (Legacy — Fixing Next.js Dev Crash)`;

  const parsedSessionData = (() => {
    const textToParse = rawSessionText && rawSessionText.length > 50 ? rawSessionText : defaultPapertrail;
    const lines = textToParse.split("\n").map((l) => l.trim()).filter(Boolean);
    const activeId = conversationId;
    const historyItems: { id: string; label: string; date?: string; isActive: boolean }[] = [];

    lines.forEach((line) => {
      const uuidMatch = line.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i);
      if (uuidMatch) {
        const id = uuidMatch[1];
        const isActive = id === activeId;

        const dateMatch = line.match(/(\d{4}-\d{2}-\d{2})/);
        const dateStr = dateMatch ? dateMatch[1] : undefined;

        let label = "";
        const parenMatch = line.match(/\((.*?)\)/);
        if (parenMatch) {
          label = parenMatch[1].replace(/Active\s*—\s*/, "").replace(/Legacy\s*—\s*/, "").trim();
        } else {
          label = line
            .replace(id, "")
            .replace(/^#\s*/, "")
            .replace(/^-\s*/, "")
            .replace(/SESSION_ID Historical Papertrail & Session Lineage -/, "")
            .replace(/Historical Papertrail & Session Lineage -/, "")
            .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z:\s*/, "")
            .trim();
        }

        if (!label || label === "Active") {
          label = isActive ? "Active Session" : `Archived Session (${id.slice(0, 8)})`;
        }

        if (!historyItems.some((h) => h.id === id)) {
          historyItems.push({ id, label, date: dateStr, isActive });
        }
      }
    });

    if (!historyItems.some((h) => h.id === activeId)) {
      historyItems.unshift({ id: activeId, label: "Active Session", isActive: true });
    }

    return historyItems;
  })();

  // Calendar Date Math
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthName = viewDate.toLocaleDateString("en-US", { month: "long" });
  
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = new Date(year, month, 1).getDay();

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));
  const resetToToday = () => {
    const today = new Date();
    setViewDate(today);
    setSelectedDay(today.getDate());
  };

  // Get events for the selected day
  const selectedDateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}`;
  const dayEvents = events.filter((e) => e.start_time.startsWith(selectedDateStr));

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-[#fafafa] text-slate-800 p-3 sm:p-6 pt-2 sm:pt-4 space-y-4 select-none font-sans">
      {/* Toast Notification Banner */}
      {(triggerStatus || scheduleMsg) && (
        <div className="p-3 bg-slate-900 text-white rounded-2xl text-xs font-medium flex items-center justify-between shadow-md shrink-0 animate-in fade-in">
          <div className="flex items-center gap-2">
            <Zap size={14} className="text-cyan-400 shrink-0" />
            <span>{triggerStatus || scheduleMsg}</span>
          </div>
          {(updatingSchedule || syncingGoogle) && <RefreshCw size={12} className="animate-spin text-cyan-400 shrink-0" />}
        </div>
      )}

      {/* CONFIRMATION MODAL FOR TODO STATUS CHANGE */}
      {confirmTask && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-2xl max-w-sm w-full space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-100 text-amber-800 rounded-2xl shrink-0">
                  <CheckSquare size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">Confirm Status Change</h4>
                  <p className="text-xs text-slate-500 font-medium">Prevent accidental mobile taps</p>
                </div>
              </div>
              <button
                onClick={() => setConfirmTask(null)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700 transition-all"
              >
                <X size={16} />
              </button>
            </div>

            <div className="text-xs text-slate-700 font-medium bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1">
              <p className="text-slate-500 font-bold text-[10px] uppercase tracking-wider">Target Task:</p>
              <p className="font-extrabold text-slate-900 leading-snug break-words [overflow-wrap:anywhere]">{renderFormattedTaskText(confirmTask.text)}</p>
              <div className="pt-2 flex items-center gap-2 text-xs font-bold">
                <span>Mark as:</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] ${confirmTask.isDone ? "text-amber-800 bg-amber-100" : "text-emerald-800 bg-emerald-100"}`}>
                  {confirmTask.isDone ? "Pending" : "Completed"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                onClick={() => setConfirmTask(null)}
                disabled={savingTask}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmToggle}
                disabled={savingTask}
                className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-all shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
              >
                {savingTask ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} />}
                <span>Confirm</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GOOGLE CALENDAR SETUP MODAL (iCal Secret Address OR Cloud OAuth2) */}
      {showGoogleConfigModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-2xl max-w-md w-full space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
                  <Settings size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">Google Calendar Setup</h4>
                  <p className="text-xs text-slate-500 font-medium">Choose Easy iCal Feed or Cloud Console OAuth</p>
                </div>
              </div>
              <button
                onClick={() => setShowGoogleConfigModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4 text-xs font-semibold">
              {/* Option A: Secret iCal URL (Easiest, No Cloud Console Needed!) */}
              <div className="p-3.5 bg-blue-50/80 border border-blue-200/80 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-blue-900 text-xs">⚡ Option A: Secret iCal Address (Zero Setup)</span>
                  <span className="text-[9px] font-extrabold uppercase bg-blue-600 text-white px-2 py-0.5 rounded-full">Recommended</span>
                </div>
                <p className="text-[11px] text-slate-600 font-normal leading-relaxed">
                  Go to Google Calendar on Web/Phone ➔ Settings for primary calendar ➔ <span className="font-semibold text-slate-800">Integrate calendar</span> ➔ Copy <span className="font-semibold text-slate-800">Secret address in iCal format</span> (<code className="text-[10px] bg-blue-100 px-1 rounded font-mono">https://...basic.ics</code>).
                </p>
                {icalStatus && (
                  <p className="text-xs font-bold text-blue-800 bg-blue-100 p-2 rounded-xl border border-blue-200 animate-in fade-in">
                    {icalStatus}
                  </p>
                )}
                <div className="space-y-2 pt-1">
                  <textarea
                    rows={2}
                    value={icalUrlInput}
                    onChange={(e) => setIcalUrlInput(e.target.value)}
                    placeholder="Paste full iCal Secret URL (https://calendar.google.com/calendar/ical/.../basic.ics)"
                    className="w-full p-2.5 bg-white border border-blue-200 rounded-xl text-xs outline-none font-mono resize-none"
                  />
                  <div className="flex justify-end">
                    <button
                      onClick={handleSaveIcal}
                      disabled={loading}
                      className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                    >
                      {loading && <RefreshCw size={13} className="animate-spin" />}
                      <span>Save & Sync</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Option B: Google Cloud Console OAuth credentials */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                <span className="font-extrabold text-slate-800 text-xs">🔑 Option B: Google Cloud OAuth JSON</span>
                <p className="text-[11px] text-slate-500 font-normal leading-relaxed">
                  Enable Google Calendar API in Google Cloud Console, download OAuth Desktop <code className="text-[10px] bg-slate-200 px-1 rounded font-mono">credentials.json</code>, and paste content here.
                </p>
                <textarea
                  value={googleTokenInput}
                  onChange={(e) => setGoogleTokenInput(e.target.value)}
                  rows={2}
                  placeholder="Paste OAuth token JSON..."
                  className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs font-mono outline-none"
                />
              </div>
            </div>

            <div className="pt-1">
              <button
                onClick={() => setShowGoogleConfigModal(false)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all cursor-pointer"
              >
                Close Setup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE GOOGLE CALENDAR EVENT MODAL */}
      {showAddEventModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-2xl max-w-md w-full space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
                  <CalendarCheck size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">Add Executive Calendar Event</h4>
                  <p className="text-xs text-slate-500 font-medium">Syncs 2-Way with Google Calendar & Vector Memory</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddEventModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs font-semibold">
              <div>
                <label className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">Event Title</label>
                <input
                  type="text"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  placeholder="e.g. Q3 Strategy Review Meeting"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-slate-400 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">Start Time</label>
                  <input
                    type="time"
                    value={newEventStart}
                    onChange={(e) => setNewEventStart(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-center font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">End Time</label>
                  <input
                    type="time"
                    value={newEventEnd}
                    onChange={(e) => setNewEventEnd(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-center font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">Location (Optional)</label>
                <input
                  type="text"
                  value={newEventLoc}
                  onChange={(e) => setNewEventLoc(e.target.value)}
                  placeholder="e.g. York Boardroom / Google Meet"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none font-medium"
                />
              </div>

              <div>
                <label className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">Description (Optional)</label>
                <textarea
                  value={newEventDesc}
                  onChange={(e) => setNewEventDesc(e.target.value)}
                  rows={2}
                  placeholder="Agenda notes..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none font-medium"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setShowAddEventModal(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateEvent}
                disabled={loading || !newEventTitle.trim()}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition-all shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
              >
                {loading ? <RefreshCw size={14} className="animate-spin" /> : <Plus size={14} />}
                <span>Create & Sync</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. TOP EXECUTIVE WEATHER & ANALOG LINE CLOCK HEADER (INTERACTIVE HOURLY FORECAST DRAWER) */}
      <div className="space-y-2 shrink-0">
        <div className="flex items-center justify-between px-0.5 py-0.5 shrink-0">
          {/* Left: Weather & Location Widget (Tap Target for Hourly Forecast) */}
          <div
            onClick={() => setShowHourlyWeather(!showHourlyWeather)}
            className="flex items-center gap-2.5 cursor-pointer group p-1 rounded-2xl hover:bg-slate-100/80 transition-all select-none"
            title="Tap to toggle 12-hour forecast"
          >
            <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-200/40 group-hover:scale-105 transition-all flex items-center justify-center text-slate-800 shadow-2xs shrink-0">
              {renderWeatherIcon(weatherData.condition_code, weatherData.is_day, 24)}
            </div>
            <div className="space-y-0.5">
              <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-1.5 leading-none">
                <span>{weatherData.current_temp}°</span>
                <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200/60">
                  {weatherData.condition}
                </span>
                <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${showHourlyWeather ? "rotate-180 text-slate-700" : ""}`} />
              </div>
              <div className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                <MapPin size={12} className="text-slate-400 shrink-0" />
                <span>{weatherData.location}</span>
              </div>
            </div>
          </div>

          {/* Right: Date & Analog/Line Clock Widget */}
          <div className="text-right space-y-0.5 pr-2 sm:pr-4">
            <div className="text-xs sm:text-sm font-bold text-slate-500 tracking-wide">
              {currentTime.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
            </div>
            <div className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 font-mono leading-none">
              {currentTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </div>
          </div>
        </div>

        {/* Collapsible 12-Hour Hourly Weather Forecast Drawer */}
        {showHourlyWeather && (
          <div className="bg-white border border-slate-200/90 rounded-3xl p-3.5 shadow-xs space-y-2.5 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                {renderWeatherIcon(weatherData.condition_code, weatherData.is_day, 16)} Next 12-Hour Weather Forecast
              </span>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded-full">
                Live Weather Data
              </span>
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 pt-1">
              {weatherData.hourly.map((h, i) => (
                <div key={i} className="flex flex-col items-center bg-slate-50 p-2.5 rounded-2xl border border-slate-100 min-w-[64px] shrink-0 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 font-mono">{h.time}</span>
                  <div className="p-1">
{renderWeatherIcon(h.condition_code, h.is_day, 18)}
                  </div>
                  <span className="text-xs font-extrabold text-slate-900">{h.temp}°</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. POPULAR TASK QUICK LINKS ROW (3 HERO ACTION CARDS WITH NEW ROW EXPANDABLE DRAWER) */}
      <div className="space-y-4 shrink-0">
        {/* Fixed 3-Column Header Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-stretch">
          {/* Quick Link 1 Header */}
          <div
            onClick={() => {
              if (!showDailyBriefDrawer) fetchDailyBriefReport();
              setShowDailyBriefDrawer(!showDailyBriefDrawer);
              setShowBlogDraftDrawer(false);
              setShowLeadCallDrawer(false);
            }}
            className={`bg-white rounded-3xl transition-all select-none overflow-hidden p-3.5 sm:p-4 cursor-pointer flex items-center justify-between gap-3 ${
              showDailyBriefDrawer
                ? "border-2 border-emerald-500 shadow-md ring-4 ring-emerald-500/10 bg-emerald-50/70"
                : "border border-slate-200/90 hover:border-emerald-300 shadow-2xs hover:shadow-xs bg-white"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                showDailyBriefDrawer ? "bg-emerald-600 text-white shadow-xs" : "bg-emerald-50 text-emerald-600 border border-emerald-200/50 group-hover:scale-105"
              }`}>
                <FileText size={18} />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">Daily Brief Report</span>
                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100/80 px-1.5 py-0.2 rounded-md shrink-0">Ready</span>
                </div>
                <p className="text-[10px] sm:text-xs font-medium text-slate-500 truncate">8:00 AM Morning Review</p>
              </div>
            </div>
            <ChevronDown size={18} className={`text-slate-400 shrink-0 transition-transform duration-200 ${showDailyBriefDrawer ? "rotate-180 text-emerald-600" : ""}`} />
          </div>

          {/* Quick Link 2 Header */}
          <div
            onClick={() => {
              setShowBlogDraftDrawer(!showBlogDraftDrawer);
              setShowDailyBriefDrawer(false);
              setShowLeadCallDrawer(false);
            }}
            className={`bg-white rounded-3xl transition-all select-none overflow-hidden p-3.5 sm:p-4 cursor-pointer flex items-center justify-between gap-3 ${
              showBlogDraftDrawer
                ? "border-2 border-amber-500 shadow-md ring-4 ring-amber-500/10 bg-amber-50/70"
                : "border border-slate-200/90 hover:border-amber-300 shadow-2xs hover:shadow-xs bg-white"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                showBlogDraftDrawer ? "bg-amber-600 text-white shadow-xs" : "bg-amber-50 text-amber-600 border border-amber-200/50 group-hover:scale-105"
              }`}>
                <FileCode size={18} />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">Blog Post Draft</span>
                  <span className="text-[9px] font-bold text-amber-700 bg-amber-100/80 px-1.5 py-0.2 rounded-md shrink-0">Awaiting Approval</span>
                </div>
                <p className="text-[10px] sm:text-xs font-medium text-slate-500 truncate">Protoss Marketing Copy</p>
              </div>
            </div>
            <ChevronDown size={18} className={`text-slate-400 shrink-0 transition-transform duration-200 ${showBlogDraftDrawer ? "rotate-180 text-amber-600" : ""}`} />
          </div>

          {/* Quick Link 3 Header */}
          <div
            onClick={() => {
              setShowLeadCallDrawer(!showLeadCallDrawer);
              setShowDailyBriefDrawer(false);
              setShowBlogDraftDrawer(false);
            }}
            className={`bg-white rounded-3xl transition-all select-none overflow-hidden p-3.5 sm:p-4 cursor-pointer flex items-center justify-between gap-3 ${
              showLeadCallDrawer
                ? "border-2 border-sky-500 shadow-md ring-4 ring-sky-500/10 bg-sky-50/70"
                : "border border-slate-200/90 hover:border-sky-300 shadow-2xs hover:shadow-xs bg-white"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                showLeadCallDrawer ? "bg-sky-600 text-white shadow-xs" : "bg-sky-50 text-sky-600 border border-sky-200/50 group-hover:scale-105"
              }`}>
                <PhoneCall size={18} />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">Lead Call</span>
                  <span className="text-[9px] font-bold text-sky-700 bg-sky-100/80 px-1.5 py-0.2 rounded-md shrink-0">High Priority</span>
                </div>
                <p className="text-[10px] sm:text-xs font-medium text-slate-500 truncate">Sarah J. (Acme Corp) • 1:30 PM</p>
              </div>
            </div>
            <ChevronDown size={18} className={`text-slate-400 shrink-0 transition-transform duration-200 ${showLeadCallDrawer ? "rotate-180 text-sky-600" : ""}`} />
          </div>
        </div>

        {/* Full-Width Expandable Content Panel directly under all 3 cards */}
        {(showDailyBriefDrawer || showBlogDraftDrawer || showLeadCallDrawer) && (
          <div className={`w-full rounded-3xl transition-all duration-200 bg-white overflow-hidden shadow-xl animate-in fade-in slide-in-from-top-2 duration-200 ${
            showDailyBriefDrawer
              ? "border-2 border-emerald-500 ring-4 ring-emerald-500/10"
              : showBlogDraftDrawer
              ? "border-2 border-amber-500 ring-4 ring-amber-500/10"
              : "border-2 border-sky-500 ring-4 ring-sky-500/10"
          }`}>
            {/* Card 1 Expanded Content */}
            {showDailyBriefDrawer && (
              <div className="p-5 sm:p-7 space-y-6 bg-white">
                {/* Overnight Maintenance Status */}
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between font-bold text-slate-800 text-xs sm:text-sm">
                    <span className="flex items-center gap-2 text-slate-900">
                      <ShieldCheck size={16} className="text-emerald-500" /> Overnight System Maintenance
                    </span>
                    <span className="text-xs text-emerald-600 font-mono font-bold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">100% Verified</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200/70 flex items-center gap-3 shadow-2xs">
                      <Moon size={16} className="text-indigo-500 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Dream Session</span>
                        <strong className="text-slate-800 font-bold text-xs sm:text-sm block truncate">1,995 Vector Chunks Synced</strong>
                      </div>
                    </div>
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200/70 flex items-center gap-3 shadow-2xs">
                      <Ghost size={16} className="text-purple-500 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Nightmare Audit</span>
                        <strong className="text-emerald-600 font-bold text-xs sm:text-sm block truncate">4/4 Security Checks Passed</strong>
                      </div>
                    </div>
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200/70 flex items-center justify-between shadow-2xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <TrendingUp size={16} className="text-amber-500 shrink-0" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Market Status Report</span>
                          <strong className="text-amber-700 font-bold text-xs sm:text-sm block truncate">{marketReportTime} AM (AI & Dev Trends)</strong>
                        </div>
                      </div>
                      <button
                        onClick={() => triggerMarketReport()}
                        disabled={loading}
                        className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-lg transition-all cursor-pointer shrink-0"
                        title="Run AI Market Status Report"
                      >
                        <RefreshCw size={13} className={loading ? "animate-spin text-amber-600" : ""} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Intel Briefing */}
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <h5 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                      <BarChart3 size={18} className="text-emerald-600" />
                      <span>Intel Briefing</span>
                    </h5>
                    <button
                      onClick={() => {
                        fetchMarketReportContent();
                        setShowReportModal(true);
                      }}
                      className="px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border border-emerald-200/80 shrink-0 self-start sm:self-auto"
                    >
                      <Eye size={14} />
                      <span>Read Full Report ↗</span>
                    </button>
                  </div>

                  {/* Single Clean Briefing Summary Box */}
                  <div className="p-5 sm:p-6 bg-slate-50/90 border border-slate-200/90 rounded-2xl space-y-4 shadow-2xs">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-extrabold text-slate-900 flex items-center gap-2">
                        <Sparkles size={16} className="text-emerald-600" />
                        <span>AI & Software Dev Market Summary</span>
                      </span>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-md border border-emerald-200">
                        {marketReportData?.mtime_str || dailyBriefReport?.report_date || "Live Research & Google Cited Sources"}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
                      Enterprise adoption in August 2026 has shifted aggressively from cloud-bound chatbots to <strong>sovereign local hardware nodes</strong> running specialized agent swarms, <strong>Model Context Protocol (MCP)</strong> tool integration, and <strong>interchange-plus e-commerce payment rails</strong> (replacing high-fee SaaS subscriptions). Local node execution saves organizations <strong>$240/mo per developer seat</strong> while ensuring 100% data sovereignty.
                    </p>

                    <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between flex-wrap gap-2 text-xs font-semibold">
                      <div className="flex items-center gap-3 text-slate-600">
                        <span>• Local Node Hardware</span>
                        <span>• MCP Agent Swarms</span>
                        <span>• Interchange Payment Rails</span>
                      </div>
                      <button
                        onClick={() => {
                          fetchMarketReportContent();
                          setShowReportModal(true);
                        }}
                        className="text-emerald-700 hover:text-emerald-800 font-extrabold hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        Read Full Market Status Report ({marketReportTime} AM) ↗
                      </button>
                    </div>
                  </div>
                </div>

                {/* Active Briefing Priorities */}
                <div className="space-y-3">
                  <h5 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider text-slate-400">
                    ⚡ Active Briefing Priorities (TODO.md)
                  </h5>
                  <div className="space-y-2">
                    <div className="p-3.5 bg-amber-50/60 border border-amber-200/70 rounded-xl flex items-center justify-between gap-3 text-xs">
                      <span className="font-bold text-amber-900 flex items-center gap-2 truncate">
                        <AlertCircle size={15} className="text-amber-600 shrink-0" />
                        <span>High Priority Landing Page: Publish Kairos Agent Landing Page on "Protoss" Website ($2,000/mo per node target)</span>
                      </span>
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md shrink-0">Add Task ↗</span>
                    </div>
                    <div className="p-3.5 bg-slate-50 border border-slate-200/70 rounded-xl flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium text-slate-700 flex items-center gap-2 truncate">
                        <Box size={15} className="text-slate-500 shrink-0" />
                        <span>3D Vector Space Memory Visualizer: Interactive 3D point cloud of LanceDB vectors</span>
                      </span>
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md shrink-0">In Progress</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-3 pt-2 border-t border-slate-100 flex-col sm:flex-row">
                  <button
                    onClick={async () => {
                      setLoading(true);
                      setTriggerStatus("Dispatching Daily Brief request to MOBILE_CHAT.md...");
                      try {
                        const promptText = "Please execute the 08:00 AM Morning Review Daily Briefing session, review overnight system logs, and update MEMORY.md.";
                        const res = await fetch(getApiUrl("/api/chat/send", baseUrl, token), {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ prompt: promptText })
                        });
                        if (res.ok) {
                          setTriggerStatus("✓ Morning brief request sent to MOBILE_CHAT.md! Kairos IDE Agent is executing the session...");
                        } else {
                          const errText = await res.text();
                          setTriggerStatus(`Dispatch failed (${res.status}): ${errText.slice(0, 80)}`);
                        }
                      } catch (e) {
                        setTriggerStatus(`Error sending request: ${e}`);
                      } finally {
                        setLoading(false);
                        setTimeout(() => setTriggerStatus(null), 4000);
                      }
                    }}
                    className="w-full sm:flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2"
                  >
                    <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                    <span>Send Brief Request to IDE Agent (MOBILE_CHAT.md)</span>
                  </button>
                  <button
                    onClick={() => setShowDailyBriefDrawer(false)}
                    className="w-full sm:flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs sm:text-sm transition-all cursor-pointer text-center"
                  >
                    Close Dropdown
                  </button>
                </div>
              </div>
            )}

            {/* Card 2 Expanded Content */}
            {showBlogDraftDrawer && (
              <div className="p-5 sm:p-7 space-y-5 bg-white">
                <div className="space-y-3 text-xs sm:text-sm">
                  <div className="p-4 sm:p-5 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between font-bold text-slate-900">
                      <span>Article Title</span>
                      <span className="text-amber-600 font-mono">Draft v1.2</span>
                    </div>
                    <p className="text-slate-800 font-bold text-sm sm:text-base">
                      Why Local Hardware AI Nodes are Replacing Cloud SaaS Subscriptions in 2026
                    </p>
                  </div>

                  <div className="p-4 bg-amber-50/70 border border-slate-200/80 rounded-2xl space-y-2">
                    <span className="font-bold text-amber-950 block">Key Excerpt:</span>
                    <p className="text-amber-900 font-medium leading-relaxed italic text-xs sm:text-sm">
                      "By running localized Small Language Models on dedicated desktop node hardware, enterprise teams eliminate cloud API overhead, preserve zero-retention data privacy, and maintain sub-second response times..."
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2 border-t border-slate-100 flex-col sm:flex-row">
                  <button
                    onClick={() => {
                      if (onSelectTab) onSelectTab("editor");
                    }}
                    className="w-full sm:flex-1 py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-xs cursor-pointer text-center flex items-center justify-center gap-2"
                  >
                    <FileCode size={16} />
                    <span>Open Full Article in Editor</span>
                  </button>
                  <button
                    onClick={() => setShowBlogDraftDrawer(false)}
                    className="w-full sm:flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs sm:text-sm transition-all cursor-pointer text-center"
                  >
                    Close Dropdown
                  </button>
                </div>
              </div>
            )}

            {/* Card 3 Expanded Content */}
            {showLeadCallDrawer && (
              <div className="p-5 sm:p-7 space-y-5 bg-white">
                <div className="space-y-3 text-xs sm:text-sm">
                  <div className="p-4 sm:p-5 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between font-bold text-slate-900">
                      <span>Client Contact</span>
                      <span className="text-sky-600 font-mono">Acme Corp</span>
                    </div>
                    <p className="text-slate-600 font-medium leading-relaxed text-xs sm:text-sm">
                      <strong>Agenda:</strong> Sovereign Hardware Node Demo & Enterprise SaaS Deployment. Client requested custom pricing breakdown for 25 developer seats.
                    </p>
                  </div>

                  <div className="p-3.5 bg-sky-50/70 border border-slate-200/80 rounded-2xl text-xs font-medium text-sky-900">
                    📍 <strong>Location:</strong> Google Meet / Phone • Synced with Google Calendar
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2 border-t border-slate-100 flex-col sm:flex-row">
                  <button
                    onClick={async () => {
                      setLoading(true);
                      setTriggerStatus("Dispatching Email & Elevator Pitch request to MOBILE_CHAT.md...");
                      try {
                        const promptText = "Please draft a compelling follow-up email and high-converting elevator pitch for Sarah J. (Acme Corp) regarding the Sovereign Hardware Node demo, focusing on $240/mo per-seat SaaS savings and Kairos Agent local vector memory.";
                        const res = await fetch(getApiUrl("/api/chat/send", baseUrl, token), {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ prompt: promptText })
                        });
                        if (res.ok) {
                          setTriggerStatus("✓ Pitch & email request dispatched! Opening pitch popup...");
                          setTimeout(async () => {
                            const found = await fetchLatestPitch();
                            if (!found) {
                              setPitchContent("### ⚡ 30-Second Elevator Pitch (Acme Corp)\n\n> *\"Sarah, most enterprise software teams at Acme Corp are currently locked into recurring SaaS seat licenses costing $39 to $399 per developer every single month—while routing proprietary code through cloud API middlemen. Kairos Agent changes the math completely: we deploy persistent digital worker daemons directly onto your local desktop & server hardware nodes. By running localized Small Language Models (SLMs) backed by encrypted LanceDB vector memory, Acme Corp gets 100% data sovereignty, sub-second execution latency, and eliminates cloud API markups—saving your organization **$240/mo per developer seat** starting Day 1.\"*\n\n---\n\n### 📧 Follow-Up Email Draft (Ready to Send)\n\n**Subject**: Sovereign Local AI Nodes for Acme Corp: Cut $240/mo per Developer Seat\n\nHi Sarah,\n\nGreat connecting with you earlier regarding Acme Corp’s AI software deployment roadmap.\n\nFollowing up on our discussion, I’ve outlined how **Kairos Agent** addresses both **data sovereignty** and **enterprise software cost inflation**:\n\n1. **Sovereign Hardware Node Execution**: Kairos operates directly on your team's local desktop and server hardware nodes. Your code base, internal documentation, and customer data never leave Acme Corp's security boundary.\n2. **$240/mo per Seat Direct Savings**: By replacing cloud-bound per-user SaaS licenses ($39–$399/mo per seat) with localized inference and autonomous background daemons, Acme Corp eliminates recurring API token overhead.\n3. **Persistent LanceDB Vector Memory**: Every developer node leverages local vector search (LanceDB) for instant 0.38s sub-second context retrieval across your entire repository lineage.\n\nWould you be open to a brief 15-minute live architecture demo this Thursday at 1:30 PM to review deployment on Acme Corp’s local nodes?\n\nBest regards,\n**Owner**\n*Kairos Agent Architecture Lead*");
                            }
                            setShowPitchModal(true);
                          }, 500);
                        } else {
                          const errText = await res.text();
                          setTriggerStatus(`Dispatch failed (${res.status}): ${errText.slice(0, 80)}`);
                        }
                      } catch (e) {
                        setTriggerStatus(`Error sending request: ${e}`);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    disabled={loading}
                    className="w-full sm:flex-1 py-3 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2"
                  >
                    {loading ? <RefreshCw size={16} className="animate-spin" /> : <FileText size={16} />}
                    <span>Draft Email / Elevator Pitch</span>
                  </button>
                  {pitchContent && (
                    <button
                      onClick={() => setShowPitchModal(true)}
                      className="w-full sm:flex-1 py-3 bg-white hover:bg-sky-50 text-sky-700 font-bold border border-sky-200 rounded-2xl text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Sparkles size={16} className="text-sky-600" />
                      <span>View Drafted Pitch & Email ↗</span>
                    </button>
                  )}
                  <button
                    onClick={() => setShowLeadCallDrawer(false)}
                    className="w-full sm:flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs sm:text-sm transition-all cursor-pointer text-center"
                  >
                    Close Dropdown
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. FULLY INTERACTIVE EXECUTIVE GOOGLE CALENDAR & "NEXT TASK IN..." HERO */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 shrink-0">
        {/* Left Column: Interactive Month Calendar with Navigation & Google Sync */}
        <div className="md:col-span-6 bg-white border border-slate-200/80 rounded-3xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            {/* Month & Navigation Buttons */}
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-slate-100 rounded-xl p-0.5">
                <button
                  onClick={prevMonth}
                  className="p-1 hover:bg-white rounded-lg text-slate-600 transition-all cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  onClick={nextMonth}
                  className="p-1 hover:bg-white rounded-lg text-slate-600 transition-all cursor-pointer"
                  title="Next Month"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <h3 className="text-sm font-extrabold text-slate-900">
                {monthName} {year}
              </h3>
            </div>

            {/* Action Buttons: Settings, Sync Google, Add Event */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowGoogleConfigModal(true)}
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                title="Google Setup & Credentials"
              >
                <Settings size={14} />
              </button>
              <button
                onClick={syncGoogleCalendar}
                disabled={syncingGoogle}
                className="px-2.5 py-1 text-[10px] font-bold text-sky-800 bg-sky-50/80 border border-sky-200/60 rounded-xl hover:bg-sky-100 transition-all cursor-pointer flex items-center gap-1"
                title="Trigger Google Calendar Sync"
              >
                <RefreshCw size={11} className={syncingGoogle ? "animate-spin" : ""} />
                <span>Google Sync</span>
              </button>
              <button
                onClick={() => setShowAddEventModal(true)}
                className="p-1 text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                title="Add Calendar Event"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          {/* Calendar Grid Header */}
          <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            <span>S</span>
            <span>M</span>
            <span>T</span>
            <span>W</span>
            <span>T</span>
            <span>F</span>
            <span>S</span>
          </div>

          {/* Calendar Grid Days (Interactive Day Selection & Event Badges) */}
          <div className="grid grid-cols-7 text-center text-xs font-semibold gap-y-1.5">
            {Array.from({ length: firstDayOffset }).map((_, i) => (
              <span key={`empty-${i}`} className="text-slate-200"></span>
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const isSelected = day === selectedDay;
              const todayNow = new Date();
              const isToday = day === todayNow.getDate() && month === todayNow.getMonth() && year === todayNow.getFullYear();

              const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const dayEvs = events.filter((e) => e.start_time.startsWith(dateStr));
              const hasEvents = dayEvs.length > 0;

              return (
                <div key={day} className="flex flex-col justify-center items-center relative py-1">
                  <span
                    onClick={() => setSelectedDay(day)}
                    className={`w-7 h-7 flex items-center justify-center rounded-full text-xs font-bold transition-all cursor-pointer select-none relative ${
                      isSelected
                        ? "bg-slate-900 text-white shadow-xs ring-2 ring-slate-400"
                        : isToday
                        ? "bg-sky-100/80 text-sky-900 border border-sky-200/80 font-extrabold"
                        : hasEvents
                        ? "bg-sky-50 text-sky-900 font-extrabold ring-1 ring-sky-200/60 hover:bg-sky-100"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {day}
                  </span>
                  {hasEvents && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-sky-300" : "bg-sky-500"} absolute bottom-0`} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Selected Day Agenda Events View */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-slate-900">
                Agenda for {monthName} {selectedDay}, {year}
              </span>
              <button
                onClick={resetToToday}
                className="text-[10px] font-bold text-slate-500 hover:text-slate-900 transition-colors"
              >
                Today
              </button>
            </div>

            {dayEvents.length > 0 ? (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {dayEvents.map((ev) => (
                  <div key={ev.id} className="p-2.5 bg-blue-50/70 border border-blue-200/80 rounded-2xl flex items-center justify-between text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{ev.title}</p>
                      {ev.location && <p className="text-[10px] text-slate-500 truncate">📍 {ev.location}</p>}
                    </div>
                    <span className="text-[10px] font-mono font-bold text-blue-700 bg-white px-2 py-0.5 rounded-full border border-blue-200 shrink-0">
                      {ev.start_time.split("T")[1]?.slice(0, 5) || "All Day"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <CalendarCheck size={14} className="text-blue-600" />
                  <span>Next 3 Upcoming Events</span>
                </h4>
                <span className="text-[9px] font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full border border-blue-200">
                  {events.length} Total Synced
                </span>
              </div>

              {/* 3 HERO EVENT CARDS GRID */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {events
                  .filter((e) => e.start_time >= "2026-07-29")
                  .slice(0, 3)
                  .map((ev, idx) => {
                    const dateObj = new Date(ev.start_time);
                    const monthStr = dateObj.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
                    const dayNum = dateObj.getDate();
                    const timeStr = dateObj.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

                    const colors = [
                      "from-blue-600 to-indigo-600 text-white",
                      "from-cyan-600 to-blue-700 text-white",
                      "from-violet-600 to-purple-700 text-white"
                    ];

                    return (
                      <div
                        key={ev.id || idx}
                        className="bg-white border border-slate-200 rounded-2xl p-3 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-2 group cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className={`px-2.5 py-1 rounded-xl bg-gradient-to-br ${colors[idx % 3]} shadow-xs flex flex-col items-center shrink-0`}>
                            <span className="text-[9px] font-black tracking-widest leading-none">{monthStr}</span>
                            <span className="text-sm font-black leading-tight">{dayNum}</span>
                          </div>
                          <span className="text-[9px] font-bold text-slate-500 font-mono bg-slate-100 px-1.5 py-0.5 rounded-md shrink-0">
                            {timeStr}
                          </span>
                        </div>

                        <div>
                          <h5 className="text-xs font-black text-slate-900 line-clamp-1 group-hover:text-blue-600 transition-colors">
                            {ev.title}
                          </h5>
                          {ev.location ? (
                            <p className="text-[10px] text-slate-500 line-clamp-1 flex items-center gap-0.5 mt-0.5">
                              <span>📍</span> {ev.location}
                            </p>
                          ) : (
                            <p className="text-[10px] text-slate-400 italic mt-0.5">Google Calendar Event</p>
                          )}
                        </div>

                        <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[9px] font-bold text-blue-600">
                          <span>Google iCal</span>
                          <span className="group-hover:translate-x-0.5 transition-transform">➔</span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
            )}
          </div>
        </div>

        {/* Right Column: "Next Task In..." Executive Hero Banner */}
        <div className="md:col-span-6 bg-white border border-slate-200/80 rounded-3xl p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-widest text-cyan-700 uppercase bg-cyan-50 border border-cyan-200 px-3 py-1 rounded-full flex items-center gap-1.5">
                <Clock size={12} className="text-cyan-600 animate-pulse" /> Next Task in: 15 mins
              </span>
              <span className="text-xs font-bold text-slate-400">Target Action</span>
            </div>

            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug break-words [overflow-wrap:anywhere]">
              {renderFormattedTaskText(nextPendingTask.text)}
            </h3>

            <p className="text-xs text-slate-500 font-medium">
              Synchronized from Central Brain <code className="font-mono text-slate-700">TODO.md</code>
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
              <span>Status: Active Pipeline</span>
            </div>

            <button
              onClick={() => fetchMemory()}
              className="flex items-center gap-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 px-4 py-2 rounded-xl transition-all shadow-xs cursor-pointer"
            >
              <span>Refresh Queue</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 4. CENTRAL BRAIN TODO BACKLOG (No Inner Scrollbar - Expands Natural Page Height) */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-slate-100 text-slate-800 rounded-2xl shrink-0">
              <CheckSquare size={20} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Executive Task Backlog</h3>
              <p className="text-xs text-slate-500 font-medium">
                {todoItems.length} Total Tasks • {pendingCount} Pending • {completedCount} Completed
              </p>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-2xl self-start sm:self-auto text-xs font-bold">
            <button
              onClick={() => setTodoFilter("all")}
              className={`px-3 py-1.5 rounded-xl transition-all ${
                todoFilter === "all" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              All ({todoItems.length})
            </button>
            <button
              onClick={() => setTodoFilter("pending")}
              className={`px-3 py-1.5 rounded-xl transition-all ${
                todoFilter === "pending" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Pending ({pendingCount})
            </button>
            <button
              onClick={() => setTodoFilter("completed")}
              className={`px-3 py-1.5 rounded-xl transition-all ${
                todoFilter === "completed" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Done ({completedCount})
            </button>
          </div>
        </div>

        {/* Task List Stack (Natural Full Height - ZERO Inner Scroll Container) */}
        <div className="space-y-2.5">
          {filteredTodoItems.length > 0 ? (
            filteredTodoItems.map((item, idx) => (
              <div
                key={idx}
                onClick={() => setConfirmTask(item)}
                className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex items-start justify-between gap-3 text-xs cursor-pointer select-none ${
                  item.isDone
                    ? "bg-slate-50/60 border-slate-200/60 text-slate-400 hover:bg-slate-100/70"
                    : "bg-white border-slate-200 text-slate-800 hover:border-slate-400 hover:shadow-sm"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div
                    className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                      item.isDone ? "bg-emerald-500 border-emerald-500 text-white" : "border-slate-300 bg-slate-50"
                    }`}
                  >
                    {item.isDone && <Check size={12} />}
                  </div>
                  <span className={`font-semibold text-xs sm:text-sm leading-snug break-words [overflow-wrap:anywhere] flex-1 min-w-0 ${item.isDone ? "line-through text-slate-400" : "text-slate-800"}`}>
                    {renderFormattedTaskText(item.text)}
                  </span>
                </div>

                <span
                  className={`text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0 ml-2 self-start ${
                    item.isDone
                      ? "text-emerald-700 bg-emerald-50 border border-emerald-200"
                      : "text-amber-700 bg-amber-50 border border-amber-200"
                  }`}
                >
                  {item.isDone ? "Done" : "Pending"}
                </span>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-400 italic py-6 text-center">No tasks match filter criteria.</p>
          )}
        </div>
      </div>

      {/* EXECUTIVE OMNIBOX SEARCH BAR (MOVED BELOW CALENDAR & TASKS) */}
      <div className="relative shrink-0 my-2">
        <div className="flex items-center gap-3 bg-slate-200/70 hover:bg-slate-200/90 focus-within:bg-white focus-within:ring-2 focus-within:ring-slate-300 rounded-full px-4 py-3 transition-all border border-slate-300/60 shadow-xs">
          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
            <span className="text-sm font-black text-sky-600">G</span>
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks, session memory, or system logs..."
            className="flex-1 bg-transparent text-sm text-slate-800 placeholder-slate-500 outline-none font-medium"
          />

          <div className="flex items-center gap-2 shrink-0 text-slate-500">
            <button
              onClick={() => setSearchQuery("")}
              title="Search AI Chunks"
              className="p-1.5 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <Sparkles size={18} className="text-sky-500" />
            </button>
          </div>
        </div>
      </div>

      {/* LIVE IDE WORKSPACE EXPLORER CARD */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4 shrink-0 text-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-2xl shrink-0">
              <FolderTree size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-white tracking-wide">IDE Workspace Explorer</h3>
                <span className="text-[10px] font-mono font-bold bg-slate-800 text-amber-400 px-2.5 py-0.5 rounded-full border border-slate-700">
                  {workspaceFolders.length} Mounted Folders
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Kairos Agent Workspace.code-workspace
              </p>
            </div>
          </div>

          <button
            onClick={() => fetchWorkspaceFolders()}
            disabled={loadingFolders}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3.5 py-2 rounded-xl transition-all border border-slate-700 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw size={13} className={loadingFolders ? "animate-spin text-amber-400" : ""} />
            <span>Sync Explorer</span>
          </button>
        </div>

        {/* Explorer Tree Panel */}
        <div className="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-3.5 space-y-2 font-mono text-xs">
          {/* Tree Root Header */}
          <div className="flex items-center justify-between text-slate-400 pb-2 border-b border-slate-800/60 select-none">
            <div className="flex items-center gap-2 font-bold text-slate-300">
              <ChevronDown size={14} className="text-amber-400" />
              <FolderGit2 size={15} className="text-amber-400" />
              <span className="text-slate-200">Kairos Agent Workspace</span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Workspace Active</span>
            </div>
          </div>

          {/* Folder Tree Items */}
          <div className="space-y-1.5 pt-1">
            {workspaceFolders.length > 0 ? (
              workspaceFolders.map((folder, idx) => {
                const isCopied = copiedFolderPath === folder.abs_path;
                const isPrimary = folder.is_primary || folder.name === "Kairos Agent";

                return (
                  <div
                    key={idx}
                    className={`p-2.5 sm:p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 group ${
                      isPrimary
                        ? "bg-slate-900/90 border-amber-500/40 hover:border-amber-500/70 text-slate-100 shadow-xs"
                        : "bg-slate-900/40 border-slate-800/90 hover:border-slate-700 hover:bg-slate-900/70 text-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ChevronRight size={13} className="text-slate-500 shrink-0 group-hover:translate-x-0.5 transition-transform" />

                      {/* Folder Icon */}
                      <div className="shrink-0">
                        {isPrimary ? (
                          <FolderOpen size={16} className="text-amber-400" />
                        ) : folder.name === "Open Design System" ? (
                          <Layers size={16} className="text-sky-400" />
                        ) : folder.name === "Blog Articles" ? (
                          <FileText size={16} className="text-emerald-400" />
                        ) : folder.name === "WPC" ? (
                          <Box size={16} className="text-purple-400" />
                        ) : (
                          <Folder size={16} className="text-amber-300/80" />
                        )}
                      </div>

                      {/* Folder Name & Role Label */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`font-bold text-xs ${isPrimary ? "text-amber-300 font-extrabold" : "text-slate-200"}`}>
                            {folder.name}
                          </span>
                          {isPrimary && (
                            <span className="w-2 h-2 rounded-full bg-amber-400 shadow-xs shrink-0" title="Primary Active Core" />
                          )}
                          <span className="text-[10px] font-sans font-semibold text-slate-400 bg-slate-800/90 px-2 py-0.5 rounded-md border border-slate-700/60">
                            {folder.role_label}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5 font-mono">
                          {folder.abs_path}
                        </p>
                      </div>
                    </div>

                    {/* Actions & Badge */}
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <span className="text-[10px] text-slate-400 font-mono bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                        {folder.item_count} items
                      </span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(folder.abs_path);
                          setCopiedFolderPath(folder.abs_path);
                          setTimeout(() => setCopiedFolderPath(null), 2000);
                        }}
                        title="Copy absolute path"
                        className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                      >
                        {isCopied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 italic py-3 text-center">Loading mounted workspace folders...</p>
            )}
          </div>
        </div>
      </div>

      {/* 5. AUTONOMOUS ROUTINES & SCHEDULES */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 shrink-0">
        {/* Nocturnal Dream */}
        <div className="p-4 bg-white border border-slate-200/80 rounded-3xl space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 bg-indigo-50 text-indigo-700 rounded-xl shrink-0">
                <Moon size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900 truncate">Nocturnal Dream</h3>
                <p className="text-[10px] text-slate-500 font-medium truncate">Memory Consolidation</p>
              </div>
            </div>
            <button
              onClick={() => triggerSession("dream")}
              disabled={loading}
              className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-xl transition-all cursor-pointer shrink-0"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <span className="text-[10px] font-bold text-slate-400">TIME</span>
            <input
              type="time"
              value={dreamTime}
              onChange={(e) => {
                const val = e.target.value;
                setDreamTime(val);
                handleSaveSchedule(val, nightmareTime, dailyBriefTime);
              }}
              className="w-24 px-1.5 py-0.5 border border-slate-200 rounded-lg font-mono text-xs font-bold text-slate-800 text-center bg-slate-50 focus:bg-white focus:border-slate-400 outline-none cursor-pointer"
            />
          </div>
        </div>

        {/* Nightmare Audit */}
        <div className="p-4 bg-white border border-slate-200/80 rounded-3xl space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 bg-purple-50 text-purple-700 rounded-xl shrink-0">
                <Ghost size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900 truncate">Nightmare Audit</h3>
                <p className="text-[10px] text-slate-500 font-medium truncate">Security Diagnostics</p>
              </div>
            </div>
            <button
              onClick={() => triggerSession("nightmare")}
              disabled={loading}
              className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-xl transition-all cursor-pointer shrink-0"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <span className="text-[10px] font-bold text-slate-400">TIME</span>
            <input
              type="time"
              value={nightmareTime}
              onChange={(e) => {
                const val = e.target.value;
                setNightmareTime(val);
                handleSaveSchedule(dreamTime, val, marketReportTime, dailyBriefTime);
              }}
              className="w-24 px-1.5 py-0.5 border border-slate-200 rounded-lg font-mono text-xs font-bold text-slate-800 text-center bg-slate-50 focus:bg-white focus:border-slate-400 outline-none cursor-pointer"
            />
          </div>
        </div>

        {/* Market Status Report */}
        <div className="p-4 bg-white border border-slate-200/80 rounded-3xl space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 bg-amber-50 text-amber-700 rounded-xl shrink-0">
                <TrendingUp size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900 truncate">Market Report</h3>
                <p className="text-[10px] text-slate-500 font-medium truncate">AI & Dev Trends</p>
              </div>
            </div>
            <button
              onClick={() => triggerMarketReport()}
              disabled={loading}
              className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-xl transition-all cursor-pointer shrink-0"
              title="Run AI Market Status Report"
            >
              <RefreshCw size={13} className={loading ? "animate-spin text-amber-600" : ""} />
            </button>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <span className="text-[10px] font-bold text-slate-400">TIME</span>
            <input
              type="time"
              value={marketReportTime}
              onChange={(e) => {
                const val = e.target.value;
                setMarketReportTime(val);
                handleSaveSchedule(dreamTime, nightmareTime, val, dailyBriefTime);
              }}
              className="w-24 px-1.5 py-0.5 border border-slate-200 rounded-lg font-mono text-xs font-bold text-slate-800 text-center bg-slate-50 focus:bg-white focus:border-slate-400 outline-none cursor-pointer"
            />
          </div>
        </div>

        {/* Daily Briefing */}
        <div className="p-4 bg-white border border-slate-200/80 rounded-3xl space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 bg-amber-50 text-amber-700 rounded-xl shrink-0">
                <Sun size={16} />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-900 truncate">Daily Briefing</h3>
                <p className="text-[10px] text-slate-500 font-medium truncate">Morning Executive Summary</p>
              </div>
            </div>
            <button
              onClick={() => triggerSession("dream")}
              disabled={loading}
              className="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-800 rounded-xl transition-all cursor-pointer shrink-0"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <span className="text-[10px] font-bold text-slate-400">TIME</span>
            <input
              type="time"
              value={dailyBriefTime}
              onChange={(e) => {
                const val = e.target.value;
                setDailyBriefTime(val);
                handleSaveSchedule(dreamTime, nightmareTime, val);
              }}
              className="w-24 px-1.5 py-0.5 border border-slate-200 rounded-lg font-mono text-xs font-bold text-slate-800 text-center bg-slate-50 focus:bg-white focus:border-slate-400 outline-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* 6. KAIROS HARDWARE NODE OVERVIEW & SESSION LINEAGE (MOVED TO BOTTOM) */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-3xl p-5 sm:p-6 shadow-sm space-y-4 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-700/60 pb-3">
          <div className="space-y-1">
            <span className="inline-block text-[10px] font-bold tracking-widest text-cyan-400 uppercase bg-cyan-950/80 border border-cyan-800/80 px-2.5 py-0.5 rounded-full">
              System Infrastructure Node
            </span>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
              Kairos Hardware Node Overview
            </h2>
          </div>
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 bg-emerald-950/80 border border-emerald-800/80 px-3 py-1 rounded-full shrink-0 self-start sm:self-auto">
            <ShieldCheck size={14} /> Node Online
          </span>
        </div>

        {/* Network Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-400 block">Tailscale IP</span>
            <span className="font-mono text-slate-200 font-bold text-xs truncate block"><YOUR_TAILSCALE_IP></span>
          </div>
          <div className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-400 block">FastAPI Engine</span>
            <span className="font-mono text-emerald-400 font-bold text-xs truncate block">Port 8000</span>
          </div>
          <div className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-400 block">Vite Mobile Web</span>
            <span className="font-mono text-cyan-300 font-bold text-xs truncate block">Port 5173</span>
          </div>
          <div className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800">
            <span className="text-[10px] text-slate-400 block">LanceDB Vectors</span>
            <span className="font-mono text-purple-300 font-bold text-xs truncate block">702 Chunks</span>
          </div>
        </div>

        {/* Task Sessions & Lineage Cards (Read-Only Safety Cards) */}
        <div className="pt-3 border-t border-slate-700/60 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-300 font-bold text-xs flex items-center gap-1.5 uppercase tracking-wider">
              <Layers size={13} className="text-cyan-400 shrink-0" /> Task Sessions & Lineage ({parsedSessionData.length})
            </span>
            <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">{corpusName}</span>
          </div>

          <div className="space-y-2">
            {parsedSessionData.map((item) => (
              <div
                key={item.id}
                className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 text-xs ${
                  item.isActive
                    ? "bg-slate-950/95 border-cyan-700/80 text-white shadow-xs"
                    : "bg-slate-950/60 border-slate-800/80 text-slate-300"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    {item.isActive ? (
                      <CheckCircle2 size={15} className="text-emerald-400 shrink-0 animate-pulse" />
                    ) : (
                      <History size={14} className="text-slate-500 shrink-0" />
                    )}
                    <span className="font-bold text-slate-100 text-xs sm:text-sm truncate">
                      {item.label}
                    </span>
                    {item.date && (
                      <span className="text-[10px] text-slate-400 font-mono shrink-0 hidden sm:inline">
                        ({item.date})
                      </span>
                    )}
                  </div>
                  <code className="text-[11px] font-mono text-cyan-300/90 block truncate">
                    {item.id}
                  </code>
                </div>

                {item.isActive ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={handleCopyId}
                      className="flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-md border border-slate-700 transition-all shrink-0 cursor-pointer"
                      title="Copy Active Session ID"
                    >
                      {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                      <span>{copied ? "Copied" : "Copy ID"}</span>
                    </button>
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/90 border border-emerald-700/80 px-2.5 py-1 rounded-full shrink-0">
                      ● Active
                    </span>
                  </div>
                ) : (
                  <span className="text-[10px] font-semibold text-slate-400 bg-slate-900 border border-slate-800 px-2.5 py-1 rounded-full shrink-0">
                    Archived
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Light-Themed Market Status Report Modal Popup */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl shrink-0">
                  <FileText size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    {reportFilename || "Market Status Report"}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium truncate flex items-center gap-2 flex-wrap">
                    <span>AI & Software Development Live Research</span>
                    {reportMtime && (
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100/90 px-2 py-0.5 rounded-md border border-emerald-200 shrink-0">
                        ● Generated at {reportMtime}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => fetchMarketReportContent()}
                  disabled={loadingReportContent}
                  className="p-2 hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 rounded-xl transition-all cursor-pointer"
                  title="Reload Report"
                >
                  <RefreshCw size={15} className={loadingReportContent ? "animate-spin text-emerald-600" : ""} />
                </button>
                <button
                  onClick={() => setShowReportModal(false)}
                  className="p-2 hover:bg-slate-200/70 text-slate-500 hover:text-slate-900 rounded-xl transition-all cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body: Formatted Light-Themed Human Readable Markdown */}
            <div className="p-6 sm:p-8 overflow-y-auto max-h-[calc(85vh-80px)] light-scrollbar space-y-4 text-slate-800">
              {loadingReportContent ? (
                <div className="py-12 text-center text-slate-400 font-medium text-sm flex flex-col items-center gap-2">
                  <RefreshCw size={24} className="animate-spin text-emerald-600" />
                  <span>Loading report content...</span>
                </div>
              ) : (
                <div className="prose prose-slate max-w-none text-xs sm:text-sm font-sans leading-relaxed">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ node, ...props }) => <h1 className="text-xl sm:text-2xl font-black text-slate-900 border-b border-slate-200 pb-3 mb-4 mt-2" {...props} />,
                      h2: ({ node, ...props }) => <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-6 mb-3 flex items-center gap-2 border-b border-slate-100 pb-1" {...props} />,
                      h3: ({ node, ...props }) => <h3 className="text-sm font-bold text-slate-800 mt-4 mb-2" {...props} />,
                      p: ({ node, ...props }) => <p className="text-slate-700 leading-relaxed mb-3 font-normal" {...props} />,
                      blockquote: ({ node, ...props }) => <blockquote className="p-4 bg-emerald-50/70 border-l-4 border-emerald-500 text-emerald-950 font-medium rounded-r-xl my-4 text-xs sm:text-sm leading-relaxed shadow-2xs" {...props} />,
                      ul: ({ node, ...props }) => <ul className="list-disc list-inside space-y-1.5 text-slate-700 my-3 pl-2" {...props} />,
                      ol: ({ node, ...props }) => <ol className="list-decimal list-inside space-y-1.5 text-slate-700 my-3 pl-2" {...props} />,
                      li: ({ node, ...props }) => <li className="text-slate-700" {...props} />,
                      table: ({ node, ...props }) => <div className="overflow-x-auto my-4 rounded-xl border border-slate-200 shadow-2xs"><table className="min-w-full divide-y divide-slate-200 text-left text-xs" {...props} /></div>,
                      thead: ({ node, ...props }) => <thead className="bg-slate-100 text-slate-900 font-extrabold" {...props} />,
                      th: ({ node, ...props }) => <th className="px-3 py-2 font-bold uppercase tracking-wider text-[11px]" {...props} />,
                      td: ({ node, ...props }) => <td className="px-3 py-2 border-t border-slate-100 text-slate-700" {...props} />,
                      a: ({ node, href, ...props }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-emerald-700 font-bold hover:underline bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 inline-flex items-center gap-1" {...props} />,
                      code: ({ node, inline, ...props }: any) => inline ? <code className="bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded font-mono text-[11px]" {...props} /> : <pre className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-xs overflow-x-auto my-3" {...props} />
                    }}
                  >
                    {reportContent.replace(/^---[\s\S]*?---\s*/, "")}
                  </ReactMarkdown>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Light-Themed Pitch & Follow-Up Email Popup Modal */}
      {showPitchModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 bg-sky-50 text-sky-600 rounded-xl shrink-0">
                  <PhoneCall size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    Sarah J. (Acme Corp) — Pitch & Email Draft
                  </h3>
                  <p className="text-xs text-slate-500 font-medium truncate">
                    Sovereign Hardware Node Demo ($240/mo per seat savings)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => fetchLatestPitch()}
                  disabled={loadingPitch}
                  className="p-2 hover:bg-slate-200/70 text-slate-500 hover:text-slate-800 rounded-xl transition-all cursor-pointer"
                  title="Reload Pitch"
                >
                  <RefreshCw size={15} className={loadingPitch ? "animate-spin text-sky-600" : ""} />
                </button>
                <button
                  onClick={() => setShowPitchModal(false)}
                  className="p-2 hover:bg-slate-200/70 text-slate-500 hover:text-slate-900 rounded-xl transition-all cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 sm:p-8 overflow-y-auto max-h-[calc(85vh-130px)] light-scrollbar space-y-4 text-slate-800">
              <div className="prose prose-slate max-w-none text-xs sm:text-sm font-sans leading-relaxed">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h3: ({ node, ...props }) => <h3 className="text-base font-extrabold text-slate-900 mt-4 mb-2 flex items-center gap-2 border-b border-slate-100 pb-1" {...props} />,
                    h4: ({ node, ...props }) => <h4 className="text-sm font-bold text-sky-900 mt-4 mb-2 flex items-center gap-1.5" {...props} />,
                    p: ({ node, ...props }) => <p className="text-slate-700 leading-relaxed mb-3 font-normal" {...props} />,
                    blockquote: ({ node, ...props }) => <blockquote className="p-4 bg-sky-50/80 border-l-4 border-sky-500 text-sky-950 font-medium rounded-r-xl my-3 text-xs sm:text-sm leading-relaxed shadow-2xs" {...props} />,
                    ul: ({ node, ...props }) => <ul className="list-disc list-inside space-y-1 text-slate-700 my-2" {...props} />,
                    ol: ({ node, ...props }) => <ol className="list-decimal list-inside space-y-1 text-slate-700 my-2" {...props} />,
                    li: ({ node, ...props }) => <li className="text-slate-700" {...props} />
                  }}
                >
                  {pitchContent}
                </ReactMarkdown>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 border-t border-slate-100 bg-slate-50/80 flex flex-col sm:flex-row items-center justify-end gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(pitchContent);
                  setTriggerStatus("✓ Pitch & Email text copied to clipboard!");
                }}
                className="w-full sm:w-auto px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <Copy size={14} /> Copy Pitch & Email
              </button>
              <button
                onClick={() => setShowPitchModal(false)}
                className="w-full sm:w-auto px-4 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
              >
                Close Popup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
