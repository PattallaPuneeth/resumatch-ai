"""Short credential aliases must not fire on ordinary text (CA = California, ACS, FCA ...)."""

from ml.scoring.pipeline import _alias_hit

CA = {"text": "CA", "match": "exact_ci", "requires_context_terms": ["chartered", "icai", "gst", "audit"]}
PLAIN = {"text": "Chartered Accountant", "match": "exact_ci", "requires_context_terms": []}


def test_state_code_after_comma_never_counts():
    assert not _alias_hit(CA, "Location: San Jose, CA. Python developer")
    # even when context words are present elsewhere on the same line
    assert not _alias_hit(CA, "Audit software team, San Jose, CA")


def test_ca_without_context_does_not_count():
    assert not _alias_hit(CA, "We need a CA to join the team")


def test_ca_with_context_counts():
    assert _alias_hit(CA, "We need a CA with 3 years of GST experience")
    assert _alias_hit(CA, "Qualified CA (ICAI member) for statutory audit")


def test_alias_without_context_terms_still_matches():
    assert _alias_hit(PLAIN, "Must be a Chartered Accountant")


def test_context_can_come_from_a_wider_text():
    # resume side: the header says CA, a later section names ICAI
    assert _alias_hit(CA, "CA", context="Member of ICAI since 2019")
    assert not _alias_hit(CA, "CA", context="Software engineer")
