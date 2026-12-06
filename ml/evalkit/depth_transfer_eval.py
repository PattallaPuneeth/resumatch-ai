"""Engine now vs engine after the depth + transfer fix, on labelled pair files.

    python -m ml.evalkit.depth_transfer_eval --pairs eval-inbox/good_fit_36_pairs.csv eval-inbox/resumes_30_pairs.csv

Needs the cleaning cache (ml.evalkit.ai_clean). Variants, all on the same pairs:
  now      = engine as it was (cleaning + title/field/close-skill fixes + must-have cap)
  no cap   = same without the must-have cap
  after    = depth + transfer judgement replaces word matching, no must-have cap
Bands use the current lines (No Fit <40, Potential 40-69, Good 70+); the upper line is not fitted yet.
"""

from __future__ import annotations

import argparse
import concurrent.futures as cf
import csv
import json
from collections import Counter

from ml.evalkit.ai_clean import ROOT, Rotor
from ml.evalkit.ai_clean_eval import ASOF, cached
from ml.evalkit.llm_judge import load_env, redact
from ml.scoring import clean_adapter as C
from ml.scoring import pipeline_v32 as P
from ml.scoring import skill_evidence as SE

csv.field_size_limit(10**9)
B = ["No Fit", "Potential Fit", "Good Fit"]
EVID = ROOT / "eval-output" / "evidence_cache"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pairs", nargs="+", required=True)
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--out", default="eval-output/depth_transfer_results.csv")
    a = ap.parse_args()
    rows = [r for p in a.pairs for r in csv.DictReader(open(p, encoding="utf-8-sig"))]
    rotor = Rotor(load_env(), only=("groq", "gemini"))  # strong models only: gpt-oss-120b + gemini-3.5-flash
    print("keys:", [p[1] for p in rotor.pool], flush=True)
    todo = []
    for r in rows:
        j, rs = cached("job", r["job_description_text"]), cached("resume", r["resume_text"])
        if j and rs and "_error" not in j and "_error" not in rs:
            todo.append((r, j, rs))
    print(f"{len(rows)} pairs, {len(todo)} with cleaned job + resume", flush=True)

    def judge(t: tuple[dict, dict, dict]) -> dict:
        r, j, _rs = t
        try:
            return SE.judge(rotor.ask, j.get("requirements", []), redact(r["resume_text"]), EVID)
        except Exception as exc:  # noqa: BLE001
            return {"_error": f"{type(exc).__name__}: {exc}"[:150]}

    with cf.ThreadPoolExecutor(a.workers) as ex:
        judged = list(ex.map(judge, todo))
    res = []
    for (r, j, rs), jd in zip(todo, judged, strict=True):
        if "_error" in jd:
            print("judge failed:", r["pair_id"], jd["_error"])
            continue
        now = C.score(j, rs, r["resume_text"], as_of=ASOF)
        nocap = C.score(j, rs, r["resume_text"], as_of=ASOF, fix_must=False)
        after = C.score(j, rs, r["resume_text"], as_of=ASOF, fix_must=False, judged=jd)
        res.append({"pair_id": r["pair_id"], "label": r["label"], "jd": r.get("jd_no") or r.get("jd_id", ""),
                    "now": now, "nocap": nocap, "after": after,
                    "depth": json.dumps({k: (v["depth"], v["transfer_from"], v["credit"]) for k, v in jd.items()})})
    with open(a.out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(res[0]))
        w.writeheader()
        w.writerows(res)
    print("dead keys:", sorted(rotor.dead), "| alive:", [p[1] for p in rotor.pool if p[1] not in rotor.dead])
    for name in ("now", "nocap", "after"):
        c = Counter((x["label"], P.band_for(int(x[name]))) for x in res)
        ok = sum(v for (t, p), v in c.items() if t == p)
        per = "  ".join(f"{t[:4]} {c[(t, t)]}/{sum(1 for x in res if x['label'] == t)}" for t in B
                        if any(x["label"] == t for x in res))
        mean = {t: round(sum(int(x[name]) for x in res if x["label"] == t) / max(1, sum(1 for x in res if x["label"] == t)), 1) for t in B}
        print(f"{name:6s} correct {ok}/{len(res)} | {per} | mean score {mean}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
