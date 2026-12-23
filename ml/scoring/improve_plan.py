"""The "how to improve your resume" plan: one fix for every requirement the resume does not show.

Which items are listed, their priority and what the resume shows now come only from the checked
facts. The AI may only reword the action. Example lines are always built in: in a live test the AI
filled its examples with dates and results that the person never gave.
"""

from __future__ import annotations

import re
from typing import Any

MAX_ITEMS = 6
_YEARS_NEED = re.compile(r"\b\d+\+?\s*(?:(?:-|to)\s*\d+\s*)?years?\b", re.IGNORECASE)


def _is_shown(q: dict[str, Any]) -> bool:
    return q.get("evidence_level") in ("owned", "used") or bool(q.get("accepted_alternative"))


def _item(q: dict[str, Any]) -> dict[str, Any]:
    need = str(q.get("need") or "").strip()
    close = str(q.get("close_skill") or "").strip()
    where = "Experience or Projects"
    example: str | None = (f"[What you did] that involved {need}, which "
                           "[what changed or who used it].")
    if _YEARS_NEED.search(need):
        status = "years"
        topic = _YEARS_NEED.sub("", need).strip(" ,-")
        work = re.sub(r"^(of|in|with)\s+", "", topic) or "this work"
        now = "Your resume does not clearly show this many years of it."
        if close:
            now += f" It does show {close}, which is close."
        do = (f"In each job where you really did {work}, say so and give the start and end month. "
              "If you have fewer years than asked, do not stretch them.")
        where = "Experience"
        example = None
    elif q.get("quote_verified") is False:
        status = "unclear"
        now = "We could not find a clear line in your resume that proves this."
        do = (f"If you have used {need}, write one plain sentence that names it and says what you "
              "did with it. If you have not, leave it out.")
    elif q.get("evidence_level") == "mentioned":
        status = "only listed"
        now = "Your resume names it, but never shows you using it."
        do = (f"Add a line under a job or project where you really used {need}: what you built, "
              "how you used it and what came out of it.")
        where = "Experience or Projects, not only the Skills list"
    elif close:
        status = "close skill"
        now = f"Your resume shows {close}, which is close, but not {need}."
        do = (f"If you have also used {need}, say so with an example. If not, build a small "
              f"project with it and say how your {close} work carries over.")
        where = "Projects, or the line that already shows the close skill"
    else:
        status = "missing"
        now = "Not found anywhere in your resume."
        do = (f"If you have done this, add it with a real example. If you have not, do not claim "
              f"it: learn the basics of {need} and build a small project you can show.")
        where = "Experience or Projects, plus the Skills list"
    return {
        "need": need, "priority": "must-have" if q.get("core") else "good to have",
        "status": status, "now": now, "do": do, "where": where, "example": example,
    }


def _years_item(years: object) -> dict[str, Any] | None:
    if not isinstance(years, dict):
        return None
    asked, shown = years.get("asked"), years.get("shown_by_dates")
    if not isinstance(asked, int | float) or not isinstance(shown, int | float) or shown >= asked:
        return None
    return {
        "need": f"{asked:g} years of experience", "priority": "must-have", "status": "years",
        "now": f"Your dated work adds up to about {shown:g} years.",
        "do": ("Check that every job, internship and contract has a start and end month, and that "
               "none of your real related work is left out. Never stretch a date."),
        "where": "Experience", "example": None,
    }


def _text(x: object, limit: int) -> str | None:
    return x.strip() if isinstance(x, str) and 0 < len(x.strip()) <= limit else None


def build_plan(
    reqs: list[dict[str, Any]], years: object = None, ai_fixes: object = None
) -> list[dict[str, Any]]:
    """Must-haves first. `ai_fixes` is the explaining AI's [{"need", "do"}]."""
    todo = [q for q in reqs if not _is_shown(q) and str(q.get("need") or "").strip()]
    plan = [_item(q) for q in sorted(todo, key=lambda q: not q.get("core"))]
    fixes = ai_fixes if isinstance(ai_fixes, list) else []
    by_need = {str(f.get("need", "")).strip().lower(): f for f in fixes if isinstance(f, dict)}
    for item in plan:
        fix = by_need.get(item["need"].lower())
        said = _text(fix.get("do"), 320) if fix and item["status"] != "years" else None
        if said:
            item["do"] = said if "if you" in said.lower() else f"Only if you have done this: {said}"
    extra = _years_item(years)
    if extra:
        plan.insert(sum(p["priority"] == "must-have" for p in plan), extra)
    return plan[:MAX_ITEMS]
