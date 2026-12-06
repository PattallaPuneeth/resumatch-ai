"""Check the engine on netsol/resume-score-details: 'mismatch' pairs should come out No Fit,
'match' pairs (job written from the resume) should rarely be No Fit.

    python -m ml.evalkit.hf_check --pairs eval-inbox/hf_netsol_pairs.csv
Needs the cleaning cache from ml.evalkit.ai_clean.
"""
from __future__ import annotations

import argparse
import csv
from collections import Counter

from ml.evalkit.ai_clean_eval import ASOF, cached, field_cap, job_text, resume_text
from ml.scoring import pipeline_v32 as P

csv.field_size_limit(10**9)
B = ["No Fit", "Potential Fit", "Good Fit"]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pairs", required=True)
    a = ap.parse_args()
    res: dict[str, dict[str, Counter[str]]] = {}
    skipped = Counter()
    for r in csv.DictReader(open(a.pairs, encoding="utf-8-sig")):
        k = r["kind"]
        j, rs = cached("job", r["job_description_text"]), cached("resume", r["resume_text"])
        if not j or not rs or "_error" in j or "_error" in rs:
            skipped[k] += 1
            continue
        old = P.assess_pair(r["resume_text"], r["job_description_text"], as_of=ASOF, drop_boilerplate=False)["score"]
        s = P.assess_pair(resume_text(rs), job_text(j), as_of=ASOF, thin_floor=False, drop_boilerplate=False)["raw_score"]
        for name, band in (("old engine", P.band_for(old if old is not None else 40)),
                           ("AI-cleaned + engine", P.band_for(s)),
                           ("AI-cleaned + engine + field cap", P.band_for(field_cap(s, j, rs)))):
            res.setdefault(name, {}).setdefault(k, Counter())[band] += 1
    for name, d in res.items():
        print(f"\n== {name}")
        for k in ("mismatch", "match"):
            c = d.get(k, Counter())
            n = sum(c.values())
            print(f"   {k:9s} ({n} pairs): " + "  ".join(f"{b} {c[b]} ({c[b] / max(n, 1):.0%})" for b in B))
    print("\nleft out (cleaning failed):", dict(skipped))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
