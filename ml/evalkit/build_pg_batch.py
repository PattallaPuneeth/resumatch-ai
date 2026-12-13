"""Build one review file of pairs that LOOK like Potential Fit or Good Fit (to balance the labels).

    python -m ml.evalkit.build_pg_batch --out eval-inbox/review_queue_v32/potential_good_batch.csv
Step 1: quick engine score (contact lines removed, no floor) on batches 02-10, keep the best ~pool pairs.
Step 2: AI cleans only the jobs/resumes in that pool (cached).
Step 3: score the cleaned pairs, drop wrong-field pairs, keep the best, spread over jobs, and write the file.
Pairs already labelled (batch_01) are never included. The file cannot promise every pair is Potential/Good;
it only makes them far more likely than a random pick.
"""

from __future__ import annotations

import argparse
import concurrent.futures as cf
import csv
import glob
from collections import defaultdict
from datetime import date

from ml.evalkit import ai_clean as A
from ml.evalkit.ai_clean_eval import ASOF, TECH, cached, job_text, resume_text
from ml.evalkit.llm_judge import ROOT, load_env
from ml.scoring import pipeline_v32 as P

csv.field_size_limit(10**9)


def quick(r: dict[str, str]) -> float:
    return float(P.assess_pair(r["resume_text"], r["job_description_text"], as_of=date(2026, 11, 12),
                               thin_floor=False)["raw_score"])


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--pool", type=int, default=420)
    ap.add_argument("--n", type=int, default=240)
    ap.add_argument("--per-job", type=int, default=12)
    a = ap.parse_args()

    done = {r["pair_id"] for r in csv.DictReader(open(ROOT / "eval-inbox/judge_pairs_191.csv", encoding="utf-8-sig"))}
    rows: list[dict[str, str]] = []
    for f in sorted(glob.glob(str(ROOT / "eval-inbox/review_queue_v32/it_ds/batch_[0-9]*.csv"))):
        if f.endswith("batch_01.csv"):
            continue
        rows += [r for r in csv.DictReader(open(f, encoding="utf-8", newline="")) if r["pair_id"] not in done]
    print(f"{len(rows)} candidate pairs", flush=True)
    with cf.ThreadPoolExecutor(6) as ex:
        qs = list(ex.map(quick, rows))
    order = sorted(range(len(rows)), key=lambda i: -qs[i])[: a.pool]
    pool = [rows[i] for i in order]
    jobs = list(dict.fromkeys(r["job_description_text"] for r in pool))
    ress = list(dict.fromkeys(r["resume_text"] for r in pool))
    print(f"pool {len(pool)} pairs -> clean {len(jobs)} jobs + {len(ress)} resumes", flush=True)
    rotor = A.Rotor(load_env())
    with cf.ThreadPoolExecutor(7) as ex:
        list(ex.map(lambda w: A.clean(rotor, *w), [("job", t) for t in jobs] + [("resume", t) for t in ress]))

    scored = []
    for r in pool:
        j, rs = cached("job", r["job_description_text"]), cached("resume", r["resume_text"])
        if not j or not rs or "_error" in j or "_error" in rs:
            continue
        jf, rf = j.get("field"), rs.get("field")
        if jf != rf and not ({jf, rf} <= TECH):
            continue  # different field -> almost surely No Fit
        s = P.assess_pair(resume_text(rs), job_text(j), as_of=ASOF, thin_floor=False,
                          drop_boilerplate=False)["raw_score"]
        scored.append((s, r))
    scored.sort(key=lambda t: -t[0])
    per: dict[str, int] = defaultdict(int)
    keep = []
    for s, r in scored:
        if per[r["job_group"]] < a.per_job:
            per[r["job_group"]] += 1
            keep.append((s, r))
        if len(keep) >= a.n:
            break
    keep.sort(key=lambda t: (t[1]["job_group"], -t[0]))
    fields = list(rows[0].keys())
    with open(ROOT / a.out, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=fields)
        w.writeheader()
        for _s, r in keep:
            w.writerow({**r, "hide_guess": "1", "is_random": "0", "reasons": "[]", "engine_flags": ""})
    print(f"wrote {a.out}: {len(keep)} pairs over {len(per)} jobs; cleaned score range "
          f"{min(s for s, _ in keep)}..{max(s for s, _ in keep)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
