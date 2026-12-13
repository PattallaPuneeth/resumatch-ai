"""Hybrid pipeline: AI reads first, the engine gives checkable numbers, the AI explains from those.

Steps
1. AI read   - an LLM reads job + resume (contact details removed first) and returns requirements with
               exact quotes from the resume, the field of each side, and a band (and a second band when
               the case is "in the middle").
2. Engine    - the deterministic v3.2 engine scores the same pair (no thin-job floor, no contact lines).
3. Check     - every quote the AI gave must really appear in the resume, otherwise that item counts as
               not met. A different field caps the result at No Fit. Engine gates and seniority caps apply.
4. Decide    - one band, or two bands when the case is in the middle (or the AI and engine are one band apart).
5. Explain   - the AI writes the user-facing explanation from the engine's raw output and the checked
               requirements. It may not change the band.

If the AI is unavailable the engine answer is returned, marked low confidence, with no AI text.
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable
from datetime import date
from typing import Any

from ml.scoring import pipeline_v32

BANDS = ("No Fit", "Potential Fit", "Good Fit")
LLM = Callable[[str, str], str]  # (system, user) -> text

EXPLAIN_SYSTEM = """You write the explanation a job seeker will read about how well their resume fits a job.
You are given: the final band (do not change it), the checked requirement list (each already verified
against the resume), and the scoring engine's raw numbers. Use ONLY these facts. Do not invent skills,
years or employers. Use plain words a student understands. Never mention scores of tools, JSON, or the engine by name.
Reply with ONLY this JSON:
{"summary": str (2-3 sentences, why this band),
 "strengths": [str] (max 3, each tied to a quote from the resume),
 "gaps": [str] (max 4, each a concrete missing or weak requirement),
 "tips": [str] (max 3, honest, actionable; only things the person could truly do)}
If two bands are given, the case is in the middle: start the summary by saying so and say what would tip it either way."""


def _contains(resume: str, quote: str) -> bool:
    q = " ".join(re.sub(r"[^a-z0-9+#.]+", " ", (quote or "").lower()).split())
    r = " ".join(re.sub(r"[^a-z0-9+#.]+", " ", resume.lower()).split())
    return len(q) >= 3 and q in r


def verify_requirements(
    resume: str, reqs: list[dict[str, Any]]
) -> tuple[list[dict[str, Any]], int]:
    """Downgrade any 'met'/'partly' item whose quote is not really in the resume."""
    out, bad = [], 0
    for q in reqs or []:
        q = dict(q)
        if q.get("status") in ("met", "partly"):
            if _contains(resume, str(q.get("evidence", ""))):
                q["verified"] = True
            else:
                q["status"], q["verified"] = "not_met", False
                bad += 1
        out.append(q)
    return out, bad


def _digest(eng: dict[str, Any]) -> dict[str, Any]:
    return {
        "engine_score": eng.get("raw_score"),
        "seniority": {
            k: eng["seniority"].get(k)
            for k in ("jd_level", "resume_level", "delta", "reason_codes")
        },
        "years": {k: eng["years"].get(k) for k in ("required", "candidate")},
        "failed_gates": [g["label"] for g in eng.get("gates", []) if g["status"] == "FAIL"],
        "engine_units": [
            {"need": u["skill"][:100], "status": u["status"], "evidence": u.get("evidence")}
            for u in eng.get("units", [])[:8]
        ],
    }


def decide(ai: dict[str, Any], eng: dict[str, Any], bad_quotes: int, n_reqs: int) -> dict[str, Any]:
    """Combine the AI band and the engine numbers into one band or two. Pure function, easy to test."""
    verdict = ai.get("verdict") if ai.get("verdict") in BANDS else None
    notes: list[str] = []
    if verdict is None:  # AI gave nothing usable -> engine only
        score = eng.get("raw_score")
        v = pipeline_v32.band_for(int(score)) if score is not None else "Potential Fit"
        return {
            "bands": [v],
            "middle": False,
            "confidence": "low",
            "source": "engine_only",
            "notes": ["AI unavailable"],
        }

    bands = [verdict]
    same_field = ai.get("same_field")
    if same_field is False:
        bands, notes = ["No Fit"], ["different field or role family"]
    else:
        score = eng.get("raw_score")
        eb = pipeline_v32.band_for(int(score)) if score is not None else None
        # engine gate / cap can only lower the result
        failed = [g for g in eng.get("gates", []) if g["status"] == "FAIL" and g["action"] == "cap"]
        if failed and BANDS.index(verdict) > 1:
            bands, notes = (
                ["Potential Fit"],
                ["a required credential is missing: " + failed[0]["label"]],
            )
        if (
            eb
            and eb != bands[0]
            and abs(BANDS.index(eb) - BANDS.index(bands[0])) == 1
            and not failed
        ):
            alt = eb
            if alt not in bands:
                bands.append(alt)
                notes.append("AI and checks sit one band apart")
        borderline_alt = ai.get("if_borderline_alt")
        if ai.get("borderline") and borderline_alt in BANDS and borderline_alt not in bands:
            bands.append(borderline_alt)
            notes.append("job is vague / candidate in the middle")
    bands = sorted(set(bands), key=BANDS.index)[:2]
    if len(bands) == 2 and abs(BANDS.index(bands[0]) - BANDS.index(bands[1])) != 1:
        bands = [verdict]
    # many unverifiable quotes -> do not trust the AI's strong claims
    conf = "high"
    if n_reqs and bad_quotes / n_reqs > 0.34:
        conf = "low"
        notes.append("several AI quotes could not be found in the resume")
    elif len(bands) == 2:
        conf = "medium"
    return {
        "bands": bands,
        "middle": len(bands) == 2,
        "confidence": conf,
        "source": "hybrid",
        "notes": notes,
    }


def analyze(resume: str, jd: str, *, llm: LLM, as_of: date | None = None) -> dict[str, Any]:
    """Run the full hybrid pipeline. `llm(system, user)` returns the model's raw text."""
    from ml.evalkit.llm_judge import (  # redaction + prompt live there for now
        SYSTEM,
        parse,
        user_prompt,
    )

    eng = pipeline_v32.assess_pair(resume, jd, as_of=as_of, thin_floor=False)
    ai: dict[str, Any] = {}
    try:
        ai = parse(llm(SYSTEM, user_prompt(jd, resume)))
    except Exception:  # noqa: BLE001 - any failure falls back to the engine
        ai = {}
    reqs, bad = verify_requirements(resume, ai.get("requirements", []))
    d = decide(ai, eng, bad, len(reqs))
    result: dict[str, Any] = {
        **d,
        "engine": eng,
        "ai": {k: ai.get(k) for k in ("job_field", "resume_field", "same_field")},
        "requirements": reqs,
        "explanation": None,
    }
    if d["source"] == "hybrid":
        facts = {
            "bands": d["bands"],
            "requirements": [
                {k: r.get(k) for k in ("need", "importance", "status", "evidence")} for r in reqs
            ],
            "engine": _digest(eng),
            "notes": d["notes"],
            "fields": {"job": ai.get("job_field"), "resume": ai.get("resume_field")},
        }
        try:
            result["explanation"] = parse(
                llm(EXPLAIN_SYSTEM, json.dumps(facts, ensure_ascii=False))
            )
        except Exception:  # noqa: BLE001
            result["explanation"] = {
                "summary": ai.get("explanation", ""),
                "strengths": [],
                "gaps": [],
                "tips": [],
            }
    return result
