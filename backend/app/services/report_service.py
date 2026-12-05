"""
backend/app/services/report_service.py
Stores public reports in SQLite and links them to ANVESHAK/TrueNet cases + graph.
"""
import json
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_PATH = Path(__file__).resolve().parents[1] / "data" / "truenet_reports.db"  # *.db is gitignored

VALID_STATUSES = {"PENDING_REVIEW", "UNDER_REVIEW", "LINKED_TO_CASE", "DISMISSED"}
JSON_FIELDS = ("extracted_entities",)


def _conn() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _conn() as c:
        c.execute(
            """
            CREATE TABLE IF NOT EXISTS reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_id TEXT UNIQUE,
                source_type TEXT NOT NULL DEFAULT 'public_submission',
                article_url TEXT,
                article_text TEXT,
                prediction TEXT,
                confidence REAL,
                extracted_entities TEXT,
                complaint_description TEXT,
                reporter_contact TEXT,
                status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
                case_id TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )


init_db()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _row(r: sqlite3.Row) -> Dict[str, Any]:
    d = dict(r)
    for f in JSON_FIELDS:
        d[f] = json.loads(d[f]) if d.get(f) else {}
    d.pop("id", None)
    return d


def create_report(data: Dict[str, Any]) -> Dict[str, Any]:
    now = _now()
    with _conn() as c:
        cur = c.execute(
            """INSERT INTO reports
               (source_type, article_url, article_text, prediction, confidence,
                extracted_entities, complaint_description, reporter_contact,
                status, case_id, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                "public_submission",
                data.get("article_url"),
                data.get("article_text"),
                data.get("prediction"),
                data.get("confidence"),
                json.dumps(data.get("extracted_entities", {})),
                data.get("complaint_description"),
                data.get("reporter_contact"),
                "PENDING_REVIEW",
                None,
                now,
                now,
            ),
        )
        rid = f"TN-{cur.lastrowid:03d}"
        c.execute("UPDATE reports SET report_id=? WHERE id=?", (rid, cur.lastrowid))
    return get_report(rid)  # type: ignore[return-value]


def get_report(report_id: str) -> Optional[Dict[str, Any]]:
    with _conn() as c:
        r = c.execute("SELECT * FROM reports WHERE report_id=?", (report_id,)).fetchone()
    return _row(r) if r else None


def list_reports(status: Optional[str] = None) -> List[Dict[str, Any]]:
    q, args = "SELECT * FROM reports", ()
    if status:
        q, args = q + " WHERE status=?", (status,)
    q += " ORDER BY id DESC"
    with _conn() as c:
        rows = c.execute(q, args).fetchall()
    out = []
    for r in rows:
        d = _row(r)
        d["article_text"] = (d.get("article_text") or "")[:200]  # preview only in list view
        out.append(d)
    return out


def update_status(report_id: str, status: str) -> Optional[Dict[str, Any]]:
    with _conn() as c:
        c.execute("UPDATE reports SET status=?, updated_at=? WHERE report_id=?", (status, _now(), report_id))
    return get_report(report_id)


def link_case(report_id: str, case_id: str) -> Optional[Dict[str, Any]]:
    with _conn() as c:
        c.execute(
            "UPDATE reports SET case_id=?, status='LINKED_TO_CASE', updated_at=? WHERE report_id=?",
            (case_id, _now(), report_id),
        )
    return get_report(report_id)


# ---- Graph matching: do the report's entities already exist in the graph? ----
def _digits(s: str) -> str:
    return re.sub(r"\D", "", s or "")


def find_graph_matches(entities: Dict[str, Any]) -> List[Dict[str, Any]]:
    try:
        from app.graph.graph_adapter import graph_engine

        nodes = graph_engine.get_full_graph().nodes
    except Exception as e:  # graph not ready: never break the report flow
        print(f"[TrueNet] graph match skipped: {e!r}")
        return []

    wanted = []  # (kind, display_value, needle, digits_only)
    for p in entities.get("phone_numbers", []):
        d = _digits(p)[-10:]
        if len(d) == 10:
            wanted.append(("phone", p, d, True))
    for o in entities.get("organisations", []):
        wanted.append(("organisation", o, o.lower(), False))
    for a in entities.get("bank_accounts", []):
        wanted.append(("bank_account", a, _digits(a), True))
    for w in entities.get("websites", []):
        wanted.append(("website", w, w.lower(), False))

    matches = []
    for kind, shown, needle, digits_only in wanted:
        for n in nodes:
            hay = f"{n.id} {n.label}"
            hit = needle in _digits(hay) if digits_only else needle in hay.lower()
            if hit:
                matches.append(
                    {
                        "report_entity": shown,
                        "entity_kind": kind,
                        "graph_node_id": n.id,
                        "graph_node_label": n.label,
                        "graph_node_type": n.type,
                        "cases": list(getattr(n, "cases", []) or []),
                    }
                )
    return matches
