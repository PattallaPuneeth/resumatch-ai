from ml.scoring import skill_evidence as SE

RESUME = (
    "Skills: AWS, Python, JavaScript\n"
    "Built a billing service and deployed it to AWS EC2 with a Jenkins job.\n"
    "Designed a multi-account AWS landing zone with IAM boundaries, autoscaling and cost alerts.\n"
    "Wrote 40k lines of JavaScript for the dashboard and led the frontend team.\n"
)


def _item(i, **kw):
    base = {"id": f"r{i}", "depth": "none", "quote": "", "transfer_from": None, "transfer_depth": None,
            "transfer_quote": "", "closeness": 0, "reason": ""}
    base.update(kw)
    return base


def test_depth_levels_give_different_credit_for_same_word():
    reqs = [{"skill": "AWS"}]
    used = SE.verify(reqs, [_item(1, depth="used", quote="deployed it to AWS EC2 with a Jenkins job")], RESUME)
    owned = SE.verify(reqs, [_item(1, depth="owned", quote="Designed a multi-account AWS landing zone")], RESUME)
    listed = SE.verify(reqs, [_item(1, depth="mentioned")], RESUME)
    assert listed["aws"]["credit"] < used["aws"]["credit"] < owned["aws"]["credit"] == 1.0


def test_fake_quote_is_downgraded_not_trusted():
    out = SE.verify([{"skill": "AWS"}], [_item(1, depth="owned", quote="Architected the entire AWS estate for a bank")], RESUME)
    assert out["aws"]["depth"] == "mentioned" and out["aws"]["credit"] == 0.15
    assert out["aws"]["notes"]


def test_skill_not_written_anywhere_is_none_even_if_ai_says_mentioned():
    out = SE.verify([{"skill": "Kubernetes"}], [_item(1, depth="mentioned")], RESUME)
    assert out["kubernetes"]["depth"] == "none" and out["kubernetes"]["credit"] == 0.0


def test_close_skill_transfer_uses_table_not_ai_number():
    item = _item(1, transfer_from="JavaScript", transfer_depth="owned",
                 transfer_quote="Wrote 40k lines of JavaScript for the dashboard", closeness=0.1)
    out = SE.verify([{"skill": "TypeScript"}], [item], RESUME)
    assert out["typescript"]["closeness"] == 0.85
    assert out["typescript"]["credit"] == SE.TRANSFER_MAX  # capped: close is never as good as the real skill


def test_far_skill_gives_nothing_and_shallow_source_gives_little():
    far = _item(1, transfer_from="React", transfer_depth="owned",
                transfer_quote="Wrote 40k lines of JavaScript for the dashboard", closeness=0.9)
    assert SE.verify([{"skill": "SQL"}], [far], RESUME)["sql"]["credit"] == 0.0
    shallow = _item(1, transfer_from="JavaScript", transfer_depth="used",
                    transfer_quote="Wrote 40k lines of JavaScript for the dashboard", closeness=0)
    assert SE.verify([{"skill": "TypeScript"}], [shallow], RESUME)["typescript"]["credit"] == 0.425


def test_unverified_transfer_quote_is_ignored():
    item = _item(1, transfer_from="JavaScript", transfer_depth="owned", transfer_quote="invented line about JavaScript", closeness=0.9)
    assert SE.verify([{"skill": "TypeScript"}], [item], RESUME)["typescript"]["credit"] == 0.0


def test_unlisted_pair_uses_ai_closeness_clamped():
    item = _item(1, transfer_from="JavaScript", transfer_depth="owned",
                 transfer_quote="Wrote 40k lines of JavaScript for the dashboard", closeness=5)
    out = SE.verify([{"skill": "Elm"}], [item], RESUME)
    assert out["elm"]["closeness"] == 1.0 and out["elm"]["credit"] == SE.TRANSFER_MAX
