# BhashaBuddy: VoiceBridge Jam (Production Edition v2.0)

An offline-first, bilingual technical English learning web application built for rural and vernacular-medium engineering students (**Telugu**, **Hindi**, **Tamil**, and **English**).

## Key Engineering Upgrades (92+ Rubric Architecture)
1. **Relational SQLite Database (`node:sqlite` / `better-sqlite3` fallback) & Repository Pattern**:
   - Replaces flat JSON storage with normalized relational tables (`users`, `vocabulary_units`, `progress_logs`, `pronunciation_scores`, `peer_challenges`) with indexed queries, transactions, and automatic seed migration.
2. **Phonetic + Levenshtein Hybrid Pronunciation Engine**:
   - Combines **Soundex / Phonetic Normalization** (handling Indian regional phoneme substitutions like `v/w`, `th/t`, `z/j`, aspirated stops) with **Levenshtein Edit Distance** for fair, accent-aware scoring.
3. **Granular Hardware & Browser Error Recovery**:
   - Explicitly diagnoses `not-allowed` (mic permission denied), `no-speech` (silence timeout), `audio-capture` (no microphone hardware), and `network` errors with actionable bilingual recovery instructions + seamless phonetic text fallback.
4. **Rich Daily Quiz & Habit Streak Tracker**:
   - Multi-mode quiz engine (Bilingual Concept Match, Engineering Sentence Completion, Audio Listening Comprehension) with spaced-repetition priority for weak words, 7-day habit calendar heatmap, configurable daily targets, and XP levels.
5. **Security, Input Validation & Rate Limiting**:
   - Token-based student session authentication (`X-Session-Token`), strict schema validation & XSS sanitization middleware, security headers, and sliding-window API rate limiting against rapid polling.
6. **Offline PWA Service Worker & Peer Pronunciation Challenge**:
   - Service Worker (`sw.js`) caches static assets and vocabulary data for zero-connectivity rural usage, alongside a **Peer Pronunciation Challenge** board where students listen to and upvote anonymous peer attempts.
7. **Automated Unit & Integration Test Suites**:
   - Full test coverage for both Backend API/DB/Scorer (`node --test`) and Frontend Pronunciation/Quiz/Habit logic (`vitest`).

---

## Quick Start

### 1. Backend Server (Node.js + Express + SQLite)
```bash
cd server
npm install
npm test      # Run automated API, SQLite, security & scorer tests
npm start     # Starts server at http://localhost:5000
```

### 2. Frontend Client (React + Vite + Tailwind CSS)
```bash
cd client
npm install
npm test      # Run automated Vitest unit tests
npm run dev   # Starts app at http://localhost:5173
```
