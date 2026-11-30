"""End-to-end REST API integration tests for FixLoop backend."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "test_fixloop.db"
    upload_dir = tmp_path / "uploads"
    monkeypatch.setenv("DB_PATH", str(db_file))
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)

    with TestClient(app) as test_client:
        yield test_client


def test_health_and_seeded_complaints(client: TestClient) -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["engine"] == "built-in"
    assert body["badge"] == "Key not set — running built-in multilingual engine"
    assert body["complaints_count"] == 6

    listing = client.get("/api/complaints")
    assert listing.status_code == 200
    data = listing.json()
    assert data["total"] == 6
    assert len(data["complaints"]) == 6
    languages = {item["language"] for item in data["complaints"]}
    assert {"tanglish", "ta-IN", "hi-IN", "hinglish", "en-IN"}.issubset(languages)


def test_voice_parse_and_status_query_endpoints(client: TestClient) -> None:
    parse_resp = client.post(
        "/api/voice/parse",
        json={
            "transcript": "Inga school entrance pakkathula oru periya pothole irukku",
            "language": "auto",
            "confidence": 0.92,
            "current_slots": {"latitude": 13.0418, "longitude": 80.2341},
        },
    )
    assert parse_resp.status_code == 200
    parsed = parse_resp.json()
    assert parsed["extracted"]["category"] == "Pothole"
    assert parsed["extracted"]["severity"] == "High"
    assert parsed["extracted"]["landmark"] == "School Entrance"
    assert parsed["is_complete"] is True

    status_resp = client.post(
        "/api/voice/status-query",
        json={"transcript": "Meri road complaint ka kya hua?", "language": "auto"},
    )
    assert status_resp.status_code == 200
    status_data = status_resp.json()
    assert status_data["matched_complaint"]["complaint_id"] == "FL-2026-0410"
    assert status_data["needs_verification"] is True


def test_nearby_50m_and_duplicate_merge(client: TestClient) -> None:
    # Seeded FL-2026-0407 is at (13.0418, 80.2341)
    nearby = client.get("/api/complaints/nearby", params={"lat": 13.04195, "lng": 80.23415, "radius_m": 50})
    assert nearby.status_code == 200
    nearby_data = nearby.json()
    assert nearby_data["duplicate_detected"] is True
    assert nearby_data["matches"][0]["complaint_id"] == "FL-2026-0407"
    assert nearby_data["matches"][0]["distance_m"] < 50.0

    # Merge into FL-2026-0407 with minimal JSON payload
    merge_resp = client.post(
        "/api/complaints",
        json={
            "raw_transcript": "Same big pothole near Panagal Park corner",
            "language": "en-IN",
            "merge_into_id": "FL-2026-0407",
        },
    )
    assert merge_resp.status_code == 200
    merged = merge_resp.json()
    assert merged["merged"] is True
    assert merged["complaint_id"] == "FL-2026-0407"
    assert merged["support_count"] == 4
    assert len(merged["evidence"]) == 3


def test_multipart_create_upload_and_full_lifecycle_verify_and_reopen(client: TestClient) -> None:
    # 1. Create complaint via multipart with photo upload
    fake_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01"
    create_resp = client.post(
        "/api/complaints",
        data={
            "raw_transcript": "Inga Adyar bridge pakkathula periya pothole irukku",
            "language": "tanglish",
            "category": "Pothole",
            "severity": "Medium",
            "latitude": "13.0110",
            "longitude": "80.2580",
            "landmark": "Adyar Bridge North End",
        },
        files={"photo": ("pothole.png", fake_png, "image/png")},
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    cid = created["complaint_id"]
    assert cid == "FL-2026-0413"
    assert created["status"] == "Received"
    assert created["photo_url"].startswith("/uploads/")

    # Serve uploaded photo back cleanly
    img_resp = client.get(created["photo_url"])
    assert img_resp.status_code == 200
    assert img_resp.content == fake_png

    # Citizen / unauthenticated caller cannot change municipal status
    unauth_attempt = client.patch(
        f"/api/complaints/{cid}/status",
        json={"new_status": "Under Review"},
    )
    assert unauth_attempt.status_code == 403

    citizen_attempt = client.patch(
        f"/api/complaints/{cid}/status",
        headers={"X-FixLoop-Role": "citizen"},
        json={"new_status": "Under Review"},
    )
    assert citizen_attempt.status_code == 403

    bad_passcode = client.post("/api/auth/login", json={"role": "officer", "passcode": "wrong"})
    assert bad_passcode.status_code == 401

    officer_login = client.post("/api/auth/login", json={"role": "officer", "passcode": "fixloop-ops"})
    assert officer_login.status_code == 200
    officer_headers = {
        "X-FixLoop-Role": "officer",
        "X-Officer-Token": officer_login.json()["token"],
    }

    # 2. Invalid skip transition blocked (Received -> Assigned not allowed directly)
    bad_transition = client.patch(
        f"/api/complaints/{cid}/status",
        headers=officer_headers,
        json={"new_status": "Assigned"},
    )
    assert bad_transition.status_code == 409

    # 3. Advance sequentially through Municipal Queue to Marked Resolved
    for next_status in ("Under Review", "Assigned", "Work in Progress", "Marked Resolved"):
        if next_status == "Assigned":
            step = client.patch(
                f"/api/complaints/{cid}/status",
                headers=officer_headers,
                json={
                    "new_status": next_status,
                    "assigned_department": "Stormwater & Roads Division",
                    "progress_note": "Crew dispatched for trench repair",
                },
            )
        elif next_status == "Marked Resolved":
            step = client.patch(
                f"/api/complaints/{cid}/status",
                headers=officer_headers,
                data={
                    "new_status": next_status,
                    "progress_note": "Resurfaced and inspected",
                },
                files={"photo": ("completion.png", fake_png, "image/png")},
            )
        else:
            step = client.patch(
                f"/api/complaints/{cid}/status",
                headers=officer_headers,
                json={"new_status": next_status},
            )
        assert step.status_code == 200
        assert step.json()["status"] == next_status
        if next_status == "Assigned":
            assert step.json()["assigned_department"] == "Stormwater & Roads Division"

    # Municipal queue cannot close Marked Resolved directly
    blocked_close = client.patch(
        f"/api/complaints/{cid}/status",
        headers=officer_headers,
        json={"new_status": "Verified Resolved"},
    )
    assert blocked_close.status_code == 409

    # 4. Citizen rejects fix -> Reopened with escalated severity & new evidence photo
    reopen_resp = client.post(
        f"/api/complaints/{cid}/verify",
        data={
            "confirmed": "false",
            "reopen_note": "Patch washed away after rain, hole is still open",
        },
        files={"photo": ("reopen.jpg", b"\xff\xd8\xff\xe0testjpg", "image/jpeg")},
    )
    assert reopen_resp.status_code == 200
    reopened = reopen_resp.json()
    assert reopened["status"] == "Reopened"
    assert reopened["reopen_count"] == 1
    assert reopened["severity"] == "High"  # Escalated from Medium -> High
    assert any(ev["evidence_type"] == "reopen" for ev in reopened["evidence"])

    # 5. Reopened ticket escalates back to Under Review -> ... -> Marked Resolved -> Verified Resolved
    for next_status in ("Under Review", "Assigned", "Work in Progress", "Marked Resolved"):
        step = client.patch(
            f"/api/complaints/{cid}/status",
            headers=officer_headers,
            json={"new_status": next_status},
        )
        assert step.status_code == 200

    confirm_resp = client.post(
        f"/api/complaints/{cid}/verify",
        json={"confirmed": True},
    )
    assert confirm_resp.status_code == 200
    verified = confirm_resp.json()
    assert verified["status"] == "Verified Resolved"
    assert verified["allowed_next_statuses"] == []

    # Terminal state rejects any further status changes
    after_terminal = client.patch(
        f"/api/complaints/{cid}/status",
        headers=officer_headers,
        json={"new_status": "Under Review"},
    )
    assert after_terminal.status_code == 409


def test_upload_validation_and_swagger_docs(client: TestClient) -> None:
    bad_upload = client.post(
        "/api/complaints",
        data={
            "raw_transcript": "Pothole near gate",
            "language": "en-IN",
            "category": "Pothole",
            "severity": "Low",
            "latitude": "13.0",
            "longitude": "80.2",
            "landmark": "Gate",
        },
        files={"photo": ("script.exe", b"MZ...", "application/octet-stream")},
    )
    assert bad_upload.status_code == 415

    openapi = client.get("/api/openapi.json")
    assert openapi.status_code == 200
    paths = openapi.json()["paths"]
    assert "/api/voice/parse" in paths
    assert "/api/voice/status-query" in paths
    assert "/api/complaints/nearby" in paths
    assert "/api/complaints" in paths
    assert "/api/complaints/{complaint_id}/status" in paths
    assert "/api/complaints/{complaint_id}/verify" in paths

    docs = client.get("/api/docs")
    assert docs.status_code == 200


def test_negative_guards_and_error_codes(client: TestClient) -> None:
    # Unknown complaint -> 404
    assert client.get("/api/complaints/FL-2026-9999").status_code == 404

    # Cannot verify a ticket that isn't Marked Resolved -> 409
    bad_verify = client.post(
        "/api/complaints/FL-2026-0407/verify",
        json={"confirmed": True},
    )
    assert bad_verify.status_code == 409

    # Cannot merge into terminal Verified Resolved ticket (FL-2026-0412) -> 409
    bad_merge = client.post(
        "/api/complaints",
        json={
            "raw_transcript": "Another report",
            "merge_into_id": "FL-2026-0412",
        },
    )
    assert bad_merge.status_code == 409

    # Invalid JSON fields return 422 cleanly (not 500)
    bad_payload = client.post(
        "/api/complaints",
        json={
            "raw_transcript": "Test pothole",
            "category": "InvalidCategory",
            "latitude": 13.0,
            "longitude": 80.2,
            "landmark": "Test Gate",
        },
    )
    assert bad_payload.status_code == 422

    # Missing upload returns 404 safely
    assert client.get("/uploads/nonexistent.png").status_code == 404


def test_sarvam_zero_key_fallback_and_cloud_hooks(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Zero-key mode returns graceful fallback markers instead of 500
    tr_zero = client.post(
        "/api/voice/transcribe",
        data={"language": "auto"},
        files={"audio": ("clip.webm", b"RIFFfakeaudio", "audio/webm")},
    )
    assert tr_zero.status_code == 200
    assert tr_zero.json()["available"] is False
    assert tr_zero.json()["fallback"] == "web_speech"

    sp_zero = client.post(
        "/api/voice/speak",
        json={"text": "Hello", "language": "kn-IN"},
    )
    assert sp_zero.status_code == 200
    assert sp_zero.json()["available"] is False
    assert sp_zero.json()["fallback"] == "browser_tts"

    # Mocked cloud providers when keys are set
    monkeypatch.setenv("GEMINI_API_KEY", "test-gemini-key")
    monkeypatch.setenv("SARVAM_API_KEY", "test-sarvam-key")

    import main as main_mod
    import nlu_parser as nlu_mod

    monkeypatch.setattr(
        nlu_mod,
        "gemini_parse_voice",
        lambda **_kw: {
            "language": "mr-IN",
            "category": "Open Manhole",
            "severity": "High",
            "landmark": "Dadar Station",
        },
    )
    parsed = client.post(
        "/api/voice/parse",
        json={"transcript": "Unclear phrasing near station", "language": "auto", "confidence": 0.9},
    )
    assert parsed.status_code == 200
    body = parsed.json()
    assert body["language"] == "mr-IN"
    assert body["extracted"]["category"] == "Open Manhole"
    assert body["extracted"]["landmark"] == "Dadar Station"

    monkeypatch.setattr(
        main_mod,
        "sarvam_transcribe_audio",
        lambda **_kw: {
            "transcript": "ఇక్కడ రోడ్డుపై పెద్ద గుంత ఉంది",
            "language_code": "te-IN",
            "confidence": 0.94,
            "provider": "sarvam-saaras",
        },
    )
    tr_ok = client.post(
        "/api/voice/transcribe",
        data={"language": "te-IN"},
        files={"audio": ("clip.webm", b"RIFFfakeaudio", "audio/webm")},
    )
    assert tr_ok.status_code == 200
    assert tr_ok.json()["available"] is True
    assert tr_ok.json()["provider"] == "sarvam-saaras"

    monkeypatch.setattr(
        main_mod,
        "sarvam_synthesize_speech",
        lambda **_kw: {
            "audio_base64": "UklGRg==",
            "mime_type": "audio/wav",
            "target_language_code": "te-IN",
            "provider": "sarvam-bulbul",
        },
    )
    sp_ok = client.post("/api/voice/speak", json={"text": "నమస్కారం", "language": "te-IN"})
    assert sp_ok.status_code == 200
    assert sp_ok.json()["available"] is True
    assert sp_ok.json()["provider"] == "sarvam-bulbul"


def test_community_upvotes_and_discussion(client: TestClient) -> None:
    headers = {"X-Voter-ID": "browser-voter-abc"}

    feed = client.get("/api/community", headers=headers)
    assert feed.status_code == 200
    complaints = feed.json()["complaints"]
    assert len(complaints) >= 6
    target = next(c for c in complaints if c["complaint_id"] == "FL-2026-0407")
    initial_upvotes = target["upvote_count"]
    assert target["has_upvoted"] is False

    # Upvote (idempotent PUT)
    up1 = client.put("/api/complaints/FL-2026-0407/upvote", headers=headers)
    assert up1.status_code == 200
    assert up1.json()["has_upvoted"] is True
    assert up1.json()["upvote_count"] == initial_upvotes + 1

    up2 = client.put("/api/complaints/FL-2026-0407/upvote", headers=headers)
    assert up2.status_code == 200
    assert up2.json()["upvote_count"] == initial_upvotes + 1

    # Remove upvote (DELETE)
    down = client.delete("/api/complaints/FL-2026-0407/upvote", headers=headers)
    assert down.status_code == 200
    assert down.json()["has_upvoted"] is False
    assert down.json()["upvote_count"] == initial_upvotes

    # Discussion GET & POST
    disc = client.get("/api/complaints/FL-2026-0407/discussion", headers=headers)
    assert disc.status_code == 200
    before_count = disc.json()["comment_count"]

    posted = client.post(
        "/api/complaints/FL-2026-0407/discussion",
        json={"message": "Still flooding after light rain tonight"},
    )
    assert posted.status_code == 200
    assert posted.json()["comment_count"] == before_count + 1
    assert posted.json()["comment"]["author"] == "Neighbour"
    assert posted.json()["comment"]["message"] == "Still flooding after light rain tonight"

    # Empty message or nonexistent ticket guarded
    assert (
        client.post(
            "/api/complaints/FL-2026-0407/discussion", json={"message": "   "}
        ).status_code
        == 422
    )
    assert (
        client.get("/api/complaints/FL-9999-0000/discussion", headers=headers).status_code
        == 404
    )
