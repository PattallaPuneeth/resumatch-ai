"""Cut the IT/data-science pool into review batches of whole jobs: about 250 IT pairs + 150 DS pairs.

    python -m ml.evalkit.split_it_ds_batches
Reads eval-inbox/review_queue_v32/batch_it_ds.csv, writes eval-inbox/review_queue_v32/it_ds/batch_NN.csv
"""

from __future__ import annotations

import argparse
import csv
import re
from collections import OrderedDict
from pathlib import Path

csv.field_size_limit(10**9)
ROOT = Path(__file__).resolve().parents[2]

DS_HEAD = re.compile(
    r"\b(data scien\w*|data engineer\w*|data analyst\w*|data architect\w*|machine learning|ml engineer|"
    r"ai engineer|analytics|business intelligence|bi (developer|analyst|engineer)|etl|big data|"
    r"data warehouse|databricks|snowflake|power bi|tableau|data modell?er|nlp|deep learning)\b",
    re.I,
)
DS_BODY = re.compile(
    r"\b(data scien\w*|machine learning|pandas|numpy|scikit|tensorflow|pytorch|spark|databricks|"
    r"snowflake|etl|data pipeline\w*|data warehouse|tableau|power bi|statistic\w*|big data|airflow)\b",
    re.I,
)
SW_HEAD = re.compile(
    r"\b(software|developer|full[- ]?stack|front[- ]?end|back[- ]?end|devops|java|\.net|qa|sdet|"
    r"cyber\w*|security|network|cloud|site reliability|salesforce|programmer|web|systems?)\b",
    re.I,
)


BA_HEAD = re.compile(
    r"(business (systems? )?analyst|process & data analyst|BA(?! ?(degree|in))|BSA)", re.I
)
NOT_IT = re.compile(
    r"(fpga|electrical engineer|digital electronics|execute service work|payroll specialist)", re.I
)


def exclusion(jd: str) -> str:
    """'' if the job belongs in the IT / data-science pool, else why it is left out."""
    t = " ".join(jd.split())
    if BA_HEAD.search(t[:400]):
        return "business_analyst"
    if NOT_IT.search(t[:700]):
        return "not_it"
    return ""


def is_ds(jd: str) -> bool:
    head = " ".join(jd.split())[:400]
    ds = 2 * len(DS_HEAD.findall(head)) + min(len(DS_BODY.findall(jd)), 10) / 3
    sw = 2 * len(SW_HEAD.findall(head))
    return ds >= 3 and ds > sw - 1


def take(left: list[list[dict[str, str]]], target: int, tol: int) -> list[list[dict[str, str]]]:
    """Take whole jobs (first-fit in order) until the pair count is close to `target`."""
    cur: list[list[dict[str, str]]] = []
    tot, i = 0, 0
    while i < len(left) and tot < target - tol:
        n = len(left[i])
        if tot + n <= target + tol:
            tot += n
            cur.append(left.pop(i))
        else:
            i += 1
    if not cur and left:  # one job bigger than the target: give it its own batch
        cur = [left.pop(0)]
    return cur


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default="eval-inbox/review_queue_v32/batch_it_ds.csv")
    ap.add_argument("--outdir", default="eval-inbox/review_queue_v32/it_ds")
    ap.add_argument("--it", type=int, default=250)
    ap.add_argument("--ds", type=int, default=150)
    ap.add_argument("--tol", type=int, default=30)
    args = ap.parse_args()

    with (ROOT / args.src).open(encoding="utf-8", newline="") as fh:
        rd = csv.DictReader(fh)
        fields = list(rd.fieldnames or [])
        rows = list(rd)
    groups: OrderedDict[str, list[dict[str, str]]] = OrderedDict()
    for r in rows:
        groups.setdefault(r["job_group"], []).append(r)
    it_jobs, ds_jobs = [], []
    left_out: dict[str, list[list[dict[str, str]]]] = {"business_analyst": [], "not_it": []}
    for g in groups.values():
        why = exclusion(g[0]["job_description_text"])
        if why:
            left_out[why].append(g)
            continue
        (ds_jobs if is_ds(g[0]["job_description_text"]) else it_jobs).append(g)
    outdir = ROOT / args.outdir
    outdir.mkdir(parents=True, exist_ok=True)
    for why, gs in left_out.items():
        with (outdir / f"left_out_{why}.csv").open("w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=fields)
            w.writeheader()
            for g in gs:
                w.writerows(g)
        print(f"left out ({why}): {len(gs)} jobs, {sum(map(len, gs))} pairs")
    print(f"jobs: IT {len(it_jobs)} ({sum(map(len, it_jobs))} pairs), "
          f"DS {len(ds_jobs)} ({sum(map(len, ds_jobs))} pairs)")

    out = ROOT / args.outdir
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("batch_*.csv"):
        old.unlink()
    total = args.it + args.ds
    it_left, ds_left = list(it_jobs), list(ds_jobs)
    b = 0
    while it_left or ds_left:
        b += 1
        ds_part = take(ds_left, args.ds, args.tol)
        ds_n = sum(map(len, ds_part))
        # IT fills the rest, so the batch lands near 400 even when data science runs short
        it_part = take(it_left, total - ds_n, args.tol)
        counts = {"IT": sum(map(len, it_part)), "DS": ds_n}
        path = out / f"batch_{b:02d}.csv"
        with path.open("w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=fields + ["domain"])
            w.writeheader()
            for dom, jobs in (("IT", it_part), ("DS", ds_part)):
                for g in jobs:
                    for r in g:
                        w.writerow({**r, "domain": dom})
        print(f"{path.name}: IT {counts['IT']} ({len(it_part)} jobs) + DS {counts['DS']} "
              f"({len(ds_part)} jobs) = {counts['IT'] + counts['DS']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
