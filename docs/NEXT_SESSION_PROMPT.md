# ResuMatch hybrid pipeline: hand-off for the next session (written 2026-12-06)

Read this whole file first. Also read `docs/HANDOFF_ITEM12.md` (older engine history).

## Owner rules (always)
- Owner is a student; wants SIMPLE words, short answers, honest counts (correct / wrong / no answer), no hype.
- Give times in IST. Commit/push to `main` only when asked. Nothing from this work is committed yet.
- Never invent samples or labels. Only owner-supplied, owner-verified labels count as truth.
- When the owner says "don't run the engine, just answer", do not run anything.
- `review_tool2.html` / `review_tool.html` are never committed (untracked).
- Do not put API keys in chat or logs. Keys are in `.env`: `GEMINI_API_KEY1..4` (key 2 is refused, HTTP 403), `GROQ_API_KEY1..4`, `OPENROUTER_API_KEY`, plus `GEMINI_MODEL`, `GROQ_MODEL_PRIMARY`. Groq free limit is 8,000 tokens per minute per key.

## Product and bands
Resume vs job-description fit. Bands: No Fit <40, Potential Fit 40-69, Good Fit 70+ (cut-offs are being re-fitted, see below).

## Design decided with the owner (the "hybrid")
1. AI cleans each job and each resume ONCE (cached by text hash): job -> title, field, level, years, requirements with close skills; resume -> field, level, years, skills, roles. Contact lines/perks/legal text dropped. (`ml/evalkit/ai_clean.py`, key rotation across Gemini + Groq keys.)
2. The v3.2 engine scores the cleaned text ("Method A"). Engine must stay checkable and deterministic.
3. Cut-off lines turn the score into a band.
4. AI writes the user explanation from the engine's raw output + verified quotes (code checks every quote exists in the resume). Explanation template: why not No Fit / why not Good Fit / what would change it.
5. "In the middle" cases show TWO outputs with reasons.

## What is built (all uncommitted)
- `ml/scoring/boilerplate.py` (strips contact/chatter lines), `ml/scoring/pipeline_v32.py` (new params `thin_floor`, `drop_boilerplate`), `ml/scoring/hybrid.py` (first hybrid draft: AI judge + engine + quote check + two-answer; to be reworked to the design above), `ml/scoring/clean_adapter.py` (fixes: no title line, sales vs digital-marketing field cap, close-skill credit via the existing `matcher` hook, one quote earns credit once, optional must-have cap).
- Tests: `ml/tests/test_hybrid.py` (+ `test_scoring_v32.py`) = 32 pass.
- Eval tools in `ml/evalkit/`: `llm_judge.py`, `judge_report.py`, `ai_clean.py`, `ai_clean_eval.py`, `ai_clean_eval2.py`, `fit_cutoffs.py`, `hf_check.py`, `build_good_batch.py`, `build_pg_batch.py`, `build_pg_fast.py`, `build_domain_batch.py`, `split_it_ds_batches.py`, `build_review_queue.py`.
- Proposed cut-offs: `eval-output/cutoffs_proposed.json` (not wired in).

## Findings so far (honest numbers)
- Old engine on owner's 191 labels: 57/190 correct (30%); main bugs: contact lines counted as requirements, forced floor of 40, no field check, word-only matching.
- Old engine + contact/floor fixes: 86/190 (45%).
- AI alone as judge (Groq 120B, 103 pairs only because of rate limit): 85/103 correct but balanced accuracy only 50%; too harsh on Potential/Good.
- Always answering "No Fit" is right ~83% of labels, so always report per-class recall / balanced accuracy.
- Method A (cleaned input + fixes, no must-have rule) on 191: 166/190; Potential found 13/26; Good found 1/6. Method B (adds must-have rule) is no better and capped some Good pairs. Keep Method A.
- Fitted lower line ~38 (No Fit below). Upper line (Potential vs Good) could NOT be fitted: scores overlap (median 49 vs 53), only ~8 Good labels. Placeholder 60 has no support.
- Hugging Face `netsol/resume-score-details` (GPT-4o generated, 1,031 samples): weak value. Mismatch pairs: new method 99% No Fit but also 96% of "matched" pairs No Fit. Its tags can be wrong (pair "mismatch_83" was a real Good Fit). Local copy at `C:\Puneeth-Tech\hf_resume_score_details` (contains real-looking names/emails; keep local).
- The dataset's own labels (8K train/test) are unreliable for Potential/Good (owner agreed only ~10/47 and 2/7); only its No Fit label is mostly right (123/137).

## Owner's labels (truth)
- `eval-inbox/judge_pairs_191.csv` (191 labels + notes, from `batch_01_reviewed.csv`).
- `C:\Users\Puneeth\Downloads\potential_good_batch_reviewed.csv` (9 labels, verified by owner; notes are AI verdict text the owner checked). Texts in `eval-inbox/pg_labelled_pairs.csv`.
- `C:\Users\Puneeth\Downloads\good_fit_batch_reviewed.csv` (26 labels: 16 Potential, 7 Good, 3 No Fit). "Pair N" = Nth row of `eval-inbox/review_queue_v32/good_fit_batch.csv` (134 pairs). Key pairs: 7 (`9503cac4c0`, Potential: No Fit if urgent / Potential if flexible), 20 (`aa6e14a6b5`, No Fit: game/data-center/energy career, Java+AWS limited and dated), 39 (`1b12c3228f`, Potential: AWS not Azure, relocation), 66 (`648b3a7ff1`, Potential, leaning No Fit), 71 (`8f79a6d203`, Potential, leaning No Fit, no healthcare/HIPAA), 75 (`4229025cc9`, Potential, leaning No Fit, must-haves Java/Spring/AWS missing but strong Ruby/React full-stack).
- Owner-made verified synthetic pairs: `C:\Users\Puneeth\Downloads\resumes_30_by_jd.csv` (30 resumes over 5 JDs: 20 Good, 10 Potential) and a pasted doc of 12 JDs x 3 resumes written as Good Fit (the owner must re-supply that pasted text as a file). Caveats: AI-written, clean, explicit, partly adapted from the same sample resumes, only 5-12 jobs. Use as a SEPARATE test set; split by job; do not fit cut-offs on them alone.

## New requirements from the owner (to build)
1. **Strictness slider** (scrollable): facts stay the same; only band decision moves. Strict counts missing must-haves/ramp-up gaps more; relaxed forgives learnable gaps. Pairs 7, 66, 71, 75 are "No Fit when strict, Potential when normal". AI rates each gap as dealbreaker vs transferable; recompute bands from stored facts (no extra AI call).
2. **Evidence depth** (the main flaw): the engine gives credit for a skill word anywhere (for example "AWS" used only to deploy) as if the person knows it. Need AI to label each requirement's evidence: Not shown / Mentioned only / Used (for example deployed on EC2) / Owned-designed (several services, IAM, scaling, cost, failure handling), each with a verbatim quote that code verifies, then engine maps to credit (about 0, 0.15, 0.5, 1). Test on owner's AWS case 1 vs case 2 and pair 20.
3. **Conditional outputs for constraints** (visa/work authorization, location/onsite days, clearance, on-call, contract type): "Fit X if resolved, otherwise Y". If the resume does not say, show "Unknown, confirm". NEVER infer work authorization from education, name or origin (two AI notes did this; do not copy it).
4. **Drop the hard must-have cap.** Pair 75 shows missing main skills is not automatic No Fit; it depends on whether the candidate's role type is the same and the skill transfers (pair 75 Ruby to Java = Potential; the earlier iOS/test-engineer pair with no Java/AWS = No Fit).
5. **Rule base from owner notes:** missing core stack with a different role type -> No Fit; strong tech match but missing domain/other cloud/backend-only -> Potential; transferable stack (.NET to Java, Azure to AWS, Snowflake to Redshift) = partial credit; Good allows minor gaps in nice-to-haves; small years gap = strictness-dependent; summary-vs-dates mismatch = verify flag only. Still to do: mine the 182 notes in the 191 file and the 26 new notes into rules.
6. Re-fit the cut-off lines after more Good Fit labels (the 26 + the owner's verified synthetic Good pairs, split by job; keep a final test set untouched and run it once).

## Open decision (ask the owner first thing)
Which to start with: (a) evidence-depth judgement, (b) strictness slider, (c) constraint conditions. Then wire Method A + cut-offs into the hybrid pipeline and add tests. Free AI limits (Groq 8,000 TPM, Gemini key 2 refused) will not be enough for real users; flag this.
