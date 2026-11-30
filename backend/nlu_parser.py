"""Multilingual NLU engine (13 Indian language variants + English) and 50m Haversine deduplication."""

from __future__ import annotations

import math
import os
import re
from difflib import SequenceMatcher
from typing import Any

from ai_providers import gemini_parse_voice
from languages import (
    CATEGORY_KEYWORDS,
    FILLER_WORDS,
    FUZZY_CATEGORY_TOKENS,
    HIGH_SEVERITY_CUES,
    HINDI_SCRIPT_WEIGHTS,
    LANDMARK_KEYWORDS,
    LANGUAGE_TO_BASE,
    LOCALIZED_CATEGORIES,
    LOCALIZED_DEFAULT_CATEGORY,
    LOCALIZED_DEFAULT_LANDMARK,
    LOCALIZED_SEVERITIES,
    LOW_SEVERITY_CUES,
    MARATHI_SCRIPT_WEIGHTS,
    MEDIUM_SEVERITY_CUES,
    NON_LANDMARKS,
    ROMANIZED_MARKERS,
)
from ml_classifier import (
    is_ml_model_loaded,
    predict_hazard_ml,
    predict_language_ml,
)

EARTH_RADIUS_METERS = 6_371_000.0
CONFIDENCE_THRESHOLD = 0.65

BASE_TO_ROMANIZED: dict[str, str] = {
    "hi-IN": "hinglish",
    "ta-IN": "tanglish",
    "mr-IN": "minglish",
    "kn-IN": "kanglish",
    "te-IN": "tenglish",
    "gu-IN": "gujlish",
}

ROMANIZED_TO_BASE: dict[str, str] = {v: k for k, v in BASE_TO_ROMANIZED.items()}


def get_engine_status() -> dict[str, Any]:
    """Inspect optional AI API key configuration and return evaluator-safe runtime status."""
    gemini_configured = bool(os.getenv("GEMINI_API_KEY", "").strip())
    sarvam_configured = bool(os.getenv("SARVAM_API_KEY", "").strip())

    if gemini_configured and sarvam_configured:
        engine = "gemini+sarvam"
        badge = "Cloud AI active (Gemini + Sarvam with local fallback)"
        banner = "Simulated Municipal Demo · Cloud AI + Built-in Engine Active"
    elif gemini_configured:
        engine = "gemini"
        badge = "Gemini API active (built-in fallback ready)"
        banner = "Simulated Municipal Demo · Gemini NLU + Built-in Fallback Active"
    elif sarvam_configured:
        engine = "sarvam"
        badge = "Sarvam API active (built-in fallback ready)"
        banner = "Simulated Municipal Demo · Sarvam Speech + Built-in Fallback Active"
    else:
        engine = "built-in"
        badge = "Key not set — running built-in multilingual engine"
        banner = "Simulated Municipal Demo · Built-in Multilingual Engine Active"

    return {
        "engine": engine,
        "badge": badge,
        "banner": banner,
        "local_ml_loaded": is_ml_model_loaded(),
        "gemini_configured": gemini_configured,
        "sarvam_configured": sarvam_configured,
    }


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate the great-circle distance in meters between two WGS84 coordinates."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return round(EARTH_RADIUS_METERS * c, 2)


def find_nearby_complaints(
    complaints: list[dict[str, Any]],
    lat: float,
    lng: float,
    radius_m: float = 50.0,
) -> list[dict[str, Any]]:
    """Return open complaints within radius_m meters sorted closest-first."""
    matches: list[dict[str, Any]] = []
    for complaint in complaints:
        if complaint.get("status") == "Verified Resolved":
            continue
        distance = haversine_meters(
            lat,
            lng,
            float(complaint["latitude"]),
            float(complaint["longitude"]),
        )
        if distance <= radius_m:
            enriched = dict(complaint)
            enriched["distance_m"] = distance
            matches.append(enriched)

    matches.sort(key=lambda item: item["distance_m"])
    return matches


def normalize_language_hint(language: str | None) -> str:
    """Normalize header toggle / BCP-47 strings to FixLoop canonical language keys."""
    raw = (language or "auto").strip().lower()
    mapping = {
        "": "auto",
        "auto": "auto",
        "hi": "hi-IN",
        "hi-in": "hi-IN",
        "hindi": "hi-IN",
        "ta": "ta-IN",
        "ta-in": "ta-IN",
        "tamil": "ta-IN",
        "mr": "mr-IN",
        "mr-in": "mr-IN",
        "marathi": "mr-IN",
        "kn": "kn-IN",
        "kn-in": "kn-IN",
        "kannada": "kn-IN",
        "te": "te-IN",
        "te-in": "te-IN",
        "telugu": "te-IN",
        "telgu": "te-IN",
        "gu": "gu-IN",
        "gu-in": "gu-IN",
        "gujarati": "gu-IN",
        "gujarti": "gu-IN",
        "en": "en-IN",
        "en-in": "en-IN",
        "en-us": "en-IN",
        "en-gb": "en-IN",
        "english": "en-IN",
        "hinglish": "hinglish",
        "tanglish": "tanglish",
        "minglish": "minglish",
        "marathinglish": "minglish",
        "kanglish": "kanglish",
        "tenglish": "tenglish",
        "gujlish": "gujlish",
    }
    return mapping.get(raw, "auto")


def _score_devanagari_hindi_vs_marathi(text: str) -> tuple[int, int]:
    """Score Devanagari text for Marathi vs Hindi using character, morphology, and lexicon cues."""
    marathi_score = text.count("ळ") * 5
    hindi_score = 0

    # Neuter-gender nasal endings very common in Marathi verbs/nouns (e.g., झालं, साचलं, उघडं, थोडं)
    marathi_score += len(re.findall(r"[\u0915-\u0939][\u093e-\u094c]?ं(?=\s|$|[,.!?।])", text)) * 2

    tokens = re.findall(r"[\u0900-\u097F]+", text)
    joined = " ".join(tokens)

    for marker, weight in MARATHI_SCRIPT_WEIGHTS.items():
        if " " in marker:
            if marker in joined:
                marathi_score += weight
        elif marker in tokens:
            marathi_score += weight

    for marker, weight in HINDI_SCRIPT_WEIGHTS.items():
        if " " in marker:
            if marker in joined:
                hindi_score += weight
        elif marker in tokens:
            hindi_score += weight

    return marathi_score, hindi_score


def classify_language(
    transcript: str, language_hint: str | None = "auto"
) -> tuple[str, float, str, str]:
    """Classify language accurately in real time.

    Returns (detected_language, confidence, base_language, tts_lang).
    """
    hint = normalize_language_hint(language_hint)
    text = transcript.strip()
    latin_char_count = len(re.findall(r"[A-Za-z]", text))

    # 1. Disjoint Indic Unicode blocks (100% deterministic when Indic script is actually dominant)
    script_counts = {
        "ta-IN": len(re.findall(r"[\u0B80-\u0BFF]", text)),
        "kn-IN": len(re.findall(r"[\u0C80-\u0CFF]", text)),
        "te-IN": len(re.findall(r"[\u0C00-\u0C7F]", text)),
        "gu-IN": len(re.findall(r"[\u0A80-\u0AFF]", text)),
    }
    top_disjoint = max(script_counts.items(), key=lambda item: item[1])
    if top_disjoint[1] > 0 and (
        latin_char_count == 0
        or (top_disjoint[1] >= 3 and top_disjoint[1] / (top_disjoint[1] + latin_char_count) >= 0.2)
    ):
        lang = top_disjoint[0]
        return lang, 0.99, lang, lang

    # 2. Shared Devanagari block: disambiguate Marathi vs Hindi
    devanagari_count = len(re.findall(r"[\u0900-\u097F]", text))
    if devanagari_count > 0 and (
        latin_char_count == 0
        or (devanagari_count >= 3 and devanagari_count / (devanagari_count + latin_char_count) >= 0.2)
    ):
        mr_score, hi_score = _score_devanagari_hindi_vs_marathi(text)
        if mr_score > hi_score:
            conf = min(0.99, 0.80 + 0.03 * (mr_score - hi_score))
            return "mr-IN", round(conf, 2), "mr-IN", "mr-IN"
        if hi_score > mr_score:
            conf = min(0.99, 0.80 + 0.03 * (hi_score - mr_score))
            return "hi-IN", round(conf, 2), "hi-IN", "hi-IN"
        # Tie-breaker honors explicit header selection
        resolved = "mr-IN" if hint in {"mr-IN", "minglish"} else "hi-IN"
        return resolved, 0.78, resolved, resolved

    # 3. Explicit Romanized hint
    if hint in ROMANIZED_TO_BASE:
        base = ROMANIZED_TO_BASE[hint]
        return hint, 0.95, base, base

    # 4. Score Romanized code-switching languages
    words = set(re.findall(r"[a-z]+", text.lower()))
    scores: dict[str, int] = {}
    for lang_code, marker_weights in ROMANIZED_MARKERS.items():
        scores[lang_code] = sum(weight for tok, weight in marker_weights.items() if tok in words)

    # Give explicit native header mode a gentle tie-breaking prior for Romanized input
    if hint in BASE_TO_ROMANIZED:
        rom_key = BASE_TO_ROMANIZED[hint]
        if scores.get(rom_key, 0) > 0:
            scores[rom_key] += 2

    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    best_lang, best_score = ranked[0]
    second_score = ranked[1][1] if len(ranked) > 1 else 0

    # Handle explicit non-auto hints when text contains pure English or mixed words
    if hint in BASE_TO_ROMANIZED:
        if best_score >= 4 and best_score >= second_score + 2:
            base = LANGUAGE_TO_BASE[best_lang]
            return best_lang, 0.9, base, base
        if scores.get(BASE_TO_ROMANIZED[hint], 0) > 0:
            rom = BASE_TO_ROMANIZED[hint]
            return rom, 0.88, hint, hint
        return hint, 0.85, hint, hint

    if hint == "en-IN":
        if best_score >= 5 and best_score > second_score + 1:
            base = LANGUAGE_TO_BASE[best_lang]
            return best_lang, 0.88, base, base
        return "en-IN", 0.92, "en-IN", "en-IN"

    # Auto-detect Romanized code-switching vs Indian English (rules + local ML fusion)
    if best_score >= 3 or (best_score >= 2 and best_score > second_score):
        margin = best_score - second_score
        conf = min(0.97, 0.78 + 0.03 * max(1, margin))
        base = LANGUAGE_TO_BASE[best_lang]
        return best_lang, round(conf, 2), base, base

    ml_lang = predict_language_ml(text)
    if ml_lang is not None:
        pred_lang, pred_prob = ml_lang
        if pred_prob >= 0.52 and pred_lang in LANGUAGE_TO_BASE:
            base = LANGUAGE_TO_BASE[pred_lang]
            return pred_lang, round(pred_prob, 2), base, base

    return "en-IN", 0.9, "en-IN", "en-IN"


def detect_language(transcript: str, language_hint: str | None = "auto") -> str:
    """Detect Hindi, Tamil, Marathi, Kannada, Telugu, Gujarati, Romanized variants, or English."""
    lang, _conf, _base, _tts = classify_language(transcript, language_hint)
    return lang


def _extract_category(text: str) -> str | None:
    """Extract the best-matching hazard category using scored keyword matching.

    Scores every category by total keyword hits (longest keyword wins ties) so that
    a multi-cue sentence like "open manhole with waterlogging" picks the highest-scoring
    category rather than whichever appears first in CATEGORY_KEYWORDS.
    """
    lowered = text.lower()
    scores: dict[str, int] = {}
    for category, keywords in CATEGORY_KEYWORDS.items():
        for kw in keywords:
            hit = False
            if re.search(r"[a-z]", kw):
                if re.search(rf"(?<![a-z]){re.escape(kw)}(?![a-z])", lowered):
                    hit = True
            elif kw in text:
                hit = True
            if hit:
                # Longer keyword = more specific = higher score
                scores[category] = scores.get(category, 0) + len(kw)

    if scores:
        return max(scores, key=lambda c: scores[c])

    ascii_words = re.findall(r"[a-z]{4,}", lowered)
    best_category: str | None = None
    best_ratio = 0.0
    for word in ascii_words:
        for category, tokens in FUZZY_CATEGORY_TOKENS.items():
            for token in tokens:
                ratio = SequenceMatcher(None, word, token).ratio()
                if ratio >= 0.82 and ratio > best_ratio:
                    best_ratio = ratio
                    best_category = category
    return best_category


def _extract_category_with_ml(text: str) -> str | None:
    """Use rule/fuzzy extraction first, then calibrated offline ML model if rules miss."""
    rule_hit = _extract_category(text)
    if rule_hit:
        return rule_hit
    ml_pred = predict_hazard_ml(text)
    if ml_pred and ml_pred["category_confidence"] >= 0.45:
        return ml_pred["category"]
    return None


def _extract_severity(text: str, category: str | None) -> str:
    """Determine severity from cue words.

    Precedence: LOW (explicit minimiser) > HIGH (danger cue) > MEDIUM > category default.
    Checking LOW first prevents mild adjectives like 'chota' from being overridden by
    broad HIGH cues such as 'school' or 'bohot' that share the cue list for urgency.
    """
    lowered = text.lower()

    for cue in LOW_SEVERITY_CUES:
        if re.search(r"[a-z]", cue):
            if re.search(rf"(?<![a-z]){re.escape(cue)}(?![a-z])", lowered):
                return "Low"
        elif cue in text:
            return "Low"

    for cue in HIGH_SEVERITY_CUES:
        if re.search(r"[a-z]", cue):
            if re.search(rf"(?<![a-z]){re.escape(cue)}(?![a-z])", lowered):
                return "High"
        elif cue in text:
            return "High"

    for cue in MEDIUM_SEVERITY_CUES:
        if re.search(r"[a-z]", cue):
            if re.search(rf"(?<![a-z]){re.escape(cue)}(?![a-z])", lowered):
                return "Medium"
        elif cue in text:
            return "Medium"

    if category == "Open Manhole":
        return "High"
    return "Medium"


def _clean_landmark_phrase(raw_phrase: str) -> str | None:
    cleaned = re.sub(r"[,.;!?।]+", " ", raw_phrase).strip()
    tokens = cleaned.split()
    while tokens and tokens[0].lower() in FILLER_WORDS:
        tokens.pop(0)
    while tokens and tokens[-1].lower() in FILLER_WORDS:
        tokens.pop()

    if not tokens:
        return None

    # Keep at most 6 tokens, preferring the tail of multi-word phrases so that
    # preamble words (e.g., "Badi … ke saamne") don't consume the actual landmark name.
    if len(tokens) > 6:
        tokens = tokens[-6:]

    candidate = " ".join(tokens).strip()
    if len(candidate) < 3:
        return None
    if candidate.lower() in NON_LANDMARKS:
        return None

    if re.search(r"[\u0900-\u0DFF]", candidate):
        return candidate
    return " ".join(part if part.isupper() else part.capitalize() for part in candidate.split())


def _extract_landmark(text: str) -> str | None:
    # 1. Romanized postpositions (Hinglish, Minglish, Tanglish, Kanglish, Tenglish, Gujlish)
    romanized_post = re.search(
        r"(?:yahan|wahan|idhar|udhar|inga|anga|ithe|tithe|yethe|illi|alli|ikkada|akkada|ahiya|ahi|tya)?\s*"
        r"([a-zA-Z0-9\.\-'\u2019 ]{3,50}?)\s+"
        r"(?:ke\s+paas|ke\s+pass|ke\s+samne|ke\s+saamne|ke\s+bahar|ke\s+peeche|ke\s+nazdeek|ke\s+bagal|ke\s+nukkad"
        r"|jawal|javal|samor|baher|shejari|pakkathula|pakkathla|munnaadi|munnadi|ethirla|edhirla|kitta|veliya|veliye"
        r"|hatthira|hattira|hathira|pakkadalli|eduru|munde|daggara|pakkana|eduruga|mundu|bayata"
        r"|pase|paase|saame|pachhal|najik|bajuma)\b",
        text,
        flags=re.IGNORECASE,
    )
    if romanized_post:
        candidate = _clean_landmark_phrase(romanized_post.group(1))
        if candidate:
            return candidate

    # 2. Native-script postpositions across Devanagari (Hindi/Marathi), Tamil, Kannada, Telugu, Gujarati
    native_post_patterns = (
        r"(?:यहाँ|यहां|वहाँ|वहां|इथे|तिथे|येथे)?\s*([\u0900-\u097F\u200c\u200dA-Za-z0-9 \-]{3,50}?)\s+"
        r"(?:के\s+पास|के\s+सामने|के\s+बाहर|के\s+पीछे|के\s+नजदीक|जवळ|समोर|बाहेर|मागे|शेजारी|पाशी)",
        r"(?:இங்கே|அங்கே)?\s*([\u0B80-\u0BFF\u200c\u200dA-Za-z0-9 \-]{3,50}?)\s+"
        r"(?:பக்கத்தில்|பக்கத்துல|பக்கம்|முன்னால்|முன்னாடி|முன்பு|எதிரே|எதிரில்|எதிர்ல|அருகில்|அருகே|வெளியே)",
        r"(?:ಇಲ್ಲಿ|ಅಲ್ಲಿ)?\s*([\u0C80-\u0CFF\u200c\u200dA-Za-z0-9 \-]{3,50}?)\s+"
        r"(?:ಹತ್ತಿರ|ಹತ್ರ|ಮುಂದೆ|ಹಿಂದೆ|ಹೊರಗೆ|ಪಕ್ಕದಲ್ಲಿ|ಎದುರು)",
        r"(?:ఇక్కడ|అక్కడ)?\s*([\u0C00-\u0C7F\u200c\u200dA-Za-z0-9 \-]{3,50}?)\s+"
        r"(?:దగ్గర|ముందు|వెనుక|బయట|పక్కన|ఎదురుగా)",
        r"(?:અહીં|અહીંયા|ત્યાં)?\s*([\u0A80-\u0AFF\u200c\u200dA-Za-z0-9 \-]{3,50}?)\s+"
        r"(?:પાસે|સામે|બહાર|પાછળ|નજીક|બાજુમાં)",
    )
    for pattern in native_post_patterns:
        match = re.search(pattern, text)
        if match:
            candidate = _clean_landmark_phrase(match.group(1))
            if candidate:
                return candidate

    # 3. English prepositions
    english_prep = re.search(
        r"\b(?:near|opposite|outside|beside|behind|in\s+front\s+of|next\s+to|at)\s+"
        r"(?:the\s+)?([a-zA-Z0-9\.\-'\u2019 ]{3,50}?)"
        r"(?=\s+(?:there|is|are|was|has|have|with|without|causing|blocking|needs|need|must|should|requires|require|looks|seems|got|became|turns|poses|creates|leads|making|completely|totally|urgent|badly|and|on|which|where|for|since|because|during|after|from|that|this)\b|[,.;!?]|$)",
        text,
        flags=re.IGNORECASE,
    )
    if english_prep:
        candidate = _clean_landmark_phrase(english_prep.group(1))
        if candidate:
            return candidate

    # 4. Known civic landmark noun fallback (both Latin and Indic scripts)
    lowered = text.lower()
    for kw in LANDMARK_KEYWORDS:
        if re.search(r"[a-z]", kw):
            match = re.search(
                rf"(?:[a-z0-9]+\s+){{0,2}}{re.escape(kw)}(?:\s+(?:gate|exit|entrance|road|stop|corner))?",
                lowered,
            )
            if match:
                candidate = _clean_landmark_phrase(match.group(0))
                if candidate:
                    return candidate
        elif kw in text:
            # Capture up to 2 preceding native words if present
            nat_match = re.search(
                rf"(?:[\u0900-\u0DFF\u200c\u200d]+\s+){{0,2}}{re.escape(kw)}",
                text,
            )
            if nat_match:
                candidate = _clean_landmark_phrase(nat_match.group(0))
                if candidate:
                    return candidate

    return None


def _localize_terms(
    lang: str, category: str | None, severity: str, landmark: str | None
) -> tuple[str, str, str]:
    """Return localized (category, severity, landmark) strings for native scripts or Romanized/EN."""
    base = LANGUAGE_TO_BASE.get(lang, "en-IN")
    is_native_indic = lang == base and lang != "en-IN"

    if is_native_indic:
        cat_label = LOCALIZED_CATEGORIES.get(lang, {}).get(
            category or "", LOCALIZED_DEFAULT_CATEGORY.get(lang, "Road Hazard")
        )
        sev_label = LOCALIZED_SEVERITIES.get(lang, {}).get(severity, severity)
    else:
        cat_label = category or "Road Hazard"
        sev_label = severity

    lm_label = landmark or LOCALIZED_DEFAULT_LANDMARK.get(lang, "this location")
    return cat_label, sev_label, lm_label


def _build_stage5_summary(
    lang: str, category: str | None, severity: str, landmark: str | None
) -> str:
    cat_label, sev_label, lm_label = _localize_terms(lang, category, severity, landmark)
    templates = {
        "hi-IN": f"{lm_label} के पास {cat_label} ({sev_label} प्राथमिकता) की रिपोर्ट तैयार है। सबमिट करने के लिए 'हाँ' बोलें या नीचे Confirm दबाएं।",
        "hinglish": f"Report ready hai: {lm_label} ke paas {cat_label} ({severity} priority). Submit karne ke liye 'Haan' ya 'Confirm' bolein, ya neeche tap karein.",
        "ta-IN": f"{lm_label} அருகே {cat_label} ({sev_label} முன்னுரிமை) புகார் தயார். அனுப்ப 'சரி' சொல்லவும் அல்லது கீழே Confirm தட்டவும்.",
        "tanglish": f"Report ready: {lm_label} pakkathula {cat_label} ({severity} priority). Submit panna 'Aama' illa 'Confirm' sollunga, illana keela tap pannunga.",
        "mr-IN": f"{lm_label} जवळ {cat_label} ({sev_label} प्राधान्य) तक्रार तयार आहे. पाठवण्यासाठी 'होय' बोला किंवा खाली Confirm दाबा.",
        "minglish": f"Report ready aahe: {lm_label} jawal {cat_label} ({severity} priority). Submit karnyasathi 'Hoy' kinva 'Confirm' bola kinva khali tap kara.",
        "kn-IN": f"{lm_label} ಹತ್ತಿರ {cat_label} ({sev_label} ಆದ್ಯತೆ) ದೂರು ಸಿದ್ಧವಾಗಿದೆ. ಸಲ್ಲಿಸಲು 'ಹೌದು' ಹೇಳಿ ಅಥವಾ ಕೆಳಗೆ Confirm ಒತ್ತಿ.",
        "kanglish": f"Report ready ide: {lm_label} hatthira {cat_label} ({severity} priority). Submit maadakke 'Howdu' athava 'Confirm' heli, illa kelage tap maadi.",
        "te-IN": f"{lm_label} దగ్గర {cat_label} ({sev_label} ప్రాధాన్యత) ఫిర్యాదు సిద్ధంగా ఉంది. పంపడానికి 'అవును' చెప్పండి లేదా కింద Confirm నొక్కండి.",
        "tenglish": f"Report ready undi: {lm_label} daggara {cat_label} ({severity} priority). Submit cheyadaniki 'Avunu' leda 'Confirm' cheppandi, leda kinda tap cheyandi.",
        "gu-IN": f"{lm_label} પાસે {cat_label} ({sev_label} પ્રાથમિકતા) ફરિયાદ તૈયાર છે. મોકલવા માટે 'હા' બોલો અથવા નીચે Confirm દબાવો.",
        "gujlish": f"Report ready chhe: {lm_label} pase {cat_label} ({severity} priority). Submit karva mate 'Haa' ke 'Confirm' bolo athva niche tap karo.",
        "en-IN": f"Ready to submit: {severity} {cat_label} near {lm_label}. Say 'Confirm' or tap Confirm & Submit below.",
    }
    return templates.get(lang, templates["en-IN"])


def _build_low_confidence_prompt(
    lang: str, category: str | None, missing_slots: list[str]
) -> str:
    cat_label, _sev, _lm = _localize_terms(lang, category, "Medium", None)
    if "category" in missing_slots:
        prompts = {
            "hi-IN": "आवाज़ साफ़ नहीं आई। कृपया सिर्फ़ समस्या बताएं — जैसे गड्ढा, पानी भरा, या स्ट्रीट लाइट।",
            "hinglish": "Awaaz saaf nahi aayi. Sirf dikkat batayein — jaise pothole, paani bhara hai, ya streetlight?",
            "ta-IN": "குரல் தெளிவாகக் கேட்கவில்லை. பிரச்சனையை மட்டும் மீண்டும் சொல்லவும் — குழி, தண்ணீர் தேக்கம், அல்லது தெருவிளக்கு.",
            "tanglish": "Kural theliva kekkala. Enna problem nu mattum thirumba sollunga — pothole, thanni nikkuthu, illa streetlight ah?",
            "mr-IN": "आवाज स्पष्ट आला नाही. कृपया फक्त समस्या सांगा — जसे खड्डा, पाणी साचले आहे, किंवा दिवा बंद आहे.",
            "minglish": "Aawaj spashta aala nahi. Fakt samasya sanga — jase khadda, paani sachla, kinva streetlight band aahe?",
            "kn-IN": "ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಸಮಸ್ಯೆಯನ್ನು ಮಾತ್ರ ಮತ್ತೆ ಹೇಳಿ — ಗುಂಡಿ, ನೀರು ನಿಂತಿದೆ, ಅಥವಾ ಬೀದಿ ದೀಪ.",
            "kanglish": "Voice clear aagi kelisilla. Bari problem enu anta matte heli — gundi, neeru nintide, athava streetlight ah?",
            "te-IN": "గొంతు స్పష్టంగా వినిపించలేదు. దయచేసి సమస్యను మాత్రమే మళ్లీ చెప్పండి — గుంత, నీరు నిలిచింది, లేదా వీధి దీపం.",
            "tenglish": "Voice clear ga vinipinchaledu. Just problem enti ani malli cheppandi — gunta, neellu nilichindi, leda streetlight ah?",
            "gu-IN": "અવાજ સ્પષ્ટ સંભળાયો નહીં. કૃપા કરીને ફક્ત સમસ્યા ફરી બોલો — ખાડો, પાણી ભરાયું, કે સ્ટ્રીટ લાઇટ.",
            "gujlish": "Awaaz clear nathi aavyo. Fakt problem shu chhe e fari bolo — khado, paani bharayu, ke streetlight?",
            "en-IN": "Sorry, that wasn't clear. Please repeat just the hazard type (e.g., pothole or open manhole).",
        }
        return prompts.get(lang, prompts["en-IN"])

    prompts = {
        "hi-IN": f"{cat_label} नोट कर लिया। आवाज़ साफ़ नहीं थी — कृपया पास की जगह या लैंडमार्क का नाम बोलें।",
        "hinglish": f"{cat_label} note ho gaya. Awaaz unclear thi — bas paas ka landmark ya jagah dobara boliye?",
        "ta-IN": f"{cat_label} பதிவு செய்யப்பட்டது. அருகிலுள்ள அடையாள இடத்தை மட்டும் மீண்டும் சொல்லவும்.",
        "tanglish": f"{cat_label} note pannitten. Kural theliva illa — pakkathula irukkara landmark mattum thirumba sollunga?",
        "mr-IN": f"{cat_label} नोंदवले आहे. आवाज स्पष्ट नव्हता — कृपया जवळचे ठिकाण किंवा लँडमार्क पुन्हा सांगा.",
        "minglish": f"{cat_label} note jhala aahe. Fakt jawalcha landmark kinva thikan punha sanga?",
        "kn-IN": f"{cat_label} ದಾಖಲಾಗಿದೆ. ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿರಲಿಲ್ಲ — ದಯವಿಟ್ಟು ಹತ್ತಿರದ ಗುರುತು ಸ್ಥಳವನ್ನು ಮತ್ತೆ ಹೇಳಿ.",
        "kanglish": f"{cat_label} note aagide. Voice clear iralilla — hatthirada landmark matra matte heli?",
        "te-IN": f"{cat_label} నమోదైంది. గొంతు స్పష్టంగా లేదు — దయచేసి దగ్గరలోని ల్యాండ్‌మార్క్ పేరు మళ్లీ చెప్పండి.",
        "tenglish": f"{cat_label} note aindi. Voice clear ga ledu — daggarlo unna landmark matram malli cheppandi?",
        "gu-IN": f"{cat_label} નોંધાયું છે. અવાજ સ્પષ્ટ નહોતો — કૃપા કરીને નજીકનું લેન્ડમાર્ક ફરીથી બોલો.",
        "gujlish": f"{cat_label} note thayu chhe. Awaaz clear nathi — fakt najik nu landmark fari bolo?",
        "en-IN": f"Got {cat_label}. Background noise made the location unclear — please repeat just the nearby landmark.",
    }
    return prompts.get(lang, prompts["en-IN"])


def _build_missing_slot_prompt(
    lang: str, category: str | None, severity: str, landmark: str | None, missing_slots: list[str]
) -> str:
    cat_label, _sev, lm_label = _localize_terms(lang, category, severity, landmark)

    if "category" in missing_slots:
        prompts = {
            "hi-IN": "सड़क पर क्या समस्या है — गड्ढा, जलभराव, खुला मैनहोल, टूटा किनारा, या स्ट्रीट लाइट?",
            "hinglish": "Road par kya problem hai — pothole, paani bhara hai, open manhole, ya streetlight band hai?",
            "ta-IN": "சாலையில் என்ன பிரச்சனை — குழி, தண்ணீர் தேக்கம், திறந்த சாக்கடை, அல்லது தெருவிளக்கு?",
            "tanglish": "Road la enna problem — pothole, thanni nikkuthu, open manhole, illa streetlight ah?",
            "mr-IN": "रस्त्यावर काय समस्या आहे — खड्डा, पाणी साचले आहे, उघडे गटार, तुटलेला कडा, की बंद दिवा?",
            "minglish": "Rastyavar kay problem aahe — khadda, paani sachla, ughde gatar, ki streetlight band aahe?",
            "kn-IN": "ರಸ್ತೆಯಲ್ಲಿ ಏನು ಸಮಸ್ಯೆ ಇದೆ — ಗುಂಡಿ, ನೀರು ನಿಂತಿದೆ, ತೆರೆದ ಮೋರಿ, ಅಥವಾ ಬೀದಿ ದೀಪ?",
            "kanglish": "Raste mele enu problem ide — gundi, neeru nintide, tereda mori, athava streetlight ah?",
            "te-IN": "రోడ్డుపై ఏం సమస్య ఉంది — గుంత, నీరు నిలిచింది, తెరిచిన మ్యాన్‌హోల్, లేదా వీధి దీపం?",
            "tenglish": "Road meeda em problem undi — gunta, neellu nilichindi, open manhole, leda streetlight ah?",
            "gu-IN": "રસ્તા પર શું સમસ્યા છે — ખાડો, પાણી ભરાવો, ખુલ્લી ગટર, કે બંધ સ્ટ્રીટ લાઇટ?",
            "gujlish": "Rasta par shu problem chhe — khado, paani bharayu, khullu gatar, ke streetlight bandh chhe?",
            "en-IN": "What road hazard is it — pothole, waterlogging, open manhole, broken road edge, or streetlight?",
        }
        return prompts.get(lang, prompts["en-IN"])

    if "landmark" in missing_slots:
        prompts = {
            "hi-IN": f"{cat_label} नोट किया गया। पास की कोई पहचान बताएं — जैसे स्कूल गेट या बस स्टॉप।",
            "hinglish": f"{cat_label} note ho gaya. Paas ka koi landmark bataiye — jaise school gate ya bus stop?",
            "ta-IN": f"{cat_label} பதிவு செய்யப்பட்டது. அருகிலுள்ள முக்கிய இடம் எது — பள்ளி வாசல் அல்லது பஸ் ஸ்டாப்?",
            "tanglish": f"{cat_label} note pannitten. Pakkathula enna landmark irukku — school gate, bus stop illa signal ah?",
            "mr-IN": f"{cat_label} नोंदवले आहे. जवळचे ठिकाण सांगा — जसे शाळेजवळ, बस स्टॉप किंवा चौक.",
            "minglish": f"{cat_label} note jhala. Jawalcha landmark sanga — jase school gate, bus stop kinva chowk?",
            "kn-IN": f"{cat_label} ದಾಖಲಾಗಿದೆ. ಹತ್ತಿರದ ಗುರುತು ತಿಳಿಸಿ — ಉದಾಹರಣೆಗೆ ಶಾಲೆ ಗೇಟ್ ಅಥವಾ ಬಸ್ ನಿಲ್ದಾಣ.",
            "kanglish": f"{cat_label} note aagide. Hatthirada landmark heli — school gate, bus stop athava circle ah?",
            "te-IN": f"{cat_label} నమోదైంది. దగ్గరలోని ల్యాండ్‌మార్క్ చెప్పండి — స్కూల్ గేట్ లేదా బస్ స్టాప్ లాంటిది.",
            "tenglish": f"{cat_label} note aindi. Daggarlo unna landmark cheppandi — school gate leda bus stop ah?",
            "gu-IN": f"{cat_label} નોંધાયું છે. નજીકનું લેન્ડમાર્ક જણાવો — જેમ કે સ્કૂલ ગેટ અથવા બસ સ્ટોપ.",
            "gujlish": f"{cat_label} note thayu. Najik nu landmark batavo — school gate ke bus stop?",
            "en-IN": f"Noted {cat_label} ({severity} severity). Which nearby landmark or gate is this closest to?",
        }
        return prompts.get(lang, prompts["en-IN"])

    prompts = {
        "hi-IN": f"{lm_label} के पास {cat_label} की जानकारी मिल गई है। कृपया GPS लोकेशन लॉक करें या मैप पर पिन चुनें।",
        "hinglish": f"{lm_label} ke paas {cat_label} note ho gaya. Ab GPS location lock karein ya map par pin set karein.",
        "ta-IN": f"{lm_label} அருகில் {cat_label} விவரம் பெறப்பட்டது. GPS இருப்பிடத்தை உறுதி செய்யவும் அல்லது வரைபடத்தில் குறிக்கவும்.",
        "tanglish": f"{lm_label} pakkathula {cat_label} note pannitten. GPS location lock pannunga illa map la pin vainga.",
        "mr-IN": f"{lm_label} जवळ {cat_label} नोंदवले आहे. आता GPS लोकेशन लॉक करा किंवा मॅपवर पिन निवडा.",
        "minglish": f"{lm_label} jawal {cat_label} note jhala. Aata GPS location lock kara kinva map var pin set kara.",
        "kn-IN": f"{lm_label} ಹತ್ತಿರ {cat_label} ದಾಖಲಾಗಿದೆ. ದಯವಿಟ್ಟು GPS ಸ್ಥಳವನ್ನು ಲಾಕ್ ಮಾಡಿ ಅಥವಾ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಮಾಡಿ.",
        "kanglish": f"{lm_label} hatthira {cat_label} note aagide. Eega GPS lock maadi athava map mele pin ittu confirm maadi.",
        "te-IN": f"{lm_label} దగ్గర {cat_label} నమోదైంది. దయచేసి GPS లొకేషన్ లాక్ చేయండి లేదా మ్యాప్‌లో పిన్ పెట్టండి.",
        "tenglish": f"{lm_label} daggara {cat_label} note aindi. Ippudu GPS lock cheyandi leda map meeda pin pettandi.",
        "gu-IN": f"{lm_label} પાસે {cat_label} નોંધાયું છે. કૃપા કરીને GPS લોકેશન લૉક કરો અથવા નકશા પર પિન મૂકો.",
        "gujlish": f"{lm_label} pase {cat_label} note thayu. Have GPS lock karo athva map par pin muko.",
        "en-IN": f"Captured {severity} {cat_label} near {lm_label}. Please lock GPS or drop a pin on the map to check for nearby duplicates.",
    }
    return prompts.get(lang, prompts["en-IN"])


def _localized_messages(
    *,
    language: str,
    base_language: str,
    category: str | None,
    severity: str,
    landmark: str | None,
    low_confidence: bool,
    missing_slots: list[str],
) -> tuple[str | None, str, str, str]:
    """Generate (follow_up_question, tts_reply, tts_speak_text, read_back_summary)."""
    summary = _build_stage5_summary(language, category, severity, landmark)
    speak_summary = (
        summary
        if language == base_language
        else _build_stage5_summary(base_language, category, severity, landmark)
    )

    if low_confidence:
        follow_up = _build_low_confidence_prompt(language, category, missing_slots)
        speak_text = (
            follow_up
            if language == base_language
            else _build_low_confidence_prompt(base_language, category, missing_slots)
        )
        return follow_up, follow_up, speak_text, summary

    if missing_slots:
        follow_up = _build_missing_slot_prompt(
            language, category, severity, landmark, missing_slots
        )
        speak_text = (
            follow_up
            if language == base_language
            else _build_missing_slot_prompt(
                base_language, category, severity, landmark, missing_slots
            )
        )
        return follow_up, follow_up, speak_text, summary

    return None, summary, speak_summary, summary


def format_nearby_prompt(match: dict[str, Any], language: str = "en-IN") -> tuple[str, str]:
    """Return localized (display_prompt, tts_speak_text) for 50m duplicate merge prompt."""
    resolved = normalize_language_hint(language)
    if resolved == "auto":
        resolved = "en-IN"
    base = LANGUAGE_TO_BASE.get(resolved, "en-IN")

    dist = round(match["distance_m"])
    cid = match["complaint_id"]
    short_id = cid.split("-")[-1]
    cat_en = match["category"]
    lm = match["landmark"]

    def render(lang_key: str, ticket_ref: str) -> str:
        cat_loc, _sev, _lm = _localize_terms(lang_key, cat_en, "Medium", lm)
        templates = {
            "hi-IN": f"{dist} मीटर के भीतर पहले से शिकायत {ticket_ref} ({lm} के पास {cat_loc}) दर्ज है। क्या आप अपनी रिपोर्ट इसमें जोड़ना चाहते हैं?",
            "hinglish": f"{dist}m ke andar pehle se complaint {ticket_ref} ({lm} ke paas {cat_loc}) maujood hai. Kya aap apni report ismein merge karna chahenge?",
            "ta-IN": f"{dist} மீட்டருக்குள் ஏற்கனவே புகார் {ticket_ref} ({lm} அருகே {cat_loc}) உள்ளது. உங்கள் தகவலை இதனுடன் இணைக்கவா?",
            "tanglish": f"{dist}m kulla already complaint {ticket_ref} ({lm} pakkathula {cat_loc}) register aagi irukku. Ungaloda report-a ithula merge pannalama?",
            "mr-IN": f"{dist} मीटरच्या आत आधीच तक्रार {ticket_ref} ({lm} जवळ {cat_loc}) नोंदलेली आहे. तुमची माहिती यात जोडायची का?",
            "minglish": f"{dist}m chya aat aadhi pasun takrar {ticket_ref} ({lm} jawal {cat_loc}) nondavleli aahe. Tumchi mahiti yat merge karaychi ka?",
            "kn-IN": f"{dist} ಮೀಟರ್ ಒಳಗೆ ಈಗಾಗಲೇ ದೂರು {ticket_ref} ({lm} ಹತ್ತಿರ {cat_loc}) ದಾಖಲಾಗಿದೆ. ನಿಮ್ಮ ವರದಿಯನ್ನು ಇದಕ್ಕೆ ಸೇರಿಸಲೇ?",
            "kanglish": f"{dist}m olage already duru {ticket_ref} ({lm} hatthira {cat_loc}) ide. Nimma report-anna idakke merge maadbeka?",
            "te-IN": f"{dist} మీటర్ల లోపు ఇప్పటికే ఫిర్యాదు {ticket_ref} ({lm} దగ్గర {cat_loc}) నమోదైంది. మీ నివేదికను ఇందులో కలపాలా?",
            "tenglish": f"{dist}m lopala already complaint {ticket_ref} ({lm} daggara {cat_loc}) undi. Mee report ni deentlo merge cheyyala?",
            "gu-IN": f"{dist} મીટરની અંદર પહેલેથી જ ફરિયાદ {ticket_ref} ({lm} પાસે {cat_loc}) નોંધાયેલી છે. શું તમે તમારી વિગત તેમાં ઉમેરવા માંગો છો?",
            "gujlish": f"{dist}m ni andar pahele thi j fariyad {ticket_ref} ({lm} pase {cat_loc}) chhe. Shu tamare report ema merge karvo chhe?",
            "en-IN": f"An open {cat_loc} report ({ticket_ref}) already exists {dist}m away near {lm}. Would you like to merge your evidence into it?",
        }
        return templates.get(lang_key, templates["en-IN"])

    display_prompt = render(resolved, cid)
    speak_prompt = display_prompt if resolved == base else render(base, short_id)
    return display_prompt, speak_prompt


def parse_voice_report(
    *,
    transcript: str,
    language: str = "auto",
    confidence: float = 1.0,
    current_slots: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Parse multilingual voice report into structured slots, language scores, and TTS replies."""
    slots = dict(current_slots or {})
    detected_lang, lang_conf, base_lang, tts_lang = classify_language(transcript, language)
    low_confidence = confidence < CONFIDENCE_THRESHOLD

    extracted_category = _extract_category_with_ml(transcript)
    extracted_landmark = _extract_landmark(transcript)
    extracted_severity = _extract_severity(transcript, extracted_category or slots.get("category"))
    has_explicit_sev_cue = (
        any(cue in transcript.lower() for cue in (*HIGH_SEVERITY_CUES, *LOW_SEVERITY_CUES))
        or any(cue in transcript for cue in (*HIGH_SEVERITY_CUES, *LOW_SEVERITY_CUES) if not cue.isascii())
    )

    engine_status = get_engine_status()
    if engine_status["gemini_configured"]:
        ai_slots = gemini_parse_voice(
            transcript=transcript,
            language_hint=language,
            current_slots=slots,
        )
        if ai_slots:
            valid_cats = set(CATEGORY_KEYWORDS.keys())
            ai_lang = ai_slots.get("language")
            if isinstance(ai_lang, str) and ai_lang in LANGUAGE_TO_BASE and language == "auto":
                detected_lang = ai_lang
                base_lang = LANGUAGE_TO_BASE[ai_lang]
                tts_lang = base_lang
            if ai_slots.get("category") in valid_cats:
                extracted_category = ai_slots["category"]
            if isinstance(ai_slots.get("landmark"), str):
                cleaned = _clean_landmark_phrase(ai_slots["landmark"])
                if cleaned:
                    extracted_landmark = cleaned
            if not has_explicit_sev_cue and ai_slots.get("severity") in {"High", "Medium", "Low"}:
                extracted_severity = ai_slots["severity"]

    merged_category = extracted_category or slots.get("category")
    merged_landmark = extracted_landmark or slots.get("landmark")
    merged_severity = (
        extracted_severity
        if extracted_category
        or any(cue in transcript.lower() for cue in (*HIGH_SEVERITY_CUES, *LOW_SEVERITY_CUES))
        or any(cue in transcript for cue in (*HIGH_SEVERITY_CUES, *LOW_SEVERITY_CUES) if not cue.isascii())
        else slots.get("severity") or extracted_severity
    )

    if merged_category == "Open Manhole" and merged_severity == "Medium" and not any(
        cue in transcript.lower() for cue in LOW_SEVERITY_CUES
    ):
        merged_severity = "High"

    has_gps = slots.get("latitude") is not None and slots.get("longitude") is not None

    missing_slots: list[str] = []
    if not merged_category:
        missing_slots.append("category")
    if not merged_landmark:
        missing_slots.append("landmark")
    if not has_gps:
        missing_slots.append("gps")

    unclear_part: str | None = None
    if low_confidence:
        unclear_part = "category" if not merged_category else "landmark"

    follow_up, tts_reply, tts_speak_text, summary = _localized_messages(
        language=detected_lang,
        base_language=base_lang,
        category=merged_category,
        severity=merged_severity,
        landmark=merged_landmark,
        low_confidence=low_confidence,
        missing_slots=missing_slots,
    )

    prior_transcript = str(slots.get("raw_transcript") or "").strip()
    combined_transcript = (
        f"{prior_transcript} | {transcript.strip()}"
        if prior_transcript and prior_transcript != transcript.strip()
        else transcript.strip()
    )

    nlu_complete = bool(merged_category and merged_landmark and not low_confidence)
    is_complete = bool(nlu_complete and has_gps)

    return {
        "raw_transcript": combined_transcript,
        "language": detected_lang,
        "base_language": base_lang,
        "language_confidence": lang_conf,
        "tts_lang": tts_lang,
        "tts_speak_text": tts_speak_text,
        "confidence": round(float(confidence), 3),
        "confidence_ok": not low_confidence,
        "low_confidence": low_confidence,
        "unclear_part": unclear_part,
        "extracted": {
            "category": merged_category,
            "severity": merged_severity,
            "landmark": merged_landmark,
            "language": detected_lang,
            "raw_transcript": combined_transcript,
            "latitude": slots.get("latitude"),
            "longitude": slots.get("longitude"),
        },
        "missing_slots": missing_slots,
        "nlu_complete": nlu_complete,
        "is_complete": is_complete,
        "follow_up_question": follow_up,
        "tts_reply": tts_reply,
        "read_back_summary": summary,
        "engine_mode": engine_status["engine"],
        "engine_badge": engine_status["badge"],
    }


def _extract_ticket_id_clue(transcript: str) -> str | None:
    full_match = re.search(r"\bFL[-\s]?(\d{4})[-\s]?(\d{3,5})\b", transcript, flags=re.IGNORECASE)
    if full_match:
        return f"FL-{full_match.group(1)}-{full_match.group(2).zfill(4)}"
    digits_match = re.search(r"\b(\d{4})\b", transcript)
    if digits_match:
        return digits_match.group(1)
    return None


def _render_status_reply(
    lang: str,
    cid: str,
    landmark: str,
    category: str,
    status: str,
    needs_verification: bool,
) -> str:
    cat_loc, _sev, _lm = _localize_terms(lang, category, "Medium", landmark)
    if needs_verification:
        replies = {
            "hi-IN": f"आपकी शिकायत {cid} ({landmark} के पास {cat_loc}) 'Marked Resolved' हो चुकी है। क्या यह समस्या पूरी तरह ठीक हो गई है? कृपया Confirm Fixed या Reopen चुनें।",
            "hinglish": f"Aapki complaint {cid} ({landmark} ke paas {cat_loc}) 'Marked Resolved' mark hui hai. Kya ye samasya poori tarah theek ho gayi? Confirm Fixed ya Reopen tap karein.",
            "ta-IN": f"உங்கள் புகார் {cid} ({landmark} அருகே {cat_loc}) 'Marked Resolved' என குறிக்கப்பட்டுள்ளது. இந்தப் பிரச்சனை இப்போது சரியாகிவிட்டதா? Confirm Fixed அல்லது Reopen தேர்ந்தெடுக்கவும்.",
            "tanglish": f"Unga complaint {cid} ({landmark} pakkathula {cat_loc}) 'Marked Resolved' nu update aagiduchu. Intha problem sari aagiducha? Confirm Fixed illa Reopen pannunga.",
            "mr-IN": f"तुमची तक्रार {cid} ({landmark} जवळ {cat_loc}) 'Marked Resolved' झाली आहे. ही समस्या पूर्णपणे दुरुस्त झाली का? Confirm Fixed किंवा Reopen निवडा.",
            "minglish": f"Tumchi takrar {cid} ({landmark} jawal {cat_loc}) 'Marked Resolved' jhali aahe. Samasya purna thik jhali ka? Confirm Fixed kinva Reopen tap kara.",
            "kn-IN": f"ನಿಮ್ಮ ದೂರು {cid} ({landmark} ಹತ್ತಿರ {cat_loc}) 'Marked Resolved' ಆಗಿದೆ. ಈ ಸಮಸ್ಯೆ ಸಂಪೂರ್ಣವಾಗಿ ಸರಿಹೋಗಿದೆಯೇ? Confirm Fixed ಅಥವಾ Reopen ಆಯ್ಕೆಮಾಡಿ.",
            "kanglish": f"Nimma duru {cid} ({landmark} hatthira {cat_loc}) 'Marked Resolved' aagide. Ee problem poorthi sari aagideya? Confirm Fixed athava Reopen select maadi.",
            "te-IN": f"మీ ఫిర్యాదు {cid} ({landmark} దగ్గర {cat_loc}) 'Marked Resolved' గా గుర్తించబడింది. ఈ సమస్య పూర్తిగా పరిష్కారమైందా? Confirm Fixed లేదా Reopen ఎంచుకోండి.",
            "tenglish": f"Mee complaint {cid} ({landmark} daggara {cat_loc}) 'Marked Resolved' aindi. Ee problem poorthiga fix ainda? Confirm Fixed leda Reopen tap cheyandi.",
            "gu-IN": f"તમારી ફરિયાદ {cid} ({landmark} પાસે {cat_loc}) 'Marked Resolved' થઈ છે. શું આ સમસ્યા સંપૂર્ણપણે ઠીક થઈ ગઈ છે? Confirm Fixed અથવા Reopen પસંદ કરો.",
            "gujlish": f"Tamari fariyad {cid} ({landmark} pase {cat_loc}) 'Marked Resolved' thai chhe. Aa problem barabar thik thai gayo chhe? Confirm Fixed ke Reopen tap karo.",
            "en-IN": f"Your ticket {cid} for {cat_loc} near {landmark} is Marked Resolved. Has this hazard been fixed? Please Confirm Fixed or Reopen with new evidence.",
        }
        return replies.get(lang, replies["en-IN"])

    replies = {
        "hi-IN": f"आपकी शिकायत {cid} ({landmark} के पास {cat_loc}) की वर्तमान स्थिति '{status}' है।",
        "hinglish": f"Aapki complaint {cid} ({landmark} ke paas {cat_loc}) abhi '{status}' stage par hai.",
        "ta-IN": f"உங்கள் புகார் {cid} ({landmark} அருகே {cat_loc}) தற்போது '{status}' நிலையில் உள்ளது.",
        "tanglish": f"Unga complaint {cid} ({landmark} pakkathula {cat_loc}) ippo '{status}' status la irukku.",
        "mr-IN": f"तुमची तक्रार {cid} ({landmark} जवळ {cat_loc}) सध्या '{status}' स्थितीत आहे.",
        "minglish": f"Tumchi takrar {cid} ({landmark} jawal {cat_loc}) sadhya '{status}' stage var aahe.",
        "kn-IN": f"ನಿಮ್ಮ ದೂರು {cid} ({landmark} ಹತ್ತಿರ {cat_loc}) ಪ್ರಸ್ತುತ '{status}' ಹಂತದಲ್ಲಿದೆ.",
        "kanglish": f"Nimma duru {cid} ({landmark} hatthira {cat_loc}) eega '{status}' stage nalli ide.",
        "te-IN": f"మీ ఫిర్యాదు {cid} ({landmark} దగ్గర {cat_loc}) ప్రస్తుతం '{status}' దశలో ఉంది.",
        "tenglish": f"Mee complaint {cid} ({landmark} daggara {cat_loc}) ippudu '{status}' status lo undi.",
        "gu-IN": f"તમારી ફરિયાદ {cid} ({landmark} પાસે {cat_loc}) હાલમાં '{status}' સ્થિતિમાં છે.",
        "gujlish": f"Tamari fariyad {cid} ({landmark} pase {cat_loc}) haal '{status}' stage par chhe.",
        "en-IN": f"Your complaint {cid} for {cat_loc} near {landmark} is currently '{status}'.",
    }
    return replies.get(lang, replies["en-IN"])


def parse_status_query(
    *,
    transcript: str,
    complaints: list[dict[str, Any]],
    language: str = "auto",
    complaint_id: str | None = None,
) -> dict[str, Any]:
    """Match a spoken status inquiry to a complaint and return localized display + TTS text."""
    detected_lang, lang_conf, base_lang, tts_lang = classify_language(transcript, language)
    engine_status = get_engine_status()

    if not complaints:
        empty_msgs = {
            "hi-IN": "अभी तक कोई शिकायत दर्ज नहीं है। कृपया 'Speak to Report' से नई शिकायत दर्ज करें।",
            "hinglish": "Abhi tak koi complaint darj nahi hai. Bolkar nayi report submit karein.",
            "ta-IN": "இதுவரை எந்த புகாரும் பதிவு செய்யப்படவில்லை. புதிய புகார் பதிவு செய்ய 'Speak to Report' பயன்படுத்தவும்.",
            "tanglish": "Innum entha complaint-um register aagala. Pudhu report submit pannunga.",
            "mr-IN": "अजून कोणतीही तक्रार नोंदवलेली नाही. नवीन तक्रार नोंदवण्यासाठी 'Speak to Report' वापरा.",
            "minglish": "Ajun kontihi takrar nondavleli nahi. Navi report submit kara.",
            "kn-IN": "ಇದುವರೆಗೆ ಯಾವುದೇ ದೂರು ದಾಖಲಾಗಿಲ್ಲ. ಹೊಸ ದೂರು ನೀಡಲು 'Speak to Report' ಬಳಸಿ.",
            "kanglish": "Innu yava duru register aagilla. Hosa report submit maadi.",
            "te-IN": "ఇప్పటివరకు ఏ ఫిర్యాదు నమోదు కాలేదు. కొత్త ఫిర్యాదు కోసం 'Speak to Report' ఉపయోగించండి.",
            "tenglish": "Ipudu varaku complaint emi register avvaledu. Kotta report submit cheyandi.",
            "gu-IN": "હજુ સુધી કોઈ ફરિયાદ નોંધાયેલી નથી. નવી ફરિયાદ માટે 'Speak to Report' વાપરો.",
            "gujlish": "Haju sudhi koi fariyad nathi. Navi report submit karo.",
            "en-IN": "No complaints are logged yet. Use Speak to Report to file a road hazard.",
        }
        msg = empty_msgs.get(detected_lang, empty_msgs["en-IN"])
        speak_msg = empty_msgs.get(base_lang, msg)
        return {
            "language": detected_lang,
            "base_language": base_lang,
            "language_confidence": lang_conf,
            "tts_lang": tts_lang,
            "tts_speak_text": speak_msg,
            "matched_complaint": None,
            "needs_verification": False,
            "tts_reply": msg,
            "engine_mode": engine_status["engine"],
        }

    selected: dict[str, Any] | None = None

    if complaint_id:
        for item in complaints:
            if item["complaint_id"].upper() == complaint_id.strip().upper():
                selected = item
                break

    if selected is None:
        id_clue = _extract_ticket_id_clue(transcript)
        if id_clue:
            for item in complaints:
                if item["complaint_id"].upper() == id_clue.upper() or item["complaint_id"].endswith(id_clue):
                    selected = item
                    break

    if selected is None:
        cat_clue = _extract_category(transcript)
        lm_clue = _extract_landmark(transcript)
        if lm_clue:
            lm_lower = lm_clue.lower()
            for item in complaints:
                if lm_lower in item["landmark"].lower() or item["landmark"].lower() in lm_lower:
                    selected = item
                    break
        if selected is None and cat_clue:
            for item in complaints:
                if item["category"] == cat_clue:
                    selected = item
                    break

    if selected is None:
        selected = max(complaints, key=lambda c: c["created_at"])

    cid = selected["complaint_id"]
    short_id = cid.split("-")[-1]
    status = selected["status"]
    landmark = selected["landmark"]
    category = selected["category"]
    needs_verification = status == "Marked Resolved"

    display_reply = _render_status_reply(
        detected_lang, cid, landmark, category, status, needs_verification
    )
    speak_reply = (
        _render_status_reply(detected_lang, short_id, landmark, category, status, needs_verification)
        if detected_lang == base_lang
        else _render_status_reply(base_lang, short_id, landmark, category, status, needs_verification)
    )

    return {
        "language": detected_lang,
        "base_language": base_lang,
        "language_confidence": lang_conf,
        "tts_lang": tts_lang,
        "tts_speak_text": speak_reply,
        "matched_complaint": selected,
        "needs_verification": needs_verification,
        "tts_reply": display_reply,
        "engine_mode": engine_status["engine"],
    }
