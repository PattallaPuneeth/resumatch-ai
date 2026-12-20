"""A parse job that fails on its last BullMQ attempt must leave the resume FAILED, not stuck in EXTRACTING."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any, cast

import pytest
from bullmq import Job

import ml.worker as worker
from ml.config import settings
from ml.tests.test_worker_event_loop import _parse_job_mocks


def _job(attempts_made: int, attempts: int = 3) -> Job:
    return cast(Job, SimpleNamespace(
        id="p9", data={"resumeId": "r9", "storageKey": "k.pdf", "userId": "u9"},
        opts={"attempts": attempts}, attemptsMade=attempts_made,
    ))


def _failing_parse_setup(monkeypatch: pytest.MonkeyPatch) -> dict[str, list[Any]]:
    monkeypatch.setattr(settings, "ocr_queue_enabled", False)
    calls = _parse_job_mocks(monkeypatch, "UPLOADED")
    calls["failed"], calls["events"] = [], []

    def boom(*a: Any, **k: Any) -> Any:
        raise RuntimeError("database went away")

    async def fake_publish(user_id: str, kind: str, payload: dict[str, Any]) -> None:
        calls["events"].append(payload.get("status"))

    monkeypatch.setattr(worker, "parse_document", boom)
    def fake_failed(rid: str, code: str, msg: str) -> bool:
        calls["failed"].append(code)
        return True

    monkeypatch.setattr(worker, "mark_resume_failed", fake_failed)
    monkeypatch.setattr(worker, "publish_user_event", fake_publish)
    return calls


@pytest.mark.asyncio
async def test_last_attempt_marks_resume_failed_and_reraises(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = _failing_parse_setup(monkeypatch)
    with pytest.raises(RuntimeError):
        await worker.process_parse_document(_job(attempts_made=2))
    assert calls["failed"] == ["INTERNAL_ERROR"]
    assert calls["events"][-1] == "FAILED"


@pytest.mark.asyncio
async def test_earlier_attempt_leaves_status_for_the_retry(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = _failing_parse_setup(monkeypatch)
    with pytest.raises(RuntimeError):
        await worker.process_parse_document(_job(attempts_made=0))
    assert calls["failed"] == []


def test_is_final_attempt_handles_missing_options() -> None:
    assert worker._is_final_attempt(_job(2, 3)) is True
    assert worker._is_final_attempt(_job(1, 3)) is False
    assert worker._is_final_attempt(cast(Job, SimpleNamespace())) is False
    assert worker._is_final_attempt(cast(Job, SimpleNamespace(opts={}, attemptsMade=0))) is True
