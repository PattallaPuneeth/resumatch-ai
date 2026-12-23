"""Real failures seen live: an empty AI answer, keys saved with numbers, and an answer that never ends."""

from __future__ import annotations

import asyncio
import json
import os
import re
import time
from pathlib import Path
from unittest.mock import AsyncMock

import httpx
import pytest
import yaml

from ml.pipelines.llm.config import TIER_DEFINITIONS, LLMSettings
from ml.pipelines.llm.gateway import LLMGateway, LLMUnavailableError
from ml.pipelines.llm.safety import redact_pii

ROOT = Path(__file__).resolve().parents[2]
GOOD = {"summary": "ok", "prioritizedNextSteps": [], "evidenceQuotes": [], "options": []}
GOOD_ANALYSIS = {"summary": "ok", "strengths": [], "gaps": [], "prioritized_improvements": []}


@pytest.fixture(autouse=True)
def _only_test_keys(monkeypatch):
    for name in list(os.environ):
        if re.fullmatch(r"(GEMINI|GROQ|OPENROUTER)_API_KEY\d*", name):
            monkeypatch.delenv(name)
    monkeypatch.delenv("LLM_BASE_URL_OVERRIDE", raising=False)


def _gateway(per_call_s: float = 15.0) -> LLMGateway:
    settings = LLMSettings()
    settings.per_call_timeout_s = per_call_s
    gateway = LLMGateway(settings_override=settings)
    for name in dir(gateway):
        if re.fullmatch(r"_(check|save)_(\w+_)?cache", name):
            setattr(gateway, name, AsyncMock(return_value=None))
    return gateway


def _client(handler) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def _answer(content) -> httpx.Response:
    return httpx.Response(200, json={"choices": [{"message": {"content": content}}], "usage": None})


def _key(request: httpx.Request) -> str:
    return request.headers["Authorization"].removeprefix("Bearer ")


async def _analysis(gateway, client):
    return await gateway.execute(redact_pii("Python"), "jd", http_client=client)


async def _rewriter(gateway, client):
    return await gateway.execute_rewriter("s", "u", "c", "v", http_client=client)


async def _improvements(gateway, client):
    return await gateway.execute_improvements("s", "u", "v", "c", http_client=client)


CALLS = [_analysis, _rewriter, _improvements]
BAD_ANSWERS = [
    _answer(None),
    _answer(""),
    _answer("[1, 2]"),
    httpx.Response(200, json={"choices": None}),
    httpx.Response(200, json={"choices": [{"message": None}]}),
    httpx.Response(200, json=["not", "an", "object"]),
    httpx.Response(200, text="   "),
    httpx.Response(413, json={"error": {"message": "too long"}}),
]


@pytest.mark.parametrize("call", CALLS)
@pytest.mark.parametrize("bad", BAD_ANSWERS)
def test_an_unusable_answer_moves_on_to_the_next_provider(monkeypatch, call, bad):
    monkeypatch.setenv("GEMINI_API_KEY", "g")
    monkeypatch.setenv("GROQ_API_KEY", "q")

    def handler(request):
        good = GOOD_ANALYSIS if call is _analysis else GOOD
        return bad if _key(request) == "g" else _answer(json.dumps(good))

    assert asyncio.run(call(_gateway(), _client(handler))).provider == "groq"


@pytest.mark.parametrize("call", CALLS)
def test_when_every_answer_is_empty_the_caller_gets_unavailable_not_a_crash(monkeypatch, call):
    monkeypatch.setenv("OPENROUTER_API_KEY", "o")
    with pytest.raises(LLMUnavailableError):
        asyncio.run(call(_gateway(), _client(lambda _r: _answer(None))))


def test_numbered_keys_turn_a_provider_on(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "")
    for name, value in {"GROQ_API_KEY10": "c", "GROQ_API_KEY2": "b", "GROQ_API_KEY1": "a"}.items():
        monkeypatch.setenv(name, value)
    tiers = LLMSettings().get_configured_tiers()
    assert [t.provider for t in tiers] == ["groq", "groq_emergency"]
    assert tiers[0].get_api_keys() == ["a", "b", "c"]


def test_a_used_up_or_refused_key_gives_way_to_the_next_key(monkeypatch):
    for i, value in enumerate(["used", "refused", "good"], start=1):
        monkeypatch.setenv(f"GEMINI_API_KEY{i}", value)
    seen: list[str] = []

    def handler(request):
        seen.append(_key(request))
        status = {"used": 429, "refused": 401}.get(seen[-1])
        return httpx.Response(status, json={}) if status else _answer(json.dumps(GOOD))

    gateway = _gateway()
    for _ in range(3):
        assert asyncio.run(_improvements(gateway, _client(handler))).provider == "google"
    assert seen.count("refused") == 1  # a refused key is not tried again


def test_a_slow_provider_is_cut_off_even_when_it_keeps_the_line_open(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "g")
    monkeypatch.setenv("GROQ_API_KEY", "q")

    async def handler(request):
        if _key(request) == "g":
            await asyncio.sleep(30)
        return _answer(json.dumps(GOOD))

    start = time.monotonic()
    result = asyncio.run(_improvements(_gateway(per_call_s=0.3), _client(handler)))
    assert result.provider == "groq" and time.monotonic() - start < 5


def test_docker_gives_every_ai_service_the_same_keys():
    """The live failure was a key name that one part of the app did not read."""
    services = yaml.safe_load((ROOT / "docker-compose.yml").read_text(encoding="utf-8"))["services"]
    off = yaml.safe_load((ROOT / "docker-compose.llm-off.yml").read_text(encoding="utf-8"))["services"]
    wanted = {
        f"{t.env_key_var}{n}" for t in TIER_DEFINITIONS if t.provider in ("google", "groq")
        for n in ["", *range(1, 17)]
    }
    for name in ("ml", "ml-worker"):
        assert wanted <= set(services[name]["environment"])
        assert wanted <= set(off[name]["environment"])


def test_time_limits_grow_from_the_inside_out():
    def number(path: str, pattern: str) -> float:
        found = re.search(pattern, (ROOT / path).read_text(encoding="utf-8"))
        assert found, path
        return int(found.group(1).replace("_", "")) / 1000

    backend = number("backend/src/config/env.ts", r"ML_REQUEST_TIMEOUT_MS.*default\((\d+)\)")
    proxy = number("frontend/next.config.mjs", r"proxyTimeout: ([\d_]+)")
    browser = number("frontend/src/lib/apiClient.ts", r"AI_TIMEOUT_MS = ([\d_]+)")
    assert LLMSettings().overall_deadline_s < backend < proxy < browser
