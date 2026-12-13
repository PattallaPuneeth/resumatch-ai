"""Turn AI-cleaned job / resume data into engine input, with three fixes found on the owner's labels.

1. The job title is not a requirement, so it is not sent to the engine as a line to be matched.
2. Sales and digital marketing are different jobs: a finer field check (sub-field) caps a mismatch.
3. Close skills written by the cleaning step earn partial credit: when a requirement's skill or one of
   its close skills is written in the resume, the engine gets a verified quote (credit 0.6) through the
   existing `matcher` hook. No extra AI call is needed; quotes come from the resume text itself.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from datetime import date
from typing import Any

from ml.scoring import llm_match
from ml.scoring import pipeline_v32 as P
from ml.scoring.item1_extraction import _evidence_credit
from ml.scoring.units import ResumeIndex, Unit

TECH = {"software_it", "data_ai"}
FIELD_CAP = 35

_DM = re.compile(
    r"\b(seo|sem|ppc|social media|content marketing|digital marketing|google ads|google analytics|"
    r"meta ads|facebook ads|linkedin ads|email marketing|performance marketing|marketing automation|"
    r"ads manager|brand marketing)\b",
    re.I,
)
_SALES = re.compile(
    r"\b(sales|business development|account manag\w*|lead generation|cold call\w*|solution selling|"
    r"key account|territory|quota|prospecting|channel partner\w*)\b",
    re.I,
)
_GENERIC = {
    "communication",
    "teamwork",
    "team player",
    "leadership",
    "management",
    "analysis",
    "skills",
    "experience",
    "problem solving",
    "time management",
    "organization",
}


def job_text(j: dict[str, Any], *, with_title: bool = False) -> str:
    lines = [str(j.get("title", ""))] if with_title else []
    lines.append("Requirements:")
    for q in j.get("requirements", []):
        if not isinstance(q, dict):
            continue
        cue = "Required" if q.get("importance") == "must" else "Preferred"
        close = ", ".join(str(c) for c in (q.get("close_skills") or []))
        lines.append(f"- {cue}: {q.get('skill', '')}" + (f" (or {close})" if close else ""))
    if j.get("years_needed"):
        lines.append(f"- Required: {j['years_needed']}+ years of experience")
    if j.get("degree_needed"):
        lines.append(f"- Required: {j['degree_needed']}")
    return "\n".join(lines)


def resume_text(r: dict[str, Any]) -> str:
    lines = [
        f"Summary: {r.get('level', '')} {r.get('field', '')}, {r.get('total_years')} years of experience",
        "Skills: " + ", ".join(str(x) for x in r.get("skills", [])),
        "Experience:",
    ]
    for ro in r.get("roles", []):
        if isinstance(ro, dict):
            lines.append(f"- {ro.get('title', '')} ({ro.get('years')} years): {ro.get('did', '')}")
        else:
            lines.append(f"- {ro}")
    lines.append("Education: " + "; ".join(str(x) for x in r.get("degrees", [])))
    return "\n".join(lines)


def _subfield(texts: Sequence[str]) -> str | None:
    t = " ".join(texts)
    dm, sa = len(_DM.findall(t)), len(_SALES.findall(t))
    if dm >= 2 and dm > sa:
        return "digital_marketing"
    if sa >= 2 and sa > dm:
        return "sales"
    return None


def job_subfield(j: dict[str, Any]) -> str | None:
    parts = [str(j.get("title", ""))] * 2 + [
        str(q.get("skill", "")) for q in j.get("requirements", []) if isinstance(q, dict)
    ]
    return _subfield(parts)


def resume_subfield(r: dict[str, Any]) -> str | None:
    roles = [str(x.get("title", "")) if isinstance(x, dict) else str(x) for x in r.get("roles", [])]
    return _subfield(roles + [str(s) for s in r.get("skills", [])])


def field_cap(score: int, j: dict[str, Any], r: dict[str, Any]) -> int:
    """Cap at No Fit when the fields differ (also sales vs digital marketing, fix 2)."""
    jf, rf = j.get("field"), r.get("field")
    if jf and rf and jf != rf and not ({jf, rf} <= TECH) and "other" not in (jf, rf):
        return min(score, FIELD_CAP)
    if jf == rf == "sales_marketing":
        js, rs = job_subfield(j), resume_subfield(r)
        if js and rs and js != rs:
            return min(score, FIELD_CAP)
    return score


_UNIT = re.compile(
    r"^\s*(?:-\s*)?(?:Required|Preferred)\s*:\s*(.*?)(?:\s*\(or\s+(.*)\))?\s*$", re.S | re.I
)


def _terms(unit_text: str) -> list[str]:
    m = _UNIT.match(unit_text.strip())
    if not m:
        return []
    main, alt = m.group(1), m.group(2) or ""
    raw = re.split(r"[/,;]", re.sub(r"\([^)]*\)", " ", main)) + re.split(r"[,;]", alt.rstrip(") "))
    out: list[str] = []
    for t in raw:
        t = " ".join(t.split()).strip(" .")
        if len(t) >= 3 and t.lower() not in _GENERIC and t not in out:
            out.append(t)
    return out[:8]


def close_skill_matcher(
    units: Sequence[Unit], index: ResumeIndex
) -> dict[str, tuple[llm_match.MeaningEvidence, ...]]:
    """Fix 3: find the skill or a close skill written in the resume; give a verified quote."""
    text = index.text
    found: dict[str, tuple[llm_match.MeaningEvidence, ...]] = {}
    used: set[str] = set()  # a written word can earn credit for only one requirement
    for u in sorted(units, key=lambda x: -float(x.mass)):
        best: llm_match.MeaningEvidence | None = None
        for term in _terms(u.text):
            if term.lower() in used:
                continue
            flags = 0 if len(term) <= 3 and term.isupper() else re.IGNORECASE
            m = re.search(rf"(?<![A-Za-z0-9]){re.escape(term)}(?![A-Za-z0-9])", text, flags)
            if not m:
                continue
            mult, _status, ctx = _evidence_credit(text, (m.group(0), m.start(), m.end()))
            if mult > 0 and (best is None or mult > best.mult):
                best = llm_match.MeaningEvidence(m.group(0), m.start(), m.end(), ctx, mult)
        if best is not None:
            found[u.id] = (best,)
            used.add(best.quote.lower())
    return found


MUST_BIG = 0.12  # a required skill is "major" when it carries at least this share of the weight
MUST_MISSING = 0.60  # cap when this share of the major required weight has no evidence
MUST_CAP = 35


def must_have_cap(score: int, units: Sequence[dict[str, Any]]) -> int:
    """Cap the score when the biggest required skills are mostly missing (nice-to-haves cannot make up)."""
    total = sum(float(u["weight"]) for u in units) or 1.0
    major = [
        u
        for u in units
        if str(u.get("cue", "")).lower() == "required" and float(u["weight"]) / total >= MUST_BIG
    ]
    if len(major) < 2:
        return score
    w = sum(float(u["weight"]) for u in major)
    missing = sum(float(u["weight"]) for u in major if float(u["credit"]) < 0.10)
    return min(score, MUST_CAP) if w and missing / w >= MUST_MISSING else score


def score(
    job: dict[str, Any],
    resume: dict[str, Any],
    resume_raw: str,
    *,
    as_of: date,
    fix_title: bool = True,
    fix_field: bool = True,
    fix_close: bool = True,
    use_raw_resume: bool = True,
    fix_must: bool = True,
    judged: dict[str, dict[str, Any]] | None = None,
) -> int:
    """Raw engine score (0-100) for one cleaned pair, with the chosen fixes switched on.

    judged = result of skill_evidence.judge(): depth + transfer credit per requirement. When given it
    replaces the word-match credit and the close-skill word match (the AI judgement covers both)."""
    from ml.scoring.skill_evidence import make_override

    out = P.assess_pair(
        resume_raw if use_raw_resume else resume_text(resume),
        job_text(job, with_title=not fix_title),
        as_of=as_of,
        thin_floor=False,
        drop_boilerplate=False,
        matcher=close_skill_matcher if (fix_close and judged is None) else None,
        credit_override=make_override(judged) if judged is not None else None,
    )
    res = int(out["raw_score"])
    if fix_must:
        res = must_have_cap(res, out["units"])
    return field_cap(res, job, resume) if fix_field else res
