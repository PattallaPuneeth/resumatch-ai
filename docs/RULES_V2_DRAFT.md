# Rules v2 (draft, NOT in code). Replaces section 3 of RULES_DRAFT_STRICTNESS.md. Written 2026-12-11.

> TEST RESULT (blind agents, 88 pairs, owner label must fall between strict and non-strict): v1 86% (76/88), v2 76% (67/88).
> On the held-out TEST jobs: v1 43/50, v2 40/50. v2 was also worse on the DEV jobs it was tuned on (33/38 -> 27/38).
> Repeatability got worse: non-strict same on 7/10 repeated pairs (v1: 10/10). Rule gaps 29 (v1: 27). DO NOT ADOPT v2 as is.
> Cause: v2 gives non-strict Good to 20 of 50 pairs the owner called Potential (B2/B3 too generous), and strict No Fit barely dropped (25 -> 22).

Changes from v1, made only from errors seen on the DEV jobs (half of the job descriptions); the TEST jobs were not inspected:
count-based missing-skill rule, order fixed (transfer before absence), specialty gate split from field gate, R12 narrowed, R13 narrowed,
R14 no longer stacks, R15 moved to non-strict only, default Good rule, OR-groups, measurable thresholds, extra closeness values.

## A. Facts (the AI extracts these; code applies the rules)
- Requirement importance: must_have / preferred / side_tool. An OR-group ("Java or Python") is ONE requirement, met when any member is met.
- primary skill = the technology named in the job title, or the first technology listed under required skills (for example Salesforce, Java).
- depth per requirement: none / mentioned / used / owned (quote required). Met = used or owned. "mentioned" = only in a skills list.
- transfer: the best close skill the resume used or owned, closeness from section D. A must-have is TRANSFERRED when closeness >= 0.45 and depth used/owned.
- years_shown from work dates (not the summary line) and years_asked; ratio = years_shown / years_asked.
- Role relation: same field? same specialty? (specialties: enterprise backend, full-stack web, frontend only, mobile, embedded/R&D, data engineering,
  data/BI analyst, QA/test, DevOps, business analyst, sales/other non-IT.)
- Flags: template placeholders ("[Job Title]"), undated roles, last relevant role ended more than 36 months ago, eligibility contradiction quote.
- Counts: M = must-haves ABSENT (depth none, no transfer). T = TRANSFERRED must-haves. N = must-haves only MENTIONED.

## B. Order of evaluation (first No Fit gate that fires ends it)
| # | Rule | Strict | Non-strict |
|---|---|---|---|
| G1 | Resume explicitly contradicts an eligibility item (needs sponsorship, no clearance, not authorised) | No Fit | No Fit |
| G2 | Different field, or QA/test, business analyst, BI/data analyst vs developer or the reverse, or non-IT vs IT | No Fit | No Fit |
| G3 | years ratio < 0.5, or intern / bootcamp / entry level vs a senior JD | No Fit | No Fit |
| G4 | Same field but the career specialty differs from the JD (mobile, embedded/R&D, frontend-only vs an enterprise or platform backend role) | No Fit | Potential if at least half of the must-haves are met or transferred; otherwise No Fit |
| G5 | Niche platform needed for years (Dynamics 365, SAP, Salesforce with 5+ years) and absent with no transfer | No Fit | No Fit |
| G6 | Legacy only: the resume's whole stack is old (JSP/Servlets only, classic ASP, VB6, Flash) AND last relevant role ended more than 36 months ago | No Fit | Potential if every other must-have is met; else No Fit |
If a modern stack and only the last role is old: flag only, no band change.

## C. Band from the must-have counts (apply after the gates, first match wins)
| # | Condition | Strict | Non-strict |
|---|---|---|---|
| B1 | M = 0, T = 0, N = 0 (every must-have met) | Good | Good |
| B2 | M = 0 and (T > 0 or N > 0) | Potential | Good if every transferred skill has closeness >= 0.7 and N <= 1 and the mentioned one is not the primary skill; else Potential |
| B3 | M = 1, the absent one is NOT the primary skill, every other must-have met or transferred | Potential | Good |
| B4 | M = 1, the absent one IS the primary skill | No Fit | Potential if same specialty and all other must-haves met; else No Fit |
| B5 | M = 2 | No Fit | Potential if same specialty and at least half of the must-haves met or transferred; else No Fit |
| B6 | M >= 3 | No Fit | Potential if same specialty and at least half of the must-haves met or transferred; else No Fit |
| B7 | different backend family (for example C#/.NET or Ruby vs Java) with the JD's front end, database and cloud all met and closeness >= 0.6 | Potential | Potential |
| B8 | different backend family with another core pillar (cloud, front end or database) also absent, or closeness < 0.6 | No Fit | Potential if closeness >= 0.45, else No Fit |
B7 and B8 override B4 to B6 when the only absent must-have is the backend language or framework itself.
If the JD says the alternative is allowed (".NET may be considered", "or similar", "or equivalent"), use B7 for both settings.

## D. Adjusters (after the band above)
| # | Rule | Strict | Non-strict |
|---|---|---|---|
| A1 | Years ratio 0.5 to 0.8 | Good goes down to Potential | no change |
| A2 | Domain asked (fintech, healthcare, retail) and not shown, stack matches | Good goes down to Potential | no change |
| A3 | Resume quality flag (placeholders, undated roles) | Good goes down to Potential; never below Potential from this alone | flag only |
| A4 | JD says the skill is learnable ("willing to learn", "will train", "training provided") and the resume shows a close skill (>= 0.45) or says it is willing to learn | no change | one step up, at most to Good |
| A5 | JD says urgent / day one / hit the ground running and any must-have is absent | No Fit | Potential |
| A6 | Overqualified (years > 2.5 x asked) | no change, flag | no change, flag |
Preferred and side tools missing never change the band. Penalties never take Potential below Potential (only gates and B4 to B8 give No Fit).
Non-strict is never below strict. Non-strict may be more than one step above strict only when A3 and G6 or B4 both lowered strict.

## E. Eligibility (location, visa, work authorisation, clearance, licence)
Treated as matched. Explanation says: assumed matched; if it is not matched this is No Fit because the JD requires it. Only an explicit contradiction
in the resume (G1) gives No Fit, and the explanation quotes it.

## F. Closeness table (have -> want). These are the owner's working values, NOT verified by any external source. Tune on labels.
javascript->typescript 0.85, typescript->javascript 0.95; sql->nosql 0.55; mysql<->postgresql 0.9; oracle<->postgresql 0.8; postgresql->mongodb 0.45;
java->c# 0.70, c#->java 0.70; .net->java 0.60; node.js->spring boot/java 0.60; java->node.js 0.50; react->node.js 0.15; node.js->react 0.25;
angularjs->react 0.60; angularjs<->angular 0.70; react<->angular 0.70; react<->vue 0.75; ruby on rails->node/express 0.55; ruby->java 0.45; java->ruby 0.45;
python->java 0.45; java->python 0.55; php->java 0.35; php->node.js 0.40; python<->ruby 0.60; azure<->aws 0.70; gcp<->aws 0.70; snowflake<->redshift 0.70;
tableau<->power bi 0.85; informatica/datastage<->ssis 0.70; hive/hadoop->spark 0.50; spark->databricks 0.80; spark<->pyspark 0.95; oozie->airflow 0.65;
kafka<->rabbitmq 0.70; jenkins<->github actions/gitlab ci 0.80; maven<->gradle 0.90; hibernate<->jpa/spring data 0.80; quality center/alm->azure devops/jira 0.60;
docker->kubernetes 0.40; kubernetes<->openshift 0.70; terraform<->ansible 0.35; qa automation (java/selenium)->java developer 0.30; sql analyst->data engineer 0.35.
Pairs not listed: closeness 0.
