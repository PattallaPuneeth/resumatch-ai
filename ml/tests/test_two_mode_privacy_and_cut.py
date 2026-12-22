"""Two-reader prompt: personal data is removed, and a long resume is cut by section priority."""

from __future__ import annotations

from ml.evalkit.llm_judge import fit_resume, redact_personal, user_prompt
from ml.scoring.two_mode import analyze_two_mode


def test_name_address_and_dob_are_removed_but_skills_and_dates_stay():
    text = (
        "Sara  Malik\n12 Baker Street, London\nDOB: 04/05/1990\nsara@x.com +44 7700 900123\n"
        "Backend Developer, Acme 2019 - 2023. Python, SQL.\nsara malik led the API team."
    )
    out = redact_personal(text, "Sara Malik")
    assert "Malik" not in out and "Baker Street" not in out and "1990" not in out and "sara@x.com" not in out
    assert "[name]" in out and "[address]" in out and "[date of birth]" in out
    assert "2019 - 2023" in out and "Python" in out


def test_visa_and_citizenship_lines_are_kept_for_the_eligibility_check():
    assert "US citizen" in redact_personal("US citizen, visa status: H1B", "Sara Malik")


def test_short_name_or_no_name_changes_nothing_else():
    assert redact_personal("Python and SQL", None) == "Python and SQL"
    assert redact_personal("Go developer", "Go") == "Go developer"  # under 4 characters: not treated as a name


def _long_resume() -> str:
    return (
        "Sara Malik\nsara@x.com\n"
        "Experience\n" + "Built Python services for payments. " * 120 + "\n"
        "Skills\nPython, SQL, Airflow\n"
        "Education\nBSc Computer Science 2015\n"
        "Hobbies\n" + "Chess and hiking. " * 400 + "\n"
        "References\n" + "Available on request. " * 200
    )


def test_long_resume_keeps_experience_and_skills_and_drops_hobbies_first():
    text = _long_resume()
    assert len(text) > 9000
    cut = fit_resume(text, 6000)
    assert len(cut) <= 6000
    assert "Built Python services" in cut and "Airflow" in cut and "BSc Computer Science" in cut
    assert "Chess and hiking" not in cut or cut.count("Chess and hiking") < 400
    assert cut.index("Experience") < cut.index("Skills")  # original order kept


def test_short_resume_is_only_tidied_not_cut():
    assert fit_resume("A\n\n\nB   C", 9000) == "A\nB C"


def test_prompt_sends_no_name_to_the_ai():
    seen: list[str] = []

    def fake(system: str, user: str) -> str:
        seen.append(user)
        raise RuntimeError("stop")

    analyze_two_mode("Sara Malik\nPython developer 2019 - 2023", "Python developer", llm=fake, candidate_name="Sara Malik")
    assert seen and all("Sara" not in u and "Malik" not in u for u in seen)
    assert "Sara" not in user_prompt("jd", "Sara Malik wrote Python", "Sara Malik")


def test_long_resume_without_headings_uses_the_whole_limit():
    text = "Sara Malik\n" + "Built Python services for payments.\n" * 400
    assert len(fit_resume(text)) == 9000
    assert len(fit_resume(text.replace("\n", " "))) == 9000


def test_text_above_the_first_heading_is_not_thrown_away():
    text = "Built Python services for payments.\n" * 300 + "Skills\nPython, SQL"
    cut = fit_resume(text, 9000)
    assert len(cut) > 8900 and "Python, SQL" in cut


def test_programming_languages_is_a_skills_section_and_sentences_are_not_headings():
    from ml.evalkit.llm_judge import _heading_rank

    assert _heading_rank("Programming Languages") == 2
    assert _heading_rank("CAREER HISTORY") == 1
    assert _heading_rank("Built internal tools") is None


def test_work_sentences_are_not_mistaken_for_addresses():
    for line in ("Led 3 teams on Azure Data Drive", "Reduced 40 percent load time on the Place"):
        assert redact_personal(line) == line


def test_a_job_title_read_as_the_name_is_not_blanked():
    text = "Software Engineer\nWorked as a Software Engineer at Acme."
    assert redact_personal(text, "Software Engineer") == text
