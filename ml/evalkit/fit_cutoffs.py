"""Fit the two band lines (No/Potential and Potential/Good) on the owner's labels, for method A and B.

    python -m ml.evalkit.fit_cutoffs
Method A = cleaned input + fixes 1-3 + one-quote-once. Method B = A + must-have rule.
The target is the average of the three per-class recalls (not plain accuracy, because 83% of labels are No Fit).
The honest check is leave-one-job-out: lines are fitted without a job, then used on that job's pairs.
"""
from __future__ import annotations

import csv
import hashlib
import json
import statistics as st
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor

from ml.evalkit.ai_clean_eval import ASOF, cached
from ml.evalkit.llm_judge import ROOT
from ml.scoring import clean_adapter as C

csv.field_size_limit(10**9)
B = ["No Fit", "Potential Fit", "Good Fit"]
OUT = ROOT / "eval-output" / "cutoff_scores.json"


def _one(r: dict[str, str]) -> dict[str, object] | None:
    j, rs = cached("job", r["job_description_text"]), cached("resume", r["resume_text"])
    if not j or not rs or "_error" in j or "_error" in rs:
        return None
    kw = {"as_of": ASOF, "fix_title": True, "fix_field": True, "fix_close": True}
    return {"id": r["pair_id"], "label": r["human_label"],
            "job": hashlib.sha1(r["job_description_text"].encode()).hexdigest()[:8],
            "A": C.score(j, rs, r["resume_text"], fix_must=False, **kw),
            "B": C.score(j, rs, r["resume_text"], fix_must=True, **kw)}


def load_rows() -> list[dict[str, str]]:
    rows = list(csv.DictReader(open(ROOT / "eval-inbox/judge_pairs_191.csv", encoding="utf-8-sig")))
    lab = {r["pair_id"]: r["human_label"] for r in
           csv.DictReader(open(r"C:\Users\Puneeth\Downloads\potential_good_batch_reviewed.csv", encoding="utf-8-sig"))}
    rows += [{**r, "human_label": lab[r["pair_id"]]} for r in
             csv.DictReader(open(ROOT / "eval-inbox/pg_labelled_pairs.csv", encoding="utf-8")) if r["pair_id"] in lab]
    return rows


def band(s: float, t1: float, t2: float) -> str:
    return B[0] if s < t1 else B[1] if s < t2 else B[2]


def recalls(data: list[dict[str, object]], m: str, t1: float, t2: float) -> tuple[float, list[float]]:
    rec = []
    for b in B:
        pool = [d for d in data if d["label"] == b]
        if pool:
            rec.append(sum(band(float(d[m]), t1, t2) == b for d in pool) / len(pool))  # type: ignore[arg-type]
    return sum(rec) / len(rec), rec


def fit(data: list[dict[str, object]], m: str) -> tuple[int, int]:
    best, arg = -1.0, []
    for t1 in range(5, 60):
        for t2 in range(t1 + 1, 90):
            ba, _ = recalls(data, m, t1, t2)
            if ba > best + 1e-9:
                best, arg = ba, [(t1, t2)]
            elif abs(ba - best) <= 1e-9:
                arg.append((t1, t2))
    return int(st.median(a for a, _ in arg)), int(st.median(b for _, b in arg))


def main() -> int:
    rows = load_rows()
    with ProcessPoolExecutor() as ex:
        data = [d for d in ex.map(_one, rows, chunksize=8) if d]
    OUT.write_text(json.dumps(data), encoding="utf-8")
    jobs = defaultdict(list)
    for d in data:
        jobs[d["job"]].append(d)
    print(f"{len(data)} labelled pairs over {len(jobs)} jobs: " + ", ".join(f"{b} {sum(1 for d in data if d['label'] == b)}" for b in B))
    for m, name in (("A", "Method A (no must-have rule)"), ("B", "Method B (with must-have rule)")):
        t1, t2 = fit(data, m)
        # leave-one-job-out
        preds: list[tuple[str, str]] = []
        for jid, held in jobs.items():
            train = [d for d in data if d["job"] != jid]
            a, b = fit(train, m)
            preds += [(str(d["label"]), band(float(d[m]), a, b)) for d in held]  # type: ignore[arg-type]
        rec = []
        for b in B:
            tot = sum(1 for t, _ in preds if t == b)
            rec.append(sum(1 for t, p in preds if t == b and p == b) / tot if tot else float("nan"))
        ba0, r0 = recalls(data, m, 40, 70)
        bf, rf = recalls(data, m, t1, t2)
        print(f"\n== {name}")
        print(f"   default lines 40/70       : balanced {ba0:.0%} | No {r0[0]:.0%}  Pot {r0[1]:.0%}  Good {r0[2]:.0%}")
        print(f"   fitted lines {t1}/{t2} (on all) : balanced {bf:.0%} | No {rf[0]:.0%}  Pot {rf[1]:.0%}  Good {rf[2]:.0%}   <- optimistic, fitted on the same pairs")
        print(f"   fitted lines, jobs left out: balanced {sum(rec) / 3:.0%} | No {rec[0]:.0%}  Pot {rec[1]:.0%}  Good {rec[2]:.0%}   <- the honest number")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
