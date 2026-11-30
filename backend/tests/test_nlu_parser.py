"""Unit tests for FixLoop multilingual NLU engine and 50m Haversine calculations."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from nlu_parser import (
    detect_language,
    find_nearby_complaints,
    get_engine_status,
    haversine_meters,
    parse_status_query,
    parse_voice_report,
)


def test_zero_key_engine_badge(monkeypatch) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)

    status = get_engine_status()
    assert status["engine"] == "built-in"
    assert status["badge"] == "Key not set — running built-in multilingual engine"
    assert status["gemini_configured"] is False
    assert status["sarvam_configured"] is False


def test_tanglish_pothole_high_severity_and_landmark() -> None:
    result = parse_voice_report(
        transcript="Inga school entrance pakkathula oru periya pothole irukku",
        language="auto",
        confidence=0.93,
    )
    assert result["language"] == "tanglish"
    assert result["tts_lang"] == "ta-IN"
    assert result["extracted"]["category"] == "Pothole"
    assert result["extracted"]["severity"] == "High"
    assert result["extracted"]["landmark"] == "School Entrance"
    assert result["confidence_ok"] is True
    assert result["nlu_complete"] is True
    assert "gps" in result["missing_slots"]


def test_tamil_script_all_categories() -> None:
    cases = [
        ("அடையாறு பஸ் ஸ்டாப் பக்கத்தில் மனிதக் குழி மூடி திறந்திருக்கு ஆபத்து", "Open Manhole", "High"),
        ("அண்ணா நகர் அருகில் மழை நீர் தேங்கி இருக்கு", "Waterlogging", "Medium"),
        ("மயிலாப்பூர் கோவில் முன்னால் தெருவிளக்கு எரியவில்லை", "Streetlight", "Medium"),
        ("வேளச்சேரி பள்ளி அருகே சாலை ஓரம் உடைஞ்சு போச்சு", "Broken Road Edge", "High"),
        ("வேளச்சேரி மார்க்கெட் அருகே சாலை ஓரம் உடைஞ்சு போச்சு", "Broken Road Edge", "Medium"),
        ("கிண்டி ரயில் நிலையம் பக்கத்தில் சின்ன குழி இருக்கு", "Pothole", "Low"),
    ]
    for transcript, expected_cat, expected_sev in cases:
        res = parse_voice_report(transcript=transcript, language="ta-IN", confidence=0.9)
        assert res["language"] == "ta-IN"
        assert res["extracted"]["category"] == expected_cat
        assert res["extracted"]["severity"] == expected_sev
        assert res["extracted"]["landmark"] is not None


def test_missing_landmark_triggers_targeted_followup() -> None:
    res = parse_voice_report(
        transcript="Sadak par bada gaddha hai",
        language="auto",
        confidence=0.9,
        current_slots={"latitude": 13.04, "longitude": 80.23},
    )
    assert res["language"] == "hinglish"
    assert res["extracted"]["category"] == "Pothole"
    assert res["extracted"]["landmark"] is None
    assert "landmark" in res["missing_slots"]
    assert res["nlu_complete"] is False
    assert res["follow_up_question"] is not None


def test_tanglish_all_categories_and_severities() -> None:
    cases = [
        ("T Nagar bus stop pakkathula manhole moodi illa romba abathu", "Open Manhole", "High", "T Nagar Bus Stop"),
        ("Anna Nagar signal kitta road la thanni nikkuthu", "Waterlogging", "Medium", "Anna Nagar Signal"),
        ("Guindy metro station munnaadi streetlight eriyala irutta irukku", "Streetlight", "Medium", "Guindy Metro Station"),
        ("Velachery school gate pakkathula road oram odanju pochu", "Broken Road Edge", "High", "Velachery School Gate"),
        ("Adyar temple kitta chinna kuzhi irukku", "Pothole", "Low", "Adyar Temple"),
    ]
    for transcript, expected_cat, expected_sev, expected_lm in cases:
        res = parse_voice_report(transcript=transcript, language="auto", confidence=0.88)
        assert res["language"] == "tanglish"
        assert res["extracted"]["category"] == expected_cat
        assert res["extracted"]["severity"] == expected_sev
        assert res["extracted"]["landmark"] == expected_lm


def test_hinglish_and_hindi_extraction() -> None:
    hinglish_res = parse_voice_report(
        transcript="Yahan school gate ke paas ek bada pothole hai",
        language="auto",
        confidence=0.91,
        current_slots={"latitude": 13.0418, "longitude": 80.2341},
    )
    assert hinglish_res["language"] == "hinglish"
    assert hinglish_res["tts_lang"] == "hi-IN"
    assert hinglish_res["extracted"]["category"] == "Pothole"
    assert hinglish_res["extracted"]["severity"] == "High"
    assert hinglish_res["extracted"]["landmark"] == "School Gate"
    assert hinglish_res["is_complete"] is True
    assert hinglish_res["follow_up_question"] is None

    hindi_res = parse_voice_report(
        transcript="यहाँ मेट्रो स्टेशन के सामने बहुत पानी भरा है",
        language="hi-IN",
        confidence=0.9,
    )
    assert hindi_res["language"] == "hi-IN"
    assert hindi_res["extracted"]["category"] == "Waterlogging"
    assert hindi_res["extracted"]["severity"] == "High"
    assert hindi_res["extracted"]["landmark"] == "मेट्रो स्टेशन"


def test_hindi_and_hinglish_colloquial_tuning() -> None:
    cases = [
        ("Main chowk ke pass batti gul hai, raat ko bilkul andhera", "Streetlight", "Medium", "Main Chowk"),
        ("Mandir ke bahar naali jaam hai aur bahut paani bhar gaya", "Waterlogging", "High", "Mandir"),
        ("Hospital ke samne gutter ka dhakkan khula hai", "Open Manhole", "High", "Hospital"),
        ("गांधी चौक के पास खंभा खराब है लाइट नहीं जल रही", "Streetlight", "Medium", "गांधी चौक"),
    ]
    for transcript, expected_cat, expected_sev, expected_lm in cases:
        res = parse_voice_report(transcript=transcript, language="auto", confidence=0.9)
        assert res["extracted"]["category"] == expected_cat
        assert res["extracted"]["severity"] == expected_sev
        assert res["extracted"]["landmark"] == expected_lm


def test_english_and_fuzzy_stt_recovery() -> None:
    eng = parse_voice_report(
        transcript="There is a deep pothol near the hospital entrance",
        language="en-IN",
        confidence=0.85,
    )
    assert eng["language"] == "en-IN"
    assert eng["extracted"]["category"] == "Pothole"
    assert eng["extracted"]["severity"] == "High"
    assert eng["extracted"]["landmark"] == "Hospital Entrance"


def test_low_confidence_partial_repeat_retains_slots() -> None:
    res = parse_voice_report(
        transcript="Inga school pakkathula pothole",
        language="auto",
        confidence=0.52,
        current_slots={"category": "Pothole", "severity": "High"},
    )
    assert res["low_confidence"] is True
    assert res["confidence_ok"] is False
    assert res["nlu_complete"] is False
    assert res["extracted"]["category"] == "Pothole"
    assert res["follow_up_question"] is not None


def test_haversine_and_nearby_filtering() -> None:
    base_lat, base_lng = 13.0418, 80.2341
    # ~22m north
    near_lat, near_lng = 13.0420, 80.2341
    # ~220m north
    far_lat, far_lng = 13.0438, 80.2341

    assert haversine_meters(base_lat, base_lng, base_lat, base_lng) == 0.0
    dist_near = haversine_meters(base_lat, base_lng, near_lat, near_lng)
    assert 15.0 < dist_near < 30.0

    complaints = [
        {"complaint_id": "FL-1", "latitude": near_lat, "longitude": near_lng, "status": "Received"},
        {"complaint_id": "FL-2", "latitude": base_lat, "longitude": base_lng, "status": "Verified Resolved"},
        {"complaint_id": "FL-3", "latitude": far_lat, "longitude": far_lng, "status": "Received"},
    ]
    matches = find_nearby_complaints(complaints, base_lat, base_lng, radius_m=50.0)
    assert [m["complaint_id"] for m in matches] == ["FL-1"]


def test_status_query_hinglish_and_tanglish() -> None:
    complaints = [
        {
            "complaint_id": "FL-2026-0410",
            "category": "Streetlight",
            "landmark": "Kapaleeshwarar Temple East Gate, Mylapore",
            "status": "Marked Resolved",
            "created_at": "2026-11-27T10:00:00Z",
        },
        {
            "complaint_id": "FL-2026-0407",
            "category": "Pothole",
            "landmark": "Panagal Park Signal, T. Nagar",
            "status": "Received",
            "created_at": "2026-11-25T08:30:00Z",
        },
    ]

    q_hinglish = parse_status_query(
        transcript="Meri road complaint ka kya hua?",
        complaints=complaints,
        language="auto",
    )
    assert q_hinglish["language"] == "hinglish"
    assert q_hinglish["matched_complaint"]["complaint_id"] == "FL-2026-0410"
    assert q_hinglish["needs_verification"] is True
    assert "FL-2026-0410" in q_hinglish["tts_reply"]

    q_tanglish = parse_status_query(
        transcript="Ennoda 0407 complaint status enna?",
        complaints=complaints,
        language="auto",
    )
    assert q_tanglish["language"] == "tanglish"
    assert q_tanglish["matched_complaint"]["complaint_id"] == "FL-2026-0407"
    assert q_tanglish["needs_verification"] is False
    assert "Received" in q_tanglish["tts_reply"]
    assert detect_language("hello world", "auto") == "en-IN"


def test_marathi_kannada_telugu_gujarati_classification_and_nlu() -> None:
    cases = [
        ("इथे शाळेजवळ रस्त्यावर मोठा खड्डा आहे", "mr-IN", "mr-IN", "Pothole", "High"),
        ("bus stop samor rastyavar paani sachla aahe", "minglish", "mr-IN", "Waterlogging", "Medium"),
        ("ಇಲ್ಲಿ ಬಸ್ ನಿಲ್ದಾಣ ಹತ್ತಿರ ದೊಡ್ಡ ಗುಂಡಿ ಇದೆ", "kn-IN", "kn-IN", "Pothole", "High"),
        ("metro station hatthira beedhi deepa uriyuttilla", "kanglish", "kn-IN", "Streetlight", "Medium"),
        ("ఇక్కడ స్కూల్ గేట్ దగ్గర నీళ్ళు నిలిచాయి", "te-IN", "te-IN", "Waterlogging", "High"),
        ("bus stop daggara manhole terichi undi", "tenglish", "te-IN", "Open Manhole", "High"),
        ("અહીં બસ સ્ટોપ પાસે સ્ટ્રીટ લાઇટ બંધ છે", "gu-IN", "gu-IN", "Streetlight", "Medium"),
        ("school gate pase moto khado chhe", "gujlish", "gu-IN", "Pothole", "High"),
    ]
    for transcript, exp_lang, exp_tts, exp_cat, exp_sev in cases:
        res = parse_voice_report(transcript=transcript, language="auto", confidence=0.92)
        assert res["language"] == exp_lang
        assert res["tts_lang"] == exp_tts
        assert res["extracted"]["category"] == exp_cat
        assert res["extracted"]["severity"] == exp_sev
        assert res["extracted"]["landmark"] is not None
        assert res["tts_speak_text"]


def test_hindi_vs_marathi_devanagari_disambiguation() -> None:
    hi = parse_voice_report(transcript="यहाँ स्कूल गेट के पास एक बड़ा गड्ढा है", language="auto")
    mr = parse_voice_report(transcript="इथे शाळेजवळ रस्त्यावर मोठा खड्डा आहे", language="auto")
    assert hi["language"] == "hi-IN"
    assert mr["language"] == "mr-IN"


def test_offline_ml_model_loaded_and_predicts() -> None:
    from ml_classifier import is_ml_model_loaded, predict_hazard_ml, predict_language_ml

    assert is_ml_model_loaded() is True
    lang, prob = predict_language_ml("ఇక్కడ రోడ్డుపై పెద్ద గుంత ఉంది")
    assert lang == "te-IN"
    assert prob > 0.45

    hazard = predict_hazard_ml("Yahan school gate ke paas ek bada pothole hai")
    assert hazard["category"] == "Pothole"
    assert hazard["severity"] == "High"
