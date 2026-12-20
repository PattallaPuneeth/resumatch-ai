"""AI cleaning step: the AI reads each job and each resume ONCE and keeps only what the engine needs.

    python -m ml.evalkit.ai_clean --pairs eval-inbox/judge_pairs_191.csv

Job  -> title, field, level, years needed, degree needed, short list of real requirements
        (skill in a standard name + close skills), contact lines / perks / legal text dropped.
Resume -> field, level, total years, degrees, skills in standard names, recent roles.
Results are cached by text hash, keys are rotated, and a key that is refused is skipped.
Contact details are removed from the text before it is sent.
"""

from __future__ import annotations

import argparse
import concurrent.futures as cf
import csv
import hashlib
import itertools
import json
import threading
import time
from typing import Any

import requests

from ml.evalkit.llm_judge import ROOT, load_env, parse, redact
from ml.pipelines.llm.config import DEFAULT_GEMINI_MODEL, DEFAULT_GROQ_PRIMARY_MODEL

csv.field_size_limit(10**9)
CACHE = ROOT / "eval-output" / "clean_cache"

FIELDS = "software_it, data_ai, accounting_finance, business_analysis, engineering_other, healthcare, sales_marketing, hr_admin, operations_support, other"

JOB_SYS = f"""You clean a job posting for an automatic matcher. Keep ONLY real requirements for the candidate. Drop contact details, recruiter chatter, company history, benefits, pay, location, visa text and equal-opportunity text.
Reply with ONLY this JSON:
{{"title": str, "field": one of [{FIELDS}], "level": "intern"|"junior"|"mid"|"senior"|"lead",
 "years_needed": number|null, "degree_needed": str|null,
 "vague": bool (true when the post names no clear skills or tools),
 "requirements": [{{"skill": str (standard short name, e.g. "PostgreSQL", "REST API design"), "importance": "must"|"nice", "close_skills": [str] (up to 3 near-equivalents)}}]}}
At most 12 requirements, most important first. Do not invent requirements that are not in the post."""

RES_SYS = f"""You clean a resume for an automatic matcher. Keep only facts that are really written in the resume. Drop contact details and filler.
Reply with ONLY this JSON:
{{"field": one of [{FIELDS}], "level": "intern"|"junior"|"mid"|"senior"|"lead",
 "total_years": number|null, "degrees": [str],
 "skills": [str] (standard short names of tools/skills the resume really shows, max 40),
 "roles": [{{"title": str, "years": number|null, "did": str (one short line copied closely from the resume)}}] (max 5, newest first)}}"""

_lock = threading.Lock()


def build_pool(env: dict[str, str]) -> list[tuple[str, str, str]]:
    pool = []
    for i in ("", *range(1, 31)):  # "" = the single GEMINI_API_KEY / GROQ_API_KEY name
        if env.get(f"OPENAI_API_KEY{i}"):
            pool.append(("openai", f"o{i}", env[f"OPENAI_API_KEY{i}"]))
        if env.get(f"GEMINI_API_KEY{i}"):
            pool.append(("gemini", f"g{i}", env[f"GEMINI_API_KEY{i}"]))
        if env.get(f"GROQ_API_KEY{i}"):
            pool.append(("groq", f"q{i}", env[f"GROQ_API_KEY{i}"]))
    return pool


class RequestRejected(RuntimeError):
    """The provider refused the request itself (bad model name, too large, malformed): every key would fail."""


# Quota messages that mean a key is out for the day: retrying it only wastes time.
_DEAD_429 = ("no credits remaining", "insufficient_quota", "tokens per day", "per day (", "perday")


class Rotor:
    """Rotates AI keys. `max_tries` caps the requests per `ask`; `deadline_s` caps its total time (None = no cap).

    The eval tools keep the defaults (many tries, no deadline). The live match path passes small limits so a
    slow or refusing provider gives up quickly instead of holding a worker thread for minutes."""

    def __init__(
        self,
        env: dict[str, str],
        only: tuple[str, ...] | None = None,
        *,
        max_tries: int = 40,
        deadline_s: float | None = None,
    ):
        self.env = env
        self.pool = [p for p in build_pool(env) if only is None or p[0] in only]
        self.dead: set[str] = set()
        self.cool: dict[str, float] = {}
        self.cycle = itertools.cycle(range(len(self.pool)))
        self.max_tries = max(1, max_tries)
        self.deadline_s = deadline_s

    def pick(self, end: float | None = None) -> tuple[str, str, str]:
        while True:
            with _lock:
                alive = [p for p in self.pool if p[1] not in self.dead]
                if not alive:
                    raise RuntimeError("no working keys left")
                for _ in range(len(self.pool)):
                    p = self.pool[next(self.cycle)]
                    if p[1] not in self.dead and self.cool.get(p[1], 0) <= time.time():
                        return p
            if end is not None and time.monotonic() + 2 > end:
                raise TimeoutError("every key is resting and the deadline is near")
            time.sleep(2)

    def _model(self, var: str, default: str) -> str:
        # an empty value (docker compose passes `${VAR:-}` as "") means "not set", not "model named ''"
        return (self.env.get(var) or "").strip() or default

    def ask(self, system: str, user: str) -> str:
        end = None if self.deadline_s is None else time.monotonic() + self.deadline_s
        for _ in range(self.max_tries):
            prov, tag, key = self.pick(end)
            wait = 120.0 if end is None else max(1.0, min(120.0, end - time.monotonic()))
            try:
                if prov == "gemini":
                    m = self._model("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
                    r = requests.post(
                        f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent",
                        headers={"x-goog-api-key": key},
                        json={"systemInstruction": {"parts": [{"text": system}]},
                              "contents": [{"role": "user", "parts": [{"text": user}]}],
                              "generationConfig": {"temperature": 0, "responseMimeType": "application/json",
                                                   "maxOutputTokens": 2500}}, timeout=wait)
                    if r.status_code == 200:
                        return "".join(p.get("text", "") for p in r.json()["candidates"][0]["content"]["parts"])
                elif prov == "openai":
                    r = requests.post(
                        "https://api.openai.com/v1/chat/completions",
                        headers={"Authorization": f"Bearer {key}"},
                        json={"model": self.env.get("OPENAI_MODEL") or "gpt-5.4", "max_completion_tokens": 8000,
                              "response_format": {"type": "json_object"},
                              "messages": [{"role": "system", "content": system},
                                           {"role": "user", "content": user}]},
                        timeout=wait if end is not None else 240)
                    if r.status_code == 200:
                        return r.json()["choices"][0]["message"]["content"] or ""
                else:
                    r = requests.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers={"Authorization": f"Bearer {key}"},
                        json={"model": self._model("GROQ_MODEL_PRIMARY", DEFAULT_GROQ_PRIMARY_MODEL),
                              "temperature": 0, "max_tokens": 3000,
                              "response_format": {"type": "json_object"},
                              "messages": [{"role": "system", "content": system},
                                           {"role": "user", "content": user}]}, timeout=wait)
                    if r.status_code == 200:
                        return r.json()["choices"][0]["message"]["content"] or ""
                body = r.text.lower()
                if r.status_code in (404, 413) or (r.status_code == 400 and "json_validate_failed" not in body):
                    # the request itself is wrong (unknown model, too long, bad body): another key will not help
                    raise RequestRejected(f"{prov} rejected the request (HTTP {r.status_code})")
                if r.status_code in (401, 403) or (r.status_code == 429 and any(w in body for w in _DEAD_429)):
                    self.dead.add(tag)  # refused, or out of credit: no point retrying
                else:  # 429 / 5xx / invalid JSON from the model: rest this key a little
                    self.cool[tag] = time.time() + (20 if r.status_code == 429 else 5)
            except requests.RequestException:
                self.cool[tag] = time.time() + 5
            if end is not None and time.monotonic() >= end:
                raise TimeoutError(f"{prov} did not answer before the deadline")
        raise RuntimeError("gave up after many tries")


def clean(rotor: Rotor, kind: str, text: str) -> dict[str, Any]:
    key = hashlib.sha1((kind + text).encode()).hexdigest()
    cp = CACHE / kind / f"{key}.json"
    if cp.exists():
        return json.loads(cp.read_text(encoding="utf-8"))
    system = JOB_SYS if kind == "job" else RES_SYS
    try:
        res = parse(rotor.ask(system, redact(text)[:7000 if kind == "job" else 9000]))
    except Exception as exc:  # noqa: BLE001
        return {"_error": f"{type(exc).__name__}: {exc}"[:150]}
    cp.parent.mkdir(parents=True, exist_ok=True)
    cp.write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")
    return res


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pairs", required=True)
    ap.add_argument("--workers", type=int, default=6)
    a = ap.parse_args()
    rows = list(csv.DictReader(open(a.pairs, encoding="utf-8-sig")))
    jobs = list(dict.fromkeys(r["job_description_text"] for r in rows))
    ress = list(dict.fromkeys(r["resume_text"] for r in rows))
    rotor = Rotor(load_env())
    print(f"{len(jobs)} jobs + {len(ress)} resumes to clean; keys: {[p[1] for p in rotor.pool]}", flush=True)
    work = [("job", t) for t in jobs] + [("resume", t) for t in ress]
    with cf.ThreadPoolExecutor(a.workers) as ex:
        out = list(ex.map(lambda w: clean(rotor, *w), work))
    bad = sum(1 for o in out if "_error" in o)
    print(f"done: {len(work)} cleaned, {bad} failed; dead keys: {sorted(rotor.dead)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
