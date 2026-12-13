"""Remove lines of a job post that are not requirements (contact lines, recruiter chatter, perks).

Those lines were being scored as requirements (for example "send profiles to name@mail.com").
Only whole lines are dropped, so the character spans of the remaining text stay in the same order.
"""

from __future__ import annotations

import re

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
_URL = re.compile(r"(https?://\S+|www\.\S+)", re.I)
_PHONE = re.compile(r"(\+?\d[\d\s().-]{8,}\d)")
_CHATTER = re.compile(
    r"\b(please (contact|call|email|e-mail|reach|send|share|forward|apply|submit)|"
    r"(send|share|forward|email|e-mail|mail) (your |the )?(updated )?(resume|cv|profile)s?|"
    r"contact (me|us|at|details?)|for more (information|details)|reach (me|us|out)|"
    r"equal opportunity|e\.?o\.?e\.?|without regard to|background check|"
    r"visa sponsorship|work authori[sz]ation|will not be considered|"
    r"salary range|compensation|401\(?k\)?|health insurance|paid time off|dental|"
    r"vision benefits)\b",
    re.I,
)


def is_boilerplate(line: str) -> bool:
    s = line.strip()
    if not s:
        return False
    if _EMAIL.search(s) or _URL.search(s):
        return True
    if _PHONE.search(s) and len(s) < 160:
        return True
    return bool(_CHATTER.search(s)) and len(s) < 300


def strip_boilerplate(jd_text: str) -> str:
    """Drop non-requirement lines. Keeps everything if that would leave almost nothing."""
    lines = (jd_text or "").splitlines()
    kept = [ln for ln in lines if not is_boilerplate(ln)]
    out = "\n".join(kept)
    return out if len(out.split()) >= 30 else (jd_text or "")
