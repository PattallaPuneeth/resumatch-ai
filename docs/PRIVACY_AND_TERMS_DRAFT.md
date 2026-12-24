# Privacy notice and terms of use: DRAFT

**Status:** draft written from what the code stores. It is not legal advice. Before launch the owner must fill the
`[BRACKETS]`, check the points under "Check before publishing", and ideally have it reviewed by someone qualified.
Last code check: 2026-12-12.

---

## Privacy notice

**Who we are.** ResuMatch is run by [OPERATOR NAME / ADDRESS]. Contact: [CONTACT EMAIL].

**What we collect**
- **Account:** a username, optionally an email, and a password. The password is stored only as a one-way hash. Recovery codes are stored as hashes.
- **Your resumes:** the file you upload (PDF or DOCX), and the text and details read from it (skills, education, work history). Resumes often contain your name, phone, email and address.
- **Job descriptions** you paste or link, and the match and analysis results we compute.
- **Security records:** sign-in events, IP address and browser type, kept to detect abuse.
- **Cookies:** one session cookie so you stay signed in (up to 7 days). We use no advertising cookies.

**Why.** To read your resume, compare it with a job, and show you the result with tips. Nothing else.

**Who sees it.** Your resume text and the job text are sent to an AI service to write explanations and tips
(Groq). We do not sell your data and we do not use your resume to advertise.
Hosting and storage are provided by [HOST / STORAGE PROVIDER].

**How long.** Until you delete a resume or your account. Unfinished uploads older than 24 hours are removed automatically.
Security records may be kept for [30 DAYS / DECIDE].

**Your choices.** You can delete any resume, or your whole account from the account page (password required). Deleting the account
removes your resumes, uploaded files, jobs, match results, sessions and recovery codes. Anonymous security records may remain.
To ask for a copy of your data or for help, write to [CONTACT EMAIL].

**Security.** Files are stored privately and reached only through short-lived links. Traffic uses HTTPS. No system is perfectly safe, and we will
tell affected users if a breach exposes their data within 72 hours of finding out.

**Children.** The service is not for people under [18 / LOCAL AGE].

**Changes.** We will post changes here and update the date.

---

## Terms of use

1. **What it is.** ResuMatch gives an automated estimate of how well a resume fits a job. It is guidance only. It is **not** a hiring
   decision, a guarantee of an interview, or advice about licences. Credential and licence rules (for example nursing, law, medicine,
   electrical work) are summarised from public sources and may be out of date or vary by state. Always confirm with the issuing body or employer.
2. **Your content.** You keep ownership of your resume. You allow us to process it only to provide the service described above.
   Upload only your own resume, or one you have permission to use.
3. **Acceptable use.** No illegal content, no attempts to break, overload or scrape the service, no sharing of other people's data.
4. **Accounts.** Keep your password and recovery codes safe. We may suspend accounts that abuse the service.
5. **Availability.** The service is provided "as is". We may change or stop it, and we do not promise it will always be available or error free.
6. **Liability.** To the extent the law allows, we are not responsible for losses from decisions you make using the results. [CHECK WITH A LAWYER]
7. **Governing law.** The laws of India apply.
8. **Contact.** [CONTACT EMAIL].

---

## Check before publishing (found while writing this)
- Fill every `[BRACKET]`. Still open: operator name and contact email (owner left them blank on 2026-12-24), host,
  security-record retention, minimum age and the lawyer check on liability.
- Confirm the security-record retention. `docs/SECURITY.md` says 30 days, but no log-rotation job exists in the repo; set it on the host.
- `docs/SECURITY.md` says the Redis cache is purged on account deletion. The deletion route (`backend/src/routes/auth.ts`) does not touch Redis.
  I found no per-user Redis cache of resume text in the backend code, so this is probably a documentation error, but confirm on staging.
- Audit log rows keep the user id, IP and browser type after deletion (by design, no foreign key). State this honestly, as above, or anonymise them on deletion.
- A storage delete failure during account deletion is logged and skipped, so the file can remain until the orphan cleanup job removes it. Make sure that job runs in production.
- India's data protection law (DPDP Act 2023) may apply: consent wording, a named grievance contact and breach notice. Get it reviewed.
