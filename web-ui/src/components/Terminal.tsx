import React, { useState, useEffect, useRef } from "react";
import { Terminal as TermIcon, ShieldAlert } from "lucide-react";

interface TerminalProps {
  token: string;
  baseUrl: string;
}

export const Terminal: React.FC<TerminalProps> = ({ token, baseUrl }) => {
  const [history, setHistory] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    connect();
    return () => {
      wsRef.current?.close();
    };
  }, [baseUrl, token]);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]);

  const connect = () => {
    const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${wsProto}//${baseUrl}/ws/terminal?token=${token}`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setHistory((prev) => [...prev, "--- Connected to Kairos Remote Shell ---"]);
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "output") {
        // Output can have multiple lines, split them
        const lines = data.data.split("\n");
        setHistory((prev) => {
          // If the last line is empty and the new line starts with text, merge them or append
          const updated = [...prev];
          lines.forEach((line: string) => {
            if (line.trim() || line === "") {
              updated.push(line);
            }
          });
          // Limit terminal buffer size to 500 lines
          if (updated.length > 500) {
            return updated.slice(updated.length - 500);
          }
          return updated;
        });
      }
    };

    ws.onclose = () => {
      setConnected(false);
      setHistory((prev) => [...prev, "--- Connection lost. Reconnecting... ---"]);
      setTimeout(connect, 3000);
    };
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !connected) return;

    wsRef.current?.send(
      JSON.stringify({
        command: input
      })
    );
    setInput("");
  };

  return (
    <div className="flex flex-col h-full bg-black/90 border border-gray-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="px-4 py-2.5 bg-gray-900 border-b border-gray-800 flex justify-between items-center select-none">
        <span className="text-xs font-mono text-gray-400 flex items-center gap-1.5">
          <TermIcon size={14} className={connected ? "text-green-400" : "text-red-400"} />
          Interactive Terminal Shell
        </span>
        <span className="flex items-center text-[10px] text-gray-500 font-mono gap-1">
          {!connected && (
            <>
              <ShieldAlert size={10} className="text-yellow-500" /> Connecting
            </>
          )}
          {connected && "Connected"}
        </span>
      </div>

      {/* Terminal History */}
      <div className="flex-1 overflow-y-auto p-4 font-mono text-xs text-green-400 space-y-1 select-text selection:bg-green-800 selection:text-white leading-relaxed">
        {history.map((line, i) => (
          <div key={i} className="whitespace-pre-wrap">{line}</div>
        ))}
        <div ref={terminalEndRef} />
      </div>

      {/* Terminal Input */}
      <form onSubmit={handleSend} className="px-4 py-2.5 bg-gray-950 border-t border-gray-800/80 flex items-center gap-2">
        <span className="text-green-500 text-xs font-mono select-none">$</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!connected}
          placeholder={connected ? "type shell command here..." : "connecting to terminal shell..."}
          className="flex-1 bg-transparent text-xs text-white outline-none border-none font-mono placeholder-gray-600 disabled:opacity-50"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck="false"
        />
      </form>
    </div>
  );
};
