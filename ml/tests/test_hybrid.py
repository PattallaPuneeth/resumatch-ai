from ml.scoring import hybrid
from ml.scoring.boilerplate import strip_boilerplate


def test_contact_lines_removed():
    jd = "We need Python and SQL.\n" + "Build APIs with Django. " * 10 + "\nPlease send profiles to a@b.com\nCall +91 98765 43210"
    out = strip_boilerplate(jd)
    assert "a@b.com" not in out and "98765" not in out and "Python" in out


def test_fake_quote_downgraded():
    reqs = [{"need": "Python", "status": "met", "evidence": "built APIs in Python"},
            {"need": "Go", "status": "met", "evidence": "wrote Go services"}]
    out, bad = hybrid.verify_requirements("I built APIs in Python for two years", reqs)
    assert bad == 1 and out[0]["verified"] and out[1]["status"] == "not_met"


ENG = {"raw_score": 55, "gates": [], "capped_by": []}


def test_wrong_field_is_no_fit():
    d = hybrid.decide({"verdict": "Good Fit", "same_field": False}, ENG, 0, 5)
    assert d["bands"] == ["No Fit"]


def test_middle_gives_two_answers():
    d = hybrid.decide({"verdict": "Potential Fit", "same_field": True, "borderline": True,
                       "if_borderline_alt": "Good Fit"}, ENG, 0, 5)
    assert d["bands"] == ["Potential Fit", "Good Fit"] and d["middle"]


def test_ai_missing_falls_back_to_engine():
    d = hybrid.decide({}, ENG, 0, 0)
    assert d["source"] == "engine_only" and d["bands"] == ["Potential Fit"]


def test_clean_adapter_title_not_a_requirement_and_close_skill_credit():
    from ml.scoring import clean_adapter as C

    job = {"title": "Digital Marketing Strategist", "field": "sales_marketing",
           "requirements": [{"skill": "SEO/SEM", "importance": "must", "close_skills": ["Search Engine Optimization"]}]}
    assert "Digital Marketing Strategist" not in C.job_text(job)
    assert ["SEO", "SEM"] == C._terms("- Required: SEO/SEM (or Search Engine Optimization)")[:2]
    sales = {"field": "sales_marketing", "skills": ["Solution Selling", "Key Account Management"], "roles": ["Sales Executive"]}
    assert C.field_cap(80, job, sales) == 35
