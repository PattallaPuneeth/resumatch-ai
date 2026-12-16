"""Parametrised copy of ml.scoring.two_mode.bands_from_facts, used only to test rule variants on saved facts.

opts={} reproduces the rules at commit 9effd9f. ADOPTED (below) reproduces the current rules on this branch.
Each key in opts switches on one candidate rule; see run_variants.py for what each one means."""
from datetime import date
from ml.scoring.two_mode import quote_ok, _need_in_resume, dated_career, _num, NO, PO, GO, ORDER
from ml.scoring.hybrid import _contains

def bands(facts, resume, as_of, o):
    year = as_of.year
    reqs = []
    for q in facts.get("requirements") or []:
        q = dict(q)
        if q.get("evidence_level") in ("owned","used","mentioned") and not quote_ok(resume, q.get("quote",""), 0.8):
            q["evidence_level"] = "mentioned" if _need_in_resume(resume, str(q.get("need",""))) else "none"
        reqs.append(q)
    core = [q for q in reqs if q.get("core")]; noncore = [q for q in reqs if not q.get("core")]
    lv = lambda q: q.get("evidence_level")
    core_none = sum(lv(q)=="none" for q in core); core_ment = sum(lv(q)=="mentioned" for q in core)
    gaps = sum(lv(q) in ("none","mentioned") for q in noncore); gaps_none = sum(lv(q)=="none" for q in noncore)
    same = facts.get("role_same", (facts.get("role_type") or {}).get("same"))
    elig = [e for e in facts.get("eligibility_contradicted") or [] if _contains(resume, str(e.get("quote","")))]
    yrs = facts.get("years") or {}
    asked, shown, last = yrs.get("asked"), yrs.get("shown_by_dates"), yrs.get("last_matching_job_end_year")
    py_total, py_last = dated_career(resume, as_of)
    if py_total is not None:
        if _num(shown) and shown > py_total + 0.5: shown = py_total
        if _num(last) and py_last is not None and last > py_last: last = py_last
    far_below = _num(asked) and _num(shown) and asked > 0 and shown < 0.5*asked
    short = _num(asked) and _num(shown) and asked > 0 and shown < 0.7*asked
    stale = _num(last) and year - last > o.get("stale_years",5)
    flags = [f for f in facts.get("quality_flags") or [] if f]
    why = []
    if elig: why.append("elig")
    if same is False: why.append("role")
    if far_below: why.append("far")
    main_missing = any(lv(q)=="none" for q in reqs[:3] if q.get("core"))
    if core_none >= 2 and (core_none >= 0.5*len(core) or main_missing): why.append("multi")
    if core_none == 1 and core_ment >= 1 and reqs and lv(reqs[0])=="mentioned":
        if not (o.get("c_ruleC_closeskill") and any(lv(q)=="none" and q.get("close_skill") for q in core)):
            why.append("C")
    if core_none == 1 and flags: why.append("flag")
    if core and lv(core[0])=="none": why.append("main")
    if stale and not o.get("c1_stale_caps"): why.append("stale")
    # candidates
    if o.get("c6_onecore_short") and core_none == 1 and ((_num(asked) and _num(shown) and shown < asked) or (_num(last) and year-last >= 4)): why.append("c6")
    if o.get("c7_anycore_none") and any(lv(q)=="none" and not q.get("close_skill") for q in core): why.append("c7")
    if o.get("c7b_anycore_none_any") and core_none >= 1: why.append("c7b")
    if o.get("c8_first_ment_nocore") and core and lv(core[0])=="mentioned" and not any(lv(q) in ("owned","used") for q in core): why.append("c8")
    if o.get("c13_junior") is not None and _num(shown) and shown < o["c13_junior"]: why.append("c13")
    if o.get("c15_half_core_weak") and core and sum(lv(q) in ("none","mentioned") for q in core) >= 0.5*len(core) and core_none>=1: why.append("c15")
    if why: strict = NO
    elif not reqs: strict = PO
    elif core_none == 0 and core_ment == 0 and gaps_none == 0 and not flags: strict = GO
    else: strict = PO
    if o.get("c1_stale_caps") and stale and strict == GO: strict = PO
    if o.get("c1b_stale_caps_strict_only") and stale and strict == GO: strict = PO

    unshown = [q for q in core if lv(q)=="none" and not q.get("close_skill")]
    allnone = [q for q in core if lv(q)=="none"]
    main_unshown = bool(core) and lv(core[0])=="none"
    lnf = core and len(unshown) >= 0.5*len(core) and main_unshown
    if o.get("c2_half_noclose"): lnf = lnf or (core and len(unshown) >= 0.5*len(core))
    if o.get("c3_most_none"): lnf = lnf or (core and len(allnone) >= max(3, 0.75*len(core)))
    if o.get("c4_close_no_rescue_main"): lnf = lnf or (core and len(allnone) >= 0.5*len(core) and main_unshown) or (core and main_unshown and len(allnone)>=0.5*len(core))
    if o.get("c4b_close_no_rescue"): lnf = lnf or (core and len(allnone) >= 0.5*len(core) and lv(core[0])=="none")
    if o.get("c5_rescue") and lnf and same is not False and not far_below and not elig and _num(shown) and shown >= 5 and _num(last) and last >= year - 0 and not flags:
        lnf = False
    if o.get("c5b_rescue") and lnf and same is True and not far_below and not elig and not flags and _num(shown) and shown >= 5 and py_last is not None and py_last >= year - o.get("c5b_lag",0) and any(lv(q) in ("owned","used") for q in noncore):
        lnf = False
    if o.get("c14_two_factor") and core and lv(core[0])=="none" and (stale or short): lnf = True
    if o.get("c16_lenient_junior") is not None and _num(shown) and shown < o["c16_lenient_junior"]: lnf = True
    if elig or same is False or far_below or lnf:
        non_strict = NO
    else:
        ok = lambda q: lv(q) in ("owned","used") or q.get("accepted_alternative")
        if o.get("c10_close_counts_ment"):
            ok = lambda q: lv(q) in ("owned","used") or q.get("accepted_alternative") or (lv(q)=="mentioned" and q.get("close_skill"))
        core_ok = all(ok(q) for q in core)
        if o.get("c12_one_core_learnable") and not core_ok:
            bad = [q for q in core if not ok(q)]
            if len(bad)==1 and bad[0] is not core[0] and sum(lv(q) in ("owned","used") for q in core) >= o.get("c12_min",3) and (not o.get("_c12_ment_only") or lv(bad[0])=="mentioned"): core_ok = True
        g = gaps
        if o.get("c11_gaps_none_noclose"): g = sum(lv(q)=="none" and not q.get("close_skill") for q in noncore)
        stale_blk = stale and not o.get("c1_stale_caps")
        gcap = o.get("gap_cap", 2)
        non_strict = GO if (core and core_ok and g <= gcap and not short and not stale_blk) else PO
        if o.get("c9_alt_first_caps") and core and core[0].get("accepted_alternative") and lv(core[0]) not in ("owned","used"): non_strict = min(non_strict, PO, key=ORDER.index)
    if ORDER.index(non_strict) < ORDER.index(strict): non_strict = strict
    return strict, non_strict

def bands2(facts, resume, as_of, o, jd=""):
    import re
    o = dict(o)
    if o.pop("contract_branch", None):
        j = jd.lower()
        if re.search(r"contract|duration|\d{1,2}\s*\+?\s*months?|c2c|\bw2\b", j):
            o["c4b_close_no_rescue"] = 1
    if o.pop("c12b", None):
        o["c12_one_core_learnable"] = 1; o["_c12_ment_only"] = 1
    return bands(facts, resume, as_of, o)
