# ⚡ React Bundle Auditor

A SaaS-style developer tool that analyzes React project bundles and provides AI-powered optimization suggestions.

---

## Features

- **Multi-project support** – Create React App, Vite, Next.js, Custom Webpack
- **Bundle Analysis** – Total size, chunk breakdown, CSS/JS split, asset inventory
- **AI Optimization Engine** – Rule-based engine detects anti-patterns (moment.js, full lodash, icon libraries, no code splitting…)
- **Bundle Health Score** – 0–100 composite score across bundle size, tree-shaking, code splitting, and duplicates
- **Interactive Dashboard** – Treemap visualization, dependency charts, sortable dependency table
- **Downloadable Reports** – Interactive HTML report + machine-readable JSON
- **CLI Tool** – `react-bundle-audit ./my-project` with terminal output
- **Real-time Progress** – Socket.IO progress tracking during analysis
- **Sandboxed Builds** – Optional production build with memory/time limits

---

## Architecture

```
react-bundle-auditor/
├── apps/
│   ├── web-dashboard/     # React + TypeScript + Tailwind + Recharts
│   └── cli-tool/          # Commander.js CLI
├── server/
│   └── src/
│       ├── routes/        # Express API routes
│       └── services/
│           ├── analysis-engine.ts      # Orchestrator
│           ├── bundle-parser.ts        # Scan build dirs
│           ├── ai-suggestions.ts       # Rule-based AI engine
│           └── report-generator.ts     # HTML/JSON reports
└── README.md
```

---

## Setup

### Prerequisites

- Node.js 18+
- npm 9+

### Install dependencies

```bash
cd react-bundle-auditor
npm install
```

### Start development servers

```bash
# Start both server (port 4000) and web dashboard (port 5173)
npm run dev
```

Or individually:

```bash
npm run dev:server   # Express server on :4000
npm run dev:web      # Vite dashboard on :5173
```

Open http://localhost:5173

---

## CLI Usage

```bash
# Run directly (no global install needed)
cd apps/cli-tool
npm start -- ./my-react-project

# Or install globally
npm install -g react-bundle-audit

# Analyze a local project
react-bundle-audit ./my-react-app

# Include a production build for more accurate data
react-bundle-audit ./my-react-app --build

# Analyze a GitHub repo (requires server running)
react-bundle-audit --github https://github.com/user/react-project

# Save JSON report
react-bundle-audit ./my-react-app --output report.json

# Force local analysis (no server)
react-bundle-audit ./my-react-app --local

# Custom server URL
react-bundle-audit ./my-react-app --server http://my-server:4000
```

### CLI Options

| Flag | Description |
|------|-------------|
| `[path]` | Project directory (default: `.`) |
| `-b, --build` | Run `npm run build` before analysis |
| `-g, --github <url>` | Analyze a GitHub repository |
| `-s, --server <url>` | Server URL (default: `http://localhost:4000`) |
| `-o, --output <file>` | Save JSON report to file |
| `--local` | Run without server (limited features) |

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/analyze/upload` | Upload ZIP file |
| `POST` | `/api/analyze/github` | Analyze GitHub repo |
| `GET` | `/api/analyze/result/:jobId` | Get analysis result |
| `GET` | `/api/analyze/status/:jobId` | Check job status |
| `GET` | `/api/reports/:jobId/html` | Download HTML report |
| `GET` | `/api/reports/:jobId/json` | Download JSON report |

---

## Example Analysis Output (CLI)

```
⚡ React Bundle Auditor

PROJECT
  Name:     my-react-app
  Type:     VITE

BUNDLE HEALTH SCORE
  ┌ 67 / 100  Good ┐

  Breakdown:
  Bundle Size    ██████████░░░░░ 15/25
  No Duplicates  ████████████░░░ 20/25
  Tree Shaking   ████████░░░░░░░ 10/25
  Code Splitting ██████████████░ 22/25

BUNDLE STATS
  Total Size:  1.24 MB
  JavaScript:  1.09 MB
  CSS:         152.3 KB
  Chunks:      8

TOP CHUNKS
  ▶ vendor.a1b2c3.js                 512.4 KB  ████████████████████████████████
  ▶ index.d4e5f6.js                  213.1 KB  █████████████

AI SUGGESTIONS (3)
  1. [HIGH] Replace moment.js with Day.js
     moment.js is 290KB. Day.js is a 2KB drop-in replacement.
     ↓ Est. 288.0 KB savings

  2. [MEDIUM] Use lodash-es for tree-shaking
     Allows bundlers to exclude unused utility functions.
     ↓ Est. 50.0 KB savings

  3. [HIGH] Add route-based code splitting with React.lazy
     Your app appears to have no code splitting.
     ↓ Est. 200.0 KB savings
```

---

## AI Optimization Rules

The engine checks for 14 built-in optimization patterns:

| Rule | Impact | Est. Savings |
|------|--------|--------------|
| moment.js → dayjs | High | ~288 KB |
| lodash → lodash-es | Medium | ~50 KB |
| react-icons full import | High | ~150 KB |
| @mui/icons-material default import | High | ~500 KB |
| No code splitting | High | ~200 KB |
| Total bundle > 1MB | High | 30% reduction |
| jQuery in React | Medium | ~30 KB |
| Multiple date libraries | High | ~200 KB |
| antd full import | High | ~600 KB |
| crypto-js → Web Crypto | Medium | ~40 KB |
| uuid → crypto.randomUUID | Low | ~7 KB |
| No vendor chunk | Medium | cache benefit |
| Three.js not lazy | Medium | ~500 KB |
| No build artifacts | Low | info |

---

## Health Score

| Dimension | Max | Criteria |
|-----------|-----|----------|
| Bundle Size | 25 | < 250KB = 25 pts, < 500KB = 20, < 1MB = 15… |
| No Duplicates | 25 | 0 dups = 25, each duplicate reduces score |
| Tree Shaking | 25 | Penalizes known non-tree-shakeable imports |
| Code Splitting | 25 | 5+ chunks = 25, fewer chunks = lower score |

---

## Tech Stack

**Frontend**
- React 18 + TypeScript
- Vite 5
- Tailwind CSS 3
- Recharts (treemap, bar charts)
- Framer Motion (animations)
- Socket.IO client (real-time progress)

**Backend**
- Node.js + Express 4
- TypeScript + tsx
- Socket.IO (real-time updates)
- multer (file upload)
- unzipper (ZIP extraction)
- simple-git (GitHub clone)
- fs-extra

**CLI**
- commander
- chalk, ora, boxen
- Axios
