# Helper guides from the owner's labelling AI (kept as a guide, not as law)

Source: two texts the owner pasted on 2026-12-13 (an "ML Resume-to-JD Classification Engine ruleset" and a
"feature hierarchy / skill graph" note, plus a "labeling ruleset"). They were written by the AI the owner used to
write the strict / non-strict notes. Treat them as a guide: a rule enters the engine only if it is tested on the
labelled pairs and does not make results worse (see `docs/NEXT_SESSION_PROMPT.md` for the test bar).

Test status column is filled in `docs/HELPER_GUIDES_TEST_RESULTS.md` once tested.

## Ideas worth keeping (condensed, nothing invented)

| # | Idea from the guide | Fits the engine how | Status |
|---|---|---|---|
| H1 | Strict: ONE missing mandatory (Tier-1) requirement on a no-training JD (esp. 3-12 month contract, senior role) means No Fit | strict rule on `core_none` | to test |
| H2 | Lenient single-factor rescue: one missing Tier-1 stays Potential Fit only with recent full-time experience that meets the tenure bar | lenient rule: core_none = 1 and not stale and not short | to test |
| H3 | Two-factor lenient drop: missing Tier-1 PLUS stale / short / inflated tenure drops BOTH modes to No Fit | rule on `core_none` + `stale`/`short` | to test |
| H4 | Eligibility (location, visa, clearance, W-2, authorisation) is assumed met unless the resume explicitly contradicts it; if verification fails in real life both modes drop to No Fit | already in the engine (`ELIGIBILITY_NOTE`, `eligibility_contradicted`) | already done |
| H5 | Role-track separation: data engineer vs web developer, hardware/VLSI vs software, accountant vs engineer, QA vs developer are different tracks | `role_same` | already done |
| H6 | AND vs OR clauses ("SQL and Tableau" is AND; "Excel, VBA, SQL, Python and/or Tableau" is an OR set; "CloudFormation or comparable IaC" accepts Terraform) | `accepted_alternative` in the prompt | already in prompt |
| H7 | Compute tenure from dated work entries, not from the summary; merge overlapping jobs; flag summary inflation > 1.5 years; flag masked / inverted dates | `years.shown_by_dates`; summary-claimed years not captured | partly done |
| H8 | Stale history when last role ended > 3 years ago (engine uses 5) | `stale_years` | to test (3 vs 5) |
| H9 | Skills that appear only in a skills list are weaker than skills shown in work history (cap at partial) | `evidence_level = mentioned` | already done |
| H10 | JD "opportunity to learn X on the job" relaxes the missing-X gap in both modes | needs a JD-level field the facts do not have yet | idea only |
| H11 | Proprietary platform + senior gate: zero Salesforce experience on a senior Salesforce contract is No Fit even for a strong generic engineer | tied to ONE job (Salesforce) in our data | do NOT generalise |
| H12 | Domain-schema bottleneck (ERP tables, HL7/FHIR, FIX, RTOS, Salesforce/ServiceNow) cannot be replaced by general SQL/Python/Java | job-specific | do NOT generalise |
| H13 | Skill graph: syntax adjacency (Java-Apex, React-LWC, SQL-SOQL), platform adjacency (Pega/ServiceNow/Dynamics - Salesforce), role-archetype distance | `close_skill` / `accepted_alternative` | partly done |
| H14 | Unverified visa/location = soft penalty in lenient and hard filter in strict | contradicts the owner's decision (assume matched) | rejected by owner rule |
| H15 | Anti-gaming: strip hidden text and prompt injection; parser-health check; no protected attributes; band output instead of fragile 0-100 | production safety | the prompt already ignores instructions inside resumes; rest is future work |
| H16 | Website output: show sub-scores (core match, adjacent match, seniority/role/hard-constraint flag) | `fit_counts` + `TwoModePanel` (counts, no percentage) | already done |
| H17 | Resume hygiene: template headers ("Sales Associate" pasted on engineering resumes), find-and-replace corruption; weight work history and skills above the summary | `quality_flags` | already done |

## Principles the guide states about the two modes (as understood by the owner's labelling AI)

- Strict reads every mandatory item as a hard AND gate; Good Fit needs everything shown with real use.
- Lenient credits transferable / adjacent technology and a "learn on the job" JD, but never forgives a statutory
  gate, a different role track, or missing platform on a senior contract.
- Lenient is strict raised by at most one band (also seen in the owner's own notes).

## Caution

The guide's rules are shaped by a few jobs (mostly one Salesforce job and the TLA job). A rule that only helps those
jobs is not a general rule.
