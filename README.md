# FixLoop — Multilingual, Voice-First Civic Road-Repair Network

FixLoop lets commuters and residents report road hazards in seconds using natural voice or text across **13 Indian language variants** (**English**, **Hindi**, **Hinglish**, **Tamil**, **Tanglish**, **Marathi**, **Minglish**, **Kannada**, **Kanglish**, **Telugu**, **Tenglish**, **Gujarati**, and **Gujlish**), automatically detects nearby duplicate complaints within **50 meters**, enables community upvotes and public neighbour discussions, routes tickets through a transparent municipal queue, and requires **citizen verification** before any resolved ticket can be closed.

> **Zero-Key & Evaluator-Safe:** FixLoop runs 100% locally with zero `.env` file and zero third-party API keys using a bundled offline scikit-learn NLU model (`backend/models/fixloop_nlu.joblib`) + deterministic multilingual rules + browser Web Speech API. Optional `GEMINI_API_KEY` and `SARVAM_API_KEY` hooks enforce a strict **4.0 s** timeout and fall back automatically to the built-in engine.

**Live Deployments:**
- **Frontend (Vercel):** `https://fix-loop-liart.vercel.app/`
- **Backend API (Render):** `https://fixloop-ebgo.onrender.com` (Swagger UI: `/api/docs`)

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 5, Lucide React icons, custom CSS design system (`styles.css`), `Web Speech API` (`SpeechRecognition` & `speechSynthesis`), `navigator.geolocation` |
| **Backend** | Python 3.14, FastAPI, Pydantic v2, Uvicorn, `httpx` |
| **Offline ML & NLU** | `scikit-learn` Char+Word TF-IDF + Calibrated Linear/Logistic classifier (`fixloop_nlu.joblib`, `<1 MB`, `<5 ms` CPU inference) + deterministic Indic Unicode/Romanized rule engine + `SequenceMatcher` fuzzy recovery |
| **Optional Cloud AI** | Google Gemini (`gemini-3.5-flash-lite` structured JSON NLU) & Sarvam AI (`saaras:v3` STT + `bulbul:v3` TTS) with `4.0s` strict timeout & automatic local fallback |
| **Database & Storage** | SQLite in `WAL` mode (`complaints`, `complaint_evidence`, `status_history`, `complaint_upvotes`, `complaint_comments`) + magic-byte validated local `/uploads/` photo storage |
| **Infra & Deployment** | Docker (`docker-compose.yml`), Nginx (`frontend/nginx.conf`), Vercel (`vercel.json` + `frontend/vercel.json`), Render (`render.yaml`) |
| **QA & Tooling** | `pytest`, `ruff`, Playwright + headless Chrome (`test_suite/`) |

---

## Key Features

### 1. Multilingual Voice-First Citizen Reporting
- **13 Language & Script Variants:** Supports native Indic scripts (`hi-IN`, `ta-IN`, `mr-IN`, `kn-IN`, `te-IN`, `gu-IN`), Indian English (`en-IN`), and Romanized code-switching (`hinglish`, `tanglish`, `minglish`, `kanglish`, `tenglish`, `gujlish`) with automatic language detection (`auto`).
- **2-Step Report Dialog:**
  - **Step 01 (Capture):** Interactive voice orb (`SpeechRecognition` / Sarvam STT), live transcript editor, language selector, GPS location lock or manual coordinate entry.
  - **Step 02 (Review & Submit):** Localized read-back summary with TTS playback (Sarvam Bulbul TTS with browser Web Speech fallback), confidence-gated follow-up prompts (`confidence < 0.65`), category/severity/landmark editing, **50 m Haversine duplicate detection & merge**, and optional photo evidence upload (JPEG/PNG/GIF/WebP with magic-byte MIME validation).
- **5 Hazard Categories:** `Pothole`, `Waterlogging`, `Open Manhole`, `Broken Road Edge`, `Streetlight`.

### 2. Regional Personalisation & Cultural UI
- **36 Indian Cities & Regions:** Switch your neighbourhood in the sidebar (`Chennai`, `Mumbai`, `New Delhi`, `Bengaluru`, `Hyderabad`, `Jaipur`, `Kolkata`, `Ahmedabad`, `Mysuru`, `Konark`, `Amritsar`, `Leh`, `Kavaratti`, and more) using a FixLoop-themed dropdown menu.
- **Regional Monument Watermarks & Folk Art:** Dynamic background watermarks (`RegionalBackground`, `RegionalMonumentArt`) and Warli community hero illustration (`WarliCommunityArt`) adapt per selected city/state.
- **Responsive Design:** Dedicated desktop sidebar (`246px`), collapsed tablet rail (`66px`), and mobile bottom navigation bar (`<= 560px`).

### 3. Community Voice, Upvotes & Public Discussion
- **Community Feed (`Community` tab):** Displays regional reports with live support counts and comment counts.
- **Per-Browser Upvotes:** One upvote per browser (`X-Voter-ID` header with per-request UUID fallback) via `PUT`/`DELETE /api/complaints/{id}/upvote`.
- **Ticket Drawer & Public Updates:** Slide-over detail drawer showing original voice transcript, metadata, OpenStreetMap link, evidence thumbnails, neighbour comment thread, and full audit timeline.

### 4. Municipal Operations Queue & Citizen Verification Loop
- **City Operations Workspace:** Live KPI summary cards (`Total reports`, `Needs attention`, `High priority`, `Assigned`, `In progress`, `Marked resolved`, `Citizen verified`, `Reopened`), search/status filtering, and one-click status advancement.
- **Strict State Machine:**
  `Received -> Under Review -> Assigned -> Work in Progress -> Marked Resolved`
- **Citizen-Only Closure & Reopen:** Municipal teams can only mark a ticket `Marked Resolved`. Citizens must confirm the repair (`POST /api/complaints/{id}/verify`) to close it as `Verified Resolved`, or reject it (`confirmed=false`) to reopen the ticket as `Reopened` with severity escalation and optional follow-up photo evidence.

### 5. Area Map & How It Works Guide
- **Area Map (`Area map` tab):** Regional neighbourhood street view plotting coordinates of open, in-progress, and resolved complaints alongside a regional snapshot list.
- **How It Works (`How it works` tab):** 4-step citizen guide explaining multilingual reporting, 50m deduplication, municipal routing, and citizen verification with direct action CTAs.

---

## Architecture Overview

1. **Frontend (`frontend/src/`):**
   - `App.jsx`: Single-file modular shell containing Overview, My Reports, Community, Area Map, How It Works, City Operations, `ReportDialog`, `TicketDrawer`, and themed Region/Language menus.
   - `components/regional/` & `components/hero/`: Regional monument SVGs and Warli community artwork.
   - `styles.css`: Accessible typography (`DM Sans`, `Manrope`, `Georgia`), responsive layouts, and regional theming.
2. **Backend (`backend/`):**
   - `main.py`: FastAPI app with CORS, lifespan DB initialization, `/api/*` endpoints, and `/uploads/*` static serving with path-traversal protection.
   - `nlu_parser.py` & `languages.py`: Multilingual language classifier, scored category extraction, severity cue engine, postpositional/prepositional landmark extraction, Haversine 50m deduplication, and localized TTS reply templates.
   - `ml_classifier.py` & `train_nlu_model.py`: Trains and loads `models/fixloop_nlu.joblib` (`language_cv_acc=0.9943`, `category_cv_acc=1.0`, `severity_cv_acc=0.9506`).
   - `ai_providers.py`: Optional Gemini (`gemini-3.5-flash-lite`) & Sarvam (`saaras:v3` / `bulbul:v3`) HTTP hooks with `4.0s` strict timeout.
   - `database.py`: SQLite WAL persistence, atomic `BEGIN IMMEDIATE` ticket creation/merging (`FL-YYYY-XXXX`), state transition guard, upvotes, and comments.

---

## Quickstart

### 1. Run Backend & Frontend Locally

**Backend (Port `8000`):**
```bash
cd backend
pip install -r requirements-dev.txt
python -m uvicorn main:app --reload --port 8000
```
- Swagger UI: `http://localhost:8000/api/docs`
- Health & Engine Badge: `http://localhost:8000/api/health`

**Frontend (Port `5173`):**
```bash
cd frontend
npm install
npm run dev
```

### 2. Full Stack via Docker Compose (Port `3000`)

```bash
docker compose up --build
```
Open `http://localhost:3000` (Nginx serves the React SPA and reverse-proxies `/api/*` and `/uploads/*` to `backend:8000`). No `.env` file or API keys required.

### 3. Tests, Linting & Build Verification

```bash
# Backend unit & integration tests (22 tests)
python -m pytest -v backend/tests

# Backend lint
python -m ruff check backend

# Retrain offline ML model (optional)
python backend/train_nlu_model.py

# Frontend production build
npm --prefix frontend run build
```

---

## REST API Contract

| Method | Endpoint | Summary |
| --- | --- | --- |
| `GET` | `/api/health` | Service status, active NLU engine badge (`built-in`, `gemini`, `sarvam`, `gemini+sarvam`), ML load status, and complaint count |
| `POST` | `/api/voice/parse` | Parse transcript (`auto` or any of 13 language keys), run Gemini/local NLU, evaluate confidence `< 0.65`, return extracted slots & localized TTS reply |
| `POST` | `/api/voice/status-query` | Match spoken status inquiry (ticket ID, landmark/category, or latest report) and return localized spoken status |
| `POST` | `/api/voice/transcribe` | Transcribe uploaded audio via Sarvam `saaras:v3` (when configured) or return offline fallback status |
| `POST` | `/api/voice/speak` | Synthesize speech via Sarvam `bulbul:v3` (when configured) or signal browser Web Speech fallback |
| `GET` | `/api/complaints/nearby` | Query `lat`, `lng`, `radius_m=50` for open reports sorted by Haversine distance |
| `GET` | `/api/complaints` | List all complaints with `evidence` and `status_history` (supports `status`, `category`, `language`, `search`) |
| `GET` | `/api/complaints/{id}` | Retrieve a single complaint with evidence and audit timeline |
| `POST` | `/api/complaints` | Create a new complaint (`201`) or merge duplicate evidence via `merge_into_id` (`200`); accepts JSON or `multipart/form-data` with `photo` |
| `PATCH` | `/api/complaints/{id}/status` | Advance ticket through municipal workflow (`Received -> Under Review -> Assigned -> Work in Progress -> Marked Resolved` and `Reopened -> Under Review`) |
| `POST` | `/api/complaints/{id}/verify` | Citizen verification on `Marked Resolved` (`confirmed=true` -> `Verified Resolved`; `confirmed=false` -> `Reopened` + severity escalation + evidence) |
| `GET` | `/api/community` | List complaints enriched with `upvote_count`, `has_upvoted`, and `comment_count` |
| `PUT` / `DELETE` | `/api/complaints/{id}/upvote` | Add or remove a per-browser citizen upvote (`X-Voter-ID`) |
| `GET` / `POST` | `/api/complaints/{id}/discussion` | Read or post public neighbour updates on a complaint |
| `GET` | `/uploads/{filename}` | Serve uploaded hazard evidence photos safely from `UPLOAD_DIR` |

---

## Sample Multilingual Test Utterances

| Language | Sample Utterance | Expected Extraction |
| --- | --- | --- |
| **Tanglish** | `"Inga school entrance pakkathula oru periya pothole irukku"` | `Pothole` · `High` · `School Entrance` |
| **Tamil** | `"அடையாறு பஸ் ஸ்டாப் பக்கத்தில் மனிதக் குழி மூடி திறந்திருக்கு ஆபத்து"` | `Open Manhole` · `High` · `அடையாறு பஸ் ஸ்டாப்` |
| **Hinglish** | `"Yahan school gate ke paas ek bada pothole hai"` | `Pothole` · `High` · `School Gate` |
| **Hindi** | `"यहाँ मेट्रो स्टेशन के सामने बहुत पानी भरा है"` | `Waterlogging` · `High` · `मेट्रो स्टेशन` |
| **Marathi** | `"इथे शाळेसमोर खूप मोठा खड्डा आहे"` | `Pothole` · `High` · `शाळे` |
| **Kannada / Kanglish** | `"Illi bus stop hatthira open manhole ide"` | `Open Manhole` · `High` · `Bus Stop` |
| **Telugu / Tenglish** | `"Ikkada signal daggara streetlight pani cheyatledu"` | `Streetlight` · `Medium` · `Signal` |
| **Indian English** | `"Deeply eroded road edge outside Velachery school gate"` | `Broken Road Edge` · `High` · `Velachery School Gate` |
| **Status Query** | `"Meri road complaint ka kya hua?"` | Matches latest report (`FL-2026-0410` on seed) with verification prompt |

---

## Cloud Deployment (Render Backend + Vercel Frontend)

1. **Backend on Render (`render.yaml`):**
   - Blueprint deploys `./backend/Dockerfile` on `$PORT`, sets `DB_PATH=/app/data/fixloop.db` and `UPLOAD_DIR=/app/data/uploads`, and health-checks `/api/health`.
   - *(Optional)* Set `GEMINI_API_KEY` and `SARVAM_API_KEY` in Render Environment settings for cloud NLU + Sarvam speech while keeping the repo zero-key.
2. **Frontend on Vercel (`vercel.json` / `frontend/vercel.json`):**
   - Set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com` (no trailing slash).
   - Configured with SPA rewrites, immutable `/assets/*` caching (`max-age=31536000, immutable`), and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
