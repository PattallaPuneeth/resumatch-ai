"""The live two-mode path must give up quickly: empty model names, refused requests and slow keys."""

from __future__ import annotations

import time
from typing import Any

import pytest

from ml.evalkit.ai_clean import RequestRejected, Rotor
from ml.pipelines.llm.config import DEFAULT_GEMINI_MODEL, DEFAULT_GROQ_PRIMARY_MODEL
from ml.scoring.two_mode import two_mode_env


class _Resp:
    def __init__(self, status: int, body: dict[str, Any] | None = None, text: str = "") -> None:
        self.status_code = status
        self._body = body or {}
        self.text = text

    def json(self) -> dict[str, Any]:
        return self._body


def _recording(calls: list[str], resp: _Resp) -> Any:
    def post(url: str, **kw: Any) -> _Resp:
        calls.append(url)
        return resp

    return post


def _ok_groq() -> _Resp:
    return _Resp(200, {"choices": [{"message": {"content": "{}"}}]})


def test_empty_model_env_uses_default_models(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[tuple[str, Any]] = []

    def post(url: str, **kw: Any) -> _Resp:
        seen.append((url, kw["json"]))
        if "generativelanguage" in url:
            return _Resp(200, {"candidates": [{"content": {"parts": [{"text": "{}"}]}}]})
        return _ok_groq()

    monkeypatch.setattr("ml.evalkit.ai_clean.requests.post", post)
    env = {"GROQ_API_KEY": "k", "GEMINI_API_KEY": "g", "GROQ_MODEL_PRIMARY": "", "GEMINI_MODEL": "  "}
    Rotor(env, only=("groq",)).ask("s", "u")
    Rotor(env, only=("gemini",)).ask("s", "u")
    assert seen[0][1]["model"] == DEFAULT_GROQ_PRIMARY_MODEL
    assert f"/models/{DEFAULT_GEMINI_MODEL}:" in seen[1][0]


@pytest.mark.parametrize("status,text", [(404, "model not found"), (413, "too large"), (400, "invalid model")])
def test_rejected_request_fails_fast_without_retrying(
    monkeypatch: pytest.MonkeyPatch, status: int, text: str
) -> None:
    calls: list[str] = []

    def post(url: str, **kw: Any) -> _Resp:
        calls.append(url)
        return _Resp(status, text=text)

    monkeypatch.setattr("ml.evalkit.ai_clean.requests.post", post)
    rotor = Rotor({"GROQ_API_KEY1": "a", "GROQ_API_KEY2": "b"}, only=("groq",))
    with pytest.raises(RequestRejected):
        rotor.ask("s", "u")
    assert len(calls) == 1


def test_invalid_json_400_is_retried(monkeypatch: pytest.MonkeyPatch) -> None:
    answers = iter([_Resp(400, text='{"error":{"code":"json_validate_failed"}}'), _ok_groq()])
    monkeypatch.setattr("ml.evalkit.ai_clean.requests.post", lambda url, **kw: next(answers))
    assert Rotor({"GROQ_API_KEY1": "a", "GROQ_API_KEY2": "b"}, only=("groq",)).ask("s", "u") == "{}"


def test_max_tries_caps_requests(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[str] = []
    monkeypatch.setattr("ml.evalkit.ai_clean.requests.post", _recording(calls, _Resp(503)))
    keys = {f"GROQ_API_KEY{i}": str(i) for i in range(1, 6)}
    with pytest.raises(RuntimeError):
        Rotor(keys, only=("groq",), max_tries=3).ask("s", "u")
    assert len(calls) == 3


def test_deadline_stops_waiting_for_resting_keys(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("ml.evalkit.ai_clean.requests.post", lambda url, **kw: _Resp(429, text="rate limit"))
    start = time.monotonic()
    with pytest.raises(TimeoutError):
        Rotor({"GROQ_API_KEY": "a"}, only=("groq",), deadline_s=1.0).ask("s", "u")
    assert time.monotonic() - start < 5


def test_request_timeout_never_exceeds_deadline(monkeypatch: pytest.MonkeyPatch) -> None:
    timeouts: list[float] = []

    def post(url: str, **kw: Any) -> _Resp:
        timeouts.append(kw["timeout"])
        return _ok_groq()

    monkeypatch.setattr("ml.evalkit.ai_clean.requests.post", post)
    Rotor({"GROQ_API_KEY": "a"}, only=("groq",), deadline_s=10).ask("s", "u")
    assert timeouts[0] <= 10


def test_gemini_daily_quota_marks_key_dead(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[str] = []
    body = '{"error":{"details":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]}}'
    monkeypatch.setattr("ml.evalkit.ai_clean.requests.post", _recording(calls, _Resp(429, text=body)))
    with pytest.raises(RuntimeError, match="no working keys"):
        Rotor({"GEMINI_API_KEY": "g"}, only=("gemini",)).ask("s", "u")
    assert len(calls) == 1


def test_two_mode_env_fills_empty_process_values_from_dotenv(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Any
) -> None:
    f = tmp_path / ".env"
    f.write_text("GROQ_MODEL_PRIMARY=from-dotenv\nOTHER=x\n", encoding="utf-8")
    monkeypatch.setenv("GROQ_MODEL_PRIMARY", "")
    monkeypatch.setenv("OTHER", "process")
    env = two_mode_env(str(f))
    assert env["GROQ_MODEL_PRIMARY"] == "from-dotenv"
    assert env["OTHER"] == "process"


def test_worker_two_mode_budget_refuses_new_calls_after_deadline() -> None:
    from ml.worker import _within_budget

    llm = _within_budget(lambda s, u: "ok", time.monotonic() - 1)
    with pytest.raises(TimeoutError):
        llm("s", "u")
    assert _within_budget(lambda s, u: "ok", time.monotonic() + 60)("s", "u") == "ok"


def test_worker_two_mode_uses_its_own_small_pool() -> None:
    from ml.worker import _TWO_MODE_POOL

    assert _TWO_MODE_POOL._max_workers == 2
