"""Compare the cleaned-input engine before and after the three fixes (ml/scoring/clean_adapter.py).

    python -m ml.evalkit.ai_clean_eval2
Fixes are switched on one after another so each one's effect is visible. Besides the band counts
(which still use the unfitted 40/70 lines) it shows how well the raw score ranks pairs: the chance that
a pair labelled Potential/Good scores higher than a pair labelled No Fit.
"""
from __future__ import annotations

import csv
import statistics as st
from collections import Counter

from ml.evalkit.ai_clean_eval import ASOF, cached
from ml.scoring import clean_adapter as C
from ml.scoring import pipeline_v32 as P

csv.field_size_limit(10**9)
B = ["No Fit", "Potential Fit", "Good Fit"]
VARIANTS = [
    ("before any fix", {"fix_title": False, "fix_field": False, "fix_close": False, "fix_must": False}),
    ("fixes 1-3 + one-quote-once", {"fix_title": True, "fix_field": True, "fix_close": True, "fix_must": False}),
    ("+ must-have rule = everything", {"fix_title": True, "fix_field": True, "fix_close": True, "fix_must": True}),
]


def auc(pos: list[int], neg: list[int]) -> float:
    return sum((p > n) + 0.5 * (p == n) for p in pos for n in neg) / max(len(pos) * len(neg), 1)


def scores(rows: list[dict[str, str]], **kw: bool) -> tuple[list[int], list[dict[str, str]]]:
    out, kept = [], []
    for r in rows:
        j, rs = cached("job", r["job_description_text"]), cached("resume", r["resume_text"])
        if not j or not rs or "_error" in j or "_error" in rs:
            continue
        out.append(C.score(j, rs, r["resume_text"], as_of=ASOF, **kw))
        kept.append(r)
    return out, kept


def labelled(path: str, label_col: str = "human_label") -> list[dict[str, str]]:
    return list(csv.DictReader(open(path, encoding="utf-8-sig")))


def main() -> int:
    sets = {
        "YOUR 191 labels": labelled("eval-inbox/judge_pairs_191.csv"),
    }
    # the exported 9-label file: join labels to texts
    lab = {r["pair_id"]: r["human_label"] for r in csv.DictReader(open(r"C:\Users\Puneeth\Downloads\potential_good_batch_reviewed.csv", encoding="utf-8-sig"))}
    nine = [{**r, "human_label": lab[r["pair_id"]]} for r in csv.DictReader(open("eval-inbox/pg_labelled_pairs.csv", encoding="utf-8")) if r["pair_id"] in lab]
    sets["NEW FILE (9 labels)"] = nine
    hf = list(csv.DictReader(open("eval-inbox/hf_netsol_pairs.csv", encoding="utf-8-sig")))
    sets["HF dataset (mismatch=No Fit, match=Potential/Good guess)"] = [
        {**r, "human_label": "No Fit" if r["kind"] == "mismatch" else "Potential Fit"} for r in hf]
    for name, rows in sets.items():
        print(f"\n######## {name}")
        for vname, kw in VARIANTS:
            sc, kept = scores(rows, **kw)
            truth = [r["human_label"] for r in kept]
            pred = [P.band_for(s) for s in sc]
            c = Counter(zip(truth, pred, strict=True))
            ok = sum(v for (t, p), v in c.items() if t == p)
            neg = [s for s, t in zip(sc, truth, strict=True) if t == "No Fit"]
            pos = [s for s, t in zip(sc, truth, strict=True) if t != "No Fit"]
            line = f"{vname:42s} correct {ok:3d}/{len(kept)} | " + "  ".join(
                f"{t[:4]}:{c[(t, t)]}/{sum(1 for x in truth if x == t)}" for t in B)
            if neg and pos:
                line += f" | median score No Fit {st.median(neg)} vs Pot/Good {st.median(pos)} | ranks right {auc(pos, neg):.0%}"
            print(line)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
