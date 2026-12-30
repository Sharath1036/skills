"""Local job application log in SQLite (standard library only).

  python joblog.py init
  python joblog.py check --company "Acme" --role "Data Analyst" [--url URL] [--job-id 123]   # exit 3 = possible duplicate
  python joblog.py add --file row.json          # or --json '{"company": ...}'; prints the new id
  python joblog.py update 12 status=applied "notes=submitted by candidate" url+=https://...
  python joblog.py list [--status pending] [--since 2026-01-01]
  python joblog.py get 12
  python joblog.py stats [--since 2026-01-01]
  python joblog.py export > log.jsonl

The database defaults to ./job_log.db; pass --db PATH or set JOB_LOG_DB.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sqlite3
import sys
from pathlib import Path

STATUSES = ("applied", "pending", "skipped", "assessment", "interview", "offer", "rejected")
FIELDS = ("platform", "source_platform", "company", "role", "location", "work_mode", "experience_required",
          "salary", "employment_type", "date_posted", "applied_on", "job_id", "urls", "apply_url", "resume",
          "cover_letter", "status", "notes", "emails", "jd")
LIST_FIELDS = ("urls", "emails")

SCHEMA = f"""
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  {", ".join(f + " TEXT" for f in FIELDS)},
  created_at TEXT DEFAULT (datetime('now')),
  CHECK (status IN {STATUSES})
);
"""


def connect(path: str) -> sqlite3.Connection:
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute(SCHEMA)
    return db


def norm(s: str | None) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def as_list(v) -> list[str]:
    if v is None:
        return []
    if isinstance(v, list):
        return [str(x).strip() for x in v if str(x).strip()]
    s = str(v).strip()
    if s.startswith("["):
        return as_list(json.loads(s))
    return [x.strip() for x in s.split(",") if x.strip()]


def row_dict(r: sqlite3.Row) -> dict:
    d = dict(r)
    for f in LIST_FIELDS:
        d[f] = json.loads(d[f]) if d.get(f) else []
    return d


def find_duplicates(db, company, role, urls, job_id) -> list[dict]:
    hits = []
    c, ro = norm(company), norm(role)
    for r in db.execute("SELECT * FROM jobs"):
        d = row_dict(r)
        same_url = bool(set(urls) & set(d["urls"] + ([d["apply_url"]] if d["apply_url"] else [])))
        same_id = bool(job_id) and str(job_id) == (d["job_id"] or "")
        dc = norm(d["company"])
        same_company = bool(c and dc) and (c in dc or dc in c)
        same_role = bool(ro) and norm(d["role"]) == ro
        if same_url or same_id or (same_company and same_role):
            hits.append(d)
    return hits


def cmd_check(db, a):
    hits = find_duplicates(db, a.company, a.role, as_list(a.url), a.job_id)
    for h in hits:
        print(f"possible duplicate: #{h['id']} {h['company']} | {h['role']} | {h['status']} | {h['applied_on']}")
    sys.exit(3 if hits else 0)


def cmd_add(db, a):
    row = json.loads(Path(a.file).read_text(encoding="utf-8")) if a.file else json.loads(a.json)
    unknown = set(row) - set(FIELDS)
    if unknown:
        sys.exit(f"unknown fields: {sorted(unknown)}; allowed: {FIELDS}")
    if row.get("status") not in STATUSES:
        sys.exit(f"status must be one of {STATUSES}")
    row.setdefault("applied_on", dt.date.today().isoformat())
    for f in LIST_FIELDS:
        row[f] = json.dumps(as_list(row.get(f)))
    if not a.force and row["status"] != "skipped":
        hits = find_duplicates(db, row.get("company"), row.get("role"), json.loads(row["urls"]), row.get("job_id"))
        if hits:
            print(f"refused: possible duplicate of #{hits[0]['id']} (use --force, or log it as skipped)")
            sys.exit(3)
    cols = list(row)
    cur = db.execute(f"INSERT INTO jobs ({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})",
                     [row[c] for c in cols])
    db.commit()
    print(cur.lastrowid)


def cmd_update(db, a):
    r = db.execute("SELECT * FROM jobs WHERE id = ?", (a.id,)).fetchone()
    if not r:
        sys.exit(f"no row {a.id}")
    d = row_dict(r)
    sets = {}
    for kv in a.changes:
        k, _, v = kv.partition("=")
        append = k.endswith("+")
        k = k.rstrip("+")
        if k not in FIELDS:
            sys.exit(f"unknown field {k}")
        if k in LIST_FIELDS:
            vals = (d[k] if append else []) + [x for x in as_list(v) if not append or x not in d[k]]
            sets[k] = json.dumps(vals)
        else:
            if k == "status" and v not in STATUSES:
                sys.exit(f"status must be one of {STATUSES}")
            sets[k] = v
    db.execute(f"UPDATE jobs SET {', '.join(k + ' = ?' for k in sets)} WHERE id = ?", [*sets.values(), a.id])
    db.commit()
    print(f"updated #{a.id}: {', '.join(sets)}")


def query(db, status=None, since=None):
    sql, args = "SELECT * FROM jobs WHERE 1=1", []
    if status:
        sql += " AND status = ?"
        args.append(status)
    if since:
        sql += " AND applied_on >= ?"
        args.append(since)
    return [row_dict(r) for r in db.execute(sql + " ORDER BY id", args)]


def cmd_list(db, a):
    for d in query(db, a.status, a.since):
        print(f"#{d['id']:<5} {d['applied_on'] or '':10} {d['status']:10} {d['platform'] or '':12} "
              f"{d['company'] or ''} | {d['role'] or ''} | {(d['notes'] or '')[:80]}")


def cmd_stats(db, a):
    counts: dict[tuple, int] = {}
    for d in query(db, None, a.since):
        k = (d["platform"] or "?", d["status"])
        counts[k] = counts.get(k, 0) + 1
    for (p, s), n in sorted(counts.items()):
        print(f"{p:16} {s:10} {n}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--db", default=os.environ.get("JOB_LOG_DB", "job_log.db"))
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("init")
    p = sub.add_parser("check")
    p.add_argument("--company", required=True)
    p.add_argument("--role", required=True)
    p.add_argument("--url", action="append")
    p.add_argument("--job-id")
    p = sub.add_parser("add")
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--file")
    g.add_argument("--json")
    p.add_argument("--force", action="store_true")
    p = sub.add_parser("update")
    p.add_argument("id", type=int)
    p.add_argument("changes", nargs="+")
    for name in ("list", "stats", "export"):
        p = sub.add_parser(name)
        p.add_argument("--status", choices=STATUSES) if name != "stats" else None
        p.add_argument("--since")
    p = sub.add_parser("get")
    p.add_argument("id", type=int)
    a = ap.parse_args()
    db = connect(a.db)
    if a.cmd == "init":
        print(f"log ready: {Path(a.db).resolve()}")
    elif a.cmd == "check":
        cmd_check(db, a)
    elif a.cmd == "add":
        cmd_add(db, a)
    elif a.cmd == "update":
        cmd_update(db, a)
    elif a.cmd == "list":
        cmd_list(db, a)
    elif a.cmd == "stats":
        cmd_stats(db, a)
    elif a.cmd == "export":
        for d in query(db, a.status, a.since):
            print(json.dumps(d, ensure_ascii=False))
    elif a.cmd == "get":
        r = db.execute("SELECT * FROM jobs WHERE id = ?", (a.id,)).fetchone()
        print(json.dumps(row_dict(r), indent=2, ensure_ascii=False) if r else f"no row {a.id}")


if __name__ == "__main__":
    main()
