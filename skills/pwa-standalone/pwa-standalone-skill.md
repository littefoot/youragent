---
name: pwa-standalone
description: Complete architectural pattern and production guide for building standalone Progressive Web Applications (PWA) with zero address bar overlays, HTTPS Cloudflare Tunnels, custom web app manifests, service worker caching/proxies, and dynamic React API URL helpers.
---

# PWA Standalone & HTTPS Tunnel Architecture Skill Protocol

## Overview
This skill documents the end-to-end blueprint for converting web applications (Vite, React, HTML5) into native-feeling, standalone Progressive Web Applications (PWA) on mobile (Android Chrome, iOS Safari) and desktop, complete with custom splash tiles, zero address bar overlays, trusted HTTPS Cloudflare Tunnels, and zero mixed-content errors.

---

## 1. Web App Manifest Protocol (`public/manifest.json`)

To enable Android Chrome and iOS Safari to recognize the application as a standalone native app (generating a full-bleed dark theme shortcut tile instead of a generic circular bookmark icon):

```json
{
  "short_name": "Kairos OS",
  "name": "Kairos Agent OS Command Center",
  "icons": [
    {
      "src": "pwa-192x192.png",
      "type": "image/png",
      "sizes": "192x192",
      "purpose": "any maskable"
    },
    {
      "src": "pwa-512x512.png",
      "type": "image/png",
      "sizes": "512x512",
      "purpose": "any maskable"
    }
  ],
  "start_url": "/",
  "background_color": "#0f172a",
  "theme_color": "#0f172a",
  "display": "standalone",
  "orientation": "any"
}
```

### Key Parameters:
- **`display: "standalone"`**: Hides browser controls, tabs, and URL address bar.
- **`background_color` & `theme_color`**: Sets the OS splash screen background and status bar tint matching app UI tokens (`#0f172a`).
- **`purpose: "any maskable"`**: Allows Android OS launcher to crop full-bleed icons into adaptive squircles.

---

## 2. Service Worker & Fetch Safeguards (`public/sw.js`)

A service worker is mandatory for PWA installation criteria. However, unhandled fetches for WebSockets or POST requests will crash standalone WebViews to a black screen.

```javascript
// Kairos Agent Minimal PWA Service Worker for Native Standalone App Installation
const CACHE_NAME = 'kairos-pwa-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // CRITICAL SAFEGUARDS: Do NOT intercept non-GET requests or WebSocket streams
  if (event.request.method !== 'GET') return;
  if (event.request.url.includes('/ws/')) return;
  
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
```

---

## 3. HTML Meta Tag Requirements (`index.html`)

Register the service worker and specify mobile viewport flags:

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#0f172a">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="/manifest.json">

<script>
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('PWA SW registration skipped:', err);
      });
    });
  }
</script>
```

---

## 4. Vite Server Proxy & Host Security (`vite.config.ts`)

When routing PWA traffic through Cloudflare Tunnels or external domains, Vite v6+ blocks host headers unless explicitly permitted, and unrouted backend ports (e.g. `:8000`) cause API failures.

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true, // Prevents Cloudflare Tunnel domain header block
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true
      },
      '/ws': {
        target: 'ws://localhost:8000',
        ws: true
      }
    }
  }
})
```

---

## 5. Unified Client API Helper (`getApiUrl`)

To prevent **Mixed Content Security Violations** (fetching `http://` API endpoints from an `https://` PWA site) and hardcoded port failures:

```typescript
export const getApiUrl = (path: string, baseUrl: string, token?: string) => {
  const scheme = window.location.protocol === "https:" ? "https" : "http";
  const base = baseUrl.includes(":") ? `http://${baseUrl}` : `${scheme}://${baseUrl}`;
  const sep = path.includes("?") ? "&" : "?";
  const tokenParam = token ? `${sep}token=${token}` : "";
  return `${base}${path}${tokenParam}`;
};
```

---

## 6. Zero-Warning Trusted HTTPS Tunnel (`cloudflared`)

Chrome on Android requires valid HTTPS issued by a recognized Certificate Authority (like Let's Encrypt) to allow PWA installation without untrusted red warning icons.

### Launching Cloudflare Tunnel:
```bash
npx -y cloudflared tunnel --url http://localhost:5173
```

- Returns a public trusted SSL domain: `https://<random-name>.trycloudflare.com`
- Mobile Chrome detects official SSL -> Prompts **"Install App"** -> Generates native standalone shortcut! 🚀

---

## Checklist for New PWA Apps
1. [x] Create `manifest.json` in `public/` with `display: "standalone"`.
2. [x] Create `sw.js` in `public/` with non-GET and `/ws/` bypass safeguards.
3. [x] Add viewport and `theme-color` meta tags to `index.html`.
4. [x] Add `allowedHosts: true` and `/api` + `/ws` proxy targets to `vite.config.ts`.
5. [x] Use `getApiUrl()` helper across all React component fetch calls.
6. [x] Expose Vite via `cloudflared tunnel` for zero-warning HTTPS PWA installation.
