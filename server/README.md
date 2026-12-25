# CCET Portal Help Assistant — Deployment & Auto-Sync Guide

The Help Assistant is designed to align directly with CCET's existing stack:
**React 19 + Vite 6 + GitHub Pages (`gh-pages`) + Apache/PHP (`https://ccet.ac.in/api/*.php`)**.

## How It Works Out of the Box (No Backend Changes Needed)

1. **Instant & Lightweight:** Only the compact launcher button loads with the main website. The search engine, sync client, and knowledge snapshot load lazily when a user opens the assistant.
2. **Always Up to Date on `ccet.ac.in` & `localhost:5173`:**
   - When opened, the assistant loads `public/knowledge/ccet-snapshot.json` immediately and then runs a background stale-while-revalidate sync against **all 60+ live `https://ccet.ac.in/api/*.php` endpoints** (notices, marquee, news, tenders, events, faculty, HODs, labs, syllabus, timetables, hostels, canteen, anti-ragging, scholarships, RTI, NIRF, header navigation tabs & PDFs, student council dynamic years, FAQs, etc.).
   - Notice/fee/exam/tender queries also call `https://ccet.ac.in/api/notices.php?keyword=...` **in real time**, so newly published notices appear immediately.
   - Any new tab or PDF added to the database via `header.php?endpoint=full-navigation` is auto-discovered without code edits.
3. **Graceful GitHub Pages Preview Fallback:**
   - Currently `ccet.ac.in/api/*.php` whitelists `https://ccet.ac.in`, `https://www.ccet.ac.in`, and `http://localhost:5173`.
   - On non-whitelisted preview origins (e.g., `ccet-college-website.github.io`), the assistant seamlessly falls back to the bundled `public/knowledge/ccet-snapshot.json`.

## Refreshing the Static Snapshot (Manual or Automated)

Run locally whenever you want to refresh the bundled snapshot (zero extra npm packages needed):

```bash
node scripts/build-knowledge.mjs
```

### Optional GitHub Actions Step (for automatic snapshot updates on every deploy)
Inside `.github/workflows/deploy.yml`, right before `npm run build`:

```yaml
- name: Refresh CCET assistant knowledge snapshot
  run: node scripts/build-knowledge.mjs || true
```

## Optional Drop-In PHP Backend (`server/chat-api.php`)

For **server-side PDF text extraction** (auto-indexing newly uploaded PDFs in `ccet.ac.in/pdf/` by file mtime via `pdftotext`) and **optional server-side LLM RAG synthesis** (keeping API keys strictly off the frontend):

1. Upload `server/chat-api.php` to `https://ccet.ac.in/api/chat-api.php`.
2. Ensure `https://ccet.ac.in/api/chat_cache/` is writable by the Apache/PHP user (`0750`).
3. Verify health: `GET https://ccet.ac.in/api/chat-api.php?action=health`.
4. Set `backendEndpoint: 'https://ccet.ac.in/api/chat-api.php'` in `src/components/ChatAssistant/chatConfig.js`.
5. *(Optional)* Configure server environment variables for Gemini RAG synthesis:
   - `CHATBOT_LLM_PROVIDER=gemini`
   - `CHATBOT_LLM_API_KEY=<your-server-side-key>`
   - `CHATBOT_LLM_MODEL=gemini-2.0-flash`
   When unset, `chat-api.php` uses pure grounded PHP retrieval with zero external calls.
