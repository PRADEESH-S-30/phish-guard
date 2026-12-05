"""SQLite persistence layer for PhishGuard scan history."""

from __future__ import annotations

from contextlib import closing
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "phishguard.db"


def get_db_path() -> Path:
    env_path = os.environ.get("PHISHGUARD_DB_PATH")
    return Path(env_path) if env_path else DEFAULT_DB_PATH


def _connect() -> sqlite3.Connection:
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with closing(_connect()) as conn:
        with conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS scans (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp TEXT NOT NULL,
                    input_type TEXT NOT NULL CHECK(input_type IN ('url', 'email')),
                    input_text TEXT NOT NULL,
                    verdict TEXT NOT NULL CHECK(verdict IN ('Safe', 'Suspicious', 'Phishing')),
                    score INTEGER NOT NULL CHECK(score >= 0 AND score <= 100),
                    summary TEXT
                )
                """
            )


def insert_scan(
    input_type: str,
    input_text: str,
    verdict: str,
    score: int,
    summary: str = "",
) -> int:
    timestamp = datetime.now(timezone.utc).isoformat()
    # Store a bounded preview for long email bodies
    stored_text = input_text[:1000]
    with closing(_connect()) as conn:
        with conn:
            cursor = conn.execute(
                """
                INSERT INTO scans (timestamp, input_type, input_text, verdict, score, summary)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (timestamp, input_type, stored_text, verdict, int(score), summary[:300]),
            )
            return int(cursor.lastrowid or 0)


def get_history(
    search: str | None = None,
    verdict: str | None = None,
    input_type: str | None = None,
    limit: int = 200,
) -> dict[str, Any]:
    with closing(_connect()) as conn:
        # Aggregate counts across all stored scans
        counts_row = conn.execute(
            """
            SELECT
                COUNT(*) AS total_scans,
                SUM(CASE WHEN verdict = 'Phishing' THEN 1 ELSE 0 END) AS phishing_count,
                SUM(CASE WHEN verdict = 'Suspicious' THEN 1 ELSE 0 END) AS suspicious_count,
                SUM(CASE WHEN verdict = 'Safe' THEN 1 ELSE 0 END) AS safe_count
            FROM scans
            """
        ).fetchone()

        clauses: list[str] = []
        params: list[Any] = []

        if search:
            clauses.append("(input_text LIKE ? OR summary LIKE ?)")
            like = f"%{search.strip()}%"
            params.extend([like, like])

        if verdict and verdict in {"Safe", "Suspicious", "Phishing"}:
            clauses.append("verdict = ?")
            params.append(verdict)

        if input_type and input_type in {"url", "email"}:
            clauses.append("input_type = ?")
            params.append(input_type)

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        query = f"""
            SELECT id, timestamp, input_type, input_text, verdict, score, summary
            FROM scans
            {where_sql}
            ORDER BY id DESC
            LIMIT ?
        """
        params.append(limit)
        rows = conn.execute(query, params).fetchall()

        return {
            "total_scans": int(counts_row["total_scans"] or 0),
            "phishing_count": int(counts_row["phishing_count"] or 0),
            "suspicious_count": int(counts_row["suspicious_count"] or 0),
            "safe_count": int(counts_row["safe_count"] or 0),
            "items": [dict(row) for row in rows],
        }


def clear_history() -> int:
    with closing(_connect()) as conn:
        with conn:
            cursor = conn.execute("DELETE FROM scans")
            return int(cursor.rowcount)
