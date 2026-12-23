"""The user's choice decides what an AI provider sees, on every path that calls one."""

from __future__ import annotations

import asyncio
from contextlib import suppress
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from ml.pipelines.improvements.models import ImprovementsRequest
from ml.pipelines.improvements.service import ResumeImprovementsService
from ml.pipelines.llm.gateway import LLMGateway
from ml.pipelines.llm.safety import resume_for_ai
from ml.pipelines.rewriter.models import BulletRewriteRequest
from ml.pipelines.rewriter.service import BulletRewriterService
from ml.scoring.two_mode import analyze_two_mode
from ml.worker import shares_personal_info

NAME = "Asha Verma"
BULLET = "Asha Verma built Python services for payments."
RESUME = f"""{NAME}
asha@example.com | +91 98765 43210 | linkedin.com/in/example
Address: 12 Example Nagar, Pune 411001
Date of Birth: 5th March 1998
Father's Name: Ravi Verma
Marital Status: Single
Gender: Female
PAN ABCDE1234F, Aadhaar 2345 6789 0123
Experience
Backend Developer, Company A, 2019 - 2023
- {BULLET}
Education
B.Tech Computer Science 2019
Skills
Python, SQL
"""
PERSONAL = [
    "Asha", "Verma", "asha@example.com", "98765", "linkedin.com", "Example Nagar", "March 1998",
    "Ravi", "Single", "Female", "ABCDE1234F", "6789",
]
WORK = ["Backend Developer", "Company A", "2019 - 2023", "Python", "B.Tech Computer Science"]


class Seen(Exception):
    """Stops the call once the prompt has been captured."""


def two_mode(share: bool) -> tuple[str, str]:
    seen: list[tuple[str, str]] = []

    def fake(system: str, user: str) -> str:
        seen.append((system, user))
        raise RuntimeError("stop")

    analyze_two_mode(RESUME, "Python developer", llm=fake, candidate_name=NAME, share_personal=share)
    return seen[0]


def analysis(share: bool) -> tuple[str, str]:
    redaction = resume_for_ai(RESUME, NAME, share)
    return LLMGateway()._build_prompts(redaction.redacted_text, "Python developer", share)


def _capture(service, method: str, call) -> tuple[str, str]:
    service.gateway = MagicMock()
    setattr(service.gateway, method, AsyncMock(side_effect=Seen))
    with suppress(Seen):  # improvements catches it and answers without AI
        asyncio.run(call(service))
    kwargs = getattr(service.gateway, method).call_args.kwargs
    return kwargs["system_prompt"], kwargs["user_prompt"]


def rewriter(share: bool) -> tuple[str, str]:
    req = BulletRewriteRequest(
        resume_id="r", original_bullet=BULLET, resume_raw_text=RESUME,
        candidate_name=NAME, share_personal_info=share,
    )
    return _capture(BulletRewriterService(), "execute_rewriter", lambda s: s.rewrite_bullet(req))


def improvements(share: bool) -> tuple[str, str]:
    req = ImprovementsRequest(
        resumeId="r", resumeRawText=RESUME, candidateName=NAME, sharePersonalInfo=share
    )
    return _capture(
        ResumeImprovementsService(), "execute_improvements", lambda s: s.generate_improvements(req)
    )


PATHS = [two_mode, analysis, rewriter, improvements]


@pytest.mark.parametrize("path", PATHS)
def test_off_hides_personal_details_and_keeps_the_work(path):
    _, user = path(False)
    assert [p for p in PERSONAL if p in user] == []
    assert [w for w in WORK if w not in user] == []


@pytest.mark.parametrize("path", PATHS)
def test_on_sends_the_details_with_a_rule_not_to_use_them(path):
    system, user = path(True)
    assert NAME in user and "asha@example.com" in user
    assert "affect any judgement" in system


@pytest.mark.parametrize("path", [analysis, rewriter, improvements])
def test_off_tells_the_ai_about_the_placeholders(path):
    system, _ = path(False)
    assert "chose not to share personal details" in system


def test_requests_without_a_choice_hide_details():
    assert BulletRewriteRequest(
        resumeId="r", originalBullet=BULLET, resumeRawText=RESUME
    ).share_personal_info is False
    assert ImprovementsRequest(resumeId="r", resumeRawText=RESUME).sharePersonalInfo is False


@pytest.mark.parametrize(
    ("row", "expected"), [((True,), True), ((False,), False), ((None,), False), (None, False)]
)
def test_worker_shares_only_on_a_clear_yes(row, expected):
    with patch("ml.worker.psycopg.connect") as connect:
        cur = connect.return_value.__enter__.return_value.cursor.return_value.__enter__.return_value
        cur.fetchone.return_value = row
        assert shares_personal_info("r") is expected


def test_worker_hides_details_when_the_database_fails():
    with patch("ml.worker.psycopg.connect", side_effect=RuntimeError("down")):
        assert shares_personal_info("r") is False


def test_a_job_title_mistaken_for_a_name_is_not_blanked():
    assert "Backend Developer" in resume_for_ai(RESUME, "Backend Developer").redacted_text
