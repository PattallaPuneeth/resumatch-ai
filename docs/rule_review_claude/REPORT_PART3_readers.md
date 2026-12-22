# Part 3 - vote of several readers (rules-claude)

What was built
- `analyze_two_mode(..., readers=[ask1, ask2, ...])` asks each reader once, at the same time, and takes the
  median band per mode over the readers that answered. A reader that fails is skipped; none left = "unavailable".
- `two_ai_readers(env, count)` makes the readers: Groq-first, Gemini-first, Groq-first, ...; each falls back to the other.
- Worker: `TWO_MODE_READERS` (default 1 = unchanged behaviour; 3 = vote of 3). Off by default on purpose: it
  multiplies free-tier calls and has not been run with the real Groq/Gemini models.

Why (measured on 320 labelled pairs; 20 hidden-test pairs excluded; rules = R1+RA+RC)
| readers | strict | lenient |
|---|---|---|
| 1 Claude agent | 283 | 263 |
| Antigravity, 3 runs of one AI, vote | 288 | 264 |
| Claude + Antigravity 3 runs, vote | 291 | 272 |

Not done / not proven
- The 291/272 was chosen after looking at the same 320 pairs; the hidden test has not been run.
- Gain shown for two different AIs (Claude, Antigravity's model), not for Groq + Gemini.
- Tried and rejected on all 4 fact sets: JD-size rules, lenient "related skill counts" rules (8 versions), prompts V6/V7.
- RA and RC changed nothing on these fact sets; R1 fixed 3-8 strict pairs and broke 0.
