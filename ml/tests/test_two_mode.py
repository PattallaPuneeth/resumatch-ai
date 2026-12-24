"""Tests for the strict / non-strict facts-to-bands rules (ml/scoring/two_mode.py)."""

from __future__ import annotations

from datetime import date
from typing import Any

import pytest

from ml.scoring.two_mode import GO, NO, ORDER, PO, bands_from_facts, quote_ok

RESUME = (
    "Senior data engineer. Built Python and SQL pipelines for 9 years at Acme. "
    "Developed Power BI reports and Airflow scheduling scripts in Python."
)
AS_OF = date(2026, 6, 1)


def req(need: str, level: str, quote: str = "", core: bool = True, **kw):
    return {"need": need, "core": core, "evidence_level": level, "quote": quote, "close_skill": "", "accepted_alternative": False, **kw}


def facts(reqs: list[dict[str, Any]], **kw: Any) -> dict[str, Any]:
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
    f = facts([req("Python", "used", "Built Python and SQL pipelines"), req("Rust", "used", "wrote production Rust services for years")])
    r = run(f)
    assert r["unverified_quotes"] == 1 and r["strict"] == PO


def test_main_core_missing_is_strict_no_fit():
    r = run(facts([req("Snowflake", "none"), req("Python", "used", "Built Python and SQL pipelines")]))
    assert r["strict"] == NO


def test_quote_check_ignores_spacing_and_case():
    assert quote_ok(RESUME, "Developed PowerBI reports")
    assert quote_ok(RESUME, "developed power bi reports")
    assert not quote_ok(RESUME, "Led a Kubernetes migration")


def test_unknown_values_do_not_crash():
    r = run({"requirements": [], "years": None})
    assert r["strict"] in (NO, PO, GO) and r["non_strict"] in (NO, PO, GO)


# ---- analyze_two_mode (fake AI, no network) ----
import json as _json  # noqa: E402

from ml.scoring.two_mode import PROMPT_V5, analyze_two_mode  # noqa: E402

JD = "We need a data engineer with Python and SQL."


def fake_llm(facts_list, explain=None):
    """Return a callable that answers the facts prompt from facts_list (cycling) and the explain prompt."""
    state = {"i": 0}

    def llm(system, user):
        if system == PROMPT_V5:
            f = facts_list[state["i"] % len(facts_list)]
            state["i"] += 1
            return _json.dumps(f) if not isinstance(f, str) else f
        if explain is None:
            raise RuntimeError("explain down")
        return _json.dumps(explain)

    return llm


GOOD = facts([req("Python", "used", "Built Python and SQL pipelines"), req("SQL", "owned", "Python and SQL pipelines")])
ONE_MISSING = facts([req("Python", "used", "Built Python and SQL pipelines"), req("Snowflake", "none")])


def test_entry_point_returns_both_bands_and_fallback_explanation():
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD]), as_of=AS_OF)
    assert (r["strict"], r["non_strict"]) == (GO, GO)
    assert r["explanation"]["summary"] and "assumed" in r["eligibility_note"]


def test_entry_point_uses_ai_explanation_when_available():
    expl = {"summary": "ok", "strengths": [], "gaps": [], "tips": []}
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD], expl), as_of=AS_OF)
    assert {k: r["explanation"][k] for k in expl} == expl
    # fields the AI left out are filled from the code-built explanation, so the page always has them
    assert r["explanation"]["strict_reader"].startswith("Strict reader")


def test_entry_point_retries_broken_json_once():
    r = analyze_two_mode(RESUME, JD, llm=fake_llm(["not json", GOOD]), as_of=AS_OF)
    assert r["source"] == "two_mode" and r["strict"] == GO


def test_entry_point_never_raises_when_ai_is_down():
    def down(system, user):
        raise RuntimeError("down")

    r = analyze_two_mode(RESUME, JD, llm=down, as_of=AS_OF)
    assert r["source"] == "unavailable" and r["strict"] is None and r["explanation"] is None


def test_median_of_three_runs_takes_the_middle_band():
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD, ONE_MISSING, ONE_MISSING]), runs=3, as_of=AS_OF)
    assert r["strict"] == PO and r["runs_used"] == 3 and r["confidence"] == "medium"


def test_eligibility_contradiction_shows_in_note():
    f = facts([req("Python", "used", "Built Python and SQL pipelines")],
              eligibility_contradicted=[{"item": "work authorisation", "quote": "Senior data engineer"}])
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([f]), as_of=AS_OF)
    assert r["strict"] == NO and "work authorisation" in r["eligibility_note"]


def test_empty_requirements_is_low_confidence():
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([facts([])]), as_of=AS_OF)
    assert r["confidence"] == "low"


def test_no_requirements_is_potential_in_both():
    r = run(facts([]))
    assert (r["strict"], r["non_strict"]) == (PO, PO)


def test_fallback_uses_backup_only_when_primary_fails():
    from ml.scoring.two_mode import FallbackLLM

    def broken(system, user):
        raise RuntimeError("quota")

    ok = FallbackLLM(lambda s, u: "A", lambda s, u: "B")
    assert ok("s", "u") == "A" and ok.provider == "groq" and ok.counts == {"groq": 1, "gemini": 0}
    fb = FallbackLLM(broken, lambda s, u: "B")
    assert fb("s", "u") == "B" and fb.provider == "gemini" and fb.counts == {"groq": 0, "gemini": 1}
    both = FallbackLLM(broken, broken)
    try:
        both("s", "u")
        raise AssertionError("should raise")
    except RuntimeError as exc:
        assert "all providers failed" in str(exc)


def test_missing_core_plus_listed_core_is_no_fit_only_if_main_requirement_is_the_listed_one():
    main_listed = facts([req("Power BI", "mentioned", "Developed Power BI reports"), req("Snowflake", "none")])
    assert run(main_listed)["strict"] == NO
    other_listed = facts([req("Python", "used", "Built Python and SQL pipelines"),
                          req("Snowflake", "none"), req("Power BI", "mentioned", "Developed Power BI reports")])
    assert run(other_listed)["strict"] == PO


def test_two_core_missing_is_no_fit_only_if_half_missing_or_a_main_one_is_missing():
    ok = [req(n, "used", "Built Python and SQL pipelines") for n in ("Python", "SQL", "Airflow", "dbt")]
    main_missing = facts([req("Snowflake", "none"), req("Kafka", "none")] + ok)
    assert run(main_missing)["strict"] == NO  # a main (first three) requirement is missing
    late_missing = facts(ok[:3] + [req("Snowflake", "none"), req("Kafka", "none")] + ok[3:] + [req("Spark", "used", "Built Python and SQL pipelines")])
    assert run(late_missing)["strict"] == PO  # 2 of 7 core missing, both outside the first three
    half_missing = facts(ok[:2] + [req("Snowflake", "none"), req("Kafka", "none")])
    assert run(half_missing)["strict"] == NO  # half the core is missing


def test_non_strict_no_fit_needs_the_main_requirement_missing():
    base = [req("Python", "used", "Built Python and SQL pipelines")]
    first_missing = facts([req("Snowflake", "none"), req("Kafka", "none")] + base)
    assert run(first_missing)["non_strict"] == NO  # 2 of 3 core missing and the first one is missing
    first_shown = facts(base + [req("Snowflake", "none"), req("Kafka", "none")])
    assert run(first_shown)["non_strict"] == PO  # same gaps, but the main requirement is shown


def test_page_requirements_are_the_quote_checked_list():
    f = facts([req("Rust", "owned", "wrote production Rust services for years"), req("Python", "used", "Built Python and SQL pipelines")])
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([f]), as_of=AS_OF)
    rust = next(q for q in r["requirements"] if q["need"] == "Rust")
    assert rust["evidence_level"] == "none" and rust["quote_verified"] is False and rust["claimed_level"] == "owned"
    py = next(q for q in r["requirements"] if q["need"] == "Python")
    assert py["evidence_level"] == "used" and py["quote_verified"] is True


def test_fit_counts_and_fallback_schema():
    f = facts([req("Python", "used", "Built Python and SQL pipelines"), req("Snowflake", "none"),
               req("dbt", "mentioned", core=False)])
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([f]), as_of=AS_OF)
    assert r["fit"] == {"core_total": 2, "core_shown": 1, "core_only_listed": 0, "other_total": 1, "other_shown": 0,
                        "could_not_confirm": 1}  # dbt: "mentioned" with no quote cannot be verified
    e = r["explanation"]
    assert {"summary", "strict_reader", "lenient_reader", "strengths", "gaps", "one_change", "tips", "not_checked"} <= set(e)
    assert e["gaps"][0] == {"need": "Snowflake", "status": "missing", "core": True}


def test_ai_strength_with_unverified_quote_is_dropped():
    exp = {"summary": "ok", "strict_reader": "s", "lenient_reader": "l", "gaps": [], "one_change": None, "tips": [],
           "not_checked": "n",
           "strengths": [{"need": "Python", "quote": "Built Python and SQL pipelines"}, {"need": "Rust", "quote": "made up"}]}
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD], explain=exp), as_of=AS_OF)
    assert [s["need"] for s in r["explanation"]["strengths"]] == ["Python"]


def test_bad_env_file_does_not_raise(tmp_path):
    from ml.scoring.two_mode import two_mode_env

    f = tmp_path / ".env"
    f.write_bytes("GROQ_API_KEY1=x\n".encode("utf-16"))
    assert isinstance(two_mode_env(str(f)), dict)


def test_non_core_only_listed_does_not_block_strict_good():
    r = run(facts([req("Python", "used", "Built Python and SQL pipelines"), req("Tableau", "mentioned", "Developed PowerBI reports", core=False)]))
    assert r["strict"] == GO


def test_non_core_missing_still_blocks_strict_good():
    r = run(facts([req("Python", "used", "Built Python and SQL pipelines"), req("Kafka", "none", core=False)]))
    assert r["strict"] == PO


# ---- years counted in code; bad quote does not erase a listed skill ----
from ml.scoring.two_mode import dated_career  # noqa: E402

DATED = "Experience\nBackend Developer, Acme  Jan 2020 - Dec 2022\nData Engineer, Beta  Jun 2021 - Present\n"


def test_dated_career_merges_overlaps():
    total, last = dated_career(DATED, date(2026, 6, 1))
    assert last == 2026 and 5.0 <= total <= 6.6  # Jan 2020 to Jun 2026, overlap counted once


def test_ai_cannot_show_more_years_than_dates_allow():
    f = facts([req("Python", "used", "Built Python and SQL pipelines")],
              years={"asked": 5, "shown_by_dates": 15, "last_matching_job_end_year": 2026})
    r = bands_from_facts(f, DATED + RESUME, as_of=AS_OF)
    assert r["years_checked"]["shown_by_dates"] < 8
    assert r["years_checked"]["dated_total_years"] > 5


def test_failed_quote_on_a_listed_skill_becomes_mentioned_not_missing():
    r = bands_from_facts(facts([req("Airflow", "used", "totally different words here")]), RESUME, as_of=AS_OF)
    q = r["requirements_checked"][0]
    assert q["evidence_level"] == "mentioned" and q["quote_verified"] is False


def test_failed_quote_on_an_absent_skill_stays_missing():
    r = bands_from_facts(facts([req("Kubernetes", "used", "ran Kubernetes clusters daily")]), RESUME, as_of=AS_OF)
    assert r["requirements_checked"][0]["evidence_level"] == "none"


# ---- odd AI output must never crash the rules or loosen them (overnight review 2026-12-17) ----

def test_short_skill_quotes_are_verified_as_whole_words():
    resume = "Built services in C# and Go. Skills: C#, Go, R"
    r = bands_from_facts(facts([req("C#", "used", "C#"), req("Go", "used", "Go")]), resume, as_of=AS_OF)
    assert r["unverified_quotes"] == 0 and r["strict"] == GO


def test_quote_inside_a_longer_word_is_not_proof():
    resume = "Frontend work in JavaScript and MySQL. Designed digital reports."
    for need in ("Java", "SQL", "Git"):
        r = bands_from_facts(facts([req(need, "used", need), req("Reports", "used", "Designed digital reports")]),
                             resume, as_of=AS_OF)
        checked = r["requirements_checked"][0]
        assert checked["quote_verified"] is False and checked["evidence_level"] == "none", need


def test_word_bag_fallback_cannot_invent_the_skill_itself():
    resume = "Designed reporting platform for finance team using Python and SQL."
    fake = "Designed Kubernetes reporting platform for finance team"
    r = bands_from_facts(facts([req("Kubernetes", "used", fake)]), resume, as_of=AS_OF)
    assert r["requirements_checked"][0]["quote_verified"] is False
    # a long quote with one slip that is not the skill is still accepted
    ok = "Designed reporting platform for the finance team"
    assert quote_ok(resume, ok, need="Python")


@pytest.mark.parametrize("level", ["None", "NONE", None, "partial", "", 3])
def test_unknown_or_oddly_cased_level_counts_as_missing(level):
    r = bands_from_facts(facts([req("Kubernetes", level, ""), req("Go", level, "")]), RESUME, as_of=AS_OF)
    assert r["strict"] == NO


def test_odd_cased_shown_level_still_needs_a_real_quote():
    r = bands_from_facts(facts([req("Kubernetes", "Owned", "Ran Kubernetes clusters")]), RESUME, as_of=AS_OF)
    checked = r["requirements_checked"][0]
    assert checked["quote_verified"] is False and checked["evidence_level"] == "none"


def test_core_as_string_false_is_not_core():
    f = facts([req("Python", "used", "Built Python and SQL pipelines"), req("Snowflake", "none")])
    f["requirements"][1]["core"] = "false"
    r = bands_from_facts(f, RESUME, as_of=AS_OF)
    assert "the main core requirement is missing" not in r["why"]
    assert r["requirements_checked"][1]["core"] is False


@pytest.mark.parametrize("bad", [
    {"requirements": ["Python", None, 5]},
    {"requirements": "Python"},
    {"years": 5},
    {"years": {"asked": "10+", "shown_by_dates": "about 3"}},
    {"eligibility_contradicted": "none"},
    {"eligibility_contradicted": ["us citizen"]},
    {"quality_flags": "typos"},
    {"role_same": "false"},
])
def test_wrong_shapes_never_raise(bad):
    f = {**facts([req("Python", "used", "Built Python and SQL pipelines")]), **bad}
    r = bands_from_facts(f, RESUME, as_of=AS_OF)
    assert r["strict"] in ORDER and r["non_strict"] in ORDER


def test_string_role_false_is_a_different_role():
    f = {**facts([req("Python", "used", "Built Python and SQL pipelines")]), "role_same": "false"}
    assert bands_from_facts(f, RESUME, as_of=AS_OF)["strict"] == NO


def test_numeric_string_years_are_used():
    f = {**facts([req("Python", "used", "Built Python and SQL pipelines")]),
         "years": {"asked": "10+", "shown_by_dates": "2", "last_matching_job_end_year": None}}
    assert "years far below the ask" in bands_from_facts(f, RESUME, as_of=AS_OF)["why"]


def test_more_than_six_requirements_are_capped():
    reqs = [req(f"Skill{i}", "used", "Built Python and SQL pipelines") for i in range(9)]
    assert len(bands_from_facts(facts(reqs), RESUME, as_of=AS_OF)["requirements_checked"]) == 6


def test_missing_years_use_dated_career_as_upper_bound():
    resume = "EXPERIENCE\nData Engineer, Acme\nJan 2021 - Dec 2024\nBuilt Python and SQL pipelines\n"
    f = {**facts([req("Python", "used", "Built Python and SQL pipelines")]),
         "years": {"asked": 15, "shown_by_dates": None, "last_matching_job_end_year": None}}
    r = bands_from_facts(f, resume, as_of=AS_OF)
    assert "years far below the ask" in r["why"]
    assert r["strict"] == NO and r["non_strict"] == NO


def test_wrong_shaped_facts_are_retried_like_broken_json():
    calls = {"n": 0}

    def llm(system, user):
        if system == PROMPT_V5:
            calls["n"] += 1
            return '["not", "an", "object"]' if calls["n"] == 1 else _json.dumps(GOOD)
        raise RuntimeError("explain down")

    r = analyze_two_mode(RESUME, JD, llm=llm, as_of=AS_OF)
    assert r["source"] == "two_mode" and calls["n"] == 2


@pytest.mark.parametrize("expl", [
    {"summary": "ok", "tips": "one tip"},
    {"summary": {"text": "x"}, "tips": None, "one_change": ["a"]},
    {"summary": "ok", "strict_reader": 3, "gaps": "none", "strengths": "x"},
])
def test_explanation_keeps_a_fixed_shape(expl):
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD], expl), as_of=AS_OF)
    e = r["explanation"]
    assert isinstance(e["summary"], str) and e["summary"]
    assert isinstance(e["strict_reader"], str) and isinstance(e["lenient_reader"], str)
    assert isinstance(e["tips"], list) and all(isinstance(t, str) for t in e["tips"])
    assert e["one_change"] is None or isinstance(e["one_change"], str)
    assert isinstance(e["gaps"], list) and isinstance(e["strengths"], list)


# ---- strict also holds Good Fit back when the years are clearly short (same as the lenient reader) ----
def test_strict_good_fit_needs_years_not_short():
    reqs = [req("Python", "used", "Built Python and SQL pipelines"), req("SQL", "owned", "Python and SQL pipelines")]
    short = run(facts(reqs, years={"asked": 5, "shown_by_dates": 3, "last_matching_job_end_year": 2026}))
    assert (short["strict"], short["non_strict"]) == (PO, PO)  # 3 of 5 years is under 70%, not under 50%
    slightly = run(facts(reqs, years={"asked": 5, "shown_by_dates": 4, "last_matching_job_end_year": 2026}))
    assert (slightly["strict"], slightly["non_strict"]) == (PO, GO)  # strict holds the exact minimum
    enough = run(facts(reqs, years={"asked": 5, "shown_by_dates": 5, "last_matching_job_end_year": 2026}))
    assert (enough["strict"], enough["non_strict"]) == (GO, GO)


def test_strict_is_never_above_lenient_for_short_years():
    reqs = [req("Python", "used", "Built Python and SQL pipelines")]
    r = run(facts(reqs, years={"asked": 10, "shown_by_dates": 6, "last_matching_job_end_year": 2026}))
    assert r["strict"] != GO and r["non_strict"] != GO


def test_internship_profile_for_a_non_entry_job_is_strict_no_fit():
    f = facts([req("Python", "used", "Built Python and SQL pipelines")], role_jd="Senior data engineer")
    resume = RESUME + " Software Engineering Intern 2021. Data Analyst Intern 2020."
    r = bands_from_facts(f, resume, as_of=AS_OF)
    assert r["strict"] == NO and any("internship" in w for w in r["why"])


def test_internship_profile_is_fine_for_an_entry_level_job():
    f = facts([req("Python", "used", "Built Python and SQL pipelines")], role_jd="Junior data analyst")
    resume = RESUME + " Software Engineering Intern 2021. Data Analyst Intern 2020."
    assert bands_from_facts(f, resume, as_of=AS_OF)["strict"] == GO


def test_a_single_internship_mention_is_not_enough():
    f = facts([req("Python", "used", "Built Python and SQL pipelines")], role_jd="Senior data engineer")
    assert bands_from_facts(f, RESUME + " Data Analyst Intern 2020.", as_of=AS_OF)["strict"] == GO


def test_rc_most_required_items_missing_is_strict_no_fit():
    reqs = [req("Python", "used", "Built Python and SQL pipelines"), req("Kafka", "none", core=False)]
    assert run(facts(reqs))["strict"] == PO
    assert run(facts(reqs, musts_total=5, musts_missing=3))["strict"] == NO


def test_rc_needs_at_least_three_required_items_and_the_facts():
    reqs = [req("Python", "used", "Built Python and SQL pipelines"), req("Kafka", "none", core=False)]
    assert run(facts(reqs, musts_total=2, musts_missing=2))["strict"] == PO
    assert run(facts(reqs, musts_total=5, musts_missing=2))["strict"] == PO


def test_ra_working_now_in_adjacent_technical_role_with_close_skill_is_lenient_potential():
    reqs = [req("Snowflake", "none", close_skill="SQL"), req("Python", "none"), req("Airflow", "none")]
    base = run(facts(reqs))
    assert base["non_strict"] == NO
    r = run(facts(reqs, currently_employed=True, adjacent_technical_active=True))
    assert r["non_strict"] == PO and r["strict"] == NO


# ---- vote of several readers (different AIs) -------------------------------------------------------------------

def _reader(answer):
    """One reader: answers the facts prompt with `answer` (a facts dict, or an Exception to raise)."""
    def ask(system, user):
        if isinstance(answer, Exception):
            raise answer
        return _json.dumps(answer)
    return ask


def test_readers_vote_takes_the_majority_band():
    readers = [_reader(GOOD), _reader(ONE_MISSING), _reader(ONE_MISSING)]
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD]), readers=readers, as_of=AS_OF)
    assert r["strict"] == PO and r["runs_used"] == 3 and r["confidence"] == "medium"


def test_readers_all_agree_is_high_confidence():
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD]), readers=[_reader(GOOD)] * 3, as_of=AS_OF)
    assert (r["strict"], r["non_strict"]) == (GO, GO) and r["confidence"] == "high"


def test_a_failing_reader_is_skipped_and_the_others_still_vote():
    readers = [_reader(RuntimeError("down")), _reader(GOOD), _reader(GOOD)]
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD]), readers=readers, as_of=AS_OF)
    assert r["strict"] == GO and r["runs_used"] == 2


def test_all_readers_failing_is_unavailable_not_a_crash():
    readers = [_reader(RuntimeError("down"))] * 3
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD]), readers=readers, as_of=AS_OF)
    assert r["source"] == "unavailable" and r["strict"] is None


def test_readers_explanation_uses_the_llm_and_matches_the_vote():
    readers = [_reader(GOOD), _reader(ONE_MISSING), _reader(ONE_MISSING)]
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD]), readers=readers, as_of=AS_OF)
    assert r["explanation"]["summary"]
    assert any(q["need"] == "Snowflake" for q in r["requirements"])  # the shown run is one that matches the vote


def test_without_readers_nothing_changes():
    r = analyze_two_mode(RESUME, JD, llm=fake_llm([GOOD, ONE_MISSING, ONE_MISSING]), runs=3, as_of=AS_OF)
    assert r["strict"] == PO and r["runs_used"] == 3


def test_two_ai_readers_makes_the_asked_number_and_never_zero():
    from ml.scoring.two_mode import two_ai_readers

    assert len(two_ai_readers({}, 3)) == 3
    assert len(two_ai_readers({}, 0)) == 1


# ---- retry once when half of the quotes cannot be verified ------------------------------------------------------

BAD_QUOTES = facts([req("Python", "used", "I wrote lots of Python code daily"), req("SQL", "owned", "Expert in SQL databases always")])


def _sequence_llm(answers):
    """Answers the facts prompt from `answers` in order (the last one repeats) and counts the calls."""
    state = {"i": 0}

    def llm(system, user):
        if system != PROMPT_V5:
            raise RuntimeError("explain down")
        a = answers[min(state["i"], len(answers) - 1)]
        state["i"] += 1
        return _json.dumps(a)

    llm.state = state
    return llm


def test_half_the_quotes_unverified_asks_again_and_keeps_the_better_answer():
    llm = _sequence_llm([BAD_QUOTES, GOOD])
    r = analyze_two_mode(RESUME, JD, llm=llm, as_of=AS_OF)
    assert llm.state["i"] == 2 and r["unverified_quotes"] == 0 and (r["strict"], r["non_strict"]) == (GO, GO)


def test_retry_that_is_no_better_keeps_the_first_answer():
    llm = _sequence_llm([BAD_QUOTES, BAD_QUOTES])
    r = analyze_two_mode(RESUME, JD, llm=llm, as_of=AS_OF)
    assert llm.state["i"] == 2 and r["unverified_quotes"] == 2


def test_good_quotes_do_not_trigger_a_second_call():
    llm = _sequence_llm([GOOD])
    analyze_two_mode(RESUME, JD, llm=llm, as_of=AS_OF)
    assert llm.state["i"] == 1


def test_a_single_unverified_quote_out_of_many_is_not_retried():
    f = facts([req("Python", "used", "Built Python and SQL pipelines"), req("SQL", "owned", "Python and SQL pipelines"),
               req("Airflow", "used", "Developed Power BI reports and Airflow scheduling scripts"),
               req("Power BI", "used", "invented words that are not here at all")])
    llm = _sequence_llm([f])
    analyze_two_mode(RESUME, JD, llm=llm, as_of=AS_OF)
    assert llm.state["i"] == 1


# ---- strict holds the exact minimum years ----------------------------------------------------------------------

def _years(asked, shown):
    return facts([req("Python", "used", "Built Python and SQL pipelines")],
                 years={"asked": asked, "shown_by_dates": shown, "last_matching_job_end_year": 2026})


def test_a_few_months_short_is_strict_potential_but_lenient_good():
    r = run(_years(7, 6.4))
    assert (r["strict"], r["non_strict"]) == (PO, GO)
    assert any("below the ask" in w for w in r["why"])


def test_exactly_the_asked_years_is_good_in_both():
    r = run(_years(5, 5))
    assert (r["strict"], r["non_strict"]) == (GO, GO)


def test_no_years_asked_does_not_hold_strict_back():
    r = run(_years(None, 1))
    assert r["strict"] == GO


def _four_core(*levels):
    return [req(["Python", "SQL", "pipelines", "Airflow"][i] if lv == "used" else f"skill {i}", lv, "Built Python and SQL pipelines" if lv == "used" else "") for i, lv in enumerate(levels)]


def test_lenient_forgives_one_minor_unshown_must_have():
    r = run(facts(_four_core("used", "used", "used", "none")))
    assert (r["strict"], r["non_strict"]) == (PO, GO)


def test_lenient_does_not_forgive_the_main_or_a_second_must_have():
    assert run(facts(_four_core("mentioned", "used", "used", "used")))["non_strict"] == PO
    assert run(facts(_four_core("used", "used", "none", "none")))["non_strict"] == PO
    assert run(facts(_four_core("used", "used", "none")))["non_strict"] == PO  # fewer than 4 must-haves


def test_lenient_reads_a_years_line_from_the_dates_not_as_a_skill():
    reqs = [*_four_core("used", "used"), req("4-8 years of experience", "none")]
    r = run(facts(reqs, years={"asked": 4, "shown_by_dates": 5}))
    assert r["non_strict"] == GO
    assert r["strict"] != GO
