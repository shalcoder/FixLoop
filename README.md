# FixLoop — Multilingual, Voice-First Civic Road-Repair Network

FixLoop lets commuters and residents report road hazards in seconds using natural speech across **Hindi**, **Tamil**, **Indian English**, **Hinglish**, and **Tanglish**, automatically checks for nearby duplicate complaints within **50 meters**, routes tickets through a transparent municipal queue, and requires **citizen verification** before any resolved ticket can be closed.

> **Zero-Key & Evaluator-Safe:** FixLoop runs completely locally with zero `.env` file and zero third-party API billing keys. Optional `GEMINI_API_KEY` / `SARVAM_API_KEY` hooks degrade gracefully to the built-in deterministic multilingual NLU engine.

---

## Architecture Overview

1. **Tier 1 — Unified Entry & Reverse Proxy (`frontend/nginx.conf`, Port `3000`)**:
   Nginx serves the mobile-first React SPA on `0.0.0.0:3000` and proxies `/api/*` and `/uploads/*` to `http://backend:8000` so everything runs on a single origin with zero CORS friction.
2. **Tier 2 — Client Speech & Sensor Layer (`frontend/src/*`, Co-Builder scope)**:
   Browser `SpeechRecognition` (`hi-IN`, `ta-IN`, `en-IN`), `window.speechSynthesis`, `navigator.geolocation`, Leaflet + OpenStreetMap, and HTML5 camera/photo upload.
3. **Tier 3 — FastAPI & Multilingual NLU (`backend/main.py`, `backend/nlu_parser.py`)**:
   Confidence-gated NLU (`confidence < 0.65` triggers targeted partial-repeat prompts while preserving slots), rule + fuzzy keyword extraction for `Pothole`, `Waterlogging`, `Open Manhole`, `Broken Road Edge`, and `Streetlight`, 50m Haversine deduplication, and strict ticket state machine enforcement.
4. **Tier 4 — SQLite WAL Persistence (`backend/database.py`)**:
   Stores `complaints`, `complaint_evidence`, and immutable `status_history` in SQLite (`/app/data/fixloop.db` in Docker), auto-seeding 6 realistic multilingual reports on initial startup alongside persistent `/uploads/` photo storage.

---

## Teammate Ownership & Repository Boundary

- **Vishal M (Backend, NLU Engine, DB & Docker Infra — implemented here):**
  - `backend/main.py`, `backend/database.py`, `backend/nlu_parser.py`, `backend/requirements.txt`, `backend/Dockerfile`
  - `backend/tests/test_nlu_parser.py`, `backend/tests/test_api.py`
  - `docker-compose.yml`, `.env.example`, `frontend/Dockerfile`, `frontend/nginx.conf`
  - `deploy/` (`Dockerfile.combined`, `supervisord.conf`, `nginx.combined.conf.template`, `render.yaml`) for optional Render/Railway HTTPS deployment
- **Co-Builder (Frontend UI, Speech I/O & Pitch Assets):**
  - `frontend/package.json`, `frontend/src/App.jsx`, `frontend/src/components/*`, `frontend/src/utils/speech.js`

---

## Quickstart

### 1. Full Stack via Docker Compose (once `frontend/package.json` & `frontend/src/` are present)

```bash
docker compose up --build
```

Open `http://localhost:3000` in Chrome/Edge (Swagger API docs available at `http://localhost:3000/api/docs`). No `.env` file or API keys needed.

### 2. Run Backend Locally (Standalone Verification)

```bash
cd backend
pip install -r requirements-dev.txt
uvicorn main:app --reload --port 8000
```

- Swagger UI: `http://localhost:8000/api/docs`
- Health & Engine Badge: `http://localhost:8000/api/health`

### 3. Run Automated Tests

```bash
cd backend
pytest -v
```

---

## REST API Contract

| Method | Endpoint | Summary |
| --- | --- | --- |
| `GET` | `/api/health` | Service status, active NLU engine badge, and complaint count |
| `POST` | `/api/voice/parse` | Parse transcript (`hi-IN`/`ta-IN`/`en-IN`/`hinglish`/`tanglish`/`auto`), evaluate confidence `< 0.65`, return extracted slots & localized TTS reply |
| `POST` | `/api/voice/status-query` | Match spoken status inquiry (ID, landmark/category, or latest report) and return localized spoken status |
| `GET` | `/api/complaints/nearby` | Query `lat`, `lng`, `radius_m=50` for open reports sorted by Haversine distance |
| `GET` | `/api/complaints` | List all complaints with `evidence` and `status_history` (supports `status`, `category`, `language`, `search` filters) |
| `GET` | `/api/complaints/{id}` | Retrieve a single complaint with evidence and audit timeline |
| `POST` | `/api/complaints` | Create a new complaint (`201`) or merge evidence via `merge_into_id` (`200`); accepts JSON or `multipart/form-data` with `photo` |
| `PATCH` | `/api/complaints/{id}/status` | Advance ticket through `Received -> Under Review -> Assigned -> Work in Progress -> Marked Resolved` (and `Reopened -> Under Review`) |
| `POST` | `/api/complaints/{id}/verify` | Citizen verification on `Marked Resolved` (`confirmed=true` -> `Verified Resolved`; `confirmed=false` -> `Reopened` + severity escalation + evidence) |
| `GET` | `/uploads/{filename}` | Serve uploaded hazard evidence photos |

---

## Sample Multilingual Test Utterances

| Language | Sample Utterance | Expected Extraction |
| --- | --- | --- |
| **Tanglish** | `"Inga school entrance pakkathula oru periya pothole irukku"` | `Pothole` · `High` · `School Entrance` |
| **Tamil** | `"அடையாறு பஸ் ஸ்டாப் பக்கத்தில் மனிதக் குழி மூடி திறந்திருக்கு ஆபத்து"` | `Open Manhole` · `High` · `அடையாறு பஸ் ஸ்டாப்` |
| **Hinglish** | `"Yahan school gate ke paas ek bada pothole hai"` | `Pothole` · `High` · `School Gate` |
| **Hindi** | `"यहाँ मेट्रो स्टेशन के सामने बहुत पानी भरा है"` | `Waterlogging` · `High` · `मेट्रो स्टेशन` |
| **Indian English** | `"Deeply eroded road edge outside Velachery school gate"` | `Broken Road Edge` · `High` · `Velachery School Gate` |
| **Status (Hinglish)** | `"Meri road complaint ka kya hua?"` | Matches latest report (`FL-2026-0410` on seed) with verification prompt |
| **Status (Tanglish)** | `"Ennoda complaint status enna?"` | Returns localized spoken status summary |
