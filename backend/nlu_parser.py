"""Multilingual NLU engine (Hindi, Tamil, English, Hinglish, Tanglish) and 50m Haversine deduplication."""

from __future__ import annotations

import json
import math
import os
import re
from difflib import SequenceMatcher
from typing import Any

import httpx

EARTH_RADIUS_METERS = 6_371_000.0
CONFIDENCE_THRESHOLD = 0.65

# Ordered by specificity so multi-word/specific hazards match before generic terms.
CATEGORY_KEYWORDS: dict[str, tuple[str, ...]] = {
    "Open Manhole": (
        "open manhole",
        "manhole open",
        "manhole cover",
        "missing cover",
        "uncovered drain",
        "open drain",
        "sewer hole",
        "open sewer",
        "open gutter",
        "manhole",
        "manhole moodi",
        "moodi illa",
        "moodi thirandhirukku",
        "saakkadai moodi",
        "drainage open",
        "gutter open",
        "manithakuzhi",
        "மனிதக் குழி",
        "மனிதக்குழி",
        "மூடி திறந்த",
        "மூடி இல்லை",
        "திறந்த சாக்கடை",
        "சாக்கடை மூடி",
        "manhole khula",
        "gutter khula",
        "dhakkan nahi",
        "dhakkan gayab",
        "dhakkan khula",
        "naali khuli",
        "nala khula",
        "chamber khula",
        "मैनहोल",
        "गटर खुला",
        "ढक्कन नहीं",
        "ढक्कन खुला",
        "नाली खुली",
        "खुला नाला",
    ),
    "Broken Road Edge": (
        "broken road edge",
        "road edge",
        "eroded edge",
        "shoulder collapsed",
        "road collapsed",
        "caved in",
        "road caved",
        "curb broken",
        "footpath broken",
        "pavement broken",
        "road side broken",
        "road side edge",
        "road oram",
        "oram odanju",
        "road odanju",
        "karai odanju",
        "pakkam odanju",
        "footpath odanju",
        "road idinju",
        "oram idinju",
        "சாலை ஓரம்",
        "ரோடு ஓரம்",
        "ஓரம் உடைஞ்சு",
        "உடைஞ்சு போச்சு",
        "நடைபாதை",
        "சாலை விளிம்பு",
        "road ka kinara",
        "sadak ka kinara",
        "kinara toota",
        "kinar toot",
        "edge toota",
        "footpath toota",
        "patari tooti",
        "sadak dhans",
        "road dhas",
        "सड़क का किनारा",
        "किनारा टूटा",
        "सड़क धंस",
        "फुटपाथ टूटा",
        "पटरी टूटी",
    ),
    "Waterlogging": (
        "waterlogging",
        "water logging",
        "waterlogged",
        "stagnant water",
        "standing water",
        "flooded",
        "flooding",
        "rainwater",
        "drainage overflow",
        "water overflow",
        "submerged",
        "knee deep water",
        "thanni nikkuthu",
        "thanni thengi",
        "thanni katti",
        "thanni pogala",
        "mazhai thanni",
        "thanni irukku",
        "vellam",
        "drainage thanni",
        "தண்ணீர் தேங்கி",
        "தண்ணீர் நிற்குது",
        "தண்ணீர் தேக்கம்",
        "மழை நீர்",
        "வெள்ளம்",
        "நீர் தேக்கம்",
        "paani bhara",
        "paani jama",
        "paani bhar gaya",
        "jal bharav",
        "baarish ka paani",
        "paani ruka",
        "paani khada",
        "पानी भरा",
        "पानी जमा",
        "जलभराव",
        "जल भराव",
        "बारिश का पानी",
        "पानी खड़ा",
    ),
    "Streetlight": (
        "streetlight",
        "street light",
        "lamp post",
        "lamppost",
        "light not working",
        "lights out",
        "no light",
        "bulb fused",
        "dark road",
        "pitch dark",
        "theru vilakku",
        "vilakku eriyala",
        "light eriyala",
        "light work aagala",
        "light illa",
        "irutta irukku",
        "bulb poiduchu",
        "தெருவிளக்கு",
        "தெரு விளக்கு",
        "விளக்கு எரியவில்லை",
        "விளக்கு எரியல",
        "லைட் எரியல",
        "மின்விளக்கு",
        "இருட்டா இருக்கு",
        "light band",
        "batti band",
        "light kharab",
        "light nahi",
        "andhera",
        "khamba band",
        "bulb fuse",
        "स्ट्रीट लाइट",
        "सड़क की लाइट",
        "बत्ती बंद",
        "लाइट खराब",
        "अंधेरा",
        "रोशनी नहीं",
    ),
    "Pothole": (
        "pothole",
        "pot hole",
        "deep hole",
        "road hole",
        "crater",
        "pit on road",
        "damaged road",
        "kuzhi",
        "kuli",
        "pallam",
        "periya kuzhi",
        "chinna kuzhi",
        "thar peyarnthu",
        "குழி",
        "பள்ளம்",
        "பெரிய குழி",
        "சின்ன குழி",
        "சாலை குழி",
        "gaddha",
        "gadda",
        "khadda",
        "gadha",
        "bada gaddha",
        "गड्ढा",
        "गड्डा",
        "खड्डा",
        "गड्ढे",
    ),
}

FUZZY_CATEGORY_TOKENS: dict[str, tuple[str, ...]] = {
    "Open Manhole": ("manhole", "manithakuzhi", "saakkadai", "dhakkan"),
    "Broken Road Edge": ("footpath", "pavement", "collapsed", "eroded", "kinara"),
    "Waterlogging": ("waterlogging", "waterlogged", "flooded", "stagnant", "vellam"),
    "Streetlight": ("streetlight", "lamppost", "vilakku", "andhera"),
    "Pothole": ("pothole", "crater", "gaddha", "khadda", "pallam", "kuzhi"),
}

HIGH_SEVERITY_CUES: tuple[str, ...] = (
    "deep",
    "huge",
    "massive",
    "severe",
    "dangerous",
    "critical",
    "urgent",
    "emergency",
    "accident",
    "fatal",
    "major",
    "very big",
    "knee deep",
    "skid",
    "falling",
    "school",
    "hospital",
    "two-wheeler",
    "periya",
    "romba",
    "aazham",
    "aazhama",
    "abathu",
    "vizhura",
    "vizhundhu",
    "udane",
    "mosam",
    "bayangaram",
    "பெரிய",
    "ரொம்ப",
    "ஆழமான",
    "ஆழம்",
    "ஆபத்து",
    "விபத்து",
    "அவசரம்",
    "பள்ளி",
    "மருத்துவமனை",
    "bada",
    "badi",
    "gehra",
    "gehri",
    "khatarnak",
    "bohot",
    "bahut",
    "zyada",
    "turant",
    "gambhir",
    "बड़ा",
    "बड़ी",
    "गहरा",
    "गहरी",
    "खतरनाक",
    "बहुत",
    "ज्यादा",
    "दुर्घटना",
    "तुरंत",
    "स्कूल",
    "अस्पताल",
)

LOW_SEVERITY_CUES: tuple[str, ...] = (
    "small",
    "minor",
    "slight",
    "little",
    "tiny",
    "shallow",
    "flickering",
    "dim",
    "chinna",
    "konjam",
    "lesa",
    "சின்ன",
    "சிறிய",
    "கொஞ்சம்",
    "லேசான",
    "chota",
    "choti",
    "thoda",
    "halka",
    "mamuli",
    "छोटा",
    "छोटी",
    "थोड़ा",
    "हल्का",
    "मामूली",
)

MEDIUM_SEVERITY_CUES: tuple[str, ...] = (
    "medium",
    "moderate",
    "normal",
    "average",
    "madhyam",
    "naduthara",
)

TANGLISH_MARKERS: frozenset[str] = frozenset(
    {
        "inga",
        "anga",
        "pakkathula",
        "pakkam",
        "irukku",
        "irukke",
        "periya",
        "chinna",
        "kuzhi",
        "kuli",
        "pallam",
        "thanni",
        "nikkuthu",
        "thengi",
        "ennoda",
        "enna",
        "aachu",
        "aaguthu",
        "aagala",
        "eriyala",
        "vilakku",
        "theru",
        "odanju",
        "poitu",
        "pochu",
        "kitta",
        "munnaadi",
        "ethirla",
        "veliya",
        "romba",
        "konjam",
        "illa",
        "illai",
        "pannunga",
        "vizhuranga",
        "saakkadai",
        "moodi",
        "oru",
    }
)

HINGLISH_MARKERS: frozenset[str] = frozenset(
    {
        "yahan",
        "wahan",
        "paas",
        "samne",
        "bahar",
        "peeche",
        "hai",
        "hain",
        "hua",
        "huan",
        "meri",
        "mera",
        "hamara",
        "kya",
        "ka",
        "ke",
        "ki",
        "pe",
        "par",
        "mein",
        "bada",
        "badi",
        "chota",
        "gehra",
        "gaddha",
        "gadda",
        "khadda",
        "paani",
        "bhara",
        "jama",
        "khula",
        "dhakkan",
        "naali",
        "sadak",
        "kinara",
        "toota",
        "toot",
        "band",
        "andhera",
        "kharab",
        "bohot",
        "bahut",
        "raat",
        "ek",
        "nahi",
        "bilkul",
        "rehta",
        "gaya",
    }
)

LANDMARK_KEYWORDS: tuple[str, ...] = (
    "school gate",
    "school entrance",
    "main gate",
    "bus stop",
    "bus stand",
    "bus depot",
    "metro station",
    "metro exit",
    "railway station",
    "train station",
    "temple",
    "mandir",
    "kovil",
    "church",
    "mosque",
    "hospital",
    "clinic",
    "college",
    "university",
    "school",
    "market",
    "bazaar",
    "junction",
    "signal",
    "circle",
    "roundtana",
    "flyover",
    "bridge",
    "subway",
    "park",
    "auto stand",
    "petrol bunk",
    "petrol pump",
    "police station",
    "post office",
    "cross road",
    "main road",
)

# Strip trailing/leading filler words around extracted landmarks
FILLER_WORDS: frozenset[str] = frozenset(
    {
        "yahan",
        "wahan",
        "inga",
        "anga",
        "there",
        "here",
        "ek",
        "oru",
        "a",
        "an",
        "the",
        "is",
        "are",
        "hai",
        "irukku",
        "there's",
        "near",
        "by",
        "opposite",
        "outside",
        "inside",
        "beside",
        "around",
        "at",
        "on",
        "in",
        "ke",
        "ka",
        "ki",
        "par",
        "pe",
        "mein",
        "la",
        "le",
        "पर",
        "में",
        "को",
        "से",
        "का",
        "की",
        "के",
        "यहाँ",
        "वहाँ",
        "इधर",
        "இங்கே",
        "அங்கே",
        "ஒரு",
    }
)

LANGUAGE_TO_TTS: dict[str, str] = {
    "hi-IN": "hi-IN",
    "hinglish": "hi-IN",
    "ta-IN": "ta-IN",
    "tanglish": "ta-IN",
    "en-IN": "en-IN",
}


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
        "en": "en-IN",
        "en-in": "en-IN",
        "en-us": "en-IN",
        "en-gb": "en-IN",
        "english": "en-IN",
        "hinglish": "hinglish",
        "tanglish": "tanglish",
    }
    return mapping.get(raw, "auto")


def detect_language(transcript: str, language_hint: str | None = "auto") -> str:
    """Detect Hindi, Tamil, Hinglish, Tanglish, or Indian English from script and tokens."""
    hint = normalize_language_hint(language_hint)
    text = transcript.strip()

    has_devanagari = bool(re.search(r"[\u0900-\u097F]", text))
    has_tamil = bool(re.search(r"[\u0B80-\u0BFF]", text))

    if has_devanagari:
        return "hi-IN"
    if has_tamil:
        return "ta-IN"

    words = set(re.findall(r"[a-z]+", text.lower()))
    tanglish_hits = len(words & TANGLISH_MARKERS)
    hinglish_hits = len(words & HINGLISH_MARKERS)

    if hint == "tanglish":
        return "tanglish"
    if hint == "hinglish":
        return "hinglish"

    if hint == "ta-IN":
        return "tanglish" if tanglish_hits > 0 else "ta-IN"
    if hint == "hi-IN":
        return "hinglish" if hinglish_hits > 0 else "hi-IN"
    if hint == "en-IN":
        if tanglish_hits >= 2 and tanglish_hits > hinglish_hits:
            return "tanglish"
        if hinglish_hits >= 2 and hinglish_hits > tanglish_hits:
            return "hinglish"
        return "en-IN"

    # Auto-detect Latin code-switching vs English
    if tanglish_hits > 0 and tanglish_hits >= hinglish_hits:
        return "tanglish"
    if hinglish_hits > 0 and hinglish_hits > tanglish_hits:
        return "hinglish"
    return "en-IN"


def _extract_category(text: str) -> str | None:
    lowered = text.lower()
    # Exact / phrase priority check
    for category, keywords in CATEGORY_KEYWORDS.items():
        for kw in keywords:
            if re.search(r"[a-z]", kw):
                if re.search(rf"(?<![a-z]){re.escape(kw)}(?![a-z])", lowered):
                    return category
            elif kw in text:
                return category

    # Fuzzy fallback for noisy STT tokens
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


def _extract_severity(text: str, category: str | None) -> str:
    lowered = text.lower()
    for cue in HIGH_SEVERITY_CUES:
        if re.search(r"[a-z]", cue):
            if re.search(rf"(?<![a-z]){re.escape(cue)}(?![a-z])", lowered):
                return "High"
        elif cue in text:
            return "High"

    for cue in LOW_SEVERITY_CUES:
        if re.search(r"[a-z]", cue):
            if re.search(rf"(?<![a-z]){re.escape(cue)}(?![a-z])", lowered):
                return "Low"
        elif cue in text:
            return "Low"

    for cue in MEDIUM_SEVERITY_CUES:
        if re.search(rf"(?<![a-z]){re.escape(cue)}(?![a-z])", lowered):
            return "Medium"

    if category == "Open Manhole":
        return "High"
    return "Medium"


def _clean_landmark_phrase(raw_phrase: str) -> str | None:
    cleaned = re.sub(r"[,.;!?]+", " ", raw_phrase).strip()
    tokens = cleaned.split()
    while tokens and tokens[0].lower() in FILLER_WORDS:
        tokens.pop(0)
    while tokens and tokens[-1].lower() in FILLER_WORDS:
        tokens.pop()

    if not tokens:
        return None

    # Limit to a concise landmark span (up to 6 words)
    if len(tokens) > 6:
        tokens = tokens[:6]

    candidate = " ".join(tokens).strip()
    if len(candidate) < 3:
        return None

    # Avoid returning pure hazard or generic road nouns as landmarks
    lowered = candidate.lower()
    non_landmarks = {
        "pothole",
        "manhole",
        "streetlight",
        "waterlogging",
        "gaddha",
        "kuzhi",
        "pallam",
        "thanni",
        "paani",
        "road",
        "sadak",
        "street",
        "highway",
        "lane",
        "सड़क",
        "रोड",
        "சாலை",
        "ரோடு",
    }
    if lowered in non_landmarks:
        return None

    if re.search(r"[\u0900-\u097F\u0B80-\u0BFF]", candidate):
        return candidate
    return " ".join(part if part.isupper() else part.capitalize() for part in candidate.split())


def _extract_landmark(text: str) -> str | None:
    # 1. Hinglish / Hindi postpositions: "<landmark> ke paas / ke samne / ke bahar / ke peeche"
    hinglish_post = re.search(
        r"(?:yahan|wahan|idhar|udhar)?\s*([a-zA-Z0-9\s\.\-]{3,50}?)\s+"
        r"(?:ke\s+paas|ke\s+samne|ke\s+saamne|ke\s+bahar|ke\s+peeche|ke\s+nazdeek|ke\s+bagal)\b",
        text,
        flags=re.IGNORECASE,
    )
    if hinglish_post:
        candidate = _clean_landmark_phrase(hinglish_post.group(1))
        if candidate:
            return candidate

    hindi_post = re.search(
        r"(?:यहाँ|यहां|वहाँ|वहां)?\s*([\u0900-\u097FA-Za-z0-9\s\-]{3,50}?)\s+"
        r"(?:के\s+पास|के\s+सामने|के\s+बाहर|के\s+पीछे|के\s+नजदीक)",
        text,
    )
    if hindi_post:
        candidate = _clean_landmark_phrase(hindi_post.group(1))
        if candidate:
            return candidate

    # 2. Tanglish / Tamil postpositions: "<landmark> pakkathula / munnaadi / ethirla / kitta / veliya"
    tanglish_post = re.search(
        r"(?:inga|anga)?\s*([a-zA-Z0-9\s\.\-]{3,50}?)\s+"
        r"(?:pakkathula|pakkathla|munnaadi|munnadi|ethirla|edhirla|kitta|veliya|veliye)\b",
        text,
        flags=re.IGNORECASE,
    )
    if tanglish_post:
        candidate = _clean_landmark_phrase(tanglish_post.group(1))
        if candidate:
            return candidate

    tamil_post = re.search(
        r"(?:இங்கே|அங்கே)?\s*([\u0B80-\u0BFFA-Za-z0-9\s\-]{3,50}?)\s+"
        r"(?:பக்கத்தில்|பக்கத்துல|பக்கம்|முன்னால்|முன்னாடி|முன்பு|எதிரே|எதிரில்|எதிர்ல|அருகில்|அருகே|வெளியே)",
        text,
    )
    if tamil_post:
        candidate = _clean_landmark_phrase(tamil_post.group(1))
        if candidate:
            return candidate

    # 3. English prepositions: "near / opposite / outside / beside / in front of / behind / at <landmark>"
    english_prep = re.search(
        r"\b(?:near|opposite|outside|beside|behind|in\s+front\s+of|next\s+to|at)\s+"
        r"(?:the\s+)?([a-zA-Z0-9\s\.\-]{3,50}?)"
        r"(?=\s+(?:there|is|are|was|has|have|with|without|causing|blocking|and|on|which|where)\b|[,.;!?]|$)",
        text,
        flags=re.IGNORECASE,
    )
    if english_prep:
        candidate = _clean_landmark_phrase(english_prep.group(1))
        if candidate:
            return candidate

    # 4. Known civic landmark noun fallback (e.g., "Panagal Park Signal" or "school gate")
    lowered = text.lower()
    for kw in LANDMARK_KEYWORDS:
        match = re.search(
            rf"(?:[a-z0-9]+\s+){{0,2}}{re.escape(kw)}(?:\s+(?:gate|exit|entrance|road|stop|corner))?",
            lowered,
        )
        if match:
            candidate = _clean_landmark_phrase(match.group(0))
            if candidate:
                return candidate

    return None


def _localized_messages(
    *,
    language: str,
    category: str | None,
    severity: str,
    landmark: str | None,
    low_confidence: bool,
    missing_slots: list[str],
) -> tuple[str | None, str, str]:
    """Generate (follow_up_question, tts_reply, read_back_summary) in the citizen's language."""
    cat_label = category or "Road Hazard"
    lm_label = landmark or "this location"

    # Localized read-back confirmation summary (Stage 5)
    if language == "hi-IN":
        summary = (
            f"शिकायत सारांश: {lm_label} के पास {severity} प्राथमिकता वाली "
            f"{cat_label} समस्या दर्ज की जा रही है। पुष्टि करने के लिए 'Confirm' बोलें या टैप करें।"
        )
    elif language == "hinglish":
        summary = (
            f"Complaint summary: {lm_label} ke paas {severity} priority {cat_label} "
            f"report ready hai. Confirm karne ke liye 'Confirm' bolein ya tap karein."
        )
    elif language == "ta-IN":
        summary = (
            f"புகார் சுருக்கம்: {lm_label} அருகில் {severity} முன்னுரிமை கொண்ட "
            f"{cat_label} புகார் தயாராக உள்ளது. உறுதிப்படுத்த 'Confirm' சொல்லவும் அல்லது தட்டவும்."
        )
    elif language == "tanglish":
        summary = (
            f"Complaint summary: {lm_label} pakkathula {severity} priority {cat_label} "
            f"report ready-a irukku. Confirm panna 'Confirm' sollunga illa tap pannunga."
        )
    else:
        summary = (
            f"Report summary: {severity} severity {cat_label} near {lm_label}. "
            f"Say 'Confirm' or tap Confirm to submit your ticket."
        )

    # Low-confidence partial-repeat guardrail (Stage 2)
    if low_confidence:
        if "category" in missing_slots:
            prompts = {
                "hi-IN": "आवाज़ साफ नहीं थी। कृपया सिर्फ समस्या का नाम दोबारा बोलें (जैसे गड्ढा, पानी, या स्ट्रीट लाइट)?",
                "hinglish": "Traffic noise ki wajah se awaaz unclear thi. Sirf hazard type dobara boliye (pothole, paani, ya streetlight)?",
                "ta-IN": "சத்தம் அதிகமாக இருந்தது. சாலையில் உள்ள பிரச்சனையை மட்டும் மீண்டும் சொல்லவும்?",
                "tanglish": "Traffic satham konjam jasthiya irukku. Enna problem nu mattum thirumba sollunga?",
                "en-IN": "Traffic noise made that unclear. Could you repeat just the hazard type (e.g., pothole or open manhole)?",
            }
        else:
            prompts = {
                "hi-IN": f"{cat_label} नोट कर लिया है। कृपया सिर्फ पास की जगह या लैंडमार्क का नाम दोबारा बोलें?",
                "hinglish": f"{cat_label} note ho gaya hai. Awaaz unclear thi — sirf paas ka landmark ya jagah dobara boliye?",
                "ta-IN": f"{cat_label} பதிவு செய்யப்பட்டது. அருகிலுள்ள அடையாள இடத்தை மட்டும் மீண்டும் சொல்லவும்?",
                "tanglish": f"{cat_label} note pannitten. Satham jasthi — pakkathula irukkara landmark mattum thirumba sollunga?",
                "en-IN": f"Got {cat_label}. Background noise made the location unclear — could you repeat just the landmark?",
            }
        follow_up = prompts.get(language, prompts["en-IN"])
        return follow_up, follow_up, summary

    # Targeted follow-up only for missing required slots (Stage 3)
    if "category" in missing_slots:
        prompts = {
            "hi-IN": "सड़क पर किस तरह की समस्या है — गड्ढा, जलभराव, खुला मैनहोल, टूटा किनारा, या स्ट्रीट लाइट?",
            "hinglish": "Road par exact kya problem hai — pothole, paani bhara hai, open manhole, ya streetlight band hai?",
            "ta-IN": "சாலையில் என்ன பிரச்சனை — குழி, தண்ணீர் தேக்கம், திறந்த சாக்கடை, அல்லது தெருவிளக்கு?",
            "tanglish": "Road la enna problem — pothole, thanni, open manhole, illa streetlight ah?",
            "en-IN": "What road hazard is it — pothole, waterlogging, open manhole, broken road edge, or streetlight?",
        }
        follow_up = prompts.get(language, prompts["en-IN"])
        return follow_up, follow_up, summary

    if "landmark" in missing_slots:
        prompts = {
            "hi-IN": f"{cat_label} नोट किया गया। कृपया पास की कोई पहचान बताएं (जैसे स्कूल गेट या बस स्टॉप)?",
            "hinglish": f"{cat_label} note ho gaya. Paas ka koi landmark bataiye (jaise school gate ya bus stop)?",
            "ta-IN": f"{cat_label} பதிவு செய்யப்பட்டது. அருகிலுள்ள முக்கிய இடத்தை சொல்லவும் (உதாரணம்: பள்ளி வாசல் அல்லது பஸ் ஸ்டாப்)?",
            "tanglish": f"{cat_label} note pannitten. Pakkathula enna landmark irukku — school gate, bus stop illa main signal ah?",
            "en-IN": f"Noted {cat_label} ({severity} severity). Which nearby landmark or gate is this closest to?",
        }
        follow_up = prompts.get(language, prompts["en-IN"])
        return follow_up, follow_up, summary

    if "gps" in missing_slots:
        prompts = {
            "hi-IN": f"{lm_label} के पास {cat_label} की जानकारी मिल गई है। कृपया GPS लोकेशन लॉक करें या मैप पिन चुनें।",
            "hinglish": f"{lm_label} ke paas {cat_label} note ho gaya. Ab GPS location lock karein ya map par pin set karein.",
            "ta-IN": f"{lm_label} அருகில் {cat_label} விவரம் பெறப்பட்டது. தயவுசெய்து GPS இருப்பிடத்தை உறுதி செய்யவும்.",
            "tanglish": f"{lm_label} pakkathula {cat_label} note pannitten. GPS location lock pannunga illa map la pin vainga.",
            "en-IN": f"Captured {severity} {cat_label} near {lm_label}. Please lock GPS or drop a pin on the map to check for nearby duplicates.",
        }
        follow_up = prompts.get(language, prompts["en-IN"])
        return follow_up, follow_up, summary

    return None, summary, summary


def _optional_gemini_extract(transcript: str, language: str) -> dict[str, Any] | None:
    """Optionally refine slot extraction via Gemini if GEMINI_API_KEY is configured."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    prompt = (
        "Extract structured civic road-damage fields from this Indian multilingual voice transcript. "
        "Return ONLY valid JSON with keys: category (one of: Pothole, Waterlogging, Open Manhole, "
        "Broken Road Edge, Streetlight, or null), severity (High, Medium, Low), landmark (string or null).\n"
        f"Language: {language}\n"
        f"Transcript: {transcript}"
    )
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-2.0-flash:generateContent?key={api_key}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.0, "responseMimeType": "application/json"},
    }
    try:
        with httpx.Client(timeout=4.0) as client:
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


def parse_voice_report(
    *,
    transcript: str,
    language: str = "auto",
    confidence: float = 1.0,
    current_slots: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Parse multilingual voice report into structured complaint slots, confidence flags, and TTS replies."""
    slots = dict(current_slots or {})
    detected_lang = detect_language(transcript, language)
    tts_lang = LANGUAGE_TO_TTS.get(detected_lang, "en-IN")
    low_confidence = confidence < CONFIDENCE_THRESHOLD

    extracted_category = _extract_category(transcript)
    extracted_landmark = _extract_landmark(transcript)
    extracted_severity = _extract_severity(transcript, extracted_category or slots.get("category"))

    # Optional Gemini enhancement when API key is configured; safely falls back to local rules
    engine_status = get_engine_status()
    if engine_status["gemini_configured"] and (not extracted_category or not extracted_landmark):
        ai_slots = _optional_gemini_extract(transcript, detected_lang)
        if ai_slots:
            valid_cats = set(CATEGORY_KEYWORDS.keys())
            if not extracted_category and ai_slots.get("category") in valid_cats:
                extracted_category = ai_slots["category"]
            if not extracted_landmark and isinstance(ai_slots.get("landmark"), str):
                cleaned = _clean_landmark_phrase(ai_slots["landmark"])
                if cleaned:
                    extracted_landmark = cleaned
            if ai_slots.get("severity") in {"High", "Medium", "Low"}:
                extracted_severity = ai_slots["severity"]

    # Preserve previously captured slots during partial-repeat / multi-turn slot filling
    merged_category = extracted_category or slots.get("category")
    merged_landmark = extracted_landmark or slots.get("landmark")
    merged_severity = (
        extracted_severity
        if extracted_category or any(
            cue in transcript.lower() for cue in (*HIGH_SEVERITY_CUES, *LOW_SEVERITY_CUES)
        )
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

    follow_up, tts_reply, summary = _localized_messages(
        language=detected_lang,
        category=merged_category,
        severity=merged_severity,
        landmark=merged_landmark,
        low_confidence=low_confidence,
        missing_slots=missing_slots,
    )

    # Combine prior transcript cleanly if user answered a follow-up turn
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
        "tts_lang": tts_lang,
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


def parse_status_query(
    *,
    transcript: str,
    complaints: list[dict[str, Any]],
    language: str = "auto",
    complaint_id: str | None = None,
) -> dict[str, Any]:
    """Match a spoken status inquiry to the relevant complaint and return a localized TTS summary."""
    detected_lang = detect_language(transcript, language)
    tts_lang = LANGUAGE_TO_TTS.get(detected_lang, "en-IN")
    engine_status = get_engine_status()

    if not complaints:
        no_ticket_msgs = {
            "hi-IN": "अभी तक कोई शिकायत दर्ज नहीं है। कृपया रिपोर्ट स्क्रीन से नई शिकायत दर्ज करें।",
            "hinglish": "Abhi tak koi complaint darj nahi hai. Nayi report speak karke submit karein.",
            "ta-IN": "இதுவரை எந்த புகாரும் பதிவு செய்யப்படவில்லை.",
            "tanglish": "Innum entha complaint-um register aagala. Pudhu report submit pannunga.",
            "en-IN": "No complaints are logged yet. Use Speak to Report to file a road hazard.",
        }
        msg = no_ticket_msgs.get(detected_lang, no_ticket_msgs["en-IN"])
        return {
            "language": detected_lang,
            "tts_lang": tts_lang,
            "matched_complaint": None,
            "needs_verification": False,
            "tts_reply": msg,
            "engine_mode": engine_status["engine"],
        }

    selected: dict[str, Any] | None = None

    # 1. Explicit complaint_id argument
    if complaint_id:
        for item in complaints:
            if item["complaint_id"].upper() == complaint_id.strip().upper():
                selected = item
                break

    # 2. Ticket ID or trailing 4 digits spoken in transcript
    if selected is None:
        id_clue = _extract_ticket_id_clue(transcript)
        if id_clue:
            for item in complaints:
                if item["complaint_id"].upper() == id_clue.upper() or item["complaint_id"].endswith(id_clue):
                    selected = item
                    break

    # 3. Category or landmark clue spoken in transcript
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

    # 4. Default to user's latest complaint by created_at
    if selected is None:
        selected = max(complaints, key=lambda c: c["created_at"])

    cid = selected["complaint_id"]
    status = selected["status"]
    landmark = selected["landmark"]
    category = selected["category"]
    needs_verification = status == "Marked Resolved"

    if needs_verification:
        replies = {
            "hi-IN": (
                f"आपकी शिकायत {cid} ({landmark} के पास {category}) को नगर निगम ने 'Marked Resolved' किया है। "
                f"क्या सड़क सच में ठीक हो गई है? कृपया Confirm Fixed या Reopen चुनें।"
            ),
            "hinglish": (
                f"Aapki complaint {cid} ({landmark} ke paas {category}) ko 'Marked Resolved' mark kiya gaya hai. "
                f"Kya kaam sach mein poora ho gaya? Confirm Fixed ya Reopen tap karein."
            ),
            "ta-IN": (
                f"உங்கள் புகார் {cid} ({landmark} அருகே {category}) 'Marked Resolved' என குறிக்கப்பட்டுள்ளது. "
                f"சாலை உண்மையில் சரிசெய்யப்பட்டதா? Confirm Fixed அல்லது Reopen தேர்ந்தெடுக்கவும்."
            ),
            "tanglish": (
                f"Unga complaint {cid} ({landmark} pakkathula {category}) 'Marked Resolved' nu update aagiduchu. "
                f"Road unmaiyave sari aagiducha? Confirm Fixed illa Reopen pannunga."
            ),
            "en-IN": (
                f"Your ticket {cid} for the {category} near {landmark} is marked resolved by the municipal team. "
                f"Has this hazard actually been fixed? Please confirm fixed or reopen with new evidence."
            ),
        }
    else:
        replies = {
            "hi-IN": f"आपकी शिकायत {cid} ({landmark} के पास {category}) की वर्तमान स्थिति '{status}' है।",
            "hinglish": f"Aapki complaint {cid} ({landmark} ke paas {category}) abhi '{status}' stage par hai.",
            "ta-IN": f"உங்கள் புகார் {cid} ({landmark} அருகே {category}) தற்போது '{status}' நிலையில் உள்ளது.",
            "tanglish": f"Unga complaint {cid} ({landmark} pakkathula {category}) ippo '{status}' status la irukku.",
            "en-IN": f"Your complaint {cid} for the {category} near {landmark} is currently '{status}'.",
        }

    return {
        "language": detected_lang,
        "tts_lang": tts_lang,
        "matched_complaint": selected,
        "needs_verification": needs_verification,
        "tts_reply": replies.get(detected_lang, replies["en-IN"]),
        "engine_mode": engine_status["engine"],
    }
