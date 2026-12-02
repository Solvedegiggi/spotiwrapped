# SpotiWrapped 🎵

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-1DB954?logo=github&logoColor=white)](https://solvedegiggi.github.io/spotiwrapped/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20Client--Side-1DB954)](#-privacy--security)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> 🌐 **Try it Live Online:** [https://solvedegiggi.github.io/spotiwrapped/](https://solvedegiggi.github.io/spotiwrapped/)

An interactive, 100% client-side web application to explore, analyze, and visualize your lifetime Spotify streaming history — now powered by **React 19, TypeScript, Vite, Tailwind CSS v4, Web Workers, IndexedDB**, and a built-in **Wrapped Photo Studio** to export HD Story & Post cards.

---

## ✨ Key Features

- **🔒 100% Client-Side & Private**: All ZIP decompression, JSON parsing, data aggregation, and HD image generation happen exclusively in your browser. Nothing is ever sent to any server.
- **⚡ Background Web Worker Parsing**: Drop a full Spotify `.zip` archive, a single `.json`, multiple `.json` files, or an entire extracted folder — parsed off the main thread with real-time progress.
- **💾 Local Browser Resume (IndexedDB)**: Optionally remember your processed history locally so you can reopen your dashboard instantly without re-uploading every visit.
- **📸 Wrapped Photo Studio (Canvas 2D HD)**:
  - **5 Templates**: *Top 5 Recap*, *#1 Spotlight (Track / Artist)*, *Peak Records*, *Single Song Card (with timeline sparkline)*, and *Listening Rhythm (Persona + 24h & 12m charts)*.
  - **3 Formats**: *Story 9:16* (`1080×1920`), *Post 4:5* (`1080×1350`), and *Square 1:1* (`1080×1080`).
  - **4 Themes**: *Classic Site*, *Emerald Aura*, *Cover Tint* (dynamically sampled from your #1 album cover), and *Obsidian Minimal*.
  - **Export Options**: Lossless PNG download, Clipboard copy, native Web Share, and 1-click **Story Pack ZIP** download.
- **🏆 All-Time & Annual Leaderboards**: Sortable Top Tracks (`Total` & `By Year`) with quick per-year Story export.
- **📈 Records & Interactive Timeline**: 24h/7d/30d/365d peaks, consecutive play streaks, multi-scale zoom (`1 Day` to `All Time`), hourly & monthly breakdowns, plus deep-dive stats for every single song.
- **🔍 Deep Search & Bilingual UI**: Instant search across songs & artists with expandable yearly breakdowns, and instant switching between **English** and **Italian**.

---

## 🛠️ Tech Stack

- **UI & State**: React 19 + TypeScript (`strict`) + Tailwind CSS v4
- **Build Tool**: Vite 8 + `@fontsource-variable/inter` (self-hosted Inter font, zero CDN tracking)
- **Background Processing**: Native ES Module Web Worker + `jszip`
- **Local Storage**: Native IndexedDB wrapper (`spotiwrapped-db`)
- **Artwork & Export**: Spotify oEmbed (64px thumbs + 640px HD CORS-enabled covers) + Canvas 2D HD rendering engine
- **Deployment**: GitHub Actions → GitHub Pages

---

## 🚀 Getting Started

### Prerequisites
- Node.js 20+ (tested on Node 22 / 26)

### Local Development

```bash
git clone https://github.com/Solvedegiggi/spotiwrapped.git
cd spotiwrapped
npm install
npm run dev
```

### Type-Check & Production Build

```bash
npm run typecheck
npm run build
npm run preview
```

### GitHub Pages Deployment
This repository includes `.github/workflows/deploy.yml`, which automatically builds `dist/` and deploys to GitHub Pages on pushes to `main`. Ensure **Settings → Pages → Build and deployment → Source** is set to **GitHub Actions**.

---

## ⚖️ Disclaimer

SpotiWrapped is an independent, open-source project and is not affiliated with, maintained, authorized, sponsored, or endorsed by Spotify AB. Spotify is a registered trademark of Spotify AB.

## 📄 License

This project is licensed under the [MIT License](LICENSE).
