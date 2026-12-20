# Part 2: new AI facts (rules-claude, local only, not pushed)

What was done: 10 Claude subagents (no Groq/Gemini) read all 260 pairs and extracted extra facts: engagement type and contract months,
JD and resume seniority, currently employed, current job same work, adjacent active technical role, number of required items and how many are missing.
Facts are in `new_facts/new_facts_260.json` (structured values only). Single run per pair, so the facts themselves carry noise (about +-3 pairs).

## Search and luck check
- Searched single, two-fact and fact+engine-count rules against the same bar as before. With the real facts, 21 rules pass (rules that fix 3+ pairs in 3+ job groups, <=1/3 contradictors, no group worse, sealed not worse).
- Same search with the new facts shuffled across pairs 6 times: 0, 3, 0, 3, 3, 6 rules pass. So the real result (21) is above luck, but a single passing rule can still be luck.
- Because of that I applied only two rules that also match the owner's own notes.

## Applied (needs the new fields in the live prompt; without them nothing changes)
| rule | what | fixed | broken | job groups | sealed 60 |
|---|---|---|---|---|---|
| RA lenient | No Fit -> Potential Fit if working now (currently_employed) in an adjacent active technical role AND a missing core item has a close skill (owner's Engagement-Duration "Option 2") | 4 | 0 | 3 | +1 |
| RC strict | Potential -> No Fit if 3+ required items and 60%+ of them missing | 2 (3 without the 3-item minimum) | 0 | 3 | +1 |

Results (x of 260, strict / lenient): part 1 code 229 / 208 -> with new facts **231 / 211**. Sealed 60: 51 / 51 -> 51 / 52. Tuning set (200): 178 / 157 -> 179 / 159 (see rescoring).
Same caution as before: found on these pairs; the hidden test must confirm. The new facts came from a different prompt than the live one, so the live prompt must be re-run (not done: no free-tier AI calls allowed).

## Rejected
- RB lenient Good -> Potential if 3+ required items missing: 5 fixed, 2 broken, 2 job groups worse. Fails.
- "short contract" rules (contract <= 12 months): short-contract JDs are 1 job group heavy; no rule passed with 3+ groups.
- Seniority-gap rules (lenient Potential -> No Fit): 8 pairs but only 2 job groups and 1 pair left when one group is removed. Fragile.
- current_job_years: empty for every current job (no reference date in the resume), unusable.

## Code
`ml/scoring/two_mode.py`: prompt step F + 4 JSON keys, `clean_facts` keeps them (wrong types -> null), rules RA and RC in `bands_from_facts`. Tests: 69 pass, ruff clean, mypy 190 files OK.
