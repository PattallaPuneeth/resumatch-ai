import json
from datetime import date

from ml.scoring.improve_plan import build_plan
from ml.scoring.two_mode import analyze_two_mode


def req(need: str, level: str = "none", core: bool = True, **kw: object) -> dict[str, object]:
    return {"need": need, "core": core, "evidence_level": level, **kw}


def test_every_unshown_need_gets_a_fix_and_must_haves_come_first() -> None:
    plan = build_plan([req("Docker", core=False), req("Python", "used"), req("SQL", "mentioned"),
                       req("Java", accepted_alternative="Kotlin")])
    assert [(p["need"], p["priority"], p["status"]) for p in plan] == [
        ("SQL", "must-have", "only listed"), ("Docker", "good to have", "missing")]
    assert "do not claim it" in plan[1]["do"]


def test_short_years_add_a_must_have_item_and_full_years_do_not() -> None:
    short = build_plan([req("Go", core=False)], {"asked": 5, "shown_by_dates": 4})
    assert [p["status"] for p in short] == ["years", "missing"]
    assert build_plan([], {"asked": 5, "shown_by_dates": 5}) == []


def test_ai_may_reword_the_action_but_never_the_example() -> None:
    fix = {"need": "sql", "do": "Show the SQL in your shop project.",
           "example": "Built billing for millions of users, [2012-2020]."}
    item = build_plan([req("SQL")], None, [fix])[0]
    assert item["do"] == "Only if you have done this: Show the SQL in your shop project."
    assert item["example"].startswith("[What you did] that involved SQL")


def test_a_years_requirement_is_about_dates_not_a_skill() -> None:
    fix = {"need": "8 years software development", "do": "Show eight years of work."}
    item = build_plan([req("8 years software development", "mentioned")], None, [fix])[0]
    assert (item["status"], item["example"]) == ("years", None)
    assert "do not stretch" in item["do"]


def test_broken_ai_answer_keeps_the_built_in_text() -> None:
    assert build_plan([req("SQL")], None, "nonsense") == build_plan([req("SQL")])


def test_years_as_the_only_gap_replaces_the_ai_one_change() -> None:
    facts = {"requirements": [{"need": "SQL", "core": True, "evidence_level": "used",
                               "quote": "Wrote SQL reports for the sales team"}],
             "role_same": True, "years": {"asked": 3, "shown_by_dates": 2, "last_matching_job_end_year": 2026}}
    answers = iter([json.dumps(facts), json.dumps({"summary": "s", "one_change": "Add a project to reach 3 years."})])
    res = analyze_two_mode("Wrote SQL reports for the sales team", "Analyst, 3 years, SQL",
                           llm=lambda _s, _u: next(answers), as_of=date(2026, 12, 1))
    assert "Never stretch a date" in res["explanation"]["one_change"]


def test_the_ai_is_told_todays_date() -> None:
    seen: list[str] = []

    def fake(system: str, user: str) -> str:
        seen.append(user)
        return "{}"

    analyze_two_mode("Developer (2021 - present)", "Developer, 4 years", llm=fake, as_of=date(2026, 12, 24))
    assert "TODAY is 2026-12-24" in seen[0]
