# Credential registry: first-pass check against official sources (2026-12-11)

Done by Claude from official and primary pages. This is NOT owner verification: every entry stays
`draft` until the owner confirms. Use it to focus the owner's review on the entries below.

## Fixed in the registry
| Entry | Was | Now | Source |
|---|---|---|---|
| `in.legal.bci_certificate_of_practice` | validity `none` | renewal required, 60 months (**REVERSED in second pass, see below**) | 2014 rules, later found repealed |
| `in.healthcare.nmc_medical_registration` | renewal term empty | 60 months | NMC Registration of Medical Practitioners and Licence to Practice Medicine Regulations 2023 (licence valid 5 years) |

## Checked and fine
- NISM-Series-XV: 3-year validity and SEBI requirement for research analysts (nism.ac.in)
- AWS Solutions Architect Associate 36 months, Google Cloud Professional Cloud Architect 24 months, both `scored_only`
- National Trade Certificates (ITI): no expiry, so `none` is right

## Second pass (2026-12-11): six independent source checks
Six parallel checkers each opened official pages and marked anything they could not open as UNVERIFIED.
Nothing here is owner-verified; every entry stays `draft`.

### Changed in the registry
- **BCI Certificate of Practice: my 60-month fix was wrong.** The 2014 Rules were repealed in Jan 2015; the 2015
  replacement was stayed in Aug 2015 (LiveLaw). Validity is now `unknown`. `AIBE` / `All India Bar Examination`
  removed as aliases (passing the exam is not holding the certificate). Now `scored_only`.
- **State bar enrolment:** `scored_only`. Enrolment is required to appear in court (Advocates Act ss.29, 33), but
  in-house counsel cannot practise while salaried (BCI Rule 49), so a hard cap would wrongly hit them.
- **JAIIB/CAIIB:** `scored_only`. No law or RBI rule found; CAIIB marked part of the pathway; current IIB&F names added.
- **NISM XXV-A:** `scored_only`, name corrected. Applies to sales/non-core research staff; XV holders need it only after XV expires
  (SEBI circular of 11 Mar 2026, read through a secondary source; primary PDF unreadable).
- **ICAI Certificate of Practice:** annual (12 months, fee due 1 April, cancelled if unpaid by 31 July; CA Regulations 1988).
  **ICSI membership:** annual fee too. `CoP holder` alias removed.
- **Wireman permit:** term is now unknown. UP 5 years, Delhi 10, Kerala 10, Tamil Nadu about 4 (probable). Maharashtra and
  Karnataka could not be confirmed. Puducherry-only URL replaced.
- **Aliases that need a context word now:** CA, ACA, FCA, Certificate of Practice (ICAI), ACS, FCS, ICSI, Company Secretary,
  CS Executive/Professional, Cost Accountant, ICWA, ACMA, FCMA, Certificate of Competency, NMC/MCI registration,
  Registered Medical Practitioner, Nursing Council registration, Registered Pharmacist, Pharmacist registration.
  Removed: `PCI registration` (PCI also means a heart procedure, and PCI does not register pharmacists), `NMR registration`.
- Dead or empty source links removed (ICMAI 2013 FAQ 404, empty ICSI page, Puducherry page, old pci.nic.in).
- **Code:** `_alias_hit` in `ml/scoring/pipeline.py` now honours `requires_context_terms` and never counts a state code after a
  comma ("San Jose, CA"). Tests in `ml/tests/test_alias_context.py`.

### Still unverified
- ITI/NTC certificates never expiring (no official page says so).
- SEBI regulation text (Reg 7, Reg 2(ne)) and the SEBI circular number; Companies Act and CS Act primary text.
- Maharashtra and Karnataka wireman terms; which states issue lifetime nursing, pharmacy or medical registrations.
- Whether the National Nursing and Midwifery Commission Act 2023 has replaced INC; the 2015 BCI Verification Rules' current status.
- Nursing "administrative transfer" recognition: the cited PDF does not support it, so mode set to `unknown`.
- Whether AWS has released an exam newer than SAA-C03 (no AWS page says so).

### Owner decisions still open
1. **Gates for CA, ICMAI, ICSI, ITI/NTC trades, wireman, nursing, pharmacist, medical, NISM XV** stay `mandatory_gate`. They are
   legally required only for particular roles (court practice, audit signing, dispensing, clinical practice, installation work, the
   Company Secretary post). The schema has no per-role gate, so either accept the risk, switch the non-statutory ones
   (ITI/NTC trades, ICMAI, CA membership for non-audit roles) to `scored_only`, or add role-aware gating in the engine.
2. Notes behind these changes are in this file because the registry schema has no notes field.
