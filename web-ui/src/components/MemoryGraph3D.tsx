import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  Search,
  Sparkles,
  RefreshCw,
  Compass,
  FileText,
  X,
  ExternalLink,
  Copy,
  Check
} from "lucide-react";
import { getApiUrl } from "../App";

/**
 * 3D Node interface representing a discrete memory chunk from LanceDB.
 */
export interface MemoryNodeData {
  id: string;
  file: string;
  name: string;
  type: "core" | "health" | "protoss" | "conversations" | "research";
  color: string;
  text: string;
  x: number;
  y: number;
  z: number;
  is_match?: boolean;
}

export interface MemoryEdgeData {
  source: string;
  target: string;
  type: string;
}

export interface ClusterInfo {
  id: string;
  name: string;
  color: string;
  count: number;
  centroid: [number, number, number];
}

interface MemoryGraph3DProps {
  token: string;
  baseUrl: string;
  onSelectFile?: (filePath: string) => void;
}

/**
 * High-Performance 3D Vector Space Visualizer (Light Theme Edition).
 *
 * Adheres strictly to the Kairos Light-Themed Reductionist Design Standard:
 * - Pure off-white/neutral background canvas (never dark or blue-tinted dark)
 * - Full width and height responsiveness via absolute anchoring + ResizeObserver
 * - Interactive hover tooltips displaying data point details dynamically
 * - Seamless touch/mouse orbit controls with smooth camera interpolation
 */
export const MemoryGraph3D: React.FC<MemoryGraph3DProps> = ({
  token,
  baseUrl,
  onSelectFile
}) => {
  // DOM element refs
  const containerRef = useRef<HTMLDivElement>(null);

  // Data states
  const [nodes, setNodes] = useState<MemoryNodeData[]>([]);
  const [edges, setEdges] = useState<MemoryEdgeData[]>([]);
  const [clusters, setClusters] = useState<ClusterInfo[]>([]);
  const [totalChunks, setTotalChunks] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filtering State
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeCluster, setActiveCluster] = useState<string>("all");
  const [selectedNode, setSelectedNode] = useState<MemoryNodeData | null>(null);
  const [hoveredNode, setHoveredNode] = useState<MemoryNodeData | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [copied, setCopied] = useState<boolean>(false);

  // Three.js internal references
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const pointsRef = useRef<THREE.Points | null>(null);
  const linesRef = useRef<THREE.LineSegments | null>(null);

  // Camera interpolation refs
  const isAnimatingRef = useRef<boolean>(false);
  const targetLookAt = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0));
  const targetCamPos = useRef<THREE.Vector3>(new THREE.Vector3(0, 15, 60));

  // Raycasting & mouse tracking
  const raycaster = useRef(new THREE.Raycaster());
  const mouse = useRef<THREE.Vector2>(new THREE.Vector2());
  const dragStartMouse = useRef<THREE.Vector2>(new THREE.Vector2());

  // Set raycast sensitivity threshold for points
  useEffect(() => {
    raycaster.current.params.Points = { threshold: 1.4 };
  }, []);

  /**
   * Fetch 3D memory graph dataset from the backend API.
   */
  const fetchGraphData = async (queryFilter?: string, clusterFilter?: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "3500" });
      if (queryFilter && queryFilter.trim()) {
        params.append("query", queryFilter.trim());
      }
      if (clusterFilter && clusterFilter !== "all") {
        params.append("cluster", clusterFilter);
      }

      const url = getApiUrl(`/api/memory/graph3d?${params.toString()}`, baseUrl, token);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const data = await res.json();

      setNodes(data.nodes || []);
      setEdges(data.edges || []);
      setClusters(data.clusters || []);
      setTotalChunks(data.total_chunks || 0);
    } catch (err: any) {
      console.error("Error fetching 3D memory graph:", err);
      setError(err.message || "Failed to load 3D graph data");
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    fetchGraphData();
  }, [baseUrl, token]);

  /**
   * Initialize Three.js WebGL Scene (Clean Light Theme).
   */
  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    // 1. Scene setup: Clean crisp light theme surface (never dark or blue-tinted)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfbfbfd); // Pure light off-white
    scene.fog = new THREE.FogExp2(0xfbfbfd, 0.005);
    sceneRef.current = scene;

    // 2. Camera setup with centered perspective
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 1000);
    camera.position.set(0, 15, 60);
    cameraRef.current = camera;

    // 3. WebGL Renderer with High DPI support
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 4. OrbitControls with smooth damping
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 180;
    controls.minDistance = 5;
    controlsRef.current = controls;

    // 5. Light-theme ambient lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    // Decorative celestial wireframe sphere (clean slate outline)
    const globeGeo = new THREE.SphereGeometry(42, 24, 24);
    const globeMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      wireframe: true,
      transparent: true,
      opacity: 0.1
    });
    const globeMesh = new THREE.Mesh(globeGeo, globeMat);
    scene.add(globeMesh);

    // Ground Grid to ground the 3D space
    const gridHelper = new THREE.GridHelper(140, 28, 0x94a3b8, 0xe2e8f0);
    gridHelper.position.y = -32;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.45;
    scene.add(gridHelper);

    // Soft ambient dust particles (light slate)
    const starCount = 400;
    const starGeo = new THREE.BufferGeometry();
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i += 3) {
      starPositions[i] = (Math.random() - 0.5) * 260;
      starPositions[i + 1] = (Math.random() - 0.5) * 260;
      starPositions[i + 2] = (Math.random() - 0.5) * 260;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 0.6,
      transparent: true,
      opacity: 0.25
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // 6. Mouse & Touch Interaction Listeners
    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const clientX = e.clientX - rect.left;
      const clientY = e.clientY - rect.top;

      mouse.current.x = (clientX / rect.width) * 2 - 1;
      mouse.current.y = -(clientY / rect.height) * 2 + 1;

      // Update hover tooltip position (offset slightly so cursor does not obscure text)
      setTooltipPos({ x: clientX + 16, y: clientY + 16 });

      // Raycast hover check
      if (cameraRef.current && pointsRef.current) {
        raycaster.current.setFromCamera(mouse.current, cameraRef.current);
        const intersects = raycaster.current.intersectObject(pointsRef.current);

        if (intersects.length > 0 && intersects[0].index !== undefined) {
          const idx = intersects[0].index;
          if (nodes[idx]) {
            setHoveredNode(nodes[idx]);
            container.style.cursor = "pointer";
            return;
          }
        }
      }
      setHoveredNode(null);
      container.style.cursor = "default";
    };
    container.addEventListener("pointermove", handlePointerMove);

    const handlePointerDown = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      dragStartMouse.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      dragStartMouse.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };
    container.addEventListener("pointerdown", handlePointerDown);

    const handlePointerUp = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const currentX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const currentY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      // Distinguish tap/click from drag rotation
      const dist = Math.hypot(currentX - dragStartMouse.current.x, currentY - dragStartMouse.current.y);
      if (dist < 0.02) {
        mouse.current.set(currentX, currentY);
        triggerClickSelection();
      }
    };
    container.addEventListener("pointerup", handlePointerUp);

    // 7. Full-Width & Full-Height ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0 && cameraRef.current && rendererRef.current) {
          cameraRef.current.aspect = w / h;
          cameraRef.current.updateProjectionMatrix();
          rendererRef.current.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    // 8. Render Animation Loop
    let animId: number;
    const animate = () => {
      animId = requestAnimationFrame(animate);

      // Smooth camera lerping
      if (isAnimatingRef.current && camera && controls) {
        camera.position.lerp(targetCamPos.current, 0.06);
        controls.target.lerp(targetLookAt.current, 0.06);

        if (
          camera.position.distanceTo(targetCamPos.current) < 0.2 &&
          controls.target.distanceTo(targetLookAt.current) < 0.2
        ) {
          isAnimatingRef.current = false;
        }
      }

      // Continuous gentle rotation
      globeMesh.rotation.y += 0.0004;
      stars.rotation.y += 0.0001;

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      container.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerdown", handlePointerDown);
      container.removeEventListener("pointerup", handlePointerUp);
      renderer.dispose();
    };
  }, [nodes]);

  /**
   * Raycast point selection to open inspect drawer.
   */
  const triggerClickSelection = () => {
    if (!cameraRef.current || !pointsRef.current || nodes.length === 0) return;

    raycaster.current.setFromCamera(mouse.current, cameraRef.current);
    const intersects = raycaster.current.intersectObject(pointsRef.current);

    if (intersects.length > 0 && intersects[0].index !== undefined) {
      const idx = intersects[0].index;
      const clicked = nodes[idx];
      if (clicked) {
        setSelectedNode(clicked);
        targetLookAt.current.set(clicked.x, clicked.y, clicked.z);
        targetCamPos.current.set(clicked.x + 10, clicked.y + 8, clicked.z + 18);
        isAnimatingRef.current = true;
      }
    }
  };

  /**
   * Sync node positions and colors into Three.js BufferGeometry when data updates.
   */
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || nodes.length === 0) return;

    if (pointsRef.current) scene.remove(pointsRef.current);
    if (linesRef.current) scene.remove(linesRef.current);

    const N = nodes.length;
    const positions = new Float32Array(N * 3);
    const colors = new Float32Array(N * 3);

    const queryLower = searchQuery.toLowerCase().trim();

    // High contrast light-theme color palette
    const lightThemeColors: Record<string, THREE.Color> = {
      health: new THREE.Color(0x059669), // Vivid emerald
      protoss: new THREE.Color(0x2563eb), // Vivid blue
      conversations: new THREE.Color(0x7c3aed), // Vivid violet
      core: new THREE.Color(0xd97706), // Warm amber
      research: new THREE.Color(0x0891b2) // Deep cyan
    };

    for (let i = 0; i < N; i++) {
      const n = nodes[i];
      positions[i * 3] = n.x;
      positions[i * 3 + 1] = n.y;
      positions[i * 3 + 2] = n.z;

      const baseColor = lightThemeColors[n.type] || new THREE.Color(n.color);

      let isDimmed = false;
      if (activeCluster !== "all" && n.type !== activeCluster) {
        isDimmed = true;
      }
      if (queryLower) {
        const matchesQuery =
          n.name.toLowerCase().includes(queryLower) ||
          n.file.toLowerCase().includes(queryLower) ||
          n.text.toLowerCase().includes(queryLower);
        if (!matchesQuery) isDimmed = true;
      }

      if (isDimmed) {
        // Soft light gray in light theme
        colors[i * 3] = 0.82;
        colors[i * 3 + 1] = 0.84;
        colors[i * 3 + 2] = 0.86;
      } else {
        colors[i * 3] = baseColor.r;
        colors[i * 3 + 1] = baseColor.g;
        colors[i * 3 + 2] = baseColor.b;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    // Custom circular texture
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.35, "rgba(255, 255, 255, 0.9)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);

    const pointTexture = new THREE.CanvasTexture(canvas);

    const material = new THREE.PointsMaterial({
      size: 2.0,
      vertexColors: true,
      map: pointTexture,
      transparent: true,
      alphaTest: 0.05,
      depthWrite: false
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);
    pointsRef.current = points;

    // Constellation filament lines
    if (edges.length > 0) {
      const nodeMap = new Map<string, MemoryNodeData>();
      nodes.forEach((n) => nodeMap.set(n.id, n));

      const linePositions: number[] = [];
      const lineColors: number[] = [];

      edges.forEach((edge) => {
        const src = nodeMap.get(edge.source);
        const tgt = nodeMap.get(edge.target);
        if (src && tgt) {
          linePositions.push(src.x, src.y, src.z);
          linePositions.push(tgt.x, tgt.y, tgt.z);

          const c = lightThemeColors[src.type] || new THREE.Color(src.color);
          lineColors.push(c.r, c.g, c.b);
          lineColors.push(c.r, c.g, c.b);
        }
      });

      if (linePositions.length > 0) {
        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
        lineGeo.setAttribute("color", new THREE.Float32BufferAttribute(lineColors, 3));

        const lineMat = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.22
        });

        const lines = new THREE.LineSegments(lineGeo, lineMat);
        scene.add(lines);
        linesRef.current = lines;
      }
    }
  }, [nodes, edges, searchQuery, activeCluster]);

  /**
   * Handle cluster selection button click: smoothly pan camera to centroid.
   */
  const handleClusterSelect = (clusterId: string) => {
    setActiveCluster(clusterId);
    setSelectedNode(null);

    if (clusterId === "all") {
      targetLookAt.current.set(0, 0, 0);
      targetCamPos.current.set(0, 15, 60);
      isAnimatingRef.current = true;
      return;
    }

    const c = clusters.find((item) => item.id === clusterId);
    if (c) {
      const [cx, cy, cz] = c.centroid;
      targetLookAt.current.set(cx, cy, cz);
      targetCamPos.current.set(cx + 12, cy + 10, cz + 24);
      isAnimatingRef.current = true;
    }
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    fetchGraphData(searchQuery, activeCluster);
  };

  const handleCopyText = () => {
    if (!selectedNode) return;
    navigator.clipboard.writeText(selectedNode.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#fbfbfd] text-slate-800 overflow-hidden select-none">
      {/* 3D Canvas Mount (100% Parent Fill via Absolute Inset) */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top Floating Control Bar */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-col gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Search Form */}
          <form
            onSubmit={handleSearchSubmit}
            className="pointer-events-auto flex items-center bg-white/95 backdrop-blur-md border border-slate-250 rounded-xl px-3 py-1.5 shadow-sm w-full sm:w-96 focus-within:border-slate-800 transition-all"
          >
            <Search size={15} className="text-slate-400 shrink-0 mr-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search 21,422 memories (e.g. Avicenna, cold, protoss)..."
              className="bg-transparent text-xs text-slate-800 outline-none w-full placeholder-slate-400 font-sans"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  fetchGraphData("", activeCluster);
                }}
                className="text-slate-400 hover:text-slate-700 text-xs px-1"
              >
                <X size={13} />
              </button>
            )}
            <button
              type="submit"
              className="ml-1.5 bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shrink-0 transition-all shadow-xs"
            >
              Filter
            </button>
          </form>

          {/* Quick HUD Metrics */}
          <div className="pointer-events-auto hidden md:flex items-center gap-2 bg-white/90 backdrop-blur-md border border-slate-200 rounded-xl px-3 py-1.5 text-[11px] text-slate-600 shadow-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <Sparkles size={12} className="text-amber-500" />
              <span>Lakehouse:</span>
              <strong className="text-slate-900 font-mono">{totalChunks.toLocaleString()}</strong> chunks
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Active: <strong className="text-slate-900 font-mono">{nodes.length}</strong>
            </span>
          </div>
        </div>

        {/* Cluster Filter Pills */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none">
          <button
            onClick={() => handleClusterSelect("all")}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all shrink-0 flex items-center gap-1.5 ${
              activeCluster === "all"
                ? "bg-slate-900 text-white shadow-xs font-bold"
                : "bg-white/90 text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-slate-200 shadow-xs"
            }`}
          >
            <span>All Universe</span>
            <span className="text-[10px] opacity-75 font-mono">({totalChunks.toLocaleString()})</span>
          </button>

          {clusters.map((c) => (
            <button
              key={c.id}
              onClick={() => handleClusterSelect(c.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all shrink-0 flex items-center gap-1.5 ${
                activeCluster === c.id
                  ? "bg-slate-900 text-white shadow-xs font-bold"
                  : "bg-white/90 text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-slate-200 shadow-xs"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
              <span>{c.name}</span>
              <span className="text-[10px] text-slate-500 font-mono">({c.count.toLocaleString()})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Floating Hover Tooltip (Follow Mouse) */}
      {hoveredNode && !selectedNode && (
        <div
          className="absolute z-30 pointer-events-none p-3 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 text-xs shadow-xl max-w-[280px] animate-in fade-in duration-100"
          style={{
            left: `${Math.min(tooltipPos.x, (containerRef.current?.clientWidth || 600) - 290)}px`,
            top: `${Math.min(tooltipPos.y, (containerRef.current?.clientHeight || 500) - 150)}px`
          }}
        >
          <div className="flex items-center gap-1.5 mb-1">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: hoveredNode.color }} />
            <span className="text-[9px] uppercase font-bold tracking-wider text-slate-500 font-mono">
              {hoveredNode.type}
            </span>
          </div>
          <div className="font-semibold text-slate-900 leading-tight line-clamp-2">
            {hoveredNode.name}
          </div>
          <div className="text-[10px] text-slate-400 mt-1 font-mono truncate">
            {hoveredNode.file}
          </div>
          <p className="text-[11px] text-slate-600 mt-1.5 line-clamp-2 leading-relaxed bg-slate-50 p-2 rounded-lg border border-slate-100">
            {hoveredNode.text}
          </p>
        </div>
      )}

      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center gap-3 z-30">
          <RefreshCw size={26} className="text-slate-700 animate-spin" />
          <p className="text-xs font-semibold text-slate-700 font-mono tracking-wide">
            Projecting 21,422 LanceDB Memory Coordinates...
          </p>
        </div>
      )}

      {/* Error Overlay */}
      {error && !loading && (
        <div className="absolute bottom-6 left-6 right-6 bg-red-50 border border-red-200 text-red-800 p-3 rounded-xl text-xs z-30 flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => fetchGraphData()}
            className="bg-red-800 hover:bg-red-700 text-white px-2 py-1 rounded text-[10px] font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Touch Interaction Guide Pill */}
      <div className="absolute bottom-3 left-3 z-10 pointer-events-none hidden sm:flex items-center gap-2 bg-white/85 backdrop-blur-md border border-slate-200 rounded-lg px-2.5 py-1 text-[10px] text-slate-500 shadow-xs">
        <Compass size={11} className="text-slate-700" />
        <span>Hover for preview • 1-Finger Drag to Orbit • Pinch to Zoom • Tap Node to Inspect</span>
      </div>

      {/* Selected Node Inspect Drawer / Modal */}
      {selectedNode && (
        <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[420px] bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl p-4 shadow-2xl z-20 transition-all animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5 mb-2.5">
            <div className="flex items-center gap-2 overflow-hidden">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: selectedNode.color }}
              />
              <span className="text-xs font-bold text-slate-900 truncate font-sans">
                {selectedNode.name}
              </span>
            </div>
            <button
              onClick={() => setSelectedNode(null)}
              className="text-slate-400 hover:text-slate-800 p-1 rounded-lg hover:bg-slate-100 transition-all shrink-0"
            >
              <X size={14} />
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono">
              <FileText size={12} className="shrink-0 text-slate-400" />
              <span className="truncate">{selectedNode.file}</span>
            </div>

            <p className="text-xs text-slate-700 font-mono leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200/80 max-h-40 overflow-y-auto whitespace-pre-wrap select-text">
              {selectedNode.text}
            </p>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                {selectedNode.type}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleCopyText}
                  className="flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-all"
                >
                  {copied ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>

                {onSelectFile && (
                  <button
                    onClick={() => onSelectFile(selectedNode.file)}
                    className="flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-all shadow-xs"
                  >
                    <ExternalLink size={11} />
                    <span>Open File</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
