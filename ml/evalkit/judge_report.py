"""Compare AI-judge answers (and the rules engine) with the owner's labels.

    python -m ml.evalkit.judge_report --pairs eval-inbox/judge_pairs_191.csv --judge eval-output/judge/groq120_191.csv [--judge2 ...]
Reports plain counts: correct / wrong / no answer, per-class recall, and the 'middle' case.
"""

from __future__ import annotations

import argparse
import csv
from collections import Counter

csv.field_size_limit(10**9)
B = ["No Fit", "Potential Fit", "Good Fit"]


def load(p: str) -> list[dict[str, str]]:
    return list(csv.DictReader(open(p, encoding="utf-8-sig")))


def report(name: str, truth: dict[str, str], pred: dict[str, str], alt: dict[str, str] | None = None) -> None:
    ids = list(truth)
    ok = wrong = none = 0
    conf: Counter[tuple[str, str]] = Counter()
    for i in ids:
        p = pred.get(i, "")
        if p not in B:
            none += 1
            continue
        conf[(truth[i], p)] += 1
        if p == truth[i]:
            ok += 1
        else:
            wrong += 1
    n = len(ids)
    print(f"\n== {name}: {n} pairs | correct {ok} ({ok / n:.0%}) | wrong {wrong} | no answer {none}")
    recalls = []
    for t in B:
        tot = sum(1 for i in ids if truth[i] == t)
        hit = conf[(t, t)]
        if tot:
            recalls.append(hit / tot)
        print(f"   {t:14s} labelled {tot:3d}: found {hit:3d}  -> " + "  ".join(f"{p[:4]} {conf[(t, p)]}" for p in B))
    print(f"   average of the three recalls (balanced accuracy): {sum(recalls) / len(recalls):.0%}")
    within = sum(v for (t, p), v in conf.items() if abs(B.index(t) - B.index(p)) <= 1)
    print(f"   within one band: {within}/{n - none}   opposite extreme: {conf[('No Fit', 'Good Fit')] + conf[('Good Fit', 'No Fit')]}")
    if alt is not None:
        hit2 = sum(1 for i in ids if pred.get(i) in B and (pred[i] == truth[i] or alt.get(i) == truth[i]))
        print(f"   counting the AI's 'in the middle' second answer as right: {hit2}/{n} ({hit2 / n:.0%})")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pairs", required=True)
    ap.add_argument("--judge", action="append", required=True)
    args = ap.parse_args()
    rows = load(args.pairs)
    truth = {r["pair_id"]: r["human_label"] for r in rows}
    n = len(truth)
    print(f"labels: " + ", ".join(f"{b} {sum(1 for v in truth.values() if v == b)}" for b in B))
    print(f"always answering 'No Fit' would be right {sum(1 for v in truth.values() if v == 'No Fit') / n:.0%} (so look at the per-class lines)")
    report("rules engine v3.2", truth, {r["pair_id"]: r["engine_band"] for r in rows})
    for j in args.judge:
        jr = load(j)
        report(j.split("/")[-1], truth, {r["pair_id"]: r["verdict"] for r in jr},
               {r["pair_id"]: r["alt"] for r in jr if r.get("borderline", "").lower() == "true"})
        print(f"   marked 'in the middle': {sum(1 for r in jr if r.get('borderline', '').lower() == 'true')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
