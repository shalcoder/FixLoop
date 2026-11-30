"""FastAPI application entry point for FixLoop civic road-repair network."""

from __future__ import annotations

import os
import sys
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Any
from uuid import uuid4

from fastapi import FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from pydantic import BaseModel, Field, ValidationError

from ai_providers import sarvam_synthesize_speech, sarvam_transcribe_audio
from database import (
    VALID_CATEGORIES,
    VALID_LANGUAGES,
    VALID_SEVERITIES,
    VALID_STATUSES,
    DomainError,
    add_complaint_comment,
    create_or_merge_complaint,
    get_complaint,
    get_complaint_discussion,
    get_upload_dir,
    init_db,
    list_community_complaints,
    list_complaints,
    set_complaint_upvote,
    transition_complaint_status,
    verify_complaint,
)
from languages import LANGUAGE_TO_BASE
from nlu_parser import (
    detect_language,
    find_nearby_complaints,
    format_nearby_prompt,
    get_engine_status,
    normalize_language_hint,
    parse_status_query,
    parse_voice_report,
)

ALLOWED_IMAGE_EXTENSIONS: frozenset[str] = frozenset(
    {".jpg", ".jpeg", ".png", ".webp", ".gif"}
)
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


class VoiceParseRequest(BaseModel):
    """Request payload for multilingual voice transcript parsing."""

    transcript: str = Field(..., min_length=1, max_length=2000)
    language: str = Field(default="auto")
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    current_slots: dict[str, Any] = Field(default_factory=dict)


class StatusQueryRequest(BaseModel):
    """Request payload for spoken complaint status lookup."""

    transcript: str = Field(..., min_length=1, max_length=1000)
    language: str = Field(default="auto")
    complaint_id: str | None = Field(default=None)


class SpeakRequest(BaseModel):
    """Request payload for optional Sarvam Bulbul TTS audio synthesis."""

    text: str = Field(..., min_length=1, max_length=500)
    language: str = Field(default="en-IN")


class ComplaintCreateJson(BaseModel):
    """JSON schema for creating or merging a road-damage complaint."""

    raw_transcript: str = Field(..., min_length=1, max_length=2000)
    language: str = Field(default="auto")
    category: str | None = Field(default=None)
    severity: str = Field(default="Medium")
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)
    landmark: str | None = Field(default=None, max_length=300)
    merge_into_id: str | None = Field(default=None)


class StatusUpdateRequest(BaseModel):
    """Request payload for Municipal Demo ticket status transitions."""

    new_status: str
    actor: str = Field(default="Municipal Officer", min_length=1, max_length=120)
    assigned_department: str | None = Field(default=None, max_length=120)
    assigned_team: str | None = Field(default=None, max_length=120)
    progress_note: str | None = Field(default=None, max_length=600)


class RoleLoginRequest(BaseModel):
    """Demo role login payload for Citizen vs Municipal Officer separation."""

    role: str = Field(..., pattern="^(citizen|officer)$")
    passcode: str | None = Field(default=None, max_length=64)


class VerifyComplaintJson(BaseModel):
    """JSON schema for citizen verification or reopening of a Marked Resolved ticket."""

    confirmed: bool
    reopen_note: str | None = Field(default=None, max_length=1000)


class DiscussionCommentCreate(BaseModel):
    """JSON schema for posting a public neighbourhood discussion comment."""

    message: str = Field(..., min_length=1, max_length=500)
    author: str = Field(default="Neighbour", min_length=1, max_length=60)


def _load_local_env() -> None:
    """Load root .env into os.environ for local uvicorn runs without overriding real env vars."""
    if "pytest" in sys.modules or os.getenv("PYTEST_CURRENT_TEST"):
        return
    env_file = Path(__file__).resolve().parent.parent / ".env"
    if not env_file.is_file():
        return
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and value:
            os.environ.setdefault(key, value)


_load_local_env()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema and pre-seed 6 multilingual reports on startup."""
    init_db(seed=True)
    yield


app = FastAPI(
    title="FixLoop Civic Road-Repair API",
    version="1.0.0",
    description=(
        "Multilingual, voice-first civic road-repair backend supporting Hindi, Tamil, Marathi, "
        "Kannada, Telugu, Gujarati, Indian English, and code-switched variants with 50m "
        "Haversine deduplication and mandatory citizen verification."
    ),
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(DomainError)
async def domain_error_handler(_request: Request, exc: DomainError) -> JSONResponse:
    """Translate domain validation and state-machine errors into structured JSON responses."""
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


async def _save_upload_file(upload: UploadFile | None) -> str | None:
    """Validate and persist an optional uploaded hazard photo to UPLOAD_DIR."""
    if upload is None or not upload.filename:
        return None

    suffix = Path(upload.filename).suffix.lower()
    if suffix not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=(
                f"Unsupported image format '{suffix}'. "
                f"Allowed formats: {sorted(ALLOWED_IMAGE_EXTENSIONS)}"
            ),
        )

    content = await upload.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Uploaded image exceeds the 10 MB size limit.",
        )
    # Magic-byte MIME sniffing — reject files that lie about their extension
    _MAGIC: tuple[tuple[bytes, str], ...] = (
        (b"\xff\xd8\xff", ".jpg"),
        (b"\x89PNG\r\n", ".png"),
        (b"GIF87a", ".gif"),
        (b"GIF89a", ".gif"),
    )
    detected_ext: str | None = None
    for magic, ext in _MAGIC:
        if content[: len(magic)] == magic:
            detected_ext = ext
            break
    if detected_ext is None and content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        # WebP: "RIFF????WEBP" — verify bytes 8-12 so RIFF WAV is not accepted as WebP
        detected_ext = ".webp"
    if detected_ext is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"File content is not a recognized image format for extension '{suffix}'.",
        )
    if detected_ext != suffix and not (
        detected_ext == ".jpg" and suffix in {".jpg", ".jpeg"}
    ):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=(
                f"File content does not match extension '{suffix}'. "
                f"Detected format: '{detected_ext}'."
            ),
        )

    filename = f"{uuid4().hex}{suffix}"
    target_path = get_upload_dir() / filename
    target_path.write_bytes(content)
    return f"/uploads/{filename}"


def _parse_bool(value: Any, field_name: str) -> bool:
    """Parse strict boolean values from JSON booleans or multipart form strings."""
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in {"true", "1", "yes", "on"}:
            return True
        if normalized in {"false", "0", "no", "off"}:
            return False
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail=f"Field '{field_name}' must be a boolean (true/false).",
    )


def _parse_float(value: Any, field_name: str, low: float, high: float) -> float:
    """Parse and range-check geographic coordinates from JSON or form payloads."""
    try:
        parsed = float(value)
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Field '{field_name}' must be a valid number.",
        ) from exc
    if not (low <= parsed <= high):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Field '{field_name}' must be between {low} and {high}.",
        )
    return parsed


def _validate_model(model_cls: type[BaseModel], payload: Any) -> Any:
    """Validate arbitrary JSON dict against a Pydantic model, returning HTTP 422 on error."""
    try:
        return model_cls.model_validate(payload)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=exc.errors(),
        ) from exc


async def _read_json_object(request: Request) -> dict[str, Any]:
    """Parse request body as a JSON object, raising 400/422 on malformed payloads."""
    try:
        body = await request.json()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Request body must be valid JSON or multipart/form-data.",
        ) from exc
    if not isinstance(body, dict):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="JSON payload must be an object.",
        )
    return body


async def _extract_optional_photo(form: Any) -> str | None:
    """Extract and persist an optional 'photo' field from multipart form data."""
    upload = form.get("photo")
    if upload is not None and hasattr(upload, "read") and hasattr(upload, "filename"):
        return await _save_upload_file(upload)
    return None


def _canonicalize_complaint_fields(
    *,
    raw_transcript: str,
    language: str,
    category: str | None,
    severity: str,
    landmark: str | None,
    is_merge: bool = False,
) -> tuple[str, str, str, str, str]:
    """Validate and normalize core complaint fields."""
    transcript_clean = raw_transcript.strip()
    if not transcript_clean:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Field 'raw_transcript' cannot be empty.",
        )

    norm_hint = normalize_language_hint(language)
    if norm_hint == "auto":
        resolved_lang = detect_language(transcript_clean, "auto")
    elif norm_hint in VALID_LANGUAGES:
        resolved_lang = norm_hint
    else:
        resolved_lang = detect_language(transcript_clean, language)

    if is_merge:
        return (
            transcript_clean,
            resolved_lang,
            category or "Pothole",
            severity or "Medium",
            (landmark or "").strip(),
        )

    if not landmark or not landmark.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Field 'landmark' is required and cannot be empty.",
        )

    if not category or not category.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Field 'category' is required. Allowed: {list(VALID_CATEGORIES)}.",
        )

    category_map = {item.lower(): item for item in VALID_CATEGORIES}
    resolved_category = category_map.get(category.strip().lower())
    if not resolved_category:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Invalid category '{category}'. Allowed: {list(VALID_CATEGORIES)}.",
        )

    severity_map = {item.lower(): item for item in VALID_SEVERITIES}
    resolved_severity = severity_map.get(severity.strip().lower())
    if not resolved_severity:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Invalid severity '{severity}'. Allowed: {list(VALID_SEVERITIES)}.",
        )

    return transcript_clean, resolved_lang, resolved_category, resolved_severity, landmark.strip()


@app.get("/", include_in_schema=False)
async def root_redirect() -> RedirectResponse:
    """Redirect direct backend root visits to Swagger UI."""
    return RedirectResponse(url="/api/docs")


@app.get("/docs", include_in_schema=False)
async def docs_redirect() -> RedirectResponse:
    """Redirect /docs to /api/docs so both local and Nginx paths resolve cleanly."""
    return RedirectResponse(url="/api/docs")


@app.get("/api/health", tags=["System"])
async def health_check() -> dict[str, Any]:
    """Return service health, AI key fallback badge, and seeded complaint count."""
    engine_status = get_engine_status()
    complaints = list_complaints()
    return {
        "status": "ok",
        "service": "fixloop-backend",
        "mode": "simulated_municipal_demo",
        "complaints_count": len(complaints),
        "supported_languages": list(VALID_LANGUAGES),
        **engine_status,
    }


OFFICER_PASSCODE = os.getenv("FIXLOOP_OFFICER_PASSCODE", "fixloop-ops")
OFFICER_TOKEN = os.getenv("FIXLOOP_OFFICER_TOKEN", "officer-fixloop-token")


def _require_officer(request: Request) -> None:
    """Enforce backend role separation on municipal officer workflow actions."""
    role = (request.headers.get("x-fixloop-role") or "").strip().lower()
    token = (request.headers.get("x-officer-token") or "").strip()
    if role != "officer" or token != OFFICER_TOKEN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Municipal officer authorization required to update workflow status.",
        )


@app.post("/api/auth/login", tags=["System"])
async def auth_login_endpoint(payload: RoleLoginRequest) -> dict[str, Any]:
    """Authenticate as a Citizen or Municipal Officer for workflow role separation."""
    if payload.role == "officer":
        if (payload.passcode or "").strip() != OFFICER_PASSCODE:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid officer passcode. Please try again.",
            )
        return {
            "role": "officer",
            "label": "Municipal Officer · Ward Operations",
            "token": OFFICER_TOKEN,
        }
    return {
        "role": "citizen",
        "label": "Neighbourhood resident",
        "token": "citizen-demo",
    }


@app.get("/api/auth/session", tags=["System"])
async def auth_session_endpoint(request: Request) -> dict[str, Any]:
    """Inspect current caller role based on request headers."""
    role = (request.headers.get("x-fixloop-role") or "citizen").strip().lower()
    token = (request.headers.get("x-officer-token") or "").strip()
    if role == "officer" and token == OFFICER_TOKEN:
        return {"role": "officer", "authenticated": True, "label": "Municipal Officer · Ward Operations"}
    return {"role": "citizen", "authenticated": True, "label": "Neighbourhood resident"}


@app.post("/api/voice/parse", tags=["Voice & NLU"])
async def parse_voice_endpoint(payload: VoiceParseRequest) -> dict[str, Any]:
    """Parse a multilingual speech transcript into hazard slots and localized TTS guidance."""
    return parse_voice_report(
        transcript=payload.transcript,
        language=payload.language,
        confidence=payload.confidence,
        current_slots=payload.current_slots,
    )


@app.post("/api/voice/status-query", tags=["Voice & NLU"])
async def voice_status_query_endpoint(payload: StatusQueryRequest) -> dict[str, Any]:
    """Answer a spoken status question across all supported Indian languages."""
    complaints = list_complaints()
    result = parse_status_query(
        transcript=payload.transcript,
        complaints=complaints,
        language=payload.language,
        complaint_id=payload.complaint_id,
    )
    matched = result.get("matched_complaint")
    if matched:
        status_val = matched.get("status", "Received")
        next_map = {
            "Received": "Awaiting municipal triage and review.",
            "Under Review": "Department assignment by municipal officer.",
            "Assigned": "Field repair crew dispatch.",
            "Work in Progress": "Completion evidence upload and resolution.",
            "Marked Resolved": "Citizen confirmation or reopen if unresolved.",
            "Verified Resolved": "Closed and verified by citizen.",
        }
        history = matched.get("status_history") or []
        latest_hist = history[-1] if history else None
        result["assigned_department"] = matched.get("assigned_department")
        result["latest_update"] = (
            matched.get("progress_note")
            or (
                f"{latest_hist.get('new_status')} by {latest_hist.get('actor')} ({latest_hist.get('changed_at')})"
                if latest_hist
                else matched.get("updated_at")
            )
        )
        result["expected_next_action"] = next_map.get(status_val)
    return result


@app.post("/api/voice/transcribe", tags=["Voice & NLU"])
async def transcribe_voice_endpoint(
    audio: Annotated[UploadFile, File(...)],
    language: Annotated[str, Form()] = "auto",
) -> dict[str, Any]:
    """Transcribe audio via Sarvam Saaras STT when SARVAM_API_KEY is set, else signal Web Speech fallback."""
    audio_bytes = await audio.read()
    if len(audio_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Audio clip exceeds the 10 MB limit.",
        )

    result = sarvam_transcribe_audio(
        audio_bytes=audio_bytes,
        filename=audio.filename or "recording.webm",
        mime_type=audio.content_type or "audio/webm",
        language=language,
    )
    if result is None:
        return {
            "available": False,
            "fallback": "web_speech",
            "transcript": None,
            "provider": "web-speech-fallback",
        }
    return {"available": True, **result}


@app.post("/api/voice/speak", tags=["Voice & NLU"])
async def speak_voice_endpoint(payload: SpeakRequest) -> dict[str, Any]:
    """Synthesize natural Indic audio via Sarvam Bulbul TTS when SARVAM_API_KEY is set."""
    result = sarvam_synthesize_speech(text=payload.text, language=payload.language)
    if result is None:
        return {
            "available": False,
            "fallback": "browser_tts",
            "provider": "browser-speech-synthesis",
        }
    return {"available": True, **result}


@app.get("/api/complaints/nearby", tags=["Complaints"])
async def nearby_complaints_endpoint(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lng: float = Query(..., ge=-180.0, le=180.0),
    radius_m: float = Query(50.0, gt=0.0, le=5000.0),
    language: str = Query("auto"),
) -> dict[str, Any]:
    """Find open complaints within radius_m meters sorted by Haversine distance."""
    complaints = list_complaints()
    matches = find_nearby_complaints(complaints, lat=lat, lng=lng, radius_m=radius_m)
    resolved_lang = normalize_language_hint(language)
    if resolved_lang == "auto":
        resolved_lang = "en-IN"
    tts_lang = LANGUAGE_TO_BASE.get(resolved_lang, "en-IN")

    prompt: str | None = None
    tts_speak_text: str | None = None
    if matches:
        prompt, tts_speak_text = format_nearby_prompt(matches[0], resolved_lang)

    return {
        "count": len(matches),
        "radius_m": radius_m,
        "duplicate_detected": len(matches) > 0,
        "prompt": prompt,
        "tts_lang": tts_lang,
        "tts_speak_text": tts_speak_text,
        "matches": matches,
    }


@app.get("/api/complaints", tags=["Complaints"])
async def list_complaints_endpoint(
    status_filter: str | None = Query(default=None, alias="status"),
    category: str | None = Query(default=None),
    language: str | None = Query(default=None),
    search: str | None = Query(default=None),
) -> dict[str, Any]:
    """Return complaints hydrated with evidence and status_history for all UI views."""
    if status_filter and status_filter not in VALID_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Invalid status filter '{status_filter}'. Allowed: {list(VALID_STATUSES)}.",
        )

    items = list_complaints(
        status=status_filter,
        category=category,
        language=language,
        search=search,
    )
    counts_by_status: dict[str, int] = {st: 0 for st in VALID_STATUSES}
    for item in items:
        counts_by_status[item["status"]] = counts_by_status.get(item["status"], 0) + 1

    return {
        "total": len(items),
        "counts_by_status": counts_by_status,
        "complaints": items,
    }


@app.get("/api/complaints/{complaint_id}", tags=["Complaints"])
async def get_complaint_endpoint(complaint_id: str) -> dict[str, Any]:
    """Return a single complaint record with evidence and status audit history."""
    return get_complaint(complaint_id)


@app.post(
    "/api/complaints",
    tags=["Complaints"],
    status_code=status.HTTP_201_CREATED,
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "application/json": {
                    "schema": ComplaintCreateJson.model_json_schema(),
                },
                "multipart/form-data": {
                    "schema": {
                        "type": "object",
                        "required": ["raw_transcript", "category", "latitude", "longitude", "landmark"],
                        "properties": {
                            "raw_transcript": {"type": "string"},
                            "language": {"type": "string", "default": "auto"},
                            "category": {"type": "string", "enum": list(VALID_CATEGORIES)},
                            "severity": {"type": "string", "enum": list(VALID_SEVERITIES), "default": "Medium"},
                            "latitude": {"type": "number"},
                            "longitude": {"type": "number"},
                            "landmark": {"type": "string"},
                            "merge_into_id": {"type": "string"},
                            "photo": {"type": "string", "format": "binary"},
                        },
                    }
                },
            },
        }
    },
)
async def create_complaint_endpoint(request: Request) -> JSONResponse:
    """Create a new complaint or merge evidence into an existing nearby ticket (JSON or Multipart)."""
    content_type = request.headers.get("content-type", "").lower()
    photo_url: str | None = None

    if "multipart/form-data" in content_type or "application/x-www-form-urlencoded" in content_type:
        form = await request.form()
        raw_transcript = str(form.get("raw_transcript") or form.get("transcript") or "")
        language = str(form.get("language") or "auto")
        category = str(form.get("category") or "") or None
        severity = str(form.get("severity") or "Medium")
        merge_into_raw = form.get("merge_into_id")
        merge_into_id = str(merge_into_raw).strip() if merge_into_raw else None
        if merge_into_id:
            lat_raw = form.get("latitude")
            lng_raw = form.get("longitude")
            latitude = _parse_float(lat_raw, "latitude", -90.0, 90.0) if lat_raw not in (None, "") else 0.0
            longitude = _parse_float(lng_raw, "longitude", -180.0, 180.0) if lng_raw not in (None, "") else 0.0
        else:
            latitude = _parse_float(form.get("latitude"), "latitude", -90.0, 90.0)
            longitude = _parse_float(form.get("longitude"), "longitude", -180.0, 180.0)
        landmark = str(form.get("landmark") or "") or None
        photo_url = await _extract_optional_photo(form)
    else:
        body = await _read_json_object(request)
        # Allow 'transcript' as a friendly alias for 'raw_transcript'
        if "raw_transcript" not in body and "transcript" in body:
            body["raw_transcript"] = body["transcript"]
        parsed: ComplaintCreateJson = _validate_model(ComplaintCreateJson, body)
        raw_transcript = parsed.raw_transcript
        language = parsed.language
        category = parsed.category
        severity = parsed.severity
        merge_into_id = parsed.merge_into_id.strip() if parsed.merge_into_id else None
        if not merge_into_id and (parsed.latitude is None or parsed.longitude is None):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Fields 'latitude' and 'longitude' are required when creating a new complaint.",
            )
        latitude = parsed.latitude if parsed.latitude is not None else 0.0
        longitude = parsed.longitude if parsed.longitude is not None else 0.0
        landmark = parsed.landmark

    transcript_clean, resolved_lang, resolved_category, resolved_severity, landmark_clean = (
        _canonicalize_complaint_fields(
            raw_transcript=raw_transcript,
            language=language,
            category=category,
            severity=severity,
            landmark=landmark,
            is_merge=bool(merge_into_id),
        )
    )

    complaint, was_merged = create_or_merge_complaint(
        raw_transcript=transcript_clean,
        language=resolved_lang,
        category=resolved_category,
        severity=resolved_severity,
        latitude=latitude,
        longitude=longitude,
        landmark=landmark_clean,
        photo_url=photo_url,
        merge_into_id=merge_into_id or None,
    )

    http_status = status.HTTP_200_OK if was_merged else status.HTTP_201_CREATED
    return JSONResponse(
        status_code=http_status,
        content={"merged": was_merged, **complaint},
    )


@app.patch("/api/complaints/{complaint_id}/status", tags=["Complaints"])
async def update_complaint_status_endpoint(
    complaint_id: str,
    request: Request,
) -> dict[str, Any]:
    """Advance a ticket through the Municipal queue state machine (officer role required)."""
    _require_officer(request)
    content_type = request.headers.get("content-type", "").lower()
    completion_photo_url: str | None = None

    if "multipart/form-data" in content_type or "application/x-www-form-urlencoded" in content_type:
        form = await request.form()
        body_dict = {
            "new_status": str(form.get("new_status") or "").strip(),
            "actor": str(form.get("actor") or "Municipal Officer").strip() or "Municipal Officer",
            "assigned_department": (
                str(form.get("assigned_department")).strip()
                if form.get("assigned_department")
                else None
            ),
            "assigned_team": (
                str(form.get("assigned_team")).strip()
                if form.get("assigned_team")
                else None
            ),
            "progress_note": (
                str(form.get("progress_note")).strip()
                if form.get("progress_note")
                else None
            ),
        }
        parsed: StatusUpdateRequest = _validate_model(StatusUpdateRequest, body_dict)
        completion_photo_url = await _extract_optional_photo(form)
    else:
        body = await _read_json_object(request)
        parsed = _validate_model(StatusUpdateRequest, body)

    return transition_complaint_status(
        complaint_id=complaint_id,
        new_status=parsed.new_status,
        actor=parsed.actor,
        assigned_department=parsed.assigned_department,
        assigned_team=parsed.assigned_team,
        progress_note=parsed.progress_note,
        completion_photo_url=completion_photo_url,
    )


@app.post(
    "/api/complaints/{complaint_id}/verify",
    tags=["Complaints"],
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "application/json": {
                    "schema": VerifyComplaintJson.model_json_schema(),
                },
                "multipart/form-data": {
                    "schema": {
                        "type": "object",
                        "required": ["confirmed"],
                        "properties": {
                            "confirmed": {"type": "boolean"},
                            "reopen_note": {"type": "string"},
                            "photo": {"type": "string", "format": "binary"},
                        },
                    }
                },
            },
        }
    },
)
async def verify_complaint_endpoint(complaint_id: str, request: Request) -> dict[str, Any]:
    """Confirm hazard repair (Verified Resolved) or reopen with new voice/photo evidence."""
    content_type = request.headers.get("content-type", "").lower()
    photo_url: str | None = None

    if "multipart/form-data" in content_type or "application/x-www-form-urlencoded" in content_type:
        form = await request.form()
        confirmed = _parse_bool(form.get("confirmed"), "confirmed")
        reopen_raw = form.get("reopen_note")
        reopen_note = str(reopen_raw).strip() if reopen_raw else None
        photo_url = await _extract_optional_photo(form)
    else:
        body = await _read_json_object(request)
        parsed: VerifyComplaintJson = _validate_model(VerifyComplaintJson, body)
        confirmed = parsed.confirmed
        reopen_note = parsed.reopen_note

    return verify_complaint(
        complaint_id=complaint_id,
        confirmed=confirmed,
        reopen_note=reopen_note,
        photo_url=photo_url,
    )


@app.get("/api/community", tags=["Community"])
async def list_community_endpoint(
    x_voter_id: str | None = Header(default=None, alias="X-Voter-ID"),
) -> dict[str, Any]:
    """Return complaints enriched with community upvotes and comment counts."""
    items = list_community_complaints(voter_id=x_voter_id)
    return {"complaints": items, "count": len(items)}


@app.put("/api/complaints/{complaint_id}/upvote", tags=["Community"])
async def add_complaint_upvote_endpoint(
    complaint_id: str,
    x_voter_id: str | None = Header(default=None, alias="X-Voter-ID"),
) -> dict[str, Any]:
    """Record a unique per-browser citizen upvote on a complaint."""
    voter = x_voter_id or f"anon-{uuid.uuid4()}"
    return set_complaint_upvote(complaint_id, voter, upvoted=True)


@app.delete("/api/complaints/{complaint_id}/upvote", tags=["Community"])
async def remove_complaint_upvote_endpoint(
    complaint_id: str,
    x_voter_id: str | None = Header(default=None, alias="X-Voter-ID"),
) -> dict[str, Any]:
    """Remove a citizen's upvote from a complaint."""
    voter = x_voter_id or f"anon-{uuid.uuid4()}"
    return set_complaint_upvote(complaint_id, voter, upvoted=False)


@app.get("/api/complaints/{complaint_id}/discussion", tags=["Community"])
async def get_complaint_discussion_endpoint(
    complaint_id: str,
    x_voter_id: str | None = Header(default=None, alias="X-Voter-ID"),
) -> dict[str, Any]:
    """Return upvote status and public neighbour comments for a complaint."""
    return get_complaint_discussion(complaint_id, voter_id=x_voter_id)


@app.post("/api/complaints/{complaint_id}/discussion", tags=["Community"])
async def post_complaint_discussion_endpoint(
    complaint_id: str,
    payload: DiscussionCommentCreate,
) -> dict[str, Any]:
    """Post a public neighbour comment to a complaint discussion thread."""
    return add_complaint_comment(
        complaint_id,
        message=payload.message,
        author=payload.author,
    )


@app.get("/uploads/{filename}", include_in_schema=False)
async def serve_uploaded_photo(filename: str) -> FileResponse:
    """Serve uploaded civic hazard photos safely from UPLOAD_DIR."""
    upload_dir = get_upload_dir().resolve()
    target = (upload_dir / filename).resolve()
    if not target.is_relative_to(upload_dir) or not target.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Uploaded file not found.",
        )
    return FileResponse(path=target, headers={"Cache-Control": "public, max-age=86400"})
