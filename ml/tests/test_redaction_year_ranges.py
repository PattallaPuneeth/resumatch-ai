"""Phone redaction must not remove work date ranges (they carry tenure for the AI and the years check)."""

import pytest

from ml.evalkit.llm_judge import redact
from ml.pipelines.llm.safety import PLACEHOLDER_PHONE, is_year_span, redact_pii


@pytest.mark.parametrize("dates", ["2019-2023", "(2016-2019)", "2016 - 2019", "2018 – 2020", "(2012 - 2015)"])
def test_year_ranges_survive_both_redactors(dates: str) -> None:
    text = f"Data Engineer, Acme {dates}. Built pipelines."
    assert dates in redact(text)
    assert PLACEHOLDER_PHONE not in redact_pii(text).redacted_text


@pytest.mark.parametrize("phone", ["+91 98765 43210", "(415) 555-0134", "415-555-0134", "020 7946 0958"])
def test_phone_numbers_are_still_removed(phone: str) -> None:
    text = f"Call me on {phone} any time."
    assert phone not in redact(text)
    assert PLACEHOLDER_PHONE in redact_pii(text).redacted_text


def test_is_year_span() -> None:
    assert is_year_span("2019-2023") and is_year_span("(2016 - 2019)")
    assert not is_year_span("415-555-0134") and not is_year_span("1200 1500") and not is_year_span("2019")
