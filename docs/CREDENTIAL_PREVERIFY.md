# Credential registry: first-pass check against official sources (2026-12-11)

Done by Claude from official and primary pages. This is NOT owner verification: every entry stays
`draft` until the owner confirms. Use it to focus the owner's review on the entries below.

## Fixed in the registry
| Entry | Was | Now | Source |
|---|---|---|---|
| `in.legal.bci_certificate_of_practice` | validity `none` | renewal required, 60 months | Bar Council of India, Certificate of Practice and Renewal Rules 2014: valid 5 years, renewed every 5 years |
| `in.healthcare.nmc_medical_registration` | renewal term empty | 60 months | NMC Registration of Medical Practitioners and Licence to Practice Medicine Regulations 2023 (licence valid 5 years) |

## Checked and fine
- NISM-Series-XV: 3-year validity and SEBI requirement for research analysts (nism.ac.in)
- AWS Solutions Architect Associate 36 months, Google Cloud Professional Cloud Architect 24 months, both `scored_only`
- National Trade Certificates (ITI): no expiry, so `none` is right

## Needs the owner's decision (not changed)
1. **Short aliases can match ordinary text (confirmed by test).** `CA` matches "San Jose, CA". `ACS`,
   `FCA` (also a UK regulator) match other uses too. In a JD line cued "Required" this creates a
   mandatory Chartered Accountant gate and caps candidates without it at 69. The schema has
   `requires_context_terms`, but the matching code does not read it. Fix (code): make short aliases
   need a context word (for example "Chartered", "ICAI", "GST", "audit") or drop `CA`, `ACA`, `FCA`,
   `ACS`, `FCS` as stand-alone aliases.
2. **Generic aliases:** "Certificate of Competency" (wireman, but also used for ships, boilers, etc.) and
   "Certificate of Practice" (entry for ICAI COP; BCI has its own entry, so they can collide).
3. **ICAI Certificate of Practice** is `none` but ICAI collects the COP fee every year, so it is
   effectively annual. Owner to confirm on icai.org, then set renewal (12 months).
4. **Wireman permit** is 60 months, but Delhi renews the Certificate of Competency for 10 years at a time and
   other states differ. Either set the term to unknown or note it as state-dependent.
5. **Nursing registration:** INC's tracking system says renew every 5 years, but some state councils issue
   lifetime registrations. 60 months is right under INC rules; keep as "may be lapsed" (already so).
6. **Pharmacist registration:** renewal differs by state (some annual). Term is empty, which is fine.
7. **JAIIB/CAIIB is `mandatory_gate`.** It is a career qualification (promotion, increments), not a legal
   requirement. Suggest `scored_only` so it never caps a score.
8. **Not checked yet:** ICSI and ICMAI membership details, NISM XXV-A validity, the AIBE-versus-COP wording,
   and the state-level wireman rules.
