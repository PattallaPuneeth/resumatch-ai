"""Tests for the strict / non-strict facts-to-bands rules (ml/scoring/two_mode.py)."""

from __future__ import annotations

from datetime import date

from ml.scoring.two_mode import GO, NO, PO, bands_from_facts, quote_ok

RESUME = (
    "Senior data engineer. Built Python and SQL pipelines for 9 years at Acme. "
    "Developed Power BI reports and Airflow scheduling scripts in Python."
)
AS_OF = date(2026, 6, 1)


def req(need: str, level: str, quote: str = "", core: bool = True, **kw):
    return {"need": need, "core": core, "evidence_level": level, "quote": quote, "close_skill": "", "accepted_alternative": False, **kw}


def facts(reqs, **kw):
    base = {"role_same": True, "eligibility_contradicted": [], "requirements": reqs,
            "years": {"asked": 5, "shown_by_dates": 9, "last_matching_job_end_year": 2026}, "quality_flags": []}
    base.update(kw)
    return base


def run(f):
    return bands_from_facts(f, RESUME, as_of=AS_OF)


def test_all_shown_is_good_in_both():
    r = run(facts([req("Python", "used", "Built Python and SQL pipelines"), req("SQL", "owned", "Python and SQL pipelines")]))
    assert (r["strict"], r["non_strict"]) == (GO, GO)


def test_one_core_missing_is_strict_potential_not_no_fit():
    r = run(facts([req("Python", "used", "Built Python and SQL pipelines"), req("Snowflake", "none")]))
    assert r["strict"] == PO


def test_two_core_missing_is_strict_no_fit():
    r = run(facts([req("Snowflake", "none"), req("Kafka", "none")]))
    assert r["strict"] == NO


def test_missing_core_plus_quality_flag_is_strict_no_fit():
    r = run(facts([req("Python", "used", "Built Python and SQL pipelines"), req("Snowflake", "none")], quality_flags=["template placeholder"]))
    assert r["strict"] == NO


def test_close_skill_cannot_make_core_good_in_non_strict():
    f = facts([req("Power BI", "none", close_skill="Tableau"), req("SQL", "owned", "Python and SQL pipelines")])
    assert run(f)["non_strict"] == PO


def test_one_non_core_gap_still_good_in_non_strict_but_not_strict():
    f = facts([req("Python", "used", "Built Python and SQL pipelines"), req("Kubernetes", "none", core=False)])
    r = run(f)
    assert (r["strict"], r["non_strict"]) == (PO, GO)


def test_eligibility_needs_a_real_quote():
    fake = facts([req("Python", "used", "Built Python and SQL pipelines")], eligibility_contradicted=[{"item": "visa", "quote": "needs sponsorship"}])
    assert run(fake)["strict"] != NO  # the quote is not in the resume, so it is ignored
    real = facts([req("Python", "used", "Built Python and SQL pipelines")], eligibility_contradicted=[{"item": "x", "quote": "Senior data engineer"}])
    assert run(real)["strict"] == NO


def test_different_role_is_no_fit_in_both():
    r = run(facts([req("Python", "used", "Built Python and SQL pipelines")], role_same=False))
    assert (r["strict"], r["non_strict"]) == (NO, NO)


def test_stale_last_job_is_strict_no_fit():
    f = facts([req("Python", "used", "Built Python and SQL pipelines")], years={"asked": 5, "shown_by_dates": 9, "last_matching_job_end_year": 2016})
    assert run(f)["strict"] == NO


def test_non_strict_never_below_strict():
    r = run(facts([req("Snowflake", "none"), req("Kafka", "none")]))
    assert ORDER_OK(r)


def ORDER_OK(r):  # noqa: N802
    order = [NO, PO, GO]
    return order.index(r["non_strict"]) >= order.index(r["strict"])


def test_unverifiable_quote_is_dropped_to_none():
    f = facts([req("Rust", "used", "wrote production Rust services for years"), req("Python", "used", "Built Python and SQL pipelines")])
    r = run(f)
    assert r["unverified_quotes"] == 1 and r["strict"] == PO


def test_quote_check_ignores_spacing_and_case():
    assert quote_ok(RESUME, "Developed PowerBI reports")
    assert quote_ok(RESUME, "developed power bi reports")
    assert not quote_ok(RESUME, "Led a Kubernetes migration")


def test_unknown_values_do_not_crash():
    r = run({"requirements": [], "years": None})
    assert r["strict"] in (NO, PO, GO) and r["non_strict"] in (NO, PO, GO)
