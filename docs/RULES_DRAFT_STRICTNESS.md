# Draft rules: strict and non-strict bands (written 2026-12-11, NOT in code, for owner review)

Built from every verified pair: judge_pairs_191 (182 notes), potential_good_batch (9), good_fit_batch (26),
claude_potential_batch (69, 36 of them with strict/non-strict text) and the corrections in
`eval-inbox/strictness_label_adjustments.csv`. Older labels (191, 9, 26) have ONE label and unknown strictness:
use them as a consistency check, not as strict/non-strict truth.

## 0. Owner rules this draft follows
1. The AI only extracts facts with quotes. Code decides both bands. Same input -> same output (cache by text hash).
2. Always show BOTH results: strict and non-strict. The default is not decided yet.
3. Location, visa, work authorization, clearance, licence: treated as MATCHED. The explanation says: "assumed matched;
   if you do not meet it, this is a No Fit because the JD requires it". Only an explicit statement in the resume
   that contradicts it makes No Fit (both settings), with the quote.
4. Mentioning a word is not the same as using it (evidence depth). Switching difficulty depends on direction
   (Node.js -> Spring Boot is easy; React -> Node.js is hard).
5. No hard must-have cap (owner decision, pair 75). Missing a must-have never decides alone.

## 1. What already exists in the engine (do not rebuild)
| Need | Existing code | Change needed |
|---|---|---|
| Evidence depth none/mentioned/used/owned = 0/0.15/0.5/1.0 with verified quote | `skill_evidence.py` (DEPTH_CREDIT, judge, verify) | keep; feed result into the rule table below |
| Transfer from a close skill (max 0.70) | `skill_evidence.py` TRANSFER table (about 35 pairs, `_both`) | make direction-aware (section 4) |
| Role relation (same role / related / same field / different field) and seniority | `roles.py` role_fit, assess_seniority | keep; use as step 1 and step 2 |
| Field cap | `clean_adapter.py` FIELD_CAP 35 | keep (role type -> No Fit in both) |
| Must-have cap 35 | `clean_adapter.py` MUST_CAP | REMOVE (replaced by R5 to R8) |
| Credential, degree, clearance, work_auth, location gates (cap/flag) | `gates.py` | work_auth / location / clearance / licence -> flag only; cap only on explicit contradiction (R1) |

## 2. Facts the AI returns (no band, no opinion)
Per JD requirement: importance (must_have | normal | preferred | side_tool), depth (none | mentioned | used | owned) + exact
quote, transfer (skill the resume really used or owned, closeness from the table, quote).
Per pair: role family relation, years shown by work dates (not the summary line) vs years asked, domain asked / shown,
stack family asked / shown, resume flags (template placeholders, missing dates, long gap, last role older than 3 years),
explicit eligibility statements (quote). Fixed vocabulary, temperature 0, cached.

## 3. Rule table (applied in this order; first rule that fires with No Fit ends the check)
| # | Rule | Strict | Non-strict | Evidence (pair refs) |
|---|---|---|---|---|
| R1 | Resume explicitly contradicts an eligibility item (needs sponsorship, no clearance, not authorised) | No Fit | No Fit | owner decision; 26-file pair 12 |
| R2 | Role family: different field, or same field but different work (tester vs developer, BI/data vs Business Analyst, QA manager vs developer, iOS+test vs Java/AWS) | No Fit | No Fit | 191: 1-36, 31, 33, 123-142; 26-file 5; 9-file 5 |
| R3 | Level far apart: entry/intern/bootcamp vs senior, or years below about half of asked (3 vs 10+) | No Fit | No Fit | 191: 60, 61, 67, 68; 69: pairs 24, 36; 26-file 2; 9-file 1 |
| R4 | Years slightly below (for example 5 vs 8) | one step down (Good -> Potential) | no change | 69: 29, 68; 26-file 14, 10 (timeline beats summary) |
| R5 | A must-have completely absent AND no close skill used/owned (closeness < 0.35) and a niche platform needed for years (Dynamics 365, 6+ yrs) | No Fit | No Fit | 69: 3, 30, 42 |
| R6 | A named must-have completely absent, role type same, a learnable tool/framework/platform | No Fit | Potential (Good if every other core pillar is owned/used, as in pair 56) | 69: 33, 35, 46, 47, 49, 55, 56, 58, 61, 62, 66 |
| R7 | A must-have only "mentioned" (skills-list word, no work) | Potential | Potential or Good | 69: 57 vs 62 (one passing mention is enough for Potential) |
| R8 | A must-have missing but a close skill is used/owned (transfer credit = depth x closeness) | Potential | Good if closeness >= 0.7, else Potential | 26-file 1, 4, 10, 11; 69: 53, 68 |
| R9 | Preferred / side tools missing | still Good | still Good | 191: 8, 10, 28, 29, 35; 69: 6, 9, 38 |
| R10 | Domain missing (fintech, healthcare, retail) while stack matches | max Potential | no change to the band | 26-file 4, 6, 7; 69: 2 |
| R11 | Backend-only vs full-stack, DevOps-heavy with some Java, stack family different but same role type and JD allows it (".NET may be considered") | Potential | Potential | 69: 12, 32, 63, 65; 9-file 2; 26-file 4 |
| R12 | Stack family different with no allowance (.NET vs Java, AngularJS vs PERN, C#/.NET vs Dynamics) | No Fit | Potential only if transfer closeness >= 0.45 and same role type | 69: 5, 10, 11, 20, 24, 26 |
| R13 | Legacy only: old stack, last role older than 3 years, side-project cloud, no modern tools | No Fit | Potential if everything else matches | 26-file 8; 9-file 3; 69: 58 |
| R14 | Resume quality flag (template placeholders, undated roles) | one step down | flag only | 69: 56, 58 |
| R15 | JD says the skill can be learned on the job and resume shows a close skill or states willingness | Good | Good | 191: 18, 24, 25, 28, 29 |
| R16 | JD says the skill can be learned on the job but resume shows neither | Potential | Potential | 191: 18, 24, 25 |
| R17 | Wording "urgent / day-one" vs "flexible" | No Fit | Potential | 26-file 3 (7), 66, 71, 75 |

## 4. Evidence depth rule (how mention vs use enters the table)
- depth none = 0, mentioned = 0.15, used = 0.5, owned = 1.0 (existing credits).
- A must-have counts as MET only with used or owned depth and a verified quote. "mentioned" never counts as met.
- A skill listed only in a skills line (AWS, Power BI once) is "mentioned". AWS used only to deploy = "used"; AWS with several
  services, IAM, scaling, cost, failure handling = "owned". Owner examples: AWS case 1 vs case 2, pair 20 (26-file).

## 5. Switching difficulty is directional (proposal; owner to correct values)
closeness = how fast someone who truly knows A can do B at work. The existing table is mostly symmetric; these are the
asymmetric cases to add or fix (have -> want):
| have -> want | closeness | why |
|---|---|---|
| Node.js -> Spring Boot / Java | 0.60 | both backend REST, typed language is learnable |
| Java / Spring Boot -> Node.js | 0.50 | existing java<->node 0.45, slightly raised |
| React -> Node.js | 0.15 | frontend to backend is a different job |
| Node.js -> React | 0.25 | backend to frontend is a different job |
| AngularJS -> React | 0.60 | same frontend family |
| C#/.NET -> Java | 0.70 / Java -> C# 0.70 | existing |
| Ruby on Rails -> Node/Express | 0.55 | same MVC web backend idea |
| Python -> Java | 0.45 / Java -> Python 0.55 | |
| QA automation (Java, Selenium) -> Java developer | 0.30 | role differs (R2 may still apply) |
| SQL analyst -> data engineer | 0.35 | |
| Informatica / DataStage <-> SSIS | 0.70 | |
| Hive/Hadoop -> Spark | 0.50; Spark -> Databricks 0.80 | |
| Oozie -> Airflow 0.70; Snowflake <-> Redshift 0.70; Tableau <-> Power BI 0.85 | existing/new | |
| Azure / GCP -> AWS 0.70 | existing | |
Transfer credit = depth credit of the skill they have x closeness, never above 0.70.

## 6. How to test (after owner approves the table)
1. Run on all labelled pairs, split by JD (no JD in both train and test). Keep a final test set untouched, run it once.
2. Report strict and non-strict separately: correct / wrong / no answer per class, plus balanced accuracy.
3. Old labels (191/9/26): compare against whichever band is closer, and list the disagreements for the owner.
4. Run each pair twice to count how often the AI facts differ (repeatability).

## 6b. Cross-check against open sources (done 2026-12-11)
- Strict vs non-strict matches real screening practice. Recruiter guides say a missing must-have means "not a fit"
  (testlify.com resume screening guide, 2026). Pin's 2026 study of 20,000+ recruiter intakes found recruiters hold
  title and location as required about 95% of the time but treat skills as optional in 85% of jobs (pin.com/blog/askpin-vs-hired-gap-study).
  So "strict = knockout, non-strict = learnable" is a fair split.
- Direction matters: the Stack Overflow Developer Survey (2025/2026) shows Node.js users often want React next, while
  few React users want Node.js. This supports using directional values; it measures what people WANT to use, not how
  hard the switch is, so it does not prove the exact numbers.
- Skill closeness numbers (section 5): NOT verified. O*NET and ESCO publish skills per occupation and a skills-to-occupation
  crosswalk, not tool-to-tool similarity. No open dataset gives "Node.js -> Spring Boot = 0.60". Keep them as owner-set
  values and tune them on labelled pairs.
- Possible later use: O*NET "Software Skills" (software_skills.csv) can show which tools appear together in the same
  occupation, a weak signal to sanity-check the table. Not used yet.

## 6c. Blind test by parallel agents (2026-12-11) - results
Agents saw the pairs and the rule table (no labels, no pair numbers) and applied the rules literally. The rules were written
from these same pairs, so this is a consistency check, NOT proof on new data.
- 60 pairs from the 69 batch: strict matches owner label 33/60, non-strict 32/60, either 49/60 (82%). Balanced accuracy 0.56 / 0.48.
  Owner Potential (34) -> strict said No Fit for 17 (R6 too harsh). Owner No Fit (20) -> non-strict said Potential 12, Good 4 (too lenient).
- Pairs whose note has strict text (35): strict 21/35, non-strict 16/35, either 28/35.
  Pairs without strict text (25): strict 12/25, non-strict 16/25, either 21/25 (older single labels behave like non-strict).
- 28 older pairs (191/9/26 files, strictness unknown): strict 16/28, non-strict 20/28, either 26/28.
- Repeatability (same 10 pairs, two agents): strict same 9/10, non-strict same 10/10.
- Rule gaps flagged by agents: 21/60 (35%) and 6/28. Main causes: several must-haves missing at once, R6/R7/R8/R12 clashes,
  must-have that is a skill not a tool (project management), overqualified, missing closeness values (Ruby->Java, AngularJS->Angular,
  Quality Center->Azure DevOps), R13 when the last role ended long ago but the stack is modern.
- External check of closeness numbers: no source found for any number. Informatica vs SSIS supported only in words; Oozie->Airflow 0.70 may be high.
  The Stack Overflow desire data in 6b came from search excerpts and a second agent could not re-fetch it.
- Rule audit (see scratchpad verify/results/audit.md) found: R6 needs "no close skill" clause and R8 must run before R6; R6 non-strict can jump
  No Fit -> Good; "slightly below" / "far apart" / "niche" / "learnable" must become measurable lists; no default Good rule; OR-groups
  ("Java or Python") and count of missing must-haves not handled; R15 can give Good in strict.

## 7. Open points for the owner
- Pairs 1, 18, 43: strict = Potential; non-strict value not given.
- Pair 55 vs 1 and 18 (same JD): by keyword counts 55 is not worse; check the resume.
- Pair 51 (191 set) held out; Salesforce row of pair 69 held out.
- Thresholds in R6 (what share of core pillars must be owned/used for non-strict Good) are placeholders to fit on labels.
