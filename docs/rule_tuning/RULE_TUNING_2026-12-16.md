# Rule tuning against the owner's labels and notes (2026-12-16)

Branch `claude/rule-tuning`, based on `main` at 9effd9f. Rules live in `bands_from_facts` (`ml/scoring/two_mode.py`).
Data: the owner's handoff pack (260 pairs), kept locally in `eval-inbox/claude_handoff_pack/` and never committed.
Pairs are named by `pair_id` only. Quotes are short cuts from the owner's own notes, never resume text.

## 1. Baseline check (before any change)

`rescore.py` gave exactly the numbers in the brief: all 260 strict 219 / lenient 210; both_labels_108 80 / 72;
sealed 60 50 / 51. The 36 tests passed. `ml/scoring/two_mode.py` was identical to the pack copy (line endings aside).

## 2. How the notes were read

Seven readers each took one batch of job groups (the 108 split into 4 batches by JD, J1, J2+J3, J4 to J20) and, for every
pair, wrote the owner's decisive reason for each mode, why the engine differs (counting rule, fact-reading error, or owner
note inconsistent), and any fact errors. The merged per-pair codes are in `pair_findings_2026-12-16.csv` (no quotes,
no resume text).

Of 260 pairs: 192 agree on both modes, 26 differ because of a counting rule, 15 because of fact reading, 20 both,
7 look inconsistent in the owner data (section 7).

## 3. Adopted change (1)

**Lenient Good may forgive one core item that is only listed (not missing), when it is not the JD's first core item
and at least 3 other core items are really used (owned/used).**

- Supported by: 7b964a77c8 (note: "missing only optional 'Good to have' items ... earns Good Fit"; lenient Good),
  085b00f35c (lenient note: "-> Lenient Mode = Strong Fit"), e34ce6b4b0 (labels only, lenient Good).
- Three different job groups. Broken: 0. No job group worse. Sealed 60: +1.
- Leave-one-job-group-out: with the threshold (2, 3, 4 or 5 other core items) chosen on the other groups, every one of
  the 51 held-out runs picks 3; held-out net gain +3. Dropping any one group still leaves a net gain of +2.
- Threshold 2 would break 5 pairs in 4 groups, so 3 is not a loose choice; threshold 4 keeps only 1 fix.
- Strict is untouched by this change.

| Set | Strict before | Strict after | Lenient before | Lenient after |
|---|---|---|---|---|
| All 260 | 219 of 260 | 219 of 260 | 210 of 260 | 213 of 260 |
| both_labels_108 | 80 of 108 | 80 of 108 | 72 of 108 | 74 of 108 |
| older single 92 (not independent) | 89 of 92 | 89 of 92 | 87 of 92 | 87 of 92 |
| sealed 60 (fairest test) | 50 of 60 | 50 of 60 | 51 of 60 | 52 of 60 |

Honest size: this is +3 pairs, right at the bar's floor of 3. It is a small, safe change, not a big improvement.
Two of the three fixes (e34ce6b4b0, 085b00f35c) are also fact-reading cases (the listed item has a close skill or
the resume shows the platform's own parts), so part of what the rule forgives may be the reader rating too low.

Tests: 5 new tests in `ml/tests/test_two_mode.py` (41 pass).

## 4. Rejected candidates (strict / lenient, fixed vs broken, vs the current rules)

Run `scripts/rule_tuning/run_variants.py` to reproduce.

- Stale experience caps strict at Potential instead of No Fit: strict 4 fixed / 6 broken, 4 groups worse.
- Stale cut-off 3, 7 or 9 years: at most 2 fixed with 1 broken; noise.
- Lenient No Fit when half the core is missing with no close skill (first core not needed): lenient 1 / 2, sealed -1.
- Lenient No Fit when 3+ or 75% of core is missing whatever the close skill: lenient 1 / 0; under the bar.
- Close skill no longer rescues a missing first core (lenient): 10 / 9. The Salesforce 108 JD wants No, J1 wants Potential (section 5).
- Same rule only for JDs whose text looks like a contract: 10 / 9; the text proxy does not separate the owner's two branches.
- Lenient rescue for a current developer with 5+ dated years: 3 / 6 (fixes J1, breaks the 108 Salesforce JD).
- Strict No Fit when 1 core missing and years short or last job 4+ years ago: strict 1 / 0; noise.
- Strict No Fit when any core item is missing (no close skill): strict 3 / 3, 3 groups worse.
- Strict No Fit when the first core item is only listed and no core item is used: strict 2 / 0; under the bar (same 2 pairs, one JD).
- Strict No Fit under 3 dated years: strict 2 / 0; the same 2 pairs and JD; under the bar.
- Accepted alternative on the first core item caps lenient at Potential: lenient 2 / 0; under the bar, promising (1cd6cf6daa, 62b43e0592).
- A listed core item with a close skill counts as shown: lenient 0 / 2 on top of the adopted rule.
- Lenient gap cap counts only missing items with no close skill: lenient 1 / 0; noise.
- Two-factor lenient No Fit (first core missing plus stale or short years): lenient 4 / 3, 1 group worse.
- Strict No Fit when half the core is weak (missing or listed): strict 1 / 3.
- Rule C skipped when the missing core has a close skill: strict 1 / 0; noise.
- Lenient gap cap 1 or 3 (now 2): 4 / 7 and 1 / 1.

## 5. Repeating owner reasons that need NEW facts (not a counting change)

These repeat across jobs in the notes, but today's facts cannot express them, so no counting rule can follow them
without breaking other jobs. Each needs a new field from the AI reader first, then a re-read and a re-test.

1. **Engagement length branch.** Stated in many notes. Short contract: a missing core platform is rescued to lenient
   Potential only if the person is currently in the target role with 5+ years ("Single-Factor Lenient Rescue",
   0e259c1030, 2c6b0bbe68). Full time: an adjacent role with 3+ years of relevant delivery can reach Potential
   (e234076569: "Allows adjacent senior analytical/functional roles"). And the reverse on a senior contract
   (08cc3dfd62: "for a Senior contract, it remains No Fit"; 62621dacd8: "outweighed by the Senior proprietary-platform gate").
   This is why the close-skill rules above fix one Salesforce JD and break the other. Needed facts: `engagement`
   (short_contract / full_time), `current_role_same_track` (true/false), `years_in_target_role`.
2. **Hard must-have.** When the JD says "hard requirement / MUST HAVE", a missing or very short one is No Fit in both
   modes (cf4c8fa962: "0 AWX/Tower experience"; dda98ea77b: "only 1 year of Ansible porting experience").
   The reader rated the combined item "Ansible, AWX/Tower" at its best part. Needed: `hard_must_have: true` per item,
   and combined tool lists split or rated by the weakest part.
3. **Seniority.** "Senior" titles with no number of years let an intern pass (633d3e31a8: "fails the Senior seniority
   threshold as an undergraduate intern"). Needed: `jd_seniority` and `resume_level` (intern/junior/mid/senior).
4. **Step-up role.** Team lead to manager is not "different work" for the owner (fbb27ab05e: "supports a Direct Hire
   step-up rescue"). Needed: `role_relation` = same / adjacent / step_up / different instead of `role_same` true/false.

## 6. Fact-reading issues and prompt fixes for the reader (PROMPT_V5)

Counted over all 260 pairs (one pair can have several):

| Issue | Pairs | Example pairs | Prompt fix |
|---|---|---|---|
| Core flag wrong | 49 | J1 (5 pairs), J2 all 21 (Agile under "Must Haves" marked non-core), ed0d740863, 8b9042755e | Every item under a "Required/Must Haves/essential" heading is core; only "preferred/plus/nice to have" items are non-core. |
| A must-have or named JD skill not listed | 26 | d4cf9ac466, 1020aed611, c3e3b6aa8c (J10 Skills line: "reverse engineer", OpenShift), 56be35f12c (IEEE), 0cab2922a5, 8b3e24be1f, f8a7ff44d1 | List every item of the JD's skills/requirements lines, and every named technology, including preferred ones as non-core. Use the same list for every resume against the same JD. |
| Level too high | 11 | dda98ea77b, 8f9fdd9f9a, c73b063a38, a45ff7bc44, J2 39bbed3225 / d995952744 / 211c498d44 | Split combined tool lists (X/Y, "X and Y") into separate items, or rate a combined item by its weakest part. "Used" needs a work line showing the JD activity itself. |
| Years wrong | 9 | J2 e234076569 / 0a9d17fb6b / 53632ccd37 (years in a BA role counted non-BA jobs), J3 2a3334d81e / cb347c4b2c / 3fb4ef5b47 (asked=1 invented), 441b4202ac | Count years IN the named role only; years.asked is null unless the JD states a number; internships counted apart. |
| Level too low | 8 | 085b00f35c, 5b896403f7, 4816379736, 54c7d7ce2d, 3c69336339 | A tool in a dated job's duties or stack line is "used"; using a platform's own parts counts as using the platform. |
| Role judged wrong | 8 | 51aa66a6e3, fbb27ab05e, 2f8543d1fe, a68ad28b40, ae68181b22 | Judge role from the JD's main duties and the job family, not the platform; a seniority step stays the same track. |
| Close skill missed | 4 | 51aa66a6e3, 2c6b0bbe68, 9fe26b3908 (Java/C#/React/SQL toward Apex/LWC/SOQL), 2f8543d1fe | Fill close_skill when used OOP/web/SQL skills map onto a missing platform item. |
| Quality flag missed | in "other" | c21c16b657, 633d3e31a8, 8b9042755e | Flag garbled text, leftover "City, STATE" placeholders, and a summary from an unrelated profession. |

These are suggestions only. PROMPT_V5 is unchanged on this branch, because a prompt change needs a fresh AI read of
the pairs (it costs AI calls and the owner's keys) before the rules can be re-tested on it.

The three "known pattern" groups from the brief, as found:
- Strict Potential for one minor missing item (d4cf9ac466 "missing only the literal 'reverse engineer' keyword",
  1020aed611, 56be35f12c "omitting only the explicit 'IEEE' keyword"): the item was never listed by the reader. Fact gap.
- Strict No for a hard must-have (cf4c8fa962, dda98ea77b, and c3e3b6aa8c strict): combined item rated at its best part. Fact gap plus section 5.2.
- Salesforce contract lenient Potential (J1: 0e259c1030, 92aaf7e4b2, 2c6b0bbe68, 51aa66a6e3): needs section 5.1 facts;
  a counting rule fixes these 3 but breaks 6 on the other Salesforce JD.

## 7. Owner data to recheck (not used as rule evidence)

- 76412c72e5: strict Potential above lenient No Fit (impossible order), and the notes seem to describe another resume.
- 88ddfe7b65: strict Potential, lenient No Fit (same impossible order); its near-twin b647251b08 is No / Potential.
- 9fe26b3908: lenient label No Fit, but the note ends "Lenient Mode = Potential Fit".
- b82cd5417a: lenient label No Fit, but the note argues for Potential.
- c3e3b6aa8c: lenient label Good, but the note ends "Lenient Mode = Potential Fit".
- 08cc3dfd62: lenient label Potential, but the note says "for a Senior contract, it remains No Fit".
- 192acbb2b1, f21ad62b84: notes describe a different resume. J8 notes look shifted by one pair; J7 05d4e76dbe and eb4ed1f959 look swapped.
- 7f388cfc60: notes are identical to 19a97a29d5's.

## 8. What is unverified

- All tests use the saved v5 facts. A new AI read can change facts and therefore bands (earlier repeat runs moved about 3 pairs).
- The adopted rule's gain (+3) is at the floor of the bar; the sealed 60 gain is 1 pair.
- The reasons in sections 5 and 6 come from AI readers of the notes; each cites pair_ids so the owner can check them.
- The privacy-safe CSV keeps only codes. The full per-pair reading (with note quotes and the readers' details) stays in the private project folder.
