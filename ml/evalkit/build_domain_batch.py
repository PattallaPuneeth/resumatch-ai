"""Build one review batch that holds whole jobs of one domain (every resume paired with each job).

Reads the already-scored v3.2 queue (eval-inbox/review_queue_v32/batch_*.csv), keeps pairs whose job
is classed as IT / data science, groups them by job, and writes one CSV for review_tool2.html.

    python -m ml.evalkit.build_domain_batch --domain it --out eval-inbox/review_queue_v32/batch_it_ds.csv
"""

from __future__ import annotations

import argparse
import csv
import glob
import re
from collections import defaultdict
from datetime import date
from pathlib import Path
from typing import Any

csv.field_size_limit(10**9)
ROOT = Path(__file__).resolve().parents[2]

IT_TITLE = re.compile(
    r"\b(software|developer|data scien\w*|data engineer\w*|data analyst|machine learning|ml engineer|"
    r"ai engineer|devops|cloud|full[- ]?stack|front[- ]?end|back[- ]?end|java|python|\.net|qa engineer|"
    r"test automation|sdet|cyber\w*|security (analyst|engineer)|network (engineer|administrator)|"
    r"database|dba|etl|salesforce|sap |programmer|web developer|systems? (engineer|administrator)|"
    r"it support|site reliability|sre|bi (developer|analyst|engineer)|business intelligence|analytics engineer)",
    re.I,
)
IT_BODY = re.compile(
    r"\b(python|java|sql|aws|azure|gcp|spark|kubernetes|docker|api|git|javascript|react|etl|"
    r"machine learning|data pipeline|devops|ci/cd|scala|databricks|snowflake|tableau|power bi)\b",
    re.I,
)
ACCT_TITLE = re.compile(
    r"\b(accountant|accounting|auditor|audit|bookkeep\w*|controller|payroll|tax (accountant|preparer)|"
    r"accounts (payable|receivable)|cpa|treasury|financial analyst)\b",
    re.I,
)


def job_domain(jd: str, resume: str) -> str:
    """'it', 'accounting' or 'other', from the job text (and the engine's role field as a hint)."""
    head = " ".join(jd.split())[:500]
    it_head = len(IT_TITLE.findall(head))
    ac_head = len(ACCT_TITLE.findall(head))
    it_body = len(IT_BODY.findall(jd))
    ac_body = len(ACCT_TITLE.findall(jd))
    field = ""
    try:
        from ml.scoring.roles import role_fit

        field = (role_fit(jd, resume, date(2026, 11, 12)).get("jd_role") or {}).get("field") or ""
    except Exception:
        pass
    it_score = 2 * it_head + min(it_body, 8) / 2 + (3 if field == "software_it" else 0)
    ac_score = 2 * ac_head + min(ac_body, 8) / 2 + (3 if field == "accounting_finance" else 0)
    if it_score >= 3 and it_score > ac_score:
        return "it"
    if ac_score >= 3 and ac_score > it_score:
        return "accounting"
    return "other"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default="eval-inbox/review_queue_v32")
    ap.add_argument("--domain", default="it")
    ap.add_argument("--out", default="eval-inbox/review_queue_v32/batch_it_ds.csv")
    args = ap.parse_args()

    rows: list[dict[str, Any]] = []
    for f in sorted(glob.glob(str(ROOT / args.src / "batch_[0-9]*.csv"))):
        with open(f, encoding="utf-8", newline="") as fh:
            rows.extend(csv.DictReader(fh))
    fields = list(rows[0].keys())

    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in rows:
        groups[r["job_description_text"]].append(r)

    kept: list[tuple[str, list[dict[str, Any]]]] = []
    counts = {"it": 0, "accounting": 0, "other": 0}
    skipped_other: list[str] = []
    for jd, rs in groups.items():
        d = job_domain(jd, rs[0]["resume_text"])
        counts[d] += 1
        if d == args.domain:
            kept.append((jd, rs))
        elif d == "other":
            skipped_other.append(" ".join(jd.split())[:90])

    def edge(r: dict[str, Any]) -> float:
        s = r["engine_score"]
        return 0.0 if s == "" else min(abs(float(s) - 40), abs(float(s) - 70))

    kept.sort(key=lambda t: sum(edge(r) for r in t[1]) / len(t[1]))
    out = ROOT / args.out
    with out.open("w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=fields + ["job_group"])
        w.writeheader()
        for i, (_jd, rs) in enumerate(kept, 1):
            for r in sorted(rs, key=edge):
                w.writerow({**r, "job_group": f"job{i:03d}"})
    n = sum(len(rs) for _, rs in kept)
    print(f"jobs by domain: {counts}")
    print(f"wrote {out.name}: {len(kept)} jobs, {n} pairs, {n / max(len(kept), 1):.1f} resumes per job")
    print("sample of jobs left as 'other':")
    for s in skipped_other[:12]:
        print("  -", s)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
