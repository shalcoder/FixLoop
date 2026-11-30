"""SQLite persistence layer, schema management, seeding, and ticket lifecycle state machine."""

from __future__ import annotations

import os
import sqlite3
from collections import defaultdict
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

VALID_CATEGORIES: tuple[str, ...] = (
    "Pothole",
    "Waterlogging",
    "Open Manhole",
    "Broken Road Edge",
    "Streetlight",
)

VALID_SEVERITIES: tuple[str, ...] = ("High", "Medium", "Low")

VALID_LANGUAGES: tuple[str, ...] = (
    "hi-IN",
    "ta-IN",
    "mr-IN",
    "kn-IN",
    "te-IN",
    "gu-IN",
    "en-IN",
    "hinglish",
    "tanglish",
    "minglish",
    "kanglish",
    "tenglish",
    "gujlish",
)

VALID_STATUSES: tuple[str, ...] = (
    "Received",
    "Under Review",
    "Assigned",
    "Work in Progress",
    "Marked Resolved",
    "Verified Resolved",
    "Reopened",
)

# Section 6.2 municipal queue allowed transitions (PATCH /api/complaints/{id}/status).
# Marked Resolved can only advance via citizen verification (/verify).
MUNICIPAL_TRANSITIONS: dict[str, tuple[str, ...]] = {
    "Received": ("Under Review",),
    "Under Review": ("Assigned",),
    "Assigned": ("Work in Progress",),
    "Work in Progress": ("Marked Resolved",),
    "Marked Resolved": (),
    "Verified Resolved": (),
    "Reopened": ("Under Review",),
}

SEVERITY_ESCALATION: dict[str, str] = {
    "Low": "Medium",
    "Medium": "High",
    "High": "High",
}

DEFAULT_LOCAL_DATA_DIR = Path(__file__).resolve().parent.parent / "data"


class DomainError(Exception):
    """Base exception for domain validation and state transition errors."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class NotFoundError(DomainError):
    """Raised when a requested complaint record does not exist."""

    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=404)


class InvalidTransitionError(DomainError):
    """Raised when a requested ticket status transition violates the state machine."""

    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=409)


def utc_now_iso() -> str:
    """Return an ISO-8601 UTC timestamp with Z suffix."""
    return datetime.now(UTC).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def get_db_path(db_path: str | Path | None = None) -> Path:
    """Resolve the SQLite database file path from argument, env var, or local default."""
    if db_path is not None:
        return Path(db_path)
    env_path = os.getenv("DB_PATH", "").strip()
    if env_path:
        return Path(env_path)
    return DEFAULT_LOCAL_DATA_DIR / "fixloop.db"


def get_upload_dir(upload_dir: str | Path | None = None, db_path: str | Path | None = None) -> Path:
    """Resolve and create the persistent directory for uploaded hazard images."""
    if upload_dir is not None:
        target = Path(upload_dir)
    else:
        env_upload = os.getenv("UPLOAD_DIR", "").strip()
        if env_upload:
            target = Path(env_upload)
        else:
            target = get_db_path(db_path).parent / "uploads"
    target.mkdir(parents=True, exist_ok=True)
    return target


def get_connection(db_path: str | Path | None = None) -> sqlite3.Connection:
    """Open a SQLite connection configured with WAL mode and foreign key constraints."""
    resolved = get_db_path(db_path)
    resolved.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(resolved), timeout=30.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    conn.execute("PRAGMA busy_timeout=5000;")
    return conn


@contextmanager
def db_session(db_path: str | Path | None = None) -> Iterator[sqlite3.Connection]:
    """Transactional context manager wrapping a SQLite connection."""
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: str | Path | None = None, seed: bool = True) -> None:
    """Create schema tables/indexes, apply idempotent column migrations, and optionally seed data."""
    get_upload_dir(db_path=db_path)
    with db_session(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS complaints (
                complaint_id TEXT PRIMARY KEY,
                raw_transcript TEXT NOT NULL,
                language TEXT NOT NULL,
                category TEXT NOT NULL,
                severity TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                landmark TEXT NOT NULL,
                photo_url TEXT NULL,
                status TEXT NOT NULL,
                assigned_department TEXT NULL,
                assigned_team TEXT NULL,
                progress_note TEXT NULL,
                support_count INTEGER NOT NULL DEFAULT 1,
                reopen_count INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_complaints_status
                ON complaints(status);
            CREATE INDEX IF NOT EXISTS idx_complaints_created_at
                ON complaints(created_at DESC);

            CREATE TABLE IF NOT EXISTS complaint_evidence (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                complaint_id TEXT NOT NULL,
                note TEXT NOT NULL DEFAULT '',
                photo_url TEXT NULL,
                evidence_type TEXT NOT NULL DEFAULT 'duplicate_merge',
                created_at TEXT NOT NULL,
                FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_evidence_complaint_id
                ON complaint_evidence(complaint_id);

            CREATE TABLE IF NOT EXISTS status_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                complaint_id TEXT NOT NULL,
                old_status TEXT NULL,
                new_status TEXT NOT NULL,
                actor TEXT NOT NULL,
                changed_at TEXT NOT NULL,
                FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_history_complaint_id
                ON status_history(complaint_id);

            CREATE TABLE IF NOT EXISTS complaint_upvotes (
                complaint_id TEXT NOT NULL,
                voter_id TEXT NOT NULL,
                created_at TEXT NOT NULL,
                PRIMARY KEY (complaint_id, voter_id),
                FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_upvotes_complaint_id
                ON complaint_upvotes(complaint_id);

            CREATE TABLE IF NOT EXISTS complaint_comments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                complaint_id TEXT NOT NULL,
                author TEXT NOT NULL DEFAULT 'Neighbour',
                message TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_comments_complaint_id
                ON complaint_comments(complaint_id, created_at DESC);
            """
        )

        # Idempotent migration guard for pre-existing database files
        cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(complaints);").fetchall()
        }
        if "reopen_count" not in cols:
            conn.execute(
                "ALTER TABLE complaints ADD COLUMN reopen_count INTEGER NOT NULL DEFAULT 0;"
            )
        if "assigned_department" not in cols:
            conn.execute(
                "ALTER TABLE complaints ADD COLUMN assigned_department TEXT NULL;"
            )
        if "assigned_team" not in cols:
            conn.execute(
                "ALTER TABLE complaints ADD COLUMN assigned_team TEXT NULL;"
            )
        if "progress_note" not in cols:
            conn.execute(
                "ALTER TABLE complaints ADD COLUMN progress_note TEXT NULL;"
            )

        ev_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(complaint_evidence);").fetchall()
        }
        if "evidence_type" not in ev_cols:
            conn.execute(
                "ALTER TABLE complaint_evidence ADD COLUMN evidence_type TEXT NOT NULL DEFAULT 'duplicate_merge';"
            )

        if seed:
            _seed_initial_complaints(conn)


def _seed_initial_complaints(conn: sqlite3.Connection) -> None:
    """Seed 6 realistic multilingual civic complaints if the database is empty."""
    existing = conn.execute("SELECT COUNT(*) AS cnt FROM complaints;").fetchone()
    if existing and existing["cnt"] > 0:
        return

    base_time = datetime(2026, 11, 25, 8, 30, 0, tzinfo=UTC)

    def ts(hours_offset: float) -> str:
        return (
            (base_time + timedelta(hours=hours_offset))
            .replace(microsecond=0)
            .isoformat()
            .replace("+00:00", "Z")
        )

    seeded_records: list[dict[str, Any]] = [
        {
            "complaint_id": "FL-2026-0407",
            "raw_transcript": (
                "Inga T Nagar Panagal Park signal pakkathula oru periya pothole irukku, "
                "two-wheeler riders daily vizhuranga"
            ),
            "language": "tanglish",
            "category": "Pothole",
            "severity": "High",
            "latitude": 13.0418,
            "longitude": 80.2341,
            "landmark": "Panagal Park Signal, T. Nagar",
            "photo_url": None,
            "status": "Received",
            "support_count": 3,
            "reopen_count": 0,
            "created_at": ts(0),
            "updated_at": ts(6),
            "evidence": [
                (
                    "Bus stop pakkathula same deep kuzhi, morning traffic jam aaguthu",
                    None,
                    "duplicate_merge",
                    ts(2),
                ),
                (
                    "Almost skidded on scooter near Panagal Park corner at dusk",
                    None,
                    "duplicate_merge",
                    ts(6),
                ),
            ],
            "history": [
                (None, "Received", "Citizen (Voice Confirm)", ts(0)),
            ],
        },
        {
            "complaint_id": "FL-2026-0408",
            "raw_transcript": (
                "அடையாறு பஸ் ஸ்டாப் பக்கத்தில் மனிதக் குழி மூடி திறந்திருக்கு, இரவில் ரொம்ப ஆபத்து"
            ),
            "language": "ta-IN",
            "category": "Open Manhole",
            "severity": "High",
            "latitude": 13.0067,
            "longitude": 80.2572,
            "landmark": "Adyar Bus Depot Entrance",
            "photo_url": None,
            "status": "Assigned",
            "support_count": 2,
            "reopen_count": 0,
            "created_at": ts(4),
            "updated_at": ts(18),
            "evidence": [
                (
                    "No warning barricade around the open drain near Adyar depot",
                    None,
                    "duplicate_merge",
                    ts(9),
                ),
            ],
            "history": [
                (None, "Received", "Citizen (Voice Confirm)", ts(4)),
                ("Received", "Under Review", "Simulated Municipal Queue", ts(11)),
                ("Under Review", "Assigned", "Simulated Municipal Queue", ts(18)),
            ],
        },
        {
            "complaint_id": "FL-2026-0409",
            "raw_transcript": (
                "यहाँ अन्ना नगर राउंडताना के पास बारिश का पानी भरा हुआ है, पैदल चलना मुश्किल है"
            ),
            "language": "hi-IN",
            "category": "Waterlogging",
            "severity": "Medium",
            "latitude": 13.0850,
            "longitude": 80.2101,
            "landmark": "Anna Nagar Roundtana Metro Exit",
            "photo_url": None,
            "status": "Work in Progress",
            "support_count": 2,
            "reopen_count": 0,
            "created_at": ts(10),
            "updated_at": ts(30),
            "evidence": [
                (
                    "Metro exit ke paas ghutno tak paani jama hai office hours mein",
                    None,
                    "duplicate_merge",
                    ts(14),
                ),
            ],
            "history": [
                (None, "Received", "Citizen (Voice Confirm)", ts(10)),
                ("Received", "Under Review", "Simulated Municipal Queue", ts(15)),
                ("Under Review", "Assigned", "Simulated Municipal Queue", ts(22)),
                ("Assigned", "Work in Progress", "Simulated Municipal Queue", ts(30)),
            ],
        },
        {
            "complaint_id": "FL-2026-0410",
            "raw_transcript": (
                "Mylapore temple street ke bahar raat ko streetlight bilkul band hai, "
                "bohot andhera rehta hai"
            ),
            "language": "hinglish",
            "category": "Streetlight",
            "severity": "Medium",
            "latitude": 13.0339,
            "longitude": 80.2698,
            "landmark": "Kapaleeshwarar Temple East Gate, Mylapore",
            "photo_url": None,
            "status": "Marked Resolved",
            "support_count": 1,
            "reopen_count": 0,
            "created_at": ts(30),
            "updated_at": ts(48),
            "evidence": [],
            "history": [
                (None, "Received", "Citizen (Voice Confirm)", ts(30)),
                ("Received", "Under Review", "Simulated Municipal Queue", ts(34)),
                ("Under Review", "Assigned", "Simulated Municipal Queue", ts(38)),
                ("Assigned", "Work in Progress", "Simulated Municipal Queue", ts(42)),
                ("Work in Progress", "Marked Resolved", "Simulated Municipal Queue", ts(48)),
            ],
        },
        {
            "complaint_id": "FL-2026-0411",
            "raw_transcript": (
                "Deeply eroded broken road edge outside Velachery school gate, "
                "school vans are slipping near the open drain"
            ),
            "language": "en-IN",
            "category": "Broken Road Edge",
            "severity": "High",
            "latitude": 12.9815,
            "longitude": 80.2180,
            "landmark": "Velachery Main Road School Gate",
            "photo_url": None,
            "status": "Under Review",
            "support_count": 1,
            "reopen_count": 0,
            "created_at": ts(20),
            "updated_at": ts(28),
            "evidence": [],
            "history": [
                (None, "Received", "Citizen (Voice Confirm)", ts(20)),
                ("Received", "Under Review", "Simulated Municipal Queue", ts(28)),
            ],
        },
        {
            "complaint_id": "FL-2026-0412",
            "raw_transcript": (
                "Guindy railway station veliya road la chinna pothole irukku, "
                "konjam patch work pannunga"
            ),
            "language": "tanglish",
            "category": "Pothole",
            "severity": "Low",
            "latitude": 13.0085,
            "longitude": 80.2128,
            "landmark": "Guindy Railway Station Main Exit",
            "photo_url": None,
            "status": "Verified Resolved",
            "support_count": 2,
            "reopen_count": 0,
            "created_at": ts(1),
            "updated_at": ts(26),
            "evidence": [
                (
                    "Same spot near Guindy station auto stand",
                    None,
                    "duplicate_merge",
                    ts(5),
                ),
            ],
            "history": [
                (None, "Received", "Citizen (Voice Confirm)", ts(1)),
                ("Received", "Under Review", "Simulated Municipal Queue", ts(6)),
                ("Under Review", "Assigned", "Simulated Municipal Queue", ts(11)),
                ("Assigned", "Work in Progress", "Simulated Municipal Queue", ts(16)),
                ("Work in Progress", "Marked Resolved", "Simulated Municipal Queue", ts(21)),
                ("Marked Resolved", "Verified Resolved", "Citizen Confirmation", ts(26)),
            ],
        },
    ]

    for item in seeded_records:
        conn.execute(
            """
            INSERT INTO complaints (
                complaint_id, raw_transcript, language, category, severity,
                latitude, longitude, landmark, photo_url, status,
                support_count, reopen_count, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            (
                item["complaint_id"],
                item["raw_transcript"],
                item["language"],
                item["category"],
                item["severity"],
                item["latitude"],
                item["longitude"],
                item["landmark"],
                item["photo_url"],
                item["status"],
                item["support_count"],
                item["reopen_count"],
                item["created_at"],
                item["updated_at"],
            ),
        )
        for note, photo_url, evidence_type, created_at in item["evidence"]:
            conn.execute(
                """
                INSERT INTO complaint_evidence (
                    complaint_id, note, photo_url, evidence_type, created_at
                ) VALUES (?, ?, ?, ?, ?);
                """,
                (item["complaint_id"], note, photo_url, evidence_type, created_at),
            )
        for old_status, new_status, actor, changed_at in item["history"]:
            conn.execute(
                """
                INSERT INTO status_history (
                    complaint_id, old_status, new_status, actor, changed_at
                ) VALUES (?, ?, ?, ?, ?);
                """,
                (item["complaint_id"], old_status, new_status, actor, changed_at),
            )

    seeded_upvotes = [
        ("FL-2026-0407", "seed-voter-1", ts(1)),
        ("FL-2026-0407", "seed-voter-2", ts(3)),
        ("FL-2026-0407", "seed-voter-3", ts(5)),
        ("FL-2026-0408", "seed-voter-1", ts(6)),
        ("FL-2026-0408", "seed-voter-4", ts(8)),
        ("FL-2026-0409", "seed-voter-2", ts(12)),
        ("FL-2026-0411", "seed-voter-3", ts(22)),
    ]
    for cid, vid, created_at in seeded_upvotes:
        conn.execute(
            """
            INSERT OR IGNORE INTO complaint_upvotes (complaint_id, voter_id, created_at)
            VALUES (?, ?, ?);
            """,
            (cid, vid, created_at),
        )

    seeded_comments = [
        (
            "FL-2026-0407",
            "Neighbour",
            "Two scooters splashed and skidded here during yesterday's evening peak hours.",
            ts(7),
        ),
        (
            "FL-2026-0408",
            "Neighbour",
            "Please place a reflective cone near the depot gate before nightfall.",
            ts(10),
        ),
        (
            "FL-2026-0410",
            "Neighbour",
            "Checked East Gate streetlamp — bulb is back on, confirming repair soon.",
            ts(49),
        ),
    ]
    for cid, author, message, created_at in seeded_comments:
        conn.execute(
            """
            INSERT INTO complaint_comments (complaint_id, author, message, created_at)
            VALUES (?, ?, ?, ?);
            """,
            (cid, author, message, created_at),
        )


def generate_complaint_id(conn: sqlite3.Connection) -> str:
    """Generate the next sequential human-readable acknowledgement ID (FL-YYYY-XXXX)."""
    year = datetime.now(UTC).year
    prefix = f"FL-{year}-"
    rows = conn.execute(
        "SELECT complaint_id FROM complaints WHERE complaint_id LIKE ?;",
        (f"{prefix}%",),
    ).fetchall()

    max_seq = 400
    for row in rows:
        suffix = row["complaint_id"].removeprefix(prefix)
        if suffix.isdigit():
            max_seq = max(max_seq, int(suffix))
    return f"{prefix}{max_seq + 1:04d}"


def _serialize_complaint(
    row: sqlite3.Row,
    evidence_map: dict[str, list[dict[str, Any]]],
    history_map: dict[str, list[dict[str, Any]]],
) -> dict[str, Any]:
    cid = row["complaint_id"]
    status = row["status"]
    return {
        "complaint_id": cid,
        "raw_transcript": row["raw_transcript"],
        "language": row["language"],
        "category": row["category"],
        "severity": row["severity"],
        "latitude": float(row["latitude"]),
        "longitude": float(row["longitude"]),
        "landmark": row["landmark"],
        "photo_url": row["photo_url"],
        "status": status,
        "assigned_department": row["assigned_department"] if "assigned_department" in row.keys() else None,
        "assigned_team": row["assigned_team"] if "assigned_team" in row.keys() else None,
        "progress_note": row["progress_note"] if "progress_note" in row.keys() else None,
        "support_count": int(row["support_count"]),
        "reopen_count": int(row["reopen_count"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "allowed_next_statuses": list(MUNICIPAL_TRANSITIONS.get(status, ())),
        "needs_citizen_verification": status == "Marked Resolved",
        "evidence": evidence_map.get(cid, []),
        "status_history": history_map.get(cid, []),
    }


def _fetch_children_maps(
    conn: sqlite3.Connection, complaint_ids: list[str]
) -> tuple[dict[str, list[dict[str, Any]]], dict[str, list[dict[str, Any]]]]:
    evidence_map: dict[str, list[dict[str, Any]]] = defaultdict(list)
    history_map: dict[str, list[dict[str, Any]]] = defaultdict(list)

    if not complaint_ids:
        return evidence_map, history_map

    placeholders = ",".join("?" for _ in complaint_ids)

    ev_rows = conn.execute(
        f"""
        SELECT id, complaint_id, note, photo_url, evidence_type, created_at
        FROM complaint_evidence
        WHERE complaint_id IN ({placeholders})
        ORDER BY id ASC;
        """,
        complaint_ids,
    ).fetchall()
    for row in ev_rows:
        evidence_map[row["complaint_id"]].append(
            {
                "id": int(row["id"]),
                "complaint_id": row["complaint_id"],
                "note": row["note"],
                "photo_url": row["photo_url"],
                "evidence_type": row["evidence_type"],
                "created_at": row["created_at"],
            }
        )

    hist_rows = conn.execute(
        f"""
        SELECT id, complaint_id, old_status, new_status, actor, changed_at
        FROM status_history
        WHERE complaint_id IN ({placeholders})
        ORDER BY id ASC;
        """,
        complaint_ids,
    ).fetchall()
    for row in hist_rows:
        history_map[row["complaint_id"]].append(
            {
                "id": int(row["id"]),
                "complaint_id": row["complaint_id"],
                "old_status": row["old_status"],
                "new_status": row["new_status"],
                "actor": row["actor"],
                "changed_at": row["changed_at"],
            }
        )

    return evidence_map, history_map


def list_complaints(
    *,
    status: str | None = None,
    category: str | None = None,
    language: str | None = None,
    search: str | None = None,
    db_path: str | Path | None = None,
) -> list[dict[str, Any]]:
    """Fetch complaints ordered newest-first, hydrated with evidence and status history."""
    clauses: list[str] = []
    params: list[Any] = []

    if status:
        clauses.append("status = ?")
        params.append(status)
    if category:
        clauses.append("category = ?")
        params.append(category)
    if language:
        clauses.append("language = ?")
        params.append(language)
    if search:
        like_term = f"%{search.strip()}%"
        clauses.append(
            "(complaint_id LIKE ? OR landmark LIKE ? OR raw_transcript LIKE ? OR category LIKE ?)"
        )
        params.extend([like_term, like_term, like_term, like_term])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with db_session(db_path) as conn:
        rows = conn.execute(
            f"""
            SELECT * FROM complaints
            {where_sql}
            ORDER BY updated_at DESC, complaint_id DESC;
            """,
            params,
        ).fetchall()
        ids = [row["complaint_id"] for row in rows]
        evidence_map, history_map = _fetch_children_maps(conn, ids)
        return [_serialize_complaint(row, evidence_map, history_map) for row in rows]


def get_complaint(
    complaint_id: str,
    db_path: str | Path | None = None,
) -> dict[str, Any]:
    """Fetch a single complaint with evidence and status history, raising NotFoundError if absent."""
    with db_session(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM complaints WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        if row is None:
            raise NotFoundError(f"Complaint '{complaint_id}' not found.")
        evidence_map, history_map = _fetch_children_maps(conn, [complaint_id])
        return _serialize_complaint(row, evidence_map, history_map)


def create_or_merge_complaint(
    *,
    raw_transcript: str,
    language: str,
    category: str,
    severity: str,
    latitude: float,
    longitude: float,
    landmark: str,
    photo_url: str | None = None,
    merge_into_id: str | None = None,
    db_path: str | Path | None = None,
) -> tuple[dict[str, Any], bool]:
    """Create a new complaint or merge duplicate evidence into an existing open complaint.

    Returns (complaint_dict, was_merged).
    """
    now = utc_now_iso()

    # Use IMMEDIATE to serialise concurrent complaint inserts and avoid UNIQUE races
    # on generate_complaint_id SELECT-then-INSERT under multi-worker Uvicorn.
    with db_session(db_path) as conn:
        conn.execute("BEGIN IMMEDIATE;")
        if merge_into_id:
            target = conn.execute(
                "SELECT * FROM complaints WHERE complaint_id = ?;",
                (merge_into_id,),
            ).fetchone()
            if target is None:
                raise NotFoundError(f"Merge target complaint '{merge_into_id}' not found.")
            if target["status"] == "Verified Resolved":
                raise InvalidTransitionError(
                    f"Cannot merge into '{merge_into_id}' because it is already Verified Resolved."
                )

            conn.execute(
                """
                INSERT INTO complaint_evidence (
                    complaint_id, note, photo_url, evidence_type, created_at
                ) VALUES (?, ?, ?, 'duplicate_merge', ?);
                """,
                (merge_into_id, raw_transcript.strip(), photo_url, now),
            )

            next_photo_url = target["photo_url"] or photo_url
            conn.execute(
                """
                UPDATE complaints
                SET support_count = support_count + 1,
                    photo_url = ?,
                    updated_at = ?
                WHERE complaint_id = ?;
                """,
                (next_photo_url, now, merge_into_id),
            )

            updated = conn.execute(
                "SELECT * FROM complaints WHERE complaint_id = ?;",
                (merge_into_id,),
            ).fetchone()
            evidence_map, history_map = _fetch_children_maps(conn, [merge_into_id])
            return _serialize_complaint(updated, evidence_map, history_map), True

        complaint_id = generate_complaint_id(conn)
        conn.execute(
            """
            INSERT INTO complaints (
                complaint_id, raw_transcript, language, category, severity,
                latitude, longitude, landmark, photo_url, status,
                support_count, reopen_count, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Received', 1, 0, ?, ?);
            """,
            (
                complaint_id,
                raw_transcript.strip(),
                language,
                category,
                severity,
                float(latitude),
                float(longitude),
                landmark.strip(),
                photo_url,
                now,
                now,
            ),
        )
        conn.execute(
            """
            INSERT INTO status_history (
                complaint_id, old_status, new_status, actor, changed_at
            ) VALUES (?, NULL, 'Received', 'Citizen (Voice Confirm)', ?);
            """,
            (complaint_id, now),
        )

        created = conn.execute(
            "SELECT * FROM complaints WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        evidence_map, history_map = _fetch_children_maps(conn, [complaint_id])
        return _serialize_complaint(created, evidence_map, history_map), False


def transition_complaint_status(
    complaint_id: str,
    new_status: str,
    actor: str = "Municipal Officer",
    assigned_department: str | None = None,
    assigned_team: str | None = None,
    progress_note: str | None = None,
    completion_photo_url: str | None = None,
    db_path: str | Path | None = None,
) -> dict[str, Any]:
    """Advance a complaint along the municipal workflow transitions."""
    if new_status not in VALID_STATUSES:
        raise DomainError(f"Unsupported status '{new_status}'.", status_code=422)

    now = utc_now_iso()
    with db_session(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM complaints WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        if row is None:
            raise NotFoundError(f"Complaint '{complaint_id}' not found.")

        current_status = row["status"]
        allowed = MUNICIPAL_TRANSITIONS.get(current_status, ())
        if new_status not in allowed:
            if current_status == "Marked Resolved":
                raise InvalidTransitionError(
                    "Ticket is 'Marked Resolved' and requires citizen verification via /verify."
                )
            if current_status == "Verified Resolved":
                raise InvalidTransitionError(
                    "Ticket is 'Verified Resolved' (terminal state) and cannot transition further."
                )
            raise InvalidTransitionError(
                f"Invalid transition from '{current_status}' to '{new_status}'. "
                f"Allowed next statuses: {list(allowed)}."
            )

        next_dept = (
            assigned_department.strip()
            if assigned_department and assigned_department.strip()
            else (row["assigned_department"] if "assigned_department" in row.keys() else None)
        )
        next_team = (
            assigned_team.strip()
            if assigned_team and assigned_team.strip()
            else (row["assigned_team"] if "assigned_team" in row.keys() else None)
        )
        next_note = (
            progress_note.strip()
            if progress_note and progress_note.strip()
            else (row["progress_note"] if "progress_note" in row.keys() else None)
        )

        conn.execute(
            """
            UPDATE complaints
            SET status = ?, assigned_department = ?, assigned_team = ?, progress_note = ?, updated_at = ?
            WHERE complaint_id = ?;
            """,
            (new_status, next_dept, next_team, next_note, now, complaint_id),
        )
        history_actor = f"{actor} ({next_dept})" if next_dept else actor
        conn.execute(
            """
            INSERT INTO status_history (
                complaint_id, old_status, new_status, actor, changed_at
            ) VALUES (?, ?, ?, ?, ?);
            """,
            (complaint_id, current_status, new_status, history_actor, now),
        )

        if completion_photo_url or (progress_note and progress_note.strip()):
            ev_type = (
                "officer_completion"
                if (completion_photo_url or new_status == "Marked Resolved")
                else "officer_update"
            )
            ev_note = (progress_note or "").strip() or f"Municipal status updated to {new_status}."
            conn.execute(
                """
                INSERT INTO complaint_evidence (
                    complaint_id, note, photo_url, evidence_type, created_at
                ) VALUES (?, ?, ?, ?, ?);
                """,
                (complaint_id, ev_note, completion_photo_url, ev_type, now),
            )

        updated = conn.execute(
            "SELECT * FROM complaints WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        evidence_map, history_map = _fetch_children_maps(conn, [complaint_id])
        return _serialize_complaint(updated, evidence_map, history_map)


def verify_complaint(
    complaint_id: str,
    *,
    confirmed: bool,
    reopen_note: str | None = None,
    photo_url: str | None = None,
    db_path: str | Path | None = None,
) -> dict[str, Any]:
    """Handle citizen verification of a 'Marked Resolved' complaint (confirm or reopen)."""
    now = utc_now_iso()
    with db_session(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM complaints WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        if row is None:
            raise NotFoundError(f"Complaint '{complaint_id}' not found.")

        current_status = row["status"]
        if current_status != "Marked Resolved":
            raise InvalidTransitionError(
                f"Citizen verification is only allowed when status is 'Marked Resolved' "
                f"(current status: '{current_status}')."
            )

        if confirmed:
            new_status = "Verified Resolved"
            actor = "Citizen Confirmation"
            conn.execute(
                """
                UPDATE complaints
                SET status = ?, updated_at = ?
                WHERE complaint_id = ?;
                """,
                (new_status, now, complaint_id),
            )
            conn.execute(
                """
                INSERT INTO status_history (
                    complaint_id, old_status, new_status, actor, changed_at
                ) VALUES (?, ?, ?, ?, ?);
                """,
                (complaint_id, current_status, new_status, actor, now),
            )
        else:
            new_status = "Reopened"
            actor = "Citizen Rejection"
            note_text = (reopen_note or "").strip() or "Citizen reported hazard is not yet fixed."
            escalated_severity = SEVERITY_ESCALATION.get(row["severity"], "High")
            next_photo_url = photo_url or row["photo_url"]

            conn.execute(
                """
                INSERT INTO complaint_evidence (
                    complaint_id, note, photo_url, evidence_type, created_at
                ) VALUES (?, ?, ?, 'reopen', ?);
                """,
                (complaint_id, note_text, photo_url, now),
            )
            conn.execute(
                """
                UPDATE complaints
                SET status = ?,
                    severity = ?,
                    reopen_count = reopen_count + 1,
                    photo_url = ?,
                    updated_at = ?
                WHERE complaint_id = ?;
                """,
                (new_status, escalated_severity, next_photo_url, now, complaint_id),
            )
            conn.execute(
                """
                INSERT INTO status_history (
                    complaint_id, old_status, new_status, actor, changed_at
                ) VALUES (?, ?, ?, ?, ?);
                """,
                (complaint_id, current_status, new_status, actor, now),
            )

        updated = conn.execute(
            "SELECT * FROM complaints WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        evidence_map, history_map = _fetch_children_maps(conn, [complaint_id])
        return _serialize_complaint(updated, evidence_map, history_map)


def list_community_complaints(
    *,
    voter_id: str | None = None,
    db_path: str | Path | None = None,
) -> list[dict[str, Any]]:
    """Return complaints enriched with upvote and discussion counts ordered by community support."""
    clean_voter = (voter_id or "").strip()
    with db_session(db_path) as conn:
        rows = conn.execute(
            """
            SELECT c.*,
                COALESCE(u.cnt, 0) AS upvote_count,
                COALESCE(cm.cnt, 0) AS comment_count
            FROM complaints c
            LEFT JOIN (
                SELECT complaint_id, COUNT(*) AS cnt
                FROM complaint_upvotes
                GROUP BY complaint_id
            ) u ON u.complaint_id = c.complaint_id
            LEFT JOIN (
                SELECT complaint_id, COUNT(*) AS cnt
                FROM complaint_comments
                GROUP BY complaint_id
            ) cm ON cm.complaint_id = c.complaint_id
            ORDER BY upvote_count DESC, comment_count DESC, c.updated_at DESC, c.complaint_id DESC;
            """
        ).fetchall()

        upvoted_ids: set[str] = set()
        if clean_voter:
            voter_rows = conn.execute(
                "SELECT complaint_id FROM complaint_upvotes WHERE voter_id = ?;",
                (clean_voter,),
            ).fetchall()
            upvoted_ids = {r["complaint_id"] for r in voter_rows}

        ids = [row["complaint_id"] for row in rows]
        evidence_map, history_map = _fetch_children_maps(conn, ids)
        result: list[dict[str, Any]] = []
        for row in rows:
            serialized = _serialize_complaint(row, evidence_map, history_map)
            serialized["upvote_count"] = int(row["upvote_count"])
            serialized["comment_count"] = int(row["comment_count"])
            serialized["has_upvoted"] = row["complaint_id"] in upvoted_ids
            result.append(serialized)
        return result


def set_complaint_upvote(
    complaint_id: str,
    voter_id: str,
    *,
    upvoted: bool,
    db_path: str | Path | None = None,
) -> dict[str, Any]:
    """Idempotently set or remove a citizen upvote for a complaint."""
    clean_voter = (voter_id or "").strip() or "anonymous"
    now = utc_now_iso()

    with db_session(db_path) as conn:
        row = conn.execute(
            "SELECT complaint_id FROM complaints WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        if row is None:
            raise NotFoundError(f"Complaint '{complaint_id}' not found.")

        if upvoted:
            conn.execute(
                """
                INSERT OR IGNORE INTO complaint_upvotes (complaint_id, voter_id, created_at)
                VALUES (?, ?, ?);
                """,
                (complaint_id, clean_voter, now),
            )
        else:
            conn.execute(
                "DELETE FROM complaint_upvotes WHERE complaint_id = ? AND voter_id = ?;",
                (complaint_id, clean_voter),
            )

        count_row = conn.execute(
            "SELECT COUNT(*) AS cnt FROM complaint_upvotes WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        has_row = conn.execute(
            "SELECT 1 FROM complaint_upvotes WHERE complaint_id = ? AND voter_id = ?;",
            (complaint_id, clean_voter),
        ).fetchone()

        return {
            "complaint_id": complaint_id,
            "upvote_count": int(count_row["cnt"]) if count_row else 0,
            "has_upvoted": has_row is not None,
        }


def get_complaint_discussion(
    complaint_id: str,
    *,
    voter_id: str | None = None,
    db_path: str | Path | None = None,
) -> dict[str, Any]:
    """Fetch public discussion comments and upvote totals for a single complaint."""
    clean_voter = (voter_id or "").strip()
    with db_session(db_path) as conn:
        row = conn.execute(
            "SELECT complaint_id FROM complaints WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        if row is None:
            raise NotFoundError(f"Complaint '{complaint_id}' not found.")

        upvote_row = conn.execute(
            "SELECT COUNT(*) AS cnt FROM complaint_upvotes WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        has_upvoted = False
        if clean_voter:
            has_row = conn.execute(
                "SELECT 1 FROM complaint_upvotes WHERE complaint_id = ? AND voter_id = ?;",
                (complaint_id, clean_voter),
            ).fetchone()
            has_upvoted = has_row is not None

        comment_rows = conn.execute(
            """
            SELECT id, complaint_id, author, message, created_at
            FROM complaint_comments
            WHERE complaint_id = ?
            ORDER BY id DESC;
            """,
            (complaint_id,),
        ).fetchall()

        comments = [
            {
                "id": int(c["id"]),
                "complaint_id": c["complaint_id"],
                "author": c["author"],
                "message": c["message"],
                "created_at": c["created_at"],
            }
            for c in comment_rows
        ]
        return {
            "complaint_id": complaint_id,
            "upvote_count": int(upvote_row["cnt"]) if upvote_row else 0,
            "has_upvoted": has_upvoted,
            "comment_count": len(comments),
            "comments": comments,
        }


def add_complaint_comment(
    complaint_id: str,
    *,
    message: str,
    author: str = "Neighbour",
    db_path: str | Path | None = None,
) -> dict[str, Any]:
    """Append a public neighbour discussion comment to an existing complaint."""
    clean_message = message.strip()
    if not clean_message:
        raise DomainError("Comment message cannot be empty.", status_code=422)
    clean_author = (author or "").strip() or "Neighbour"
    now = utc_now_iso()

    with db_session(db_path) as conn:
        row = conn.execute(
            "SELECT complaint_id FROM complaints WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()
        if row is None:
            raise NotFoundError(f"Complaint '{complaint_id}' not found.")

        cursor = conn.execute(
            """
            INSERT INTO complaint_comments (complaint_id, author, message, created_at)
            VALUES (?, ?, ?, ?);
            """,
            (complaint_id, clean_author, clean_message, now),
        )
        comment_id = int(cursor.lastrowid)
        count_row = conn.execute(
            "SELECT COUNT(*) AS cnt FROM complaint_comments WHERE complaint_id = ?;",
            (complaint_id,),
        ).fetchone()

        return {
            "complaint_id": complaint_id,
            "comment_count": int(count_row["cnt"]) if count_row else 1,
            "comment": {
                "id": comment_id,
                "complaint_id": complaint_id,
                "author": clean_author,
                "message": clean_message,
                "created_at": now,
            },
        }
