"""Optional cloud AI provider hooks (Gemini 3.5 Flash Lite + Sarvam Saaras STT / Bulbul TTS).

All functions enforce a strict 4.0s HTTP timeout and return None when API keys are
unset or when any network/API error occurs, guaranteeing zero-key local fallback.
"""

from __future__ import annotations

import json
import os
from typing import Any

import httpx

STRICT_AI_TIMEOUT_SECONDS = 4.0
GEMINI_MODEL = "gemini-3.5-flash-lite"

SARVAM_LANG_MAP: dict[str, str] = {
    "hi-IN": "hi-IN",
    "hinglish": "hi-IN",
    "ta-IN": "ta-IN",
    "tanglish": "ta-IN",
    "mr-IN": "mr-IN",
    "minglish": "mr-IN",
    "kn-IN": "kn-IN",
    "kanglish": "kn-IN",
    "te-IN": "te-IN",
    "tenglish": "te-IN",
    "gu-IN": "gu-IN",
    "gujlish": "gu-IN",
    "en-IN": "en-IN",
}


def gemini_parse_voice(
    *,
    transcript: str,
    language_hint: str = "auto",
    current_slots: dict[str, Any] | None = None,
) -> dict[str, Any] | None:
    """Use gemini-3.5-flash-lite for structured multilingual NLU when GEMINI_API_KEY is set."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or not transcript.strip():
        return None

    prompt = (
        "You are FixLoop's multilingual Indian civic road-hazard NLU parser.\n"
        "Analyze the voice transcript and return ONLY a JSON object with keys:\n"
        "- language: one of ['hi-IN','hinglish','ta-IN','tanglish','mr-IN','minglish',"
        "'kn-IN','kanglish','te-IN','tenglish','gu-IN','gujlish','en-IN']\n"
        "- category: one of ['Pothole','Waterlogging','Open Manhole','Broken Road Edge','Streetlight', null]\n"
        "- severity: one of ['High','Medium','Low']\n"
        "- landmark: concise street/landmark string or null\n"
        f"Header language hint: {language_hint}\n"
        f"Existing slots: {json.dumps(current_slots or {}, ensure_ascii=False)}\n"
        f"Transcript: {transcript}"
    )
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{GEMINI_MODEL}:generateContent?key={api_key}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.0, "responseMimeType": "application/json"},
    }
    try:
        with httpx.Client(timeout=STRICT_AI_TIMEOUT_SECONDS) as client:
            resp = client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
            text_out = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(text_out)
            if isinstance(parsed, dict):
                return parsed
    except (httpx.HTTPError, KeyError, IndexError, ValueError, TypeError):
        return None
    return None


def sarvam_transcribe_audio(
    *,
    audio_bytes: bytes,
    filename: str = "recording.webm",
    mime_type: str = "audio/webm",
    language: str = "auto",
) -> dict[str, Any] | None:
    """Transcribe Indic/code-mixed audio via Sarvam Saaras STT when SARVAM_API_KEY is set."""
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key or not audio_bytes:
        return None

    sarvam_lang = SARVAM_LANG_MAP.get(language, "unknown")
    clean_mime = (mime_type or "audio/webm").split(";")[0].strip() or "audio/webm"
    headers = {"api-subscription-key": api_key}
    files = {"file": (filename, audio_bytes, clean_mime)}
    data = {
        "model": "saaras:v3",
        "language_code": sarvam_lang,
    }
    try:
        with httpx.Client(timeout=STRICT_AI_TIMEOUT_SECONDS) as client:
            resp = client.post(
                "https://api.sarvam.ai/speech-to-text",
                headers=headers,
                files=files,
                data=data,
            )
            resp.raise_for_status()
            body = resp.json()
            transcript = str(body.get("transcript") or "").strip()
            if not transcript:
                return None
            return {
                "transcript": transcript,
                "language_code": body.get("language_code") or sarvam_lang,
                "confidence": 0.94,
                "provider": "sarvam-saaras",
            }
    except (httpx.HTTPError, ValueError, TypeError):
        return None


def sarvam_synthesize_speech(
    *,
    text: str,
    language: str = "en-IN",
) -> dict[str, Any] | None:
    """Synthesize natural Indian speech via Sarvam Bulbul TTS when SARVAM_API_KEY is set."""
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key or not text.strip():
        return None

    target_lang = SARVAM_LANG_MAP.get(language, "en-IN")
    headers = {
        "api-subscription-key": api_key,
        "Content-Type": "application/json",
    }
    payload = {
        "inputs": [text[:500]],
        "target_language_code": target_lang,
        "model": "bulbul:v3",
    }
    try:
        with httpx.Client(timeout=STRICT_AI_TIMEOUT_SECONDS) as client:
            resp = client.post(
                "https://api.sarvam.ai/text-to-speech",
                headers=headers,
                json=payload,
            )
            resp.raise_for_status()
            body = resp.json()
            audios = body.get("audios") or []
            if not audios:
                return None
            return {
                "audio_base64": audios[0],
                "mime_type": "audio/wav",
                "target_language_code": target_lang,
                "provider": "sarvam-bulbul",
            }
    except (httpx.HTTPError, IndexError, ValueError, TypeError):
        return None
