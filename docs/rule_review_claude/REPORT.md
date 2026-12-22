# Rule review by Claude (branch `rules-claude`, not pushed, not merged)

Data: 260 pairs the owner labelled (108 both-labels, 92 older single-label, 60 sealed), latest labels, saved AI facts (no new AI calls).
Baseline = code at d89c145.

## Result (honest counts, x of 260)
| set | baseline strict / lenient | after rule R1 strict / lenient |
|---|---|---|
| ALL 260 | 222 / 208 | **229 / 208** |
| both_labels_108 | 81 / 70 | 86 / 70 |
| older_single 92 | 90 / 87 | 92 / 87 |
| sealed 60 | 51 / 51 | 51 / 51 (no change, none of the 7 changed pairs is in the sealed 60) |

Only ONE rule passed the bar. Lenient got no change. This is a small gain (7 pairs of 260) and it was found on the same pairs it is measured on,
so it is NOT proof. It must be checked on the hidden test.

## Applied: R1 (strict only)
If the resume mentions intern / internship / trainee / fresher / entry-level **2 or more times** and the JD's role title is not
junior / entry / intern / graduate, strict = No Fit.
- Supporters: 7 pairs (1bdfa8, 633d3e, 441b42, 4d1e1c, 358760, 0cab29, e746b9), 5 job groups. Contradictors: 0.
- Leave-one-job-group-out: still >= 5 fixes. Two halves of job groups: 3 and 4 fixes, 0 broken.
- Owner note quote (633d3e): "fails the Senior seniority threshold as an undergraduate intern".
- Of 20 pairs in the data with >= 2 such mentions, the owner said strict No Fit for all 20 (13 were already No Fit).
- Why it can be wrong in real use: a real senior person who lists 2 old internships would be pushed to No Fit. No such case exists in the 260 pairs, so this is untested. The 8K dataset (different labeller) shows no link between intern mentions and No Fit (46-50% No Fit in all groups), so it neither supports nor contradicts it.

## Tested and rejected (with reason)
| candidate | result | why rejected |
|---|---|---|
| A: strict Potential->No if 3+ non-core items missing | 3 pairs, 0 against | only 3 pairs, none sealed; 2 have no note, 3rd was No Fit for seniority not count |
| B: strict Potential->No if 4+ items unshown | 3 for, 1 against, 1 group worse | fails bar |
| R2: lenient, close skill on main core counts as bridge | 2 fixed, 3 broken, J1 worse | fails bar (TestNG / Hadoop are fact-reading errors, same as before) |
| C2: lenient Good->Potential if quality flag + JD asks a degree | 6 fixed, 1 broken | picked from thousands of 2-condition combos (luck risk), degree found by a weak text search, no stated reason in notes; sealed untouched |
| numbers: far_below 0.3-0.7, short 0.5-1.0, stale 2-10 yrs, quote 0.6-0.9 | 0 to 4 fixed, up to 7 broken | no setting beats current; stale=10 breaks 7 |
| "not currently employed -> lenient No Fit" | 6 for, 11 against | wrong direction |
| 28 + 69 other rules from the search (`search_rules.py`) | pass bar only 3-4 pairs each | too small (noise is ~3 pairs on ~100) |

## Where the engine still disagrees with the owner (not fixable by a safe rule)
- Strict: 31 of 260 wrong after R1 (mostly owner No Fit / engine Potential: many "must-haves" the AI marked "used").
- Lenient: 52 of 260 wrong. Biggest pile: the 12-month contract Salesforce JD group (12 of 22) and TLA cleared-developer group.
- Many owner reasons are about work authorisation, clearance, contract length or current employment. The engine assumes those are met by design, and the AI facts do not carry them, so they need a new facts field + a hidden test before any rule.

## Market research (what it supports; sources read as search snippets only, not full pages)
- ATS filters: Harvard Business School "Hidden Workers" (Fuller et al., 2021) https://www.hbs.edu/faculty/Pages/item.aspx?num=61232 - rigid filters exclude capable people; supports keeping a lenient mode.
- Required vs preferred: https://www.roleframe.ai/blog/required-vs-preferred-qualifications - apply when genuine minimums are met and closely related evidence exists for gaps (supports close-skill idea; our test still rejects it as a rule).
- Experience years often flexible: https://www.reddit.com/r/LifeProTips/comments/hby25j/ (opinion, weak source) - supports not tightening years rules.
- Resume recency 10-15 years: https://mentorcruise.com/blog/how-far-back-should-compelling-resume-go/ (blog) - does not support shortening the 5-year stale rule.
- Contract-to-hire is 12-26 weeks before conversion: https://aptask.com/blog/contract-to-hire-the-hidden-tax-on-speed - background only.
- Degree requirements being dropped: https://www.ncsl.org/education/states-consider-elimination-of-degree-requirements - argues AGAINST a degree-based rule (C2).
Searched 2026-12-20 (IST). These are blogs and snippets; none is strong enough to justify a rule on its own.

## Files
- `two_mode.diff` the code change; `search_rules.py` the rule search used (run from the repo root with PYTHONPATH=.).
- Code + tests: `ml/scoring/two_mode.py`, `ml/tests/test_two_mode.py` (+3 tests, 66 pass), ruff clean.
