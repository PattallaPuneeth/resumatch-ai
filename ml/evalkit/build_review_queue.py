"""Build the human review queue from the 8K dataset.

Treats every row as UNLABELLED: the file's own label column is never copied into the queue.
Runs the v3.1 engine on each unique pair, adds a short plain-language reason list, and orders
pairs so the most useful ones come first (scores near the band edges 40 and 70, low confidence),
with a random slice mixed in and 20% of pairs hiding the engine's guess (bias check).

    python -m ml.evalkit.build_review_queue --engine v32 --out eval-inbox/review_queue_v32
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import random
import sys
from concurrent.futures import ProcessPoolExecutor
from datetime import date
from pathlib import Path
from typing import Any

csv.field_size_limit(10**9)
ROOT = Path(__file__).resolve().parents[2]
AS_OF = date(2026, 11, 12)
SOURCES = ["8K-rows-dataset/train.csv", "8K-rows-dataset/test.csv"]
BATCH = 500


def _num(v: Any) -> str:
    try:
        return f"{float(v):.1f}".rstrip("0").rstrip(".")
    except (TypeError, ValueError):
        return str(v)


def _short(text: str, n: int) -> str:
    text = " ".join(str(text).split())
    return text if len(text) <= n else text[: n - 1] + "…"


def reasons_and_flags(a: dict[str, Any]) -> tuple[list[str], list[str]]:
    """Plain reasons the engine would give, and tag-like flags matching the reviewer's list."""
    reasons: list[str] = []
    flags: list[str] = []
    cov = (a.get("coverage") or {}).get("raw_requirement_coverage")
    if cov is not None:
        reasons.append(f"Resume covers about {round(cov * 100)}% of what the job asks for.")
        if cov < 0.5:
            flags.append("missing_skill")
    units = sorted(
        (u for u in a.get("skill_units", []) if u.get("credit", 0) < 0.5),
        key=lambda u: -float(u.get("weight", 0)),
    )[:3]
    for u in units:
        miss = ", ".join(u.get("missing_terms", [])[:3])
        reasons.append(f"Not shown: “{_short(u.get('skill', ''), 70)}” (missing: {miss})")
    rf = a.get("role_fit") or {}
    rel = rf.get("relation")
    if rel:
        reasons.append(f"Role match: {rel}.")
        if rel in ("different field", "unrelated"):
            flags.append("wrong_field")
    lvl = (rf.get("level") or {}).get("gap")
    sig = a.get("signals") or {}
    gap = sig.get("level_gap")
    if gap is not None:
        if gap < 0:
            flags.append("too_junior")
            reasons.append("Resume looks more junior than the job.")
        elif gap > 0:
            flags.append("too_senior")
            reasons.append("Resume looks more senior than the job.")
    elif lvl is not None and lvl <= -2:
        flags.append("too_junior")
    yrs = a.get("years") or {}
    if yrs.get("required") is not None:
        reasons.append(
            f"Years: job wants {_num(yrs.get('required'))}, resume shows {_num(yrs.get('candidate'))}."
        )
    for g in a.get("gate_units", [])[:2]:
        reasons.append(f"Licence/degree: {_short(g.get('requirement') or g.get('skill') or g, 80)}")
        flags.append("missing_credential")
    for m in (sig.get("must_haves_missing") or [])[:2]:
        flags.append("missing_skill")
        reasons.append(f"Must-have not found: {_short(m, 70)}")
    return reasons[:7], sorted(set(flags))


def reasons_and_flags_v32(a: dict[str, Any]) -> tuple[list[str], list[str]]:
    """Same idea as reasons_and_flags, for the v3.2 result layout."""
    reasons: list[str] = []
    flags: list[str] = []
    cov = (a.get("coverage") or {}).get("final")
    if cov is not None:
        reasons.append(f"Resume covers about {round(float(cov) * 100)}% of what the job asks for.")
        if float(cov) < 0.5:
            flags.append("missing_skill")
    units = sorted(
        (
            u
            for u in a.get("skill_units", [])
            if float(u.get("credit", 0)) < 0.5 and not u.get("is_generic")
        ),
        key=lambda u: -float(u.get("weight", 0)),
    )[:3]
    for u in units:
        miss = ", ".join(u.get("missing_terms", [])[:3])
        reasons.append(f"Not shown: “{_short(u.get('skill', ''), 70)}” (missing: {miss})")
    rel = (a.get("role_fit") or {}).get("relation")
    if rel:
        reasons.append(f"Role match: {rel}.")
        if rel in ("different field", "unrelated"):
            flags.append("wrong_field")
    sen = a.get("seniority") or {}
    codes = sen.get("reason_codes") or []
    if sen.get("feedback") and codes:
        reasons.append(_short(sen["feedback"], 120))
    if any("OVERQ" in c for c in codes):
        flags.append("too_senior")
    if any("UNDERQ" in c for c in codes):
        flags.append("too_junior")
    yrs = a.get("years") or {}
    if yrs.get("required") is not None:
        reasons.append(f"Years: job wants {_num(yrs.get('required'))}, resume shows {_num(yrs.get('candidate'))}.")
    for g in a.get("gates") or []:
        if g.get("status") == "FAIL":
            reasons.append(f"Licence/degree: {_short(g.get('reason') or g.get('label'), 90)}")
            flags.append("missing_credential")
    return reasons[:7], sorted(set(flags))


def _run(row: tuple[str, str, str, str]) -> dict[str, Any]:
    sys.path.insert(0, str(ROOT))
    pid, resume, jd, engine = row
    try:
        if engine == "v32":
            from ml.scoring.pipeline_v32 import assess_pair

            a = assess_pair(resume, jd, as_of=AS_OF)
            reasons, flags = reasons_and_flags_v32(a)
            conf = str(a.get("confidence") or "").capitalize()
        else:
            from ml.scoring.pipeline_v31 import assess_pair as assess31

            a = assess31(resume, jd, as_of=AS_OF)
            reasons, flags = reasons_and_flags(a)
            conf = a.get("confidence") or ""
        return {
            "pair_id": pid,
            "engine_band": a.get("verdict") or "",
            "engine_score": a.get("score") if a.get("score") is not None else "",
            "engine_conf": conf,
            "engine_flags": "|".join(flags),
            "reasons": json.dumps(reasons, ensure_ascii=False),
            "error": "",
        }
    except Exception as exc:  # keep going; the reviewer can still label it
        return {
            "pair_id": pid,
            "engine_band": "",
            "engine_score": "",
            "engine_conf": "",
            "engine_flags": "",
            "reasons": "[]",
            "error": f"{type(exc).__name__}: {exc}"[:200],
        }


def load_unique() -> list[dict[str, str]]:
    seen: set[str] = set()
    rows: list[dict[str, str]] = []
    for src in SOURCES:
        with (ROOT / src).open(encoding="utf-8-sig", newline="") as fh:
            for i, r in enumerate(csv.DictReader(fh)):
                h = hashlib.sha1(
                    (r["resume_text"] + "\x00" + r["job_description_text"]).encode("utf-8")
                ).hexdigest()
                if h in seen:
                    continue
                seen.add(h)
                rows.append(
                    {
                        "pair_id": h[:10],
                        "src": f"{Path(src).stem}:{i}",
                        "resume_text": r["resume_text"],
                        "job_description_text": r["job_description_text"],
                    }
                )
    return rows


def uncertainty(score: Any, conf: str) -> float:
    """0 = most useful to label (score on a band edge), larger = less useful."""
    if score == "" or score is None:
        return 0.0
    s = float(score)
    d = min(abs(s - 40), abs(s - 70))
    return d + (0 if conf != "High" else 4)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="eval-inbox/review_queue_v32")
    ap.add_argument("--engine", choices=["v31", "v32"], default="v32")
    ap.add_argument("--limit", type=int, default=0, help="only first N unique pairs (testing)")
    ap.add_argument("--workers", type=int, default=12)
    ap.add_argument("--random-share", type=float, default=0.10)
    ap.add_argument("--hide-share", type=float, default=0.20)
    ap.add_argument("--seed", type=int, default=20261114)
    args = ap.parse_args()

    out = ROOT / args.out
    out.mkdir(parents=True, exist_ok=True)
    rows = load_unique()
    if args.limit:
        rows = rows[: args.limit]
    print(f"{len(rows)} unique pairs", flush=True)

    work = [
        (r["pair_id"], r["resume_text"], r["job_description_text"], args.engine) for r in rows
    ]
    with ProcessPoolExecutor(args.workers) as ex:
        res = []
        for i, x in enumerate(ex.map(_run, work, chunksize=8), 1):
            res.append(x)
            if i % 500 == 0:
                print(f"  scored {i}/{len(rows)}", flush=True)
    by_id = {x["pair_id"]: x for x in res}

    rng = random.Random(args.seed)
    keyed = []
    ranked = sorted(rows, key=lambda r: uncertainty(by_id[r["pair_id"]]["engine_score"],
                                                    by_id[r["pair_id"]]["engine_conf"]))
    n = len(ranked)
    for rank, r in enumerate(ranked):
        is_rand = rng.random() < args.random_share
        keyed.append((rng.random() if is_rand else rank / n, is_rand, r))
    keyed.sort(key=lambda t: t[0])

    cols = [
        "pair_id", "src", "resume_text", "job_description_text", "engine_band", "engine_score",
        "engine_conf", "engine_flags", "reasons", "hide_guess", "is_random", "error",
    ]
    files = []
    for b in range(0, n, BATCH):
        part = keyed[b : b + BATCH]
        path = out / f"batch_{b // BATCH + 1:02d}.csv"
        with path.open("w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=cols)
            w.writeheader()
            for _, is_rand, r in part:
                x = by_id[r["pair_id"]]
                w.writerow(
                    {
                        **{k: r[k] for k in ("pair_id", "src", "resume_text", "job_description_text")},
                        **{k: x[k] for k in ("engine_band", "engine_score", "engine_conf",
                                              "engine_flags", "reasons", "error")},
                        "hide_guess": 1 if rng.random() < args.hide_share else 0,
                        "is_random": 1 if is_rand else 0,
                    }
                )
        files.append(path.name)

    dist: dict[str, int] = {}
    for x in res:
        dist[x["engine_band"] or "none"] = dist.get(x["engine_band"] or "none", 0) + 1
    near = sum(1 for x in res if x["engine_score"] != "" and
               min(abs(float(x["engine_score"]) - 40), abs(float(x["engine_score"]) - 70)) <= 10)
    summary = {
        "engine": args.engine,
        "unique_pairs": n,
        "engine_band_counts": dist,
        "within_10_points_of_a_band_edge": near,
        "errors": sum(1 for x in res if x["error"]),
        "batches": files,
        "unique_jobs": len({r["job_description_text"] for r in rows}),
        "unique_resumes": len({r["resume_text"] for r in rows}),
    }
    (out / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
