# Prompt for my local Claude Code session (rule tuning check)

Paste everything below the line into Claude Code, from the root of my local `resumatch-ai` clone.

---

I am building ResuMatch, a resume-vs-job-description fit checker. Another Claude session tuned the scoring rules against
my own labels and notes and pushed its work to the branch `claude/rule-tuning` (based on main at 9effd9f).
Please double-check it. Use simple words, short answers and honest counts (x of y). Do not guess or invent anything.
Do not merge, do not push, and do not commit unless I ask.

STEP 1 - GET THE BRANCH
    git fetch origin
    git checkout claude/rule-tuning
    git diff 9effd9f -- ml/scoring/two_mode.py
My handoff pack must already be unzipped at eval-inbox/claude_handoff_pack/ (it is gitignored; it holds real resumes,
so never upload, paste or push it).

STEP 2 - WHAT CHANGED (one rule, lenient only)
In bands_from_facts, lenient Good may now forgive ONE core requirement that is only "mentioned" (listed, not missing),
when it is not the JD's first core requirement and at least 3 other core requirements are owned/used.
Strict bands are unchanged. Expected numbers with the saved facts:
- All 260: strict 219 (unchanged), lenient 210 -> 213
- both_labels_108: strict 80 (unchanged), lenient 72 -> 74
- sealed 60: strict 50 (unchanged), lenient 51 -> 52
- Fixed pairs: 7b964a77c8, 085b00f35c, e34ce6b4b0. Broken: none.

STEP 3 - RERUN (no AI calls, free)
Windows PowerShell:
    $env:PYTHONUTF8=1; $env:PYTHONPATH="."; python eval-inbox/claude_handoff_pack/code/rescore.py
    python -m pytest ml/tests/test_two_mode.py
    python scripts/rule_tuning/run_variants.py
Mac/Linux:
    PYTHONUTF8=1 PYTHONPATH=. python eval-inbox/claude_handoff_pack/code/rescore.py
    PYTHONUTF8=1 PYTHONPATH=. python -m pytest ml/tests/test_two_mode.py
    PYTHONUTF8=1 PYTHONPATH=. python scripts/rule_tuning/run_variants.py
Expected: the numbers above, 41 tests pass, and run_variants.py lists 23 rejected candidates with no PASS
(its baseline already includes the adopted rule). Tell me if anything differs.

STEP 4 - DOUBLE-CHECK THESE
1. Open my notes for 7b964a77c8, 085b00f35c and e34ce6b4b0 (e34ce6b4b0 has labels only) and tell me if the new rule
   really follows my reasoning there, or if it only hides a fact-reading error (two of the three may be the AI rating
   a skill too low).
2. Read docs/rule_tuning/RULE_TUNING_2026-12-16.md section 7 and list the pairs where my label and my note disagree,
   so I can fix them in my own files.
3. Section 5 lists owner reasons that need NEW facts from the AI reader (contract vs full time, current role, hard
   must-have flag, seniority, step-up role). Section 6 lists prompt fixes for PROMPT_V5. Propose the smallest prompt
   change for ONE of them (start with "split combined tool lists and mark hard must-haves"), but do not run any AI
   calls until I say yes, because they use my keys.
4. Check that nothing in docs/rule_tuning/ contains resume text, names or email addresses.

Report back: rescore numbers (strict and lenient separately), test result, your verdict on the rule (keep or revert),
and the label/note conflicts.
