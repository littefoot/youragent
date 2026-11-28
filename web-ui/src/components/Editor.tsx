import React, { useState, useEffect } from "react";
import { Folder, File, Save, RefreshCw, ChevronRight, FileCode, Eye, ExternalLink, X, Download, Layers, ArrowLeft } from "lucide-react";
import { getApiUrl } from "../App";

interface EditorProps {
  token: string;
  baseUrl: string;
}

interface FileItem {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
  is_workspace?: boolean;
  is_primary?: boolean;
  role_label?: string;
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

export const Editor: React.FC<EditorProps> = ({ token, baseUrl }) => {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [currentPath, setCurrentPath] = useState("");
  const [workspaceFolders, setWorkspaceFolders] = useState<WorkspaceFolder[]>([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState("");
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewHtmlPath, setPreviewHtmlPath] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"files" | "editor">("files");

  // Load workspace folders on mount
  useEffect(() => {
    fetchWorkspaceFolders();
  }, [baseUrl, token]);

  // Load files whenever currentPath changes
  useEffect(() => {
    fetchFiles(currentPath);
  }, [currentPath, baseUrl, token]);

  const fetchWorkspaceFolders = async () => {
    try {
      const res = await fetch(getApiUrl("/api/workspace/folders", baseUrl, token));
      if (res.ok) {
        const data = await res.json();
        setWorkspaceFolders(data.folders || []);
      }
    } catch (e) {
      console.error("Error fetching workspace folders:", e);
    }
  };

  const handleDownloadFile = (filePath: string) => {
    const downloadUrl = getApiUrl(`/api/files/download?filepath=${encodeURIComponent(filePath)}`, baseUrl, token);
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = filePath.split("/").pop() || "download";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const fetchFiles = async (path: string) => {
    setLoading(true);
    try {
      const res = await fetch(
        getApiUrl(`/api/files/list?path=${encodeURIComponent(path)}`, baseUrl, token)
      );
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files || []);
      }
    } catch (e) {
      console.error("Error fetching files", e);
    } finally {
      setLoading(false);
    }
  };

  const loadFile = async (filePath: string) => {
    if (filePath.toLowerCase().endsWith(".pdf")) {
      const rawUrl = getApiUrl(`/api/files/raw?filepath=${encodeURIComponent(filePath)}`, baseUrl, token);
      window.open(rawUrl, "_blank", "noopener,noreferrer");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        getApiUrl(`/api/files/read?filepath=${encodeURIComponent(filePath)}`, baseUrl, token)
      );
      if (res.ok) {
        const data = await res.json();
        setSelectedFile(filePath);
        setFileContent(data.content || "");
        setMobileTab("editor"); // Auto-switch to editor view on mobile!
      }
    } catch (e) {
      alert("Error loading file: " + e);
    } finally {
      setLoading(false);
    }
  };

  const saveFile = async () => {
    if (!selectedFile) return;
    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(getApiUrl("/api/files/write", baseUrl, token), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filepath: selectedFile, content: fileContent })
      });
      if (res.ok) {
        setSaveStatus("Saved!");
        setTimeout(() => setSaveStatus(null), 2500);
      } else {
        alert("Failed to save file.");
      }
    } catch (e) {
      alert("Error saving file: " + e);
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = e.currentTarget.selectionStart;
      const end = e.currentTarget.selectionEnd;
      const val = e.currentTarget.value;
      const newVal = val.substring(0, start) + "    " + val.substring(end);
      setFileContent(newVal);
      setTimeout(() => {
        e.currentTarget.selectionStart = e.currentTarget.selectionEnd = start + 4;
      }, 0);
    }
  };

  const handleWorkspaceSelect = (wfPath: string) => {
    setSelectedWorkspace(wfPath);
    setCurrentPath(wfPath);
  };

  // Find active workspace based on currentPath
  const activeWorkspace = workspaceFolders.find(
    (wf) =>
      wf.path === currentPath ||
      currentPath.startsWith(wf.path + "/") ||
      (wf.path === "." && !currentPath.startsWith("..") && currentPath !== "")
  );

  const rawUrl = previewHtmlPath
    ? `http://${baseUrl}/api/files/raw?filepath=${encodeURIComponent(previewHtmlPath)}&token=${token}`
    : "";

  return (
    <div className="flex flex-col md:flex-row h-full bg-[#111827]/80 backdrop-blur-md border border-gray-800 rounded-xl overflow-hidden shadow-2xl relative">
      {/* HTML Live Preview Pop-up Modal */}
      {previewHtmlPath && (
        <div className="absolute inset-0 bg-gray-950/90 backdrop-blur-md z-50 flex flex-col p-2 md:p-6 animate-in fade-in duration-200">
          <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden flex flex-col h-full shadow-2xl">
            {/* Modal Header */}
            <div className="px-3 py-2.5 bg-gray-950 border-b border-gray-800 flex justify-between items-center shrink-0 gap-2">
              <div className="flex items-center gap-2 font-mono text-xs text-gray-200 min-w-0 flex-1 truncate">
                <span className="p-1 bg-blue-600/20 text-blue-400 rounded shrink-0">
                  <Eye size={14} />
                </span>
                <span className="font-bold hidden sm:inline">Wireframe Preview:</span>
                <span className="text-gray-400 truncate">{previewHtmlPath}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={rawUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2 py-1 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg text-xs flex items-center gap-1 font-semibold transition-all"
                >
                  <ExternalLink size={12} /> Raw
                </a>
                <button
                  onClick={() => setPreviewHtmlPath(null)}
                  className="p-1 hover:bg-gray-800 text-gray-400 hover:text-white rounded-lg transition-all"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal iFrame Preview Body */}
            <div className="flex-1 bg-white relative">
              <iframe
                src={rawUrl}
                title="Wireframe HTML Preview"
                className="w-full h-full border-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* File Explorer Panel */}
      <div
        className={`${
          mobileTab === "files" ? "flex" : "hidden md:flex"
        } w-full md:w-72 lg:w-80 border-b md:border-b-0 md:border-r border-gray-800 flex-col bg-gray-900/60 min-h-0 flex-1 md:flex-initial`}
      >
        {/* Header & Quick Workspace Dropdown */}
        <div className="p-3 bg-gray-900/90 border-b border-gray-800 space-y-2">
          <div className="flex justify-between items-center">
            <span className="font-bold text-xs uppercase tracking-wider text-gray-300 flex items-center gap-1.5">
              <Layers size={14} className="text-cyan-400" /> Workspace Explorer
            </span>
            <div className="flex items-center gap-2">
              {selectedFile && (
                <button
                  onClick={() => setMobileTab("editor")}
                  className="md:hidden flex items-center gap-1 px-2 py-0.5 bg-blue-600/20 text-blue-400 border border-blue-500/30 rounded text-[11px] font-semibold transition-all"
                  title="View active editor"
                >
                  <FileCode size={12} /> Editor
                </button>
              )}
              <button
                onClick={() => {
                  fetchWorkspaceFolders();
                  fetchFiles(currentPath);
                }}
                className="p-1 hover:bg-gray-800 rounded text-gray-400 hover:text-gray-200 transition-all"
                title="Refresh Files"
              >
                <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>

          {/* Quick Workspace Switcher Select */}
          <select
            value={selectedWorkspace}
            onChange={(e) => handleWorkspaceSelect(e.target.value)}
            className="w-full bg-gray-950 border border-gray-700/60 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-cyan-500 transition-all cursor-pointer font-medium"
          >
            <option value="">📂 All Workspaces ({workspaceFolders.length || 13})</option>
            {workspaceFolders.map((wf) => (
              <option key={wf.path} value={wf.path}>
                {wf.is_primary ? "⚡ " : "📁 "} {wf.name} ({wf.item_count} items)
              </option>
            ))}
          </select>
        </div>

        {/* Directory Breadcrumbs */}
        <div className="px-3 py-2 bg-gray-950/90 border-b border-gray-800 flex items-center text-[11px] text-gray-400 font-medium gap-1 overflow-x-auto whitespace-nowrap">
          <button
            onClick={() => {
              setCurrentPath("");
              setSelectedWorkspace("");
            }}
            className={`hover:underline flex items-center gap-1 ${
              currentPath === "" ? "text-cyan-400 font-bold" : "text-gray-400 hover:text-gray-200"
            }`}
          >
            Workspaces ({workspaceFolders.length || 13})
          </button>

          {currentPath !== "" && (
            <>
              <ChevronRight size={10} className="text-gray-600 shrink-0" />
              {activeWorkspace ? (
                <>
                  <button
                    onClick={() => {
                      setCurrentPath(activeWorkspace.path);
                      setSelectedWorkspace(activeWorkspace.path);
                    }}
                    className={`hover:underline truncate max-w-[120px] ${
                      currentPath === activeWorkspace.path
                        ? "text-cyan-400 font-bold"
                        : "text-gray-400 hover:text-gray-200"
                    }`}
                  >
                    {activeWorkspace.name}
                  </button>
                  {currentPath !== activeWorkspace.path && (
                    <>
                      {currentPath
                        .replace(activeWorkspace.path, "")
                        .replace(/^\/+/, "")
                        .split("/")
                        .map((part, idx, arr) => (
                          <React.Fragment key={idx}>
                            <ChevronRight size={10} className="text-gray-600 shrink-0" />
                            <button
                              onClick={() => {
                                const sub = arr.slice(0, idx + 1).join("/");
                                const target =
                                  activeWorkspace.path === "."
                                    ? sub
                                    : `${activeWorkspace.path}/${sub}`;
                                setCurrentPath(target);
                              }}
                              className="hover:underline text-cyan-400 font-semibold truncate max-w-[100px]"
                            >
                              {part}
                            </button>
                          </React.Fragment>
                        ))}
                    </>
                  )}
                </>
              ) : (
                <span className="text-cyan-400 font-semibold truncate">{currentPath}</span>
              )}
            </>
          )}
        </div>

        {/* Files / Workspaces List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {/* Back to Workspaces button when deep in directory */}
          {currentPath !== "" && (
            <button
              onClick={() => {
                if (activeWorkspace && currentPath === activeWorkspace.path) {
                  setCurrentPath("");
                  setSelectedWorkspace("");
                } else if (currentPath.includes("/")) {
                  const parts = currentPath.split("/");
                  parts.pop();
                  setCurrentPath(parts.join("/"));
                } else {
                  setCurrentPath("");
                  setSelectedWorkspace("");
                }
              }}
              className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-400 hover:text-gray-200 hover:bg-gray-800/60 transition-all mb-1 border border-dashed border-gray-800"
            >
              <ArrowLeft size={12} className="text-gray-500" />
              <span>Back one level</span>
            </button>
          )}

          {files.map((file, i) => {
            const isWorkspaceItem = file.is_workspace || currentPath === "";
            return (
              <div
                key={i}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-all ${
                  selectedFile === file.path
                    ? "bg-blue-600/20 text-blue-400 border border-blue-600/30 font-semibold"
                    : isWorkspaceItem
                    ? "hover:bg-cyan-950/30 hover:border-cyan-800/40 border border-transparent text-gray-300"
                    : "hover:bg-gray-800/60 text-gray-400 hover:text-gray-200"
                }`}
              >
                <button
                  onClick={() => {
                    if (file.is_dir) {
                      if (currentPath === "") {
                        setCurrentPath(file.path);
                        setSelectedWorkspace(file.path);
                      } else {
                        setCurrentPath(currentPath ? `${currentPath}/${file.name}` : file.name);
                      }
                    } else {
                      loadFile(file.path);
                      if (file.name.endsWith(".html")) {
                        setPreviewHtmlPath(file.path);
                      }
                    }
                  }}
                  className="flex items-center gap-2 truncate flex-1 text-left min-w-0"
                >
                  {isWorkspaceItem ? (
                    <Layers
                      size={15}
                      className={file.is_primary ? "text-amber-400 shrink-0" : "text-cyan-400 shrink-0"}
                    />
                  ) : file.is_dir ? (
                    <Folder size={14} className="text-yellow-500 shrink-0" />
                  ) : (
                    <File size={14} className="text-blue-400 shrink-0" />
                  )}
                  <div className="truncate flex-1">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className={`truncate ${isWorkspaceItem ? "font-semibold text-gray-200" : ""}`}>
                        {file.name}
                      </span>
                      {file.is_primary && (
                        <span className="px-1.5 py-0.5 text-[9px] bg-amber-500/20 text-amber-300 rounded font-bold uppercase tracking-wider shrink-0">
                          Primary
                        </span>
                      )}
                    </div>
                    {file.role_label && (
                      <p className="text-[10px] text-gray-500 truncate leading-tight mt-0.5">
                        {file.role_label}
                      </p>
                    )}
                  </div>
                </button>

                {/* Right Action Icons or Item Counts */}
                <div className="flex items-center gap-1 shrink-0 ml-2">
                  {isWorkspaceItem ? (
                    <span className="text-[10px] font-mono text-gray-500 px-1.5 py-0.5 bg-gray-950 rounded border border-gray-800">
                      {file.size} items
                    </span>
                  ) : file.is_dir ? (
                    <ChevronRight size={13} className="text-gray-600" />
                  ) : (
                    <>
                      {file.name.endsWith(".html") && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewHtmlPath(file.path);
                          }}
                          title="Live Preview HTML"
                          className="p-1 hover:bg-blue-600/30 text-blue-400 rounded shrink-0 transition-all"
                        >
                          <Eye size={13} />
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadFile(file.path);
                        }}
                        title="Download File"
                        className="p-1 hover:bg-emerald-600/30 text-emerald-400 rounded shrink-0 transition-all"
                      >
                        <Download size={13} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {files.length === 0 && !loading && (
            <p className="text-center text-xs text-gray-600 py-8">No files found.</p>
          )}
        </div>
      </div>

      {/* Code Editor Panel */}
      <div
        className={`${
          mobileTab === "editor" ? "flex" : "hidden md:flex"
        } flex-1 flex-col bg-gray-950/20 min-w-0 min-h-0 h-full`}
      >
        {selectedFile ? (
          <>
            {/* Toolbar */}
            <div className="px-3 py-2.5 bg-gray-900/90 border-b border-gray-800 flex justify-between items-center gap-2 flex-wrap shrink-0">
              <div className="flex items-center gap-2 truncate min-w-0">
                {/* Mobile Back to Files Button */}
                <button
                  onClick={() => setMobileTab("files")}
                  className="md:hidden flex items-center gap-1 px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-cyan-400 font-semibold text-xs rounded-lg transition-all border border-gray-700/60 shrink-0"
                  title="Back to file list"
                >
                  <ArrowLeft size={13} />
                  <span>Files</span>
                </button>
                <span className="font-mono text-xs text-gray-300 flex items-center gap-1.5 truncate min-w-0">
                  <FileCode size={14} className="text-indigo-400 shrink-0" />
                  <span className="truncate">{selectedFile.split("/").pop()}</span>
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {saveStatus && (
                  <span className="text-xs text-emerald-400 font-semibold px-2 py-0.5 bg-emerald-950/60 border border-emerald-800/60 rounded">
                    {saveStatus}
                  </span>
                )}
                {selectedFile.endsWith(".html") && (
                  <button
                    onClick={() => setPreviewHtmlPath(selectedFile)}
                    className="bg-gray-800 hover:bg-gray-700 text-blue-400 font-semibold text-xs rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 transition-all border border-blue-500/30"
                  >
                    <Eye size={12} /> Preview
                  </button>
                )}
                <button
                  onClick={() => handleDownloadFile(selectedFile)}
                  title="Download File"
                  className="bg-gray-800 hover:bg-gray-700 text-emerald-400 font-semibold text-xs rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 transition-all border border-emerald-500/30"
                >
                  <Download size={12} />
                </button>
                <button
                  onClick={saveFile}
                  disabled={saving}
                  className="bg-blue-600 hover:bg-blue-500 disabled:bg-gray-800 text-white font-semibold text-xs rounded-lg px-3 py-1.5 flex items-center gap-1.5 transition-all shadow-md"
                >
                  {saving ? (
                    <>
                      <RefreshCw size={12} className="animate-spin" /> Saving...
                    </>
                  ) : (
                    <>
                      <Save size={12} /> Save
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Editor Area */}
            <div className="flex-1 relative flex overflow-hidden min-h-0">
              <div className="w-10 bg-gray-900/30 border-r border-gray-800/40 text-right pr-2 pl-1 py-4 font-mono text-xs text-gray-600 select-none leading-relaxed overflow-hidden shrink-0">
                {fileContent.split("\n").map((_, i) => (
                  <div key={i}>{i + 1}</div>
                ))}
              </div>
              <textarea
                value={fileContent}
                onChange={(e) => setFileContent(e.target.value)}
                onKeyDown={handleKeyDown}
                className="flex-1 p-3 bg-transparent outline-none border-none font-mono text-xs text-gray-200 resize-none leading-relaxed overflow-auto focus:ring-0"
                spellCheck="false"
              />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500 space-y-2 p-8">
            <FileCode size={36} className="text-gray-700 animate-pulse" />
            <p className="font-semibold text-gray-400">No active file selected</p>
            <p className="text-xs max-w-xs text-center text-gray-500">
              Select any workspace folder on the left or switch workspaces from the dropdown to view and edit files.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
