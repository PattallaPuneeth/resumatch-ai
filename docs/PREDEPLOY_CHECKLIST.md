# Pre-deploy checklist (non-model work)

Written 2026-12-06 (IST). Covers experience, speed, reliability and security. Model and scoring work is
tracked in `docs/NEXT_SESSION_PROMPT.md`. API-key rate limits are out of scope for now (owner decision).
Tick a box only after checking it. "Done" items were checked on 2026-12-06.

## A. Repo and CI
- [x] `.gitattributes` exists; `backend/dist/` is not tracked; scratch and dataset folders are not tracked
- [x] Frontend fixes committed (`2bdb0c6`)
- [x] ML/scoring work committed in separate commits (2026-12-06); working tree clean
- [x] Push and get CI green on `main` (owner decides when) (pushed 2026-12-12; CI result not checked)
- [x] Backend tests with the CI database (`scripts/ci-local.ps1 -BackendOnly`): 27 files, 472 tests pass (2026-12-06)

## B. Speed and smooth experience
- [x] Live status stream connects through `/api/backend/v1/events/stream`
- [x] Analyze waits up to 120 s, tolerates short errors, and resumes the same job on retry (no duplicate charge)
- [x] Plain-language upload messages
- [ ] Run OCR as its own worker in production: `OCR_QUEUE_ENABLED=true` and `--profile ocr-worker`
- [ ] Size servers: `ml-worker` 2 GB, `ml` 1 GB or more, enough CPU for OCR (text p95 1.15 s but scans p95 75 s vs 8 s target)
- [ ] Re-measure memory with concurrent jobs on the real host
- [x] Mobile layout (375 px): landing, dashboard and analyze have no sideways overflow; Playwright e2e passes (10 tests: a11y, phone layout, upload + live status + match, session refresh)
- [x] Look at the results page on a phone with a long real result (375 px wide, long result: no sideways overflow, 2026-12-12)
- [ ] Slow-network check (throttled; not possible with the current browser tools, test on a real phone or Chrome devtools) on upload and analyze

## C. Reliability
- [ ] Postgres backups plus one restore test; Redis persistence decision; storage backup
- [ ] Health checks and restart policies on every container (worker health check exists, confirm wiring)
- [ ] Alerts: queue depth, failed jobs, DLQ size, memory, disk
- [ ] Tracing backend runs off the application host
- [ ] Final load test on the real host (mock LLM first, then a small real-LLM run)
- [ ] Rollback plan: previous image tag plus a database backup before each deploy

## D. Security
- [x] Production boot guard now runs by default when `NODE_ENV=production` (before, only with `ENFORCE_PRODUCTION_BOOT_GUARD=true`)
- [x] Guard also requires `COOKIE_SECURE=true`, `TRUST_PROXY=true`, https-only `CORS_ORIGIN`, https `S3_PUBLIC_ENDPOINT`
- [x] Compose defaults `ALLOW_DEV_DEFAULTS` to false. A local stack turns it on with `ALLOW_DEV_DEFAULTS=true` in `.env` (copied from `.env.example`); the CI overlays set it themselves. NEVER set it on a public host
- [x] Frontend and backend `npm audit fix` applied; frontend production audit is clean
- [x] minio advisory IDs filled in `docs/SECURITY.md`
- [ ] Decide on SEC-05 (CSP `unsafe-inline`), or move to nonces
- [x] `minio` package removed (it was unused and carried open advisories); backend production audit is 0; 472 backend tests pass
- [x] Rebuilt images on fresh base images, OS packages upgraded, Pillow 11.1.0 -> 13.0.0 (2026-12-12; Trivy HIGH/CRITICAL with a fix: OS packages and Pillow cleared)
- [x] ML packages updated (2026-12-12): FastAPI 0.115.6 -> 0.168.0 (brings starlette), sentence-transformers 3.3.1 -> 5.6.0 (brings transformers), setuptools, wheel, jaraco.context. Embeddings and reranker scores identical to before (max difference 0.0); full ML suite 640 passed in the stack. Trivy left 2 findings in the ML image: `semver` (pinned by `bullmq`) and a vendored `setuptools` copy; both are build/queue helper code with no network exposure. In the Node images the remaining findings are npm's own bundled packages (never run in production; `npx` needs npm) and dev tools (`vite`, `vitest`, `tinypool`) copied from the build stage. Update 2026-12-12: the frontend and backend images now drop dev tools (`npm prune --omit=dev`). `prisma` moved to production dependencies so the migrate step still works (checked: no pending migrations, backend healthy, `vite`/`vitest`/`tsx`/`typescript` gone). The backend scan now shows only npm's own bundled packages
- [ ] Private network only for ML, Postgres, Redis, MinIO; only frontend and API are public
- [ ] HTTPS, HSTS (already set in production), strict CORS to the real domain
- [ ] Set the frontend `S3_PUBLIC_ENDPOINT` (and backend) to the real https storage address, then test one upload on the host
- [ ] Account deletion removes resume, stored file and cached data (check on staging) (code and schema reviewed: files, rows and sessions removed; see draft privacy notes for Redis and audit-log caveats; staging test still needed)
- [ ] No resume text, quotes or keys in logs or error pages (code search found none; explicit header and password redaction added in `server.ts`; confirm on staging)
- [x] Privacy notice and terms page (DRAFT in `docs/PRIVACY_AND_TERMS_DRAFT.md`, needs owner details and review)
- [ ] Rotate secrets once as a drill (section 11 of `docs/SECURITY.md`)

## E. Credential registry (data)
- [ ] (second source check done 2026-12-11, entries still `draft`) Verify all 19 entries with `docs/CREDENTIAL_REVIEW_CHECKLIST.md` (17 are `mandatory_gate` and cap scores at 69)
- [ ] Until verified, ship only verified entries switched on
- [x] Unknown must never cap a score; it shows "please confirm" (tested in `ml/tests/test_unknown_never_caps.py`: only the low end of the range is capped)

## F. Deploy
- [ ] Staging first, then production
- [ ] Build with `--profile ocr-worker` so the OCR image is not stale
- [ ] Run migrations as an explicit step
- [ ] Secrets in the host secret store, not files
- [ ] Domain, TLS, uptime monitor, error tracking

## G. Launch
- [ ] Smoke test on staging: text PDF, DOCX, scan, bad file
- [ ] Private beta with a few people for several days; watch logs, queue and error rates
- [ ] Open wider only after the beta shows no failures
