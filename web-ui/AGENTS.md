# Kairos Agent Web UI — Agent Context & Design System Rules

## 1. Overview & Purpose
This directory (`c:\Projects\Kairos Agent\web-ui`) is the dedicated React 18 + TypeScript + Vite frontend client for **Kairos Agent**. It serves as the primary mobile-first interface accessed via phone, tablet, and desktop (typically streamed over the Tailscale mesh on `<YOUR_TAILSCALE_IP>:5173` or local port `:5173`).

---

## 2. 🎨 Kairos Web UI Brand Contract (STRICT & MANDATORY)

Future agents modifying `web-ui` MUST strictly adhere to the following design system tokens:

### A. Theme & Canvas (Clean Light Mode by Default)
- **Primary Canvas**: Pure white (`bg-white`) and soft neutral slate (`bg-slate-50`).
- **Cards & Surfaces**: Clean white cards (`bg-white`) with subtle borders (`border-slate-200` or `border-slate-200/80`) and soft shadows (`shadow-xs` or `shadow-2xs`).
- **NO PITCH-BLACK / DARK NAVY CONTAINERS**: Do not introduce pitch-black, dark navy, or arbitrary dark-mode containers or modals to `web-ui`. Modals and drawers must be light-themed.

### B. Typography & Text Colors
- **Headings (h1, h2, h3)**: High-contrast deep slate (`text-slate-900` or `text-slate-800`).
- **Body Prose**: Neutral charcoal (`text-slate-700` or `text-slate-800`).
- **Muted / Metadata**: Subtle slate (`text-slate-500` or `text-slate-400`).
- **Inline Code**: Clean neutral badges (`bg-slate-100 text-slate-800 border border-slate-200/80 px-1.5 py-0.5 rounded text-xs sm:text-sm font-mono`).
- **Code Blocks**: Light slate container (`bg-slate-50 text-slate-800 p-3.5 rounded-xl border border-slate-200 shadow-2xs font-mono`).

### C. Zero Blue Saturation Rule
- **NEVER use electric sky-blue or neon saturation** (e.g. `text-sky-300`, `bg-sky-500/10`, `border-sky-500/40`, `bg-sky-950`).
- Brand accents and badges must remain clean, professional, and neutral (`bg-slate-100 text-slate-700 border-slate-200`, with subtle indigo `text-indigo-600` only for active toggle accents).

### D. Chat Bubbles
- **User Messages**: Sleek dark slate pill (`bg-slate-800 text-white rounded-2xl rounded-tr-none px-4 py-3 shadow-xs`).
- **Agent Responses**: Crisp white card (`bg-white text-slate-800 border border-slate-200/80 rounded-2xl rounded-tl-none px-4 py-3 shadow-xs`).

---

## 3. 📱 Mobile First & Modal Architecture

1. **Popup Modals & Drawers**:
   - Backdrop overlay: `bg-slate-900/40 backdrop-blur-xs`.
   - Card container: `bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden text-slate-800`.
   - Header bar: `bg-slate-50/90 border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between`.
   - Footer bar: `bg-slate-50/90 border-t border-slate-200 px-4 sm:px-6 py-2.5 flex items-center justify-between text-xs text-slate-500`.
   - Height bounds: `max-h-[92vh] overflow-y-auto` to accommodate mobile software keyboards smoothly.
2. **Interactive File Mentions & Links**:
   - Render as tactile pill badges: `inline-flex items-center gap-1.5 font-medium px-2 py-0.5 rounded-lg border text-sm active:scale-95`.
   - Badge colors: `bg-slate-100 hover:bg-slate-200/90 text-slate-800 border-slate-300/80 shadow-2xs`.
   - Document icon: Neutral `📄` or Lucide `FileText`.
3. **Touch Targets**: Minimum 44px touch target height for buttons and interactive controls.
4. **Zero Overflow**: All text containers must enforce `break-words [word-break:break-word] overflow-hidden` to prevent horizontal blowout on phones.

---

## 4. ⚠️ Cross-Project Disambiguation Rule (CRITICAL)

When the user discusses or requests features for other client projects (e.g. `protoss-web` obsidian dark mode `#0c0a09`, `boost-consulting` dark royal navy `#0c1033` and gold, `accs-hub` emerald/teal, or `wpc`):
- **DO NOT** apply client brand colors, palettes, or dark themes to the **Kairos Web UI itself**.
- The Kairos Web UI interface branding is strictly governed by Section 2 of this file.

---

## 5. Build & Validation Protocol
- After modifying components in `web-ui/src/`:
  1. Check TypeScript types: `npx tsc -b`.
  2. Verify production build: `npm run build` from `c:\Projects\Kairos Agent\web-ui` to keep `dist/` synced for FastAPI.
  3. Ensure Vite Dev server on `:5173` hot-reloads cleanly.
