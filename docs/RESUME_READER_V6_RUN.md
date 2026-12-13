# Resume note: reader v6 re-test (written 2026-12-14)

Goal: re-read all labelled pairs EXCEPT pairs_47 with Claude agents and the new prompt `docs/PROMPT_READER_V6.md`, then score with the frozen rules (commit b620f08).

Files (scratchpad `C:\Users\Puneeth\AppData\Local\Temp\claude\s\334539746405\scratchpad\r6\`):
- `batch_01..26.md` = the 260 earlier blind pairs (ids P001..P260; map: `C:\Users\Puneeth\AppData\Local\Temp\claude\s\564457882865\scratchpad\blind_map_PRIVATE.json`)
- `batch_27..33.md` = the 63 sealed pairs (ids S001..S063; map: `sealed_map_PRIVATE.json`)
- Output expected: `facts_NN.json` per batch, keyed by the pair ids. A batch is done when its facts file exists and parses.

How to continue: list which `facts_NN.json` are missing, launch one Sonnet agent per missing batch (read only the prompt file and the batch file, write only that facts file), at most 8 at a time. When all 33 exist, score with `bands_from_facts` against: both-label key (108 pairs), 191 older single labels, sealed 63 (single labels). Compare with the old Claude-facts result: strict 80/108, lenient 72/108. pairs_47 stays out. Do not push.
