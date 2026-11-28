---
name: modern-web-guidance
description: >-
  Curated expert guidance and production-ready implementation patterns for modern web platform APIs.
  Maintained by Google Chrome, Edge, and web standards teams. Covers 124+ use cases across native Popovers,
  CSS Anchor Positioning, View Transitions, WebMCP agentic UI forms and tools, container queries, on-device AI,
  and high-performance CSS. Uses on-demand zero-bloat retrieval via `npx modern-web-guidance retrieve <id>`.
---

# Modern Web Guidance Skill

## 1. Overview & Purpose
This skill equips AI agents and developers with authoritative, production-grade patterns for the modern web platform. It eliminates legacy JavaScript bloat, heavy polyfills, and out-of-date workarounds by injecting native web standards supported across modern browsers.

- **Upstream Source of Truth**: [GoogleChrome/modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance)
- **Engine Mode**: **Option A (On-Demand CLI Retrieval)** — Instant local reads via npm bundle cache (`npx -y modern-web-guidance`) with zero context bloat.
- **Future Appliance Mode**: Option B (local filesystem mirror / sovereign repository) planned for later Kairos Dev Appliance releases.

---

## 2. On-Demand Guide Retrieval Workflow

Agents MUST NOT hallucinate deprecated patterns or dump massive guides into memory. Instead, retrieve targeted guides on-demand using the local CLI tool:

### 2.1 Search Use Cases
To find relevant guides for a user requirement:
```bash
npx -y modern-web-guidance search "<search query>"
# Example:
npx -y modern-web-guidance search "animate dialog backdrop"
```

### 2.2 Retrieve Full Implementation Spec
To pull the exact, clean Markdown guide with verified code snippets and fallback rules:
```bash
npx -y modern-web-guidance retrieve <guide-id>
# Example:
npx -y modern-web-guidance retrieve agentic-forms
npx -y modern-web-guidance retrieve animate-to-from-top-layer
```

### 2.3 List All Available Guides
```bash
npx -y modern-web-guidance list
```

---

## 3. Core Guide Taxonomy (124 Production Use Cases)

### 3.1 WebMCP (Web Model Context Protocol & Agentic UI)
Expose web interfaces and browser applications directly to AI agents:
- `agentic-forms`: Transform standard HTML `<form>` elements into WebMCP agent tools via declarative attributes (`toolname`, `tooldescription`, `toolautosubmit`, `toolparamdescription`).
- `agentic-javascript-tools`: Programmatically register client-side JavaScript functions as callable tools for AI agents.
- `webmcp`: Core overview and architecture for Web Model Context Protocol in browser SPAs.

### 3.2 Forms & Validation
Eliminate heavy custom form libraries and premature error displays:
- `validate-input-after-interaction`: Show errors only after user interaction using `:user-invalid` and `:user-valid` pseudo-classes.
- `form-fields-automatically-fit-contents`: Dynamic auto-growing inputs via native `field-sizing: content`.
- `brand-consistent-forms`: Style checkboxes, radio buttons, and sliders natively with `accent-color`.
- `branded-select-styling` & `animated-select-picker`: Modern customizable `<select>` elements and smooth dropdown transitions.
- `autofill-address-form`, `autofill-payment-form`, `autofill-sign-in-form`, `autofill-sign-up-form`: Proper autocomplete tokens for 100% browser autofill accuracy.

### 3.3 Popovers, Overlays & Top-Layer UI
Never write 150 lines of React/JS z-index and click-outside math:
- `declarative-dialog-popover-control`: Toggle popovers and dialogs declaratively from HTML buttons with `popovertarget`.
- `animate-to-from-top-layer`: Smooth CSS entry/exit animations for top-layer elements using `@starting-style` and `transition-behavior: allow-discrete`.
- `light-dismiss-a-dialog`: Modal closing on backdrop click without custom JavaScript event handlers.
- `position-aware-tooltips`: Tooltip positioning and directional arrows using native CSS Anchor Positioning (`anchor-name`, `position-anchor`, `inset-area`).
- `persistent-toast-notifications`: Non-intrusive, stackable top-layer toasts.

### 3.4 Smooth Transitions & Navigation
Seamless Single-Page Application (SPA) and Multi-Page Application (MPA) motion:
- `same-document-transitions`: Morphing shared elements across DOM states with `document.startViewTransition()`.
- `cross-document-transitions`: Declarative `@view-transition { navigation: auto; }` for smooth multi-page navigation.
- `directional-navigation-transitions`: Slide animations responding to forward/backward browser history navigation.
- `animate-to-intrinsic-sizes`: Animate accordions and cards to/from `height: auto` using `interpolate-size: allow-keywords` or `calc-size()`.

### 3.5 Performance & Runtime Optimization
Improve Core Web Vitals (INP, LCP, CLS):
- `break-up-long-tasks`: Yielding control to the main thread during heavy processing using `scheduler.yield()`.
- `defer-rendering-heavy-content`: Skipping off-screen DOM rendering with `content-visibility: auto`.
- `optimize-image-priority`: Critical hero image optimization with `fetchpriority="high"`.
- `defer-work-until-scroll-ends`: Deferring DOM mutations until scroll finishes using the native `scrollend` event.
- `deprioritize-background-fetches`: Non-blocking telemetry and background data sync with `fetchLater()` or low priority fetch.

### 3.6 Built-in On-Device AI (Gemini Nano in Chrome)
Utilize local browser-native machine learning with zero cloud API keys:
- `language-model`: Run on-device natural language inference with `ai.languageModel` (Prompt API) with streaming output.
- `language-detection`: Detect user-entered text language on-device.
- `summarizer`: Native on-device text summarization.
- `translator`: Zero-cloud client-side translation between languages.

### 3.7 Visual Design & CSS Architecture
- `dark-mode`: Native theme adaptation with `color-scheme: light dark` and `light-dark(var(--light), var(--dark))`.
- `improve-text-layout-and-legibility`: Beautiful editorial typography using `text-wrap: balance` and `text-wrap: pretty`.
- `contrast-color`: Dynamic algorithmic text contrast selection with `contrast-color()`.
- `soft-edge-content-fade`: Scrollable transparency fades using CSS `mask-image: linear-gradient(...)`.

---

## 4. Golden Code Patterns (Top 3 Reference Cheatsheets)

### 4.1 Native Popover with `@starting-style` Smooth Transition
```html
<!-- Trigger Button -->
<button popovertarget="my-menu">Open Menu</button>

<!-- Native Popover Element -->
<div id="my-menu" popover>
  <p>Seamless top-layer menu with zero z-index conflicts.</p>
</div>
```
```css
[popover] {
  opacity: 0;
  transform: scale(0.95);
  transition: opacity 0.2s ease, transform 0.2s ease, display 0.2s allow-discrete, overlay 0.2s allow-discrete;
}

[popover]:popover-open {
  opacity: 1;
  transform: scale(1);
}

/* Entry animation start point */
@starting-style {
  [popover]:popover-open {
    opacity: 0;
    transform: scale(0.95);
  }
}
```

### 4.2 WebMCP Declarative Form (Agent-Exposed Action)
```html
<form toolname="filter_merchants"
      tooldescription="Filter Canadian brick-and-mortar merchants by city and processing volume"
      toolautosubmit>
  <label for="city">City</label>
  <input type="text" id="city" name="city" required toolparamdescription="e.g. Toronto, Oshawa, Markham">

  <label for="volume">Monthly Volume ($ CAD)</label>
  <input type="number" id="volume" name="volume" required toolparamdescription="e.g. 50000">

  <button type="submit">Filter Merchants</button>
</form>

<script>
document.querySelector('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  const data = await queryMerchants(formData.get('city'), formData.get('volume'));

  // If invoked by an AI agent (WebMCP), return structured JSON directly without page reload
  if (e.agentInvoked) {
    e.respondWith(Promise.resolve(JSON.stringify(data)));
  }
});
</script>
```

### 4.3 Clean Interaction-Gated Validation (`:user-invalid`)
```css
/* Never show aggressive red borders on untouched blank inputs! */
input:user-invalid {
  border-color: #ef4444;
  background-color: #fef2f2;
}

/* Accessible error text only reveals after user has interacted */
input:user-invalid + .error-msg {
  display: block;
}

.error-msg {
  display: none;
  color: #ef4444;
  font-size: 0.875rem;
}
```

---

## 5. Architectural Rules & Anti-Patterns

1. **NEVER use heavy JS for top-layer positioning**: Avoid adding popper.js or floating-ui if native CSS Anchor Positioning or popovers satisfy the requirement.
2. **NEVER show form errors on page load**: Always use `:user-invalid` rather than `:invalid` so the user is not greeted with error states before typing.
3. **NEVER block the main thread on heavy loops**: Always break long synchronous tasks with `await scheduler.yield()` or `requestIdleCallback()`.
4. **NEVER guess API syntax**: When in doubt, run `npx -y modern-web-guidance retrieve <guide-id>` to get the precise cross-browser fallback and syntax.
