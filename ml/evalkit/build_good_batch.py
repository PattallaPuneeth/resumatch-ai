"""Build one review file of pairs most likely to be Good Fit (to fit the upper band line).

    python -m ml.evalkit.build_good_batch --out eval-inbox/review_queue_v32/good_fit_batch.csv
1. quick engine score on IT/DS batches 02-10 (contact lines removed, no floor), keep the best pool
2. AI cleans the jobs/resumes of that pool (cached)
3. Method A score (cleaned input + fixes 1-3, no must-have rule); take the top ones plus a spread from the
   35-55 range so the labels cover the area where Potential and Good overlap
Pairs already labelled are never included. The reviewer sees no engine guess.
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import csv
import glob
import random
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import date

from ml.evalkit import ai_clean as A
from ml.evalkit.ai_clean_eval import ASOF, cached
from ml.evalkit.llm_judge import ROOT, load_env
from ml.scoring import clean_adapter as C
from ml.scoring import pipeline_v32 as P

csv.field_size_limit(10**9)


def quick(a: tuple[str, str]) -> float:
    return float(P.assess_pair(a[0], a[1], as_of=date(2026, 11, 12), thin_floor=False)["raw_score"])


def scoreA(r: dict[str, str]) -> float | None:
    j, rs = cached("job", r["job_description_text"]), cached("resume", r["resume_text"])
    if not j or not rs or "_error" in j or "_error" in rs:
        return None
    return float(C.score(j, rs, r["resume_text"], as_of=ASOF, fix_must=False))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--pool", type=int, default=600)
    ap.add_argument("--top", type=int, default=100)
    ap.add_argument("--spread", type=int, default=50)
    a = ap.parse_args()
    done = {r["pair_id"] for r in csv.DictReader(open(ROOT / "eval-inbox/judge_pairs_191.csv", encoding="utf-8-sig"))}
    done |= {r["pair_id"] for r in csv.DictReader(open(r"C:\Users\Puneeth\Downloads\potential_good_batch_reviewed.csv", encoding="utf-8-sig"))}
    rows: list[dict[str, str]] = []
    for f in sorted(glob.glob(str(ROOT / "eval-inbox/review_queue_v32/it_ds/batch_[0-9]*.csv"))):
        if not f.endswith("batch_01.csv"):
            rows += [r for r in csv.DictReader(open(f, encoding="utf-8", newline="")) if r["pair_id"] not in done]
    print(len(rows), "candidate pairs", flush=True)
    with ProcessPoolExecutor() as ex:
        qs = list(ex.map(quick, [(r["resume_text"], r["job_description_text"]) for r in rows], chunksize=20))
    pool = [rows[i] for i in sorted(range(len(rows)), key=lambda i: -qs[i])[: a.pool]]
    jobs = list(dict.fromkeys(r["job_description_text"] for r in pool))
    ress = list(dict.fromkeys(r["resume_text"] for r in pool))
    print(f"pool {len(pool)} -> cleaning {len(jobs)} jobs + {len(ress)} resumes", flush=True)
    rotor = A.Rotor(load_env())
    with cf.ThreadPoolExecutor(7) as ex:
        list(ex.map(lambda w: A.clean(rotor, *w), [("job", t) for t in jobs] + [("resume", t) for t in ress]))
    with ProcessPoolExecutor() as ex:
        sc = list(ex.map(scoreA, pool, chunksize=10))
    scored = sorted(((s, r) for s, r in zip(sc, pool, strict=True) if s is not None), key=lambda t: -t[0])
    per: dict[str, int] = defaultdict(int)
    keep: list[tuple[float, dict[str, str]]] = []
    for s, r in scored:
        if per[r["job_group"]] < 10 and len(keep) < a.top:
            per[r["job_group"]] += 1
            keep.append((s, r))
    taken = {id(r) for _, r in keep}
    mid = [(s, r) for s, r in scored if 35 <= s <= 55 and id(r) not in taken]
    random.Random(11).shuffle(mid)
    per2: dict[str, int] = defaultdict(int)
    for s, r in mid:
        if per2[r["job_group"]] < 6 and sum(1 for _ in keep) < a.top + a.spread:
            per2[r["job_group"]] += 1
            keep.append((s, r))
    random.Random(5).shuffle(keep)  # mixed order, so nothing hints which are the top-scored
    keep.sort(key=lambda t: t[1]["job_group"])
    fields = list(rows[0].keys())
    with open(ROOT / a.out, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=fields)
        w.writeheader()
        for _, r in keep:
            w.writerow({**r, "engine_band": "", "engine_score": "", "engine_conf": "", "hide_guess": "1",
                        "is_random": "0", "reasons": "[]", "engine_flags": ""})
    with open(ROOT / a.out.replace(".csv", "_scores_do_not_open.csv"), "w", encoding="utf-8", newline="") as fh:
        w2 = csv.writer(fh)
        w2.writerow(["pair_id", "method_A_score"])
        w2.writerows([(r["pair_id"], s) for s, r in keep])
    print(f"wrote {a.out}: {len(keep)} pairs over {len({r['job_group'] for _, r in keep})} jobs; "
          f"scores {min(s for s, _ in keep):.0f}..{max(s for s, _ in keep):.0f}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
