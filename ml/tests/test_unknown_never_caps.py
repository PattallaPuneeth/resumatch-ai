"""A required licence that the resume is silent about must never cap the headline score."""

from fractions import Fraction as F

from ml.scoring.engine import GateUnit, SkillUnit, evaluate


def _strong_skills():
    fields = SkillUnit.__dataclass_fields__
    kwargs = {"id": "s", "weight": F(1), "assessable": True, "credit": F(1)}
    return [SkillUnit(**{k: v for k, v in {**kwargs, "id": f"s{i}"}.items() if k in fields}) for i in range(4)]


def test_unknown_mandatory_gate_does_not_cap_headline_and_asks_to_confirm():
    unknown = [GateUnit("cred", F(1), "Unknown", True)]
    res = evaluate(_strong_skills(), None, unknown)
    assert res.status == "scored"
    assert res.observed.score > 69, "silence about a licence must not pull a strong match below Good"
    assert res.gate_cap != "observed"
    assert "ec" in res.unknown_components  # shown as 'please confirm', not as a failure
    assert res.low <= 69 <= res.observed.score  # the cap only touches the low end of the range
    assert res.tier == "Tentative"  # wide range is flagged, never hidden


def test_known_missing_mandatory_gate_still_caps():
    missing = [GateUnit("cred", F(1), "Not met", True)]
    res = evaluate(_strong_skills(), None, missing)
    assert res.observed.score <= 69
    assert res.gate_cap == "observed"
