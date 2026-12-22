# Part 4 - strict holds the exact minimum years (rules-claude)

Rule: strict Good Fit needs shown years >= asked years. A slightly short resume is strict Potential Fit;
the lenient reader is unchanged.

Data: 30 new pairs (originals) plus two edited sets of the same 30 (Potential/Good and Good/Good).
The edited resumes are AI-written to fit the job, so they are easier than real resumes.
Facts came from two independent sets of Claude agents (90 pairs each), rules at as_of 2026-12-22.

| set (30 each) | strict before -> after | lenient |
|---|---|---|
| original | 21, 21 -> 21, 21 | 21, 20 |
| Potential / Good | 1, 1 -> 26, 26 | 29, 29 |
| Good / Good | 30, 30 -> 30, 30 | 30, 30 |
| all 90 | 52, 52 -> 77, 77 | 80, 79 |

(two numbers = the two fact sets)

320 earlier pairs: no band changed (no strict Good Fit there is short of years), so they give no evidence either way.

Not applied: skipping the internship rule when the job asks 2 years or less (+2 pairs, under the 3-pair bar).
Cannot fix with total years: a short sub-requirement (for example 4.5 of 5 years of infrastructure work).
