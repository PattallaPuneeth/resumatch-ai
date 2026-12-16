"""Job text sent to the scorers keeps the user's skill lists when the job is long.

The two-reader prompt cuts the job text at 6000 characters, and the structured skill
lists come last, so a long description used to push them out of the prompt.
"""

from ml.evalkit.llm_judge import user_prompt
from ml.worker import TWO_MODE_JD_CHAR_LIMIT, job_text_for_scoring


def test_short_job_text_is_unchanged_with_or_without_limit() -> None:
    plain = job_text_for_scoring("Data Engineer", "Build pipelines.", ["Python"], ["dbt"])
    assert plain == "Data Engineer\nBuild pipelines.\nRequired Skills:\n- Python\nPreferred Skills:\n- dbt"
    limited = job_text_for_scoring(
        "Data Engineer", "Build pipelines.", ["Python"], ["dbt"], limit=TWO_MODE_JD_CHAR_LIMIT
    )
    assert limited == plain


def test_long_description_is_shortened_and_skill_lists_survive_the_prompt_cut() -> None:
    desc = "We build data platforms for many teams. " * 400  # about 16,000 characters
    req = ["Snowflake", "Airflow", "Python"]
    pref = ["Terraform"]
    text = job_text_for_scoring("Data Engineer", desc, req, pref, limit=TWO_MODE_JD_CHAR_LIMIT)
    assert len(text) <= TWO_MODE_JD_CHAR_LIMIT
    assert text.startswith("Data Engineer\nWe build data platforms")
    prompt = user_prompt(text, "Resume text")
    for skill in [*req, *pref]:
        assert f"- {skill}" in prompt

    # Without the limit (the old behaviour) the prompt's own cut drops them
    old = job_text_for_scoring("Data Engineer", desc, req, pref)
    assert "- Snowflake" not in user_prompt(old, "Resume text")


def test_unlimited_text_still_has_everything_for_the_older_scorer() -> None:
    desc = "x" * 10_000
    text = job_text_for_scoring("T", desc, ["A"], [])
    assert desc in text and text.endswith("Required Skills:\n- A\nPreferred Skills:")
