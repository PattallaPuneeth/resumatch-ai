"""Fast version of build_pg_batch: no AI step. Engine score (contact lines removed, no floor) + role relation.

    python -m ml.evalkit.build_pg_fast --out eval-inbox/review_queue_v32/potential_good_batch.csv
"""
from __future__ import annotations

import argparse
import csv
import glob
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import date

from ml.evalkit.llm_judge import ROOT
from ml.scoring import pipeline_v32 as P

csv.field_size_limit(10**9)


def quick(args: tuple[str, str]) -> tuple[float, str]:
    o = P.assess_pair(args[0], args[1], as_of=date(2026, 11, 12), thin_floor=False)
    return float(o["raw_score"]), str((o.get("role_fit") or {}).get("relation", ""))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--n", type=int, default=240)
    ap.add_argument("--per-job", type=int, default=12)
    a = ap.parse_args()
    done = {r["pair_id"] for r in csv.DictReader(open(ROOT / "eval-inbox/judge_pairs_191.csv", encoding="utf-8-sig"))}
    rows: list[dict[str, str]] = []
    for f in sorted(glob.glob(str(ROOT / "eval-inbox/review_queue_v32/it_ds/batch_[0-9]*.csv"))):
        if not f.endswith("batch_01.csv"):
            rows += [r for r in csv.DictReader(open(f, encoding="utf-8", newline="")) if r["pair_id"] not in done]
    print(len(rows), "pairs to score", flush=True)
    with ProcessPoolExecutor() as ex:
        res = list(ex.map(quick, [(r["resume_text"], r["job_description_text"]) for r in rows], chunksize=20))
    print("role relations:", Counter(rel for _, rel in res).most_common(), flush=True)
    cand = [(s, r) for (s, rel), r in zip(res, rows, strict=True) if rel == "same role"]
    cand.sort(key=lambda t: -t[0])
    per: dict[str, int] = defaultdict(int)
    keep = []
    for s, r in cand:
        if per[r["job_group"]] < a.per_job:
            per[r["job_group"]] += 1
            keep.append((s, r))
        if len(keep) >= a.n:
            break
    keep.sort(key=lambda t: (t[1]["job_group"], -t[0]))
    with open(ROOT / a.out, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
        w.writeheader()
        for _, r in keep:
            w.writerow({**r, "hide_guess": "1", "is_random": "0", "reasons": "[]", "engine_flags": ""})
    print(f"wrote {a.out}: {len(keep)} pairs over {len(per)} jobs, score range {keep and min(s for s, _ in keep)}..{keep and max(s for s, _ in keep)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
