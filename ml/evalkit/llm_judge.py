"""AI-first judge experiment: ask an LLM to read a job + resume and give a band with evidence.

Used to compare against the owner's labels (and against the rules engine). Keys are read from .env
and never printed. Emails, phone numbers and links are removed from the text before it is sent.
Every call is logged (time, provider, model, size, status; never text or keys) and results are cached.

    python -m ml.evalkit.llm_judge --provider gemini --pairs <csv with pair_id,resume_text,job_description_text> --out <csv>
"""

from __future__ import annotations

import argparse
import concurrent.futures as cf
import csv
import hashlib
import json
import os
import re
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import requests

csv.field_size_limit(10**9)
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "eval-output" / "judge"
LEDGER = OUT / "ledger.jsonl"

SYSTEM = """You are a careful, fair hiring analyst. Read ONE job description and ONE resume and decide how well the resume fits the job.

Rules:
- Judge only on real job requirements: skills, tools, experience, seniority, degree/licence, and the type of role. IGNORE contact details (emails, phones, links), company descriptions, benefits, pay, location, work authorisation, equal-opportunity text and recruiter chatter. Never treat these as requirements.
- Understand meaning, not just words. A close skill counts as partly met (for example PostgreSQL for a MySQL ask, PyTorch for TensorFlow, Flask for a Django ask). Different tools in a different field do not count.
- Look at the type of work first. If the resume's career is in a different field or role family from the job (for example accountant or electrical engineer applying to a data or software job), the verdict is No Fit, even if a few generic skills overlap.
- Every piece of evidence must be a short exact quote copied from the resume. If you cannot quote it, the requirement is not met.

Verdict meaning:
- No Fit: different field/role family, or most must-have requirements are missing.
- Potential Fit: same or close field, some must-haves met but important gaps; OR the job names no exact skills and the resume is only partly relevant (somewhere in the middle).
- Good Fit: same field and nearly all key must-haves are shown in the resume; a missing minor tool is acceptable.

Set "borderline" to true when the resume sits in the middle (for example the job is vague, or the candidate is close but missing a few things), and give "if_borderline_alt" as the other band that a reasonable reviewer might pick.

Reply with ONLY this JSON object:
{"job_title": str, "job_field": str, "resume_field": str, "same_field": bool,
 "requirements": [{"need": str, "importance": "must"|"nice", "status": "met"|"partly"|"not_met", "evidence": str}],
 "verdict": "No Fit"|"Potential Fit"|"Good Fit", "borderline": bool, "if_borderline_alt": ""|"No Fit"|"Potential Fit"|"Good Fit",
 "explanation": str (2-3 plain sentences a student can understand)}
List at most 8 requirements, the most important first."""

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
PHONE = re.compile(r"(\+?\d[\d\s().-]{8,}\d)")
LINK = re.compile(r"(https?://\S+|www\.\S+|linkedin\.com/\S+|github\.com/\S+)", re.I)


def _phone_or_keep(m: re.Match[str]) -> str:
    from ml.pipelines.llm.safety import is_year_span

    return m.group(0) if is_year_span(m.group(0)) else "[phone]"


def redact(t: str) -> str:
    return LINK.sub("[link]", PHONE.sub(_phone_or_keep, EMAIL.sub("[email]", t)))


# Stricter than the gateway's address pattern, which also matched sentences such as "3 teams on Azure Data Drive".
_STREET = re.compile(
    r"\b\d{1,5}[A-Za-z]?[ ,]+(?:[A-Z][A-Za-z'.-]*[ ]+){1,4}"
    r"(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Court|Ct|Terrace|Parkway|Pkwy)\b\.?"
)
_NOT_A_NAME = re.compile(
    r"\b(?:engineer|developer|analyst|manager|consultant|architect|designer|scientist|administrator|specialist|"
    r"lead|senior|junior|intern|software|data|full|stack|resume|curriculum|vitae|summary|profile|objective|"
    r"experience|skills|education|professional|career|contact)\b",
    re.I,
)


def redact_personal(t: str, name: str | None = None) -> str:
    """`redact` plus the candidate's name, street address and date of birth (what the gateway path also removes).

    Used for the two-reader prompt. Bias cues such as "visa status" or "US citizen" are kept on purpose:
    the eligibility check needs them."""
    from ml.pipelines.llm.safety import RE_AADHAAR, RE_DOB, RE_PAN, RE_PERSONAL_LINE

    # before phone numbers: an Aadhaar number would otherwise be half matched
    out = RE_DOB.sub("[date of birth]", RE_PERSONAL_LINE.sub("[personal detail]", t))
    out = RE_AADHAAR.sub("[id number]", RE_PAN.sub("[id number]", out))
    out = redact(out)
    out = RE_DOB.sub("[date of birth]", _STREET.sub("[address]", out))
    n = " ".join((name or "").split())
    # the parser guesses the name from the first lines; a job title or heading must not be blanked everywhere
    if len(n) >= 4 and not _NOT_A_NAME.search(n):
        out = re.sub(r"(?<![A-Za-z0-9])" + r"\s+".join(map(re.escape, n.split())) + r"(?![A-Za-z0-9])", "[name]", out, flags=re.I)
    return out


_HEAD_WORDS = (
    ("programming", 2), ("technical", 2), ("career", 1),
    ("experience", 1), ("employment", 1), ("work history", 1), ("projects", 1), ("internship", 1),
    ("summary", 2), ("profile", 2), ("objective", 2), ("skills", 2), ("technologies", 2), ("tools", 2),
    ("certif", 3), ("education", 3), ("achievement", 3), ("training", 3),
    ("interests", 4), ("hobbies", 4), ("references", 4), ("declaration", 4), ("personal", 4),
    ("languages", 4), ("awards", 4), ("publications", 4), ("volunteer", 4), ("activities", 4),
)


def _heading_rank(line: str) -> int | None:
    """Priority 1 (keep first) to 4 (keep last) when the line looks like a section heading, else None."""
    raw = line.strip().strip(":-_=*# ")
    if not raw or len(raw) > 40 or len(raw.split()) > 5 or re.search(r"[.!?,;@]", raw):
        return None
    # a heading is capitalised ("Work Experience"); "Built internal tools" is a sentence, not a heading
    if any(w[0].islower() and len(w) > 3 for w in raw.split()):
        return None
    t = raw.lower()
    for word, rank in _HEAD_WORDS:
        if word in t:
            return rank
    return None


def fit_resume(text: str, limit: int = 9000) -> str:
    """Make a resume fit `limit` characters by dropping the least useful parts first.

    Blank lines and repeated spaces are squeezed first. If it is still too long, the sections are
    ranked: experience and projects first, then skills and summary, then education and certificates,
    then hobbies, references and similar. The top of the resume (name block) keeps up to 500 characters.
    Kept sections stay in their original order; a section that only half fits is cut at the limit."""
    t = re.sub(r"[ \t]+", " ", re.sub(r"\n\s*\n+", "\n", text or "")).strip()
    if len(t) <= limit:
        return t
    sections: list[tuple[int, list[str]]] = [(0, [])]
    for line in t.split("\n"):
        rank = _heading_rank(line)
        if rank is not None:
            sections.append((rank, [line]))
        else:
            sections[-1][1].append(line)
    if len(sections) == 1:  # no headings to rank by: keep the start of the resume
        return t[:limit]
    blocks = ["\n".join(lines) for _, lines in sections]
    head = blocks[0]
    blocks[0] = head[:500]
    room = limit - len(blocks[0])
    keep: dict[int, str] = {0: blocks[0]}
    for i in sorted(range(1, len(blocks)), key=lambda k: (sections[k][0], k)):
        if room <= 0:
            break
        piece = blocks[i][: max(0, room - 1)]
        if piece:
            keep[i] = piece
            room -= len(piece) + 1
    if room > 0:  # space left over goes back to the top of the resume
        keep[0] = head[: len(keep[0]) + room]
    return "\n".join(keep[i] for i in sorted(keep))[:limit]


def load_env() -> dict[str, str]:
    env: dict[str, str] = {}
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        m = re.match(r"\s*([A-Z0-9_]+)\s*=\s*(.*)$", line)
        if m:
            env[m.group(1)] = m.group(2).strip().strip('"').strip("'")
    return env


def user_prompt(jd: str, resume: str, name: str | None = None, share_personal: bool = False) -> str:
    """Prompt text. The resume loses personal data first, then is shortened by section priority (see fit_resume).

    share_personal=True only when the user allowed it: the resume then keeps its personal details."""
    text = resume if share_personal else redact_personal(resume, name)
    return f"JOB DESCRIPTION:\n{redact(jd)[:6000]}\n\nRESUME:\n{fit_resume(text)}"


def log(provider: str, model: str, chars: int, status: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with LEDGER.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps({"at": datetime.now(UTC).isoformat(), "provider": provider,
                             "model": model, "prompt_chars": chars, "status": status}) + "\n")


def call(provider: str, env: dict[str, str], system: str, user: str) -> tuple[str, str]:
    """Return (model, text). Retries on rate limits."""
    if provider == "gemini":
        model = env.get("GEMINI_MODEL", "gemini-2.5-flash")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        headers = {"x-goog-api-key": env["GEMINI_API_KEY"], "Content-Type": "application/json"}
        body = {"systemInstruction": {"parts": [{"text": system}]},
                "contents": [{"role": "user", "parts": [{"text": user}]}],
                "generationConfig": {"temperature": 0, "responseMimeType": "application/json",
                                     "maxOutputTokens": 2500}}
    else:
        if provider == "groq":
            url, key, model = ("https://api.groq.com/openai/v1/chat/completions",
                               env["GROQ_API_KEY"], env.get("GROQ_MODEL_PRIMARY", "openai/gpt-oss-120b"))
        elif provider == "groq20":
            url, key, model = ("https://api.groq.com/openai/v1/chat/completions",
                               env["GROQ_API_KEY"], env.get("GROQ_MODEL_EMERGENCY", "openai/gpt-oss-20b"))
        else:
            url, key, model = ("https://openrouter.ai/api/v1/chat/completions",
                               env["OPENROUTER_API_KEY"], env.get("OPENROUTER_MODEL", "openrouter/free"))
        headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
        body = {"model": model, "temperature": 0, "max_tokens": 2500,
                "response_format": {"type": "json_object"},
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
    last = ""
    for attempt in range(6):
        r = requests.post(url, headers=headers, json=body, timeout=120)
        log(provider, model, len(system) + len(user), f"http {r.status_code}")
        if r.status_code == 200:
            j = r.json()
            if provider == "gemini":
                parts = j["candidates"][0]["content"]["parts"]
                return model, "".join(p.get("text", "") for p in parts)
            return model, j["choices"][0]["message"]["content"] or ""
        last = f"http {r.status_code}"
        if r.status_code in (429, 500, 502, 503, 504):
            time.sleep(min(60, 4 * 2**attempt))
            continue
        break
    raise RuntimeError(last)


def parse(text: str) -> dict[str, Any]:
    text = text.strip()
    text = re.sub(r"^```(?:json)?|```$", "", text, flags=re.M).strip()
    s, e = text.find("{"), text.rfind("}")
    return json.loads(text[s : e + 1])


def judge_one(provider: str, env: dict[str, str], row: dict[str, str]) -> dict[str, Any]:
    key = hashlib.sha1((provider + SYSTEM + row["resume_text"] + row["job_description_text"]).encode()).hexdigest()
    cp = OUT / "cache" / provider / f"{key}.json"
    if cp.exists():
        return json.loads(cp.read_text(encoding="utf-8"))
    try:
        model, text = call(provider, env, SYSTEM, user_prompt(row["job_description_text"], row["resume_text"]))
        res = parse(text)
        res["_model"] = model
    except Exception as exc:  # keep the run going; the row is marked as failed
        return {"_error": f"{type(exc).__name__}: {exc}"[:200]}
    cp.parent.mkdir(parents=True, exist_ok=True)
    cp.write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")
    return res


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--provider", choices=["gemini", "groq", "groq20", "openrouter"], required=True)
    ap.add_argument("--pairs", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--workers", type=int, default=4)
    args = ap.parse_args()
    env = load_env()
    rows = list(csv.DictReader(open(args.pairs, encoding="utf-8-sig")))
    if args.limit:
        rows = rows[: args.limit]
    with cf.ThreadPoolExecutor(args.workers) as ex:
        results = list(ex.map(lambda r: judge_one(args.provider, env, r), rows))
    cols = ["pair_id", "verdict", "borderline", "alt", "same_field", "job_field", "resume_field",
            "explanation", "requirements_json", "error"]
    with open(args.out, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        for r, a in zip(rows, results, strict=True):
            w.writerow({"pair_id": r["pair_id"], "verdict": a.get("verdict", ""),
                        "borderline": a.get("borderline", ""), "alt": a.get("if_borderline_alt", ""),
                        "same_field": a.get("same_field", ""), "job_field": a.get("job_field", ""),
                        "resume_field": a.get("resume_field", ""), "explanation": a.get("explanation", ""),
                        "requirements_json": json.dumps(a.get("requirements", []), ensure_ascii=False),
                        "error": a.get("_error", "")})
    bad = sum(1 for a in results if "_error" in a)
    print(f"{args.provider}: {len(rows)} pairs, {bad} failed")
    return 0


if __name__ == "__main__":
    os.environ.setdefault("PYTHONUTF8", "1")
    raise SystemExit(main())
