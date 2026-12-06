"""Compare the old engine with the engine fed by AI-cleaned job + resume text, against owner labels.

    python -m ml.evalkit.ai_clean_eval --pairs eval-inbox/judge_pairs_191.csv
Needs the cleaning cache from ml.evalkit.ai_clean. Rows whose job or resume failed cleaning are listed
and left out of every column, so all columns cover the same pairs.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
from collections import Counter
from datetime import date
from typing import Any

from ml.evalkit.ai_clean import CACHE
from ml.evalkit.llm_judge import redact
from ml.scoring import pipeline_v32 as P

csv.field_size_limit(10**9)
B = ["No Fit", "Potential Fit", "Good Fit"]
TECH = {"software_it", "data_ai"}
ASOF = date(2026, 11, 12)


def cached(kind: str, text: str) -> dict[str, Any] | None:
    p = CACHE / kind / f"{hashlib.sha1((kind + text).encode()).hexdigest()}.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def job_text(j: dict[str, Any]) -> str:
    lines = [f"{j.get('title', '')}", "Requirements:"]
    for q in j.get("requirements", []):
        cue = "Required" if q.get("importance") == "must" else "Preferred"
        close = ", ".join(q.get("close_skills") or [])
        lines.append(f"- {cue}: {q.get('skill', '')}" + (f" (or {close})" if close else ""))
    if j.get("years_needed"):
        lines.append(f"- Required: {j['years_needed']}+ years of experience")
    if j.get("degree_needed"):
        lines.append(f"- Required: {j['degree_needed']}")
    return "\n".join(lines)


def resume_text(r: dict[str, Any]) -> str:
    lines = [f"Summary: {r.get('level', '')} {r.get('field', '')}, {r.get('total_years')} years of experience",
             "Skills: " + ", ".join(str(x) for x in r.get("skills", [])), "Experience:"]
    for ro in r.get("roles", []):
        if not isinstance(ro, dict):
            lines.append(f"- {ro}")
            continue
        lines.append(f"- {ro.get('title', '')} ({ro.get('years')} years): {ro.get('did', '')}")
    lines.append("Education: " + "; ".join(str(x) for x in r.get("degrees", [])))
    return "\n".join(lines)


def field_cap(score: int, j: dict[str, Any], r: dict[str, Any]) -> int:
    jf, rf = j.get("field"), r.get("field")
    if jf and rf and jf != rf and not ({jf, rf} <= TECH) and "other" not in (jf, rf):
        return min(score, 35)
    return score


def show(name: str, truth: list[str], pred: list[str]) -> None:
    n = len(truth)
    c = Counter(zip(truth, pred, strict=True))
    ok = sum(v for (t, p), v in c.items() if t == p)
    rec = []
    print(f"\n== {name}: correct {ok}/{n} ({ok / n:.0%})")
    for t in B:
        tot = sum(1 for x in truth if x == t)
        if tot:
            rec.append(c[(t, t)] / tot)
        print(f"   {t:14s} labelled {tot:3d}: found {c[(t, t)]:3d} -> " + "  ".join(f"{p[:4]} {c[(t, p)]}" for p in B))
    print(f"   average of the three recalls: {sum(rec) / len(rec):.0%}   opposite extreme: "
          f"{c[('No Fit', 'Good Fit')] + c[('Good Fit', 'No Fit')]}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pairs", required=True)
    a = ap.parse_args()
    rows = list(csv.DictReader(open(a.pairs, encoding="utf-8-sig")))
    truth: list[str] = []
    cols: dict[str, list[str]] = {k: [] for k in
                                  ["old engine (as it was)", "old engine + contact/floor fixes",
                                   "AI-cleaned job + original resume", "AI-cleaned job + AI-cleaned resume",
                                   "  same, plus wrong-field cap", "AI-cleaned job + original resume, plus wrong-field cap"]}
    skipped = 0
    for r in rows:
        j, rs = cached("job", r["job_description_text"]), cached("resume", r["resume_text"])
        if not j or not rs or "_error" in j or "_error" in rs:
            skipped += 1
            continue
        raw_jd, raw_rs = r["job_description_text"], r["resume_text"]
        truth.append(r["human_label"])
        sc = lambda res, jd, thin: P.assess_pair(res, jd, as_of=ASOF, thin_floor=thin, drop_boilerplate=False)["raw_score"]  # noqa: E731
        old = P.assess_pair(raw_rs, raw_jd, as_of=ASOF, drop_boilerplate=False)["score"]
        cols["old engine (as it was)"].append(P.band_for(old if old is not None else 40))
        cols["old engine + contact/floor fixes"].append(
            P.band_for(P.assess_pair(raw_rs, raw_jd, as_of=ASOF, thin_floor=False)["raw_score"]))
        jt, rt = job_text(j), resume_text(rs)
        s_a = sc(redact(raw_rs), jt, False)
        s_b = sc(rt, jt, False)
        cols["AI-cleaned job + original resume"].append(P.band_for(s_a))
        cols["AI-cleaned job + AI-cleaned resume"].append(P.band_for(s_b))
        cols["  same, plus wrong-field cap"].append(P.band_for(field_cap(s_b, j, rs)))
        cols["AI-cleaned job + original resume, plus wrong-field cap"].append(P.band_for(field_cap(s_a, j, rs)))
    print(f"pairs compared: {len(truth)} (left out, cleaning failed: {skipped})")
    print("labels: " + ", ".join(f"{b} {truth.count(b)}" for b in B)
          + f" | always 'No Fit' = {truth.count('No Fit') / max(len(truth), 1):.0%}")
    for k, v in cols.items():
        show(k, truth, v)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
