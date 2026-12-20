"""The ML API's auth check and the rewriter's error path.

- A token header with non-ASCII characters is a plain 401, not a 500
  (secrets.compare_digest raises TypeError on non-ASCII str).
- When no AI provider can answer, the rewriter answers 503 so the backend can
  say "try again shortly" instead of reporting a server crash.
"""

from collections.abc import Iterator
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from ml.config import settings
from ml.main import app
from ml.pipelines.llm.gateway import LLMUnavailableError

client = TestClient(app, raise_server_exceptions=False)

_PAYLOAD = {
    "resumeId": "r1",
    "resumeRawText": "Built microservices using Python and Docker.",
    "originalBullet": "Built microservices using Python and Docker.",
}

_TOKEN = "test-token-0123456789-abcdefghijklmnop"


@pytest.fixture(autouse=True)
def _known_token(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setattr(settings, "internal_api_token", _TOKEN)
    yield


def test_non_ascii_token_is_rejected_with_401() -> None:
    resp = client.post(
        "/v1/rewriter/bullet",
        json=_PAYLOAD,
        headers={b"X-Internal-Token": ("t\u00f6ken-\u00e9" * 6).encode("latin-1")},
    )
    assert resp.status_code == 401


def test_valid_token_still_accepted() -> None:
    with patch(
        "ml.main._rewriter_service.rewrite_bullet",
        new=AsyncMock(side_effect=ValueError("bad bullet")),
    ):
        resp = client.post(
            "/v1/rewriter/bullet",
            json=_PAYLOAD,
            headers={"X-Internal-Token": _TOKEN},
        )
    assert resp.status_code == 422


def test_rewriter_returns_503_when_ai_unavailable() -> None:
    with patch(
        "ml.main._rewriter_service.rewrite_bullet",
        new=AsyncMock(side_effect=LLMUnavailableError("no keys")),
    ):
        resp = client.post(
            "/v1/rewriter/bullet",
            json=_PAYLOAD,
            headers={"X-Internal-Token": _TOKEN},
        )
    assert resp.status_code == 503
    assert "no keys" not in resp.text
