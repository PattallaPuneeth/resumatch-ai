# Helper-guide rules: test results (Claude agents as the fact reader)

Facts were read by Claude agents (not Groq/Gemini); the same code rules turned facts into bands.
Key: 108 pairs with both strict and lenient labels (44 earlier + the owner's reviewed 64).

| Idea | Result | Decision |
|---|---|---|
| H1 main (first) core requirement missing -> strict No Fit | 108 pairs: strict 61->71, lenient 57->64. Fresh 110: no change. Groq facts: +0/+1, never negative. Notes judge: supported (~37 pairs, many jobs) | ACCEPTED |
| P1 lenient Good allows up to 2 non-core gaps | 108 pairs: lenient 57->65. Fresh 110: 71->76 inside range (sealed +3, p47 +2). Groq: +0/+1. Notes judge: supported (7 job groups; notes even show 3 gaps still Good) | ACCEPTED |
| H8 stale after 3 years instead of 5 | no change anywhere | not applied |
| H3 two-factor (core missing + stale/short -> lenient No Fit) | lenient +1 on 108, old single -2 | not applied |
| close skill counts as shown (lenient Good) | lenient 57->53 | rejected |
| H11/H12 job-specific, H14 | not generalised / rejected by owner rule | not applied |

## Final score with the accepted rules (Claude as fact reader)
- Earlier 44 both-label pairs: strict 34/44 (77%), lenient 33/44 (75%)
- Owner-reviewed 64 (hard pairs; H1/P1 were derived from them, so optimistic): strict 37/64 (57%), lenient 39/64 (60%)
- All 108: strict 71 (65%), lenient 72 (66%). Before the two rules: 61 (56%) / 57 (52%).
- Old single labels (191): label inside [strict..lenient] 173 (91%), was 157 (82%). Not independent of the labelling.
- FRESH unseen 110 (single labels): inside [strict..lenient] 76 (69%), was 71 (64%).
  - 63 sealed pairs: 59 (94%). 47 pairs_47: 17 (36%), was 15.

## Honest caveats
- The 63 sealed pairs were run once through Groq earlier; no agent or rule was tuned on them.
- pairs_47 may have been used for older engine versions. It scores very low (36%): the engine says No Fit for 14 pairs the labeller called Potential and for 11 called Good. Likely a different labelling standard or a fact-reading gap; needs the owner to look at those 47.
- Single labels give "inside the range", an easier test than exact match.
- Unverified: rules were fitted on the owner's 64; fresh gain is only +5 pairs.

## Test: AI decides the lenient band (Claude agents, principles from the owner's notes)
- Owner-reviewed 64: lenient exact 46/64 with the AI, 39/64 with the counting rule. Optimistic: the principles were written from these same notes.
- Unseen sealed 63: label inside [strict..lenient] 59/63 for both; lenient equals the label 54 (AI) vs 56 (rule). No gain on unseen pairs.
- The AI moved 21 pairs from Potential Fit down to No Fit and 7 up to Good Fit.
- Decision: NOT adopted. Gain shows only on the data the principles came from; no gain on unseen. Costs one more AI call per match.

## Rule search on saved facts (pairs_47 excluded), 2026-12-14
One change at a time, ~35 variants (stale years, years cut-offs, ratios, lenient gaps, close-skill, rule C, main-core rule...).
Bar: gain on the 108 both-label pairs, no job group worse, old single labels and 3 Groq runs not worse, unseen sealed 63 not worse.
- ACCEPTED: strict Good Fit ignores non-core items that are only listed (a missing one still blocks). Strict 71->80, no group worse, Groq unchanged, sealed 63: strict matches label 51->54. Cost: 2 old single-label pairs now fall outside range.
- Rejected: strict Good allows 1 missing non-core (+4 but old single -2, groq -3, groups 4 up/3 down); stale 3..9 (no gain); remove rule C (+1, noise); close skill counts as missing (lenient +1, old single -4); everything else 0 or negative.
- The other rules are at a local optimum for this data: nothing else passed.

## Re-read of 323 pairs (pairs_47 excluded) with reader prompt v6 and the frozen rules (2026-12-14)
Rules frozen at b620f08 BEFORE the agents ran. 33 Sonnet agents read facts only (no bands, no labels).
| Facts from | 108 both-label strict | lenient | owner-reviewed 64 strict / lenient | sealed 63 (unseen) inside range |
|---|---|---|---|---|
| old prompt v5 facts (the rules were tuned on these, so optimistic) | 80 (74%) | 72 (66%) | 46 / 39 | 60 (95%) |
| NEW prompt v6 facts (clean test) | 76 (70%) | 62 (57%) | 45 / 31 | 58 (92%) |
- Decision: prompt v6 is NOT better. Lenient drops 10 pairs; v6 says "different role" 11 times vs 7 (more Potential -> No Fit in lenient).
- The honest estimate for new data is the v6 row: about 70% strict, about 57% lenient, from the weaker fit of rules to facts they were not tuned on.
- Single labels (191 older): 170 (v6) vs 171 (v5) inside range.

## Owner's 152 newly labelled pairs (strict + lenient), 2026-12-16
Pairs: 92 older single-label pairs + 60 sealed pairs. Rules at b620f08, facts from the earlier Claude reading (v5).
- Current rules vs your labels: strict 137/152 (90%), lenient 133/152 (87%). The 92 older pairs are mostly ones where the engine already agreed with the old single label, so they are not an independent test.
- Sealed 60 (rules never tuned on them): strict 48 (80%), lenient 46 (76%).
- 50 pairs have a note that fits ANOTHER job better (heuristic): 35 older (engine agrees 97%/100%, probably a false alarm) and 15 sealed (engine agrees only 46%/53%): the V2X manager / Ansible jobs. Owner asked to recheck (file eval-inbox/suspect_notes_check_50.csv).
- Without those 15 sealed pairs: sealed 45 clean = strict 41 (91%), lenient 38 (84%).
- Rule search on the combined key of 210 pairs (108 + 102 clean new): no candidate beats +1 (stale 9 years, drop rule C, close skill counts); none passes the bar. Rules unchanged.
- Observed pattern not turned into a rule: 4 Salesforce-contract pairs with strong Java/Spring Boot backend are lenient Potential in the owner's notes (adjacent-backend bridge, capped at Potential for a 12-month contract) while the engine says No Fit, because the reader did not mark Java as a close skill. That is a fact-reading gap, not a counting-rule gap.

## Owner's recheck of 15 sealed pairs (J2, J5, J9, J10, J11), 2026-12-16
The earlier labels were wrong for several pairs (notes were on the wrong resumes). After the recheck: strict 9/15 agree with the current rules, lenient 13/15.
Strict misses (6): 3 where owner says Potential and engine says Good (only a minor listed item missing: OpenShift, "reverse engineer", IEEE); 3 where owner says No (hard must-have AWX/Tower missing or ~1 yr Ansible, or Oracle+OpenShift missing) and engine says Potential.
Lenient misses (2): cf4c8fa962 and dda98ea77b (owner No Fit: must-have AWX/Tower absent; engine Potential).
Rules unchanged. Corrected labels saved in eval-inbox/recheck_15_sealed_pairs_reviewed.csv (local).
