"""Test candidate rule changes on the saved AI facts (no AI calls, free).

Run from the repo root (needs eval-inbox/claude_handoff_pack/, which stays local and is never committed):
    PYTHONUTF8=1 PYTHONPATH=. python scripts/rule_tuning/run_variants.py

For each candidate it prints, separately for strict and lenient: pairs fixed / broken vs the current rules,
job groups made worse, net change on the sealed 60 and on the 108, the worst net gain when any one job group is
left out (leave-one-job-group-out), and PASS if the owner's adoption bar is met:
  fixed >= 3, broken <= fixed/3, fixes from 2+ job groups, no job group worse, sealed 60 not worse, LOO min > 0.
"""
import collections
import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(__file__))
from rules_variants import bands2  # noqa: E402

from ml.scoring.two_mode import bands_from_facts  # noqa: E402

AS = date(2026, 6, 1)
PACK = os.environ.get("PACK", "eval-inbox/claude_handoff_pack/data/pairs_pack.json")
ADOPTED = {"c12b": 1}  # rules now in ml/scoring/two_mode.py

pack = json.load(open(PACK, encoding="utf-8"))


def score(o):
    return [bands2(p["ai_facts_v5"], p["resume_text"], AS, {**ADOPTED, **o}, p["jd_text"]) for p in pack]


base = score({})
for p, (s, l) in zip(pack, base):
    r = bands_from_facts(p["ai_facts_v5"], p["resume_text"], as_of=AS)
    assert (r["strict"], r["non_strict"]) == (s, l), f"harness differs from two_mode.py on {p['pair_id']}"


def report(name, o):
    new = score(o)
    out = {}
    for mi, mode, lab in ((0, "strict", "owner_strict"), (1, "lenient", "owner_lenient")):
        fixed, broke, grp, sealed = [], [], collections.Counter(), 0
        for p, b, n in zip(pack, base, new):
            ob, on = b[mi] == p[lab], n[mi] == p[lab]
            if ob != on:
                (fixed if on else broke).append(p["pair_id"])
                grp[p["job_group"]] += 1 if on else -1
                sealed += (1 if on else -1) * (p["set"] == "reviewed_152_sealed_unseen")
        worse = [g for g, v in grp.items() if v < 0]
        loo = min([sum(v for g2, v in grp.items() if g2 != g) for g in grp] or [0])
        ngrp = len({p["job_group"] for p in pack if p["pair_id"] in fixed})
        ok = len(fixed) >= 3 and 3 * len(broke) <= len(fixed) and ngrp >= 2 and not worse and sealed >= 0 and loo > 0
        out[mode] = dict(fixed=fixed, broke=broke, worse=worse, sealed=sealed, loo=loo, PASS=ok)
    s, l = out["strict"], out["lenient"]
    print(f"{name:26} STRICT fixed {len(s['fixed']):2} broken {len(s['broke']):2} groups-worse {len(s['worse'])} sealed {s['sealed']:+d} LOO {s['loo']:+d} {'PASS' if s['PASS'] else '-':4} | "
          f"LENIENT fixed {len(l['fixed']):2} broken {len(l['broke']):2} groups-worse {len(l['worse'])} sealed {l['sealed']:+d} LOO {l['loo']:+d} {'PASS' if l['PASS'] else '-'}")
    return out


CANDIDATES = {
    "c1 stale caps not No Fit": {"c1_stale_caps": 1},
    "stale 3 years": {"stale_years": 3}, "stale 7 years": {"stale_years": 7}, "stale 9 years": {"stale_years": 9},
    "c2 L-No half core unshown": {"c2_half_noclose": 1},
    "c3 L-No 3+/75% core none": {"c3_most_none": 1},
    "c4 close skill no rescue": {"c4b_close_no_rescue": 1},
    "contract-text proxy": {"contract_branch": 1},
    "c5 current dev 5y rescue": {"c5b_rescue": 1},
    "c6 1 core none + short": {"c6_onecore_short": 1},
    "c7 any core none S-No": {"c7_anycore_none": 1},
    "c8 first core listed only": {"c8_first_ment_nocore": 1},
    "c9 alt on first caps L": {"c9_alt_first_caps": 1},
    "c10 listed+close = shown": {"c10_close_counts_ment": 1},
    "c11 gaps count none only": {"c11_gaps_none_noclose": 1},
    "c12 min 2 other core": {"c12_min": 2}, "c12 min 4 other core": {"c12_min": 4},
    "c13 under 3 yrs S-No": {"c13_junior": 3},
    "c14 two-factor L-No": {"c14_two_factor": 1},
    "c15 half core weak S-No": {"c15_half_core_weak": 1},
    "ruleC skip if close skill": {"c_ruleC_closeskill": 1},
    "lenient gap cap 1": {"gap_cap": 1}, "lenient gap cap 3": {"gap_cap": 3},
}

if __name__ == "__main__":
    print("baseline = current rules (9effd9f + adopted c12)")
    for k, v in CANDIDATES.items():
        report(k, v)
