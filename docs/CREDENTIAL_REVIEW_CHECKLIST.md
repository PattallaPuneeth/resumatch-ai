# Credential registry review checklist

Generated from `ml/data/credential_registry.json` (version 0.2.0). All 19 entries were checked by Claude on 2026-12-24;
7 of them can cap a score (`mandatory_gate`), 12 cannot.

What was checked: issuer, renewal or validity term, and whether the official pages support the entry. Mostly search excerpts
of official pages, not full documents. Not proven: that the ITI trade certificates never expire, and wireman permit renewal
outside Delhi and Tamil Nadu. Aliases were read but not tested on resumes.

**Check for each entry:** (1) name matches the issuer's wording, (2) aliases are not too loose, (3) the gate policy is right (`mandatory_gate` = a missing credential caps the score at 69; anything else must never cap), (4) validity/renewal term is right, (5) source link opens and says what we claim.

Riskiest entries (a wrong cap affects real candidates) come first.

## 1. Registered Nurse & Registered Midwife (State Nursing Council)

- [x] verified   |   id: `in.nursing.rn_rm_state_registration`   |   status: `source_checked`
- Issuer: State Nursing Councils (national register: Indian Nursing Council) — https://www.indiannursingcouncil.org/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `renewal_required`, term 60 months
- Aliases: `RN & RM`, `RN&RM`, `RNRM`, `Registered Nurse and Registered Midwife`, `State Nursing Council registration`, `Nursing Council registration`
- Sources we used: https://www.indiannursingcouncil.org/uploads/pdf/17810087304744.pdf; https://nhsrcindia.org/sites/default/files/2021-05/Indian%20Nursing%20Council%20Act-1947.pdf
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 2. National Trade Certificate - Electrician (ITI / NCVT / DGT)

- [x] verified   |   id: `in.trades.ntc_electrician`   |   status: `source_checked`
- Issuer: Directorate General of Training (DGT) / NCVT — https://dgt.gov.in/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `ITI Electrician`, `NTC Electrician`, `National Trade Certificate Electrician`, `NCVT Electrician`, `ITI (Electrician)`
- Sources we used: https://dgt.gov.in/sites/default/files/2024-02/Electrician.pdf; https://www.dgt.gov.in/sites/default/files/2024-01/Electrician_CTS2.0_NSQF-4.pdf
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 3. Electrical Wireman Permit / Certificate of Competency (State Electrical Licensing Board)

- [x] verified   |   id: `in.trades.wireman_permit`   |   status: `source_checked`
- Issuer: State Electrical Licensing Boards / Electrical Inspectorates — https://electricity.py.gov.in/electrical-licensing-board
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `renewal_required`, term 60 months
- Aliases: `Wireman Permit`, `Wireman Licence`, `Wireman License`, `Electrical Wireman Permit`, `Certificate of Competency`
- Sources we used: https://vidyutsuraksha.org/administrativeSupervisor_certificatesA.aspx; https://labour.delhi.gov.in/labour/issue-certificate-competency-class-i-and-class-ii-and-electrical-contractor-licences-under; https://electricity.py.gov.in/electrical-licensing-board
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 4. Chartered Accountant (ICAI) - stages and membership

- [x] verified   |   id: `in.accounting.ca_membership`   |   status: `source_checked`
- Issuer: The Institute of Chartered Accountants of India (ICAI) — https://www.icai.org/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `Chartered Accountant`, `CA`, `ICAI`, `ACA`, `FCA`, `CA Inter`, `CA Intermediate`, `CA Foundation`
- Sources we used: https://thc.nic.in/Central%20Governmental%20Regulations/Chartered%20Accountants%20Regulations%201988.pdf; https://www.icai.org/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 5. ICAI Certificate of Practice (COP)

- [x] verified   |   id: `in.accounting.ca_certificate_of_practice`   |   status: `source_checked`
- Issuer: ICAI — https://www.icai.org/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `Certificate of Practice`, `ICAI COP`, `CA COP`, `CoP holder`
- Sources we used: https://www.icai.org/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 6. Advocate enrolment with a State Bar Council

- [x] verified   |   id: `in.legal.state_bar_enrolment`   |   status: `source_checked`
- Issuer: State Bar Councils (apex: Bar Council of India) — https://www.allindiabarexamination.com/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `Enrolled Advocate`, `State Bar Council enrolment`, `Bar Council enrolment`, `Enrolled with the Bar Council`
- Sources we used: https://www.allindiabarexamination.com/about.html; https://blog.ipleaders.in/procedure-enrol-bar-council/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 7. Bar Council of India Certificate of Practice (via AIBE)

- [x] verified   |   id: `in.legal.bci_certificate_of_practice`   |   status: `source_checked`
- Issuer: Bar Council of India — https://www.allindiabarexamination.com/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `AIBE`, `All India Bar Examination`, `BCI Certificate of Practice`, `AIBE certificate of practice`
- Sources we used: https://www.allindiabarexamination.com/about.html; https://www.allindiabarexamination.com/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 8. Company Secretary (ICSI) - stages and membership

- [x] verified   |   id: `in.accounting.icsi_company_secretary`   |   status: `source_checked`
- Issuer: The Institute of Company Secretaries of India (ICSI) — https://www.icsi.edu/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `Company Secretary`, `ICSI`, `ACS`, `FCS`, `CS Executive`, `CS Professional`, `CSEET`
- Sources we used: https://www.icsi.edu/students/career-as-company-secretary; https://www.icsi.edu/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 9. Cost and Management Accountant (ICMAI) - stages and membership

- [x] verified   |   id: `in.accounting.icmai_cma`   |   status: `source_checked`
- Issuer: The Institute of Cost Accountants of India (ICMAI) — https://icmai.in/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `Cost and Management Accountant`, `Cost Accountant`, `ICMAI`, `ICWA`, `ACMA`, `FCMA`, `CMA Foundation`, `CMA Intermediate`, `CMA Final`
- Sources we used: https://icmai.in/upload/Student-Faqs17122013.pdf.filepart; https://icmai.in/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 10. Registered medical practitioner (State Medical Council / National Medical Register)

- [x] verified   |   id: `in.healthcare.nmc_medical_registration`   |   status: `source_checked`
- Issuer: State Medical Councils / National Medical Commission (NMC) — https://www.nmc.org.in/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `renewal_required`
- Aliases: `NMC registration`, `MCI registration`, `State Medical Council registration`, `Registered Medical Practitioner`, `National Medical Register`, `NMR registration`
- Sources we used: https://www.nmc.org.in/; https://nmc.org.in/page/rules-regulations-rules-regulations-nmc
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 11. Registered Pharmacist (State Pharmacy Council)

- [x] verified   |   id: `in.healthcare.pharmacist_state_registration`   |   status: `source_checked`
- Issuer: State Pharmacy Councils (education regulator: Pharmacy Council of India) — https://www.pci.nic.in/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `renewal_required`
- Aliases: `Registered Pharmacist`, `State Pharmacy Council registration`, `Pharmacy Council registration`, `PCI registration`, `Pharmacist registration`
- Sources we used: https://pci.nic.in/FaQs.html; https://www.pci.nic.in/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 12. National Trade Certificate - Fitter (ITI / NCVT / DGT)

- [x] verified   |   id: `in.trades.ntc_fitter`   |   status: `source_checked`
- Issuer: Directorate General of Training (DGT) / NCVT — https://dgt.gov.in/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `ITI Fitter`, `NTC Fitter`, `NCVT Fitter`, `National Trade Certificate Fitter`
- Sources we used: https://dgt.gov.in/en/cts-details; https://dgt.gov.in/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 13. National Trade Certificate - Welder (ITI / NCVT / DGT)

- [x] verified   |   id: `in.trades.ntc_welder`   |   status: `source_checked`
- Issuer: Directorate General of Training (DGT) / NCVT — https://dgt.gov.in/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `ITI Welder`, `NTC Welder`, `NCVT Welder`, `National Trade Certificate Welder`
- Sources we used: https://dgt.gov.in/en/cts-details; https://dgt.gov.in/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 14. National Trade Certificate - Turner (ITI / NCVT / DGT)

- [x] verified   |   id: `in.trades.ntc_turner`   |   status: `source_checked`
- Issuer: Directorate General of Training (DGT) / NCVT — https://dgt.gov.in/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `ITI Turner`, `NTC Turner`, `NCVT Turner`, `National Trade Certificate Turner`
- Sources we used: https://dgt.gov.in/en/cts-details; https://dgt.gov.in/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 15. AWS Certified Solutions Architect - Associate

- [x] verified   |   id: `aws.solutions_architect_associate`   |   status: `source_checked`
- Issuer: Amazon Web Services — https://aws.amazon.com/certification/
- Gate policy: `scored_only` (when unknown: `exclude_and_confirm`)
- Validity: `fixed_term`, term 36 months
- Aliases: `AWS Certified Solutions Architect – Associate`, `SAA-C03`
- Sources we used: https://aws.amazon.com/certification/certified-solutions-architect-associate/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 16. Google Cloud Professional Cloud Architect

- [x] verified   |   id: `gcp.professional_cloud_architect`   |   status: `source_checked`
- Issuer: Google Cloud — https://cloud.google.com/learn/certification/
- Gate policy: `scored_only` (when unknown: `exclude_and_confirm`)
- Validity: `fixed_term`, term 24 months
- Aliases: `Google Cloud Certified Professional Cloud Architect`
- Sources we used: https://cloud.google.com/learn/certification/cloud-architect/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 17. NISM-Series-XV: Research Analyst Certification

- [x] verified   |   id: `in.finance.nism_series_xv_research_analyst`   |   status: `source_checked`
- Issuer: National Institute of Securities Markets (NISM) — https://www.nism.ac.in/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `fixed_term`, term 36 months
- Aliases: `NISM Series XV`, `NISM Series-XV Research Analyst`, `NISM-Series-XV`
- Sources we used: https://www.nism.ac.in/research-analyst-certification-examination/; https://www.nism.ac.in/frequently-asked-questions-research-analyst/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 18. NISM-Series-XXV-A: Persons Associated with Research Services

- [x] verified   |   id: `in.finance.nism_series_xxv_a_pars`   |   status: `source_checked`
- Issuer: National Institute of Securities Markets (NISM) — https://www.nism.ac.in/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `fixed_term`, term 36 months
- Aliases: `NISM Series XXV-A`, `NISM-Series-XXV-A`
- Sources we used: https://www.nism.ac.in/nism-series-xxv-a-persons-associated-with-research-services-sales-and-other-non-core-services-certification-examination/; https://www.sebi.gov.in/sebi_data/attachdocs/mar-2026/1773222499084.pdf
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending

## 19. IIBF JAIIB / CAIIB (banking certification)

- [x] verified   |   id: `in.banking.iibf_jaiib_caiib`   |   status: `source_checked`
- Issuer: Indian Institute of Banking and Finance (IIBF) — https://www.iibf.org.in/
- Gate policy: `mandatory_gate` (when unknown: `exclude_and_confirm`)
- Validity: `none`
- Aliases: `JAIIB`, `CAIIB`, `Junior Associate of the Indian Institute of Bankers`, `Certified Associate of the Indian Institute of Bankers`
- Sources we used: https://www.iibf.org.in/
- How it was made: Claude web search; secondary sources noted in evidence; owner review pending
