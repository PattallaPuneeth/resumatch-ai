/**
 * ResuMatch AI - Production Typed API Client (Phase 8A)
 *
 * Implements:
 * - Same-origin requests via Next.js proxy (/api/backend)
 * - First-party cookie credentials (credentials: 'include')
 * - CSRF double-submit header (x-csrf-token) on state-changing requests
 * - Single-flight refresh token queue on 401 (prevents refresh storms and infinite loops)
 * - RFC 7807 problem details error handling with typed meter and limit information
 * - Request timeouts via AbortController
 * - Zero tokens in localStorage/sessionStorage
 */

import type {
  CreateJobRequest as GeneratedCreateJobRequest,
  RewriteBulletRequest,
  UploadUrlRequest as GeneratedUploadUrlRequest,
} from '@/types';

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  statusCode?: number;
  detail?: string;
  message?: string;
  error?: string;
  instance?: string;
  meter?: 'analyses' | 'job_suggestions' | 'resume_storage_bytes';
  used?: number;
  limit?: number | null;
  resetAt?: string | null;
  timestamp?: string;
  requestId?: string;
  details?: unknown;
}

export class ApiProblemError extends Error {
  public readonly status: number;
  public readonly title: string;
  public readonly detail: string;
  public readonly type?: string;
  public readonly instance?: string;
  public readonly meter?: 'analyses' | 'job_suggestions' | 'resume_storage_bytes';
  public readonly used?: number;
  public readonly limit?: number | null;
  public readonly resetAt?: string | null;
  public readonly retryAfter?: number | null;
  public readonly raw: ProblemDetails;

  constructor(status: number, problem: ProblemDetails, retryAfter?: number | null) {
    const message = problem.detail || problem.message || problem.title || `HTTP ${status}`;
    super(message);
    this.name = 'ApiProblemError';
    this.status = status;
    this.title = problem.title || problem.error || 'Request Error';
    this.detail = message;
    this.type = problem.type;
    this.instance = problem.instance;
    this.meter = problem.meter;
    this.used = problem.used;
    this.limit = problem.limit;
    this.resetAt = problem.resetAt;
    this.retryAfter = retryAfter ?? null;
    this.raw = problem;
  }
}

// ---------------------------------------------------------------------------
// Typed Models
// ---------------------------------------------------------------------------

export interface UserSummary {
  id: string;
  username: string;
  email?: string | null;
  role?: string;
  createdAt?: string;
  /** May outside AI services see the personal details in this user's resume? */
  sharePersonalInfoWithAi?: boolean;
}

export interface AuthSuccessResponse {
  user: UserSummary;
  tokens?: {
    accessToken: string;
    refreshToken?: string;
    expiresIn: number;
  };
  recoveryCodes?: string[];
  message?: string;
}

export type AdminSort = 'newest' | 'oldest' | 'most_resumes';

export type AdminShow = 'all' | 'with_resumes' | 'no_resumes' | 'blocked';

export interface AdminSummary {
  totals: { people: number; blocked: number; resumes: number; jobs: number; matches: number };
  /** Sign-ups per day, oldest first, today last (Indian dates) */
  joined: { date: string; people: number }[];
}

export interface AdminUserRow {
  id: string;
  username: string | null;
  name: string | null;
  createdAt: string;
  blocked: boolean;
  lastLoginAt: string | null;
  resumes: number;
  jobs: number;
  matches: number;
  storageBytes: number;
}

export interface AdminUserList {
  matching: number;
  offset: number;
  limit: number;
  users: AdminUserRow[];
}

export interface AdminUserDetails {
  id: string;
  username: string | null;
  name: string | null;
  email: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  sharePersonalInfoWithAi: boolean;
  checksThisMonth: number;
  checksLimit: number | null;
  planKey: string;
  plans: { key: string; name: string }[];
  blockedAt: string | null;
  openSessions: number;
  resumes: {
    id: string;
    originalFilename: string;
    sizeBytes: number;
    status: string;
    errorMessage: string | null;
    createdAt: string;
    name: string | null;
    email: string | null;
    phone: string | null;
  }[];
  jobCount: number;
  jobs: { id: string; title: string; company: string; location: string | null; createdAt: string }[];
  matchCount: number;
  matches: { id: string; score: number; createdAt: string; resume: string; job: string; company: string }[];
  activity: { id: string; event: string; createdAt: string }[];
}

export type MeterName = 'analyses' | 'job_suggestions' | 'resume_storage_bytes';

export interface MeterUsageState {
  used: number;
  limit: number | null;
  unlimited: boolean;
  percent: number | null;
  activeThreshold: 50 | 70 | 90 | 100 | null;
  crossedThresholds: number[];
  blocked: boolean;
  periodStart: string | null;
  resetAt: string | null;
}

export interface UserUsageResponse {
  plan: string;
  planName: string;
  period: string;
  periodStart: string;
  resetAt: string;
  meters: Record<MeterName, MeterUsageState>;
}

export interface ResumeSummary {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  // Mirrors the backend ResumeStatus enum (backend/db/schema.prisma); PROCESSING is kept for
  // older clients and tests
  status:
    | 'UPLOAD_PENDING'
    | 'UPLOADED'
    | 'EXTRACTING'
    | 'NEEDS_OCR'
    | 'OCR_PROCESSING'
    | 'PROCESSING'
    | 'PARSED'
    | 'FAILED';
  extractionMethod?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ParsedResumeDetails {
  id: string;
  rawText: string;
  candidateName?: string | null;
  contactInfo?: {
    email?: string | null;
    phone?: string | null;
    linkedin?: string | null;
    github?: string | null;
    location?: string | null;
  } | null;
  summary?: string | null;
  skills?: Array<{
    name: string;
    category: string;
    confidence: number;
    startChar: number;
    endChar: number;
  }> | null;
  experience?: Array<{
    title?: string | null;
    company?: string | null;
    location?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    description?: string | null;
    startChar: number;
    endChar: number;
  }> | null;
  education?: Array<{
    degree?: string | null;
    institution?: string | null;
    year?: string | null;
    gpa?: string | null;
    startChar: number;
    endChar: number;
  }> | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeDetailsResponse extends ResumeSummary {
  parsedResume?: ParsedResumeDetails | null;
}

// Request bodies come from the backend's OpenAPI spec (src/types/api.generated.ts, regenerated
// by `npm run codegen:api` and checked in CI), so a backend schema change is a type error here
export type UploadUrlRequest = GeneratedUploadUrlRequest;

export interface UploadUrlResponse {
  resumeId: string;
  uploadUrl: string;
  headers: Record<string, string>;
  expiresIn: number;
  storageKey: string;
}

export interface CompleteUploadResponse {
  resumeId: string;
  status: string;
  message: string;
}

// ---------------------------------------------------------------------------
// Phase 8B: Jobs, Match, Analysis, Improvements & Suggestions Types
// ---------------------------------------------------------------------------

export type CreateJobRequest = GeneratedCreateJobRequest;

export interface JobSummary {
  id: string;
  title: string;
  company: string;
  location?: string | null;
  jobType?: string | null;
  status: string;
  createdAt: string;
}

export interface JobDetails extends JobSummary {
  rawDescription: string;
  requiredSkills: string[];
  preferredSkills: string[];
  experienceLevel?: string | null;
  chunkCount: number;
  updatedAt: string;
}

export interface MatchScoringBreakdown {
  bm25TopScore?: number;
  vectorSimilarity?: number;
  rrfScore?: number;
  crossEncoderScore?: number;
  skillCoverage?: number;
}

export interface MatchExplanation {
  skillGap?: {
    matched: string[];
    missing: string[];
    partial: string[];
    preferred_matched?: string[];
    preferred_missing?: string[];
    coverage_ratio?: number;
  };
  scoringBreakdown?: MatchScoringBreakdown;
  topMatchingChunks?: Array<{
    chunkId: string;
    sectionType?: string;
    crossEncoderScore?: number;
    snippet: string;
  }>;
  totalChunksEvaluated?: number;
  /** Explanation only; not part of the score. */
  seniority?: {
    requiredYears: number | null;
    resumeYears: number;
    jobLevel: 'senior' | 'junior' | null;
    status: 'meets' | 'close' | 'below' | 'unknown';
  };
}

export interface MatchResult {
  id: string;
  resumeId: string;
  jobId: string;
  bm25Score: number;
  vectorScore: number;
  rrfScore: number;
  crossEncoderScore: number;
  retrievalScore?: number;
  /** @deprecated Retrieval/ranking score only; use item1Result.score for Resume + JD fit. */
  finalScore?: number;
  item1Result?: Item1AssessmentResult | null;
  explanation?: MatchExplanation | null;
  createdAt: string;
  updatedAt: string;
}

export type FitBand = 'No Fit' | 'Potential Fit' | 'Good Fit';

/** Strict and non-strict reading with a plain explanation (AI reads the facts, code sets the bands). */
export interface TwoModeResult {
  source: 'two_mode';
  improve?: Array<{
    need: string;
    priority: 'must-have' | 'good to have';
    status: string;
    now: string;
    do: string;
    where: string;
    example: string | null;
  }>;
  strict: FitBand;
  non_strict: FitBand;
  why: string[];
  confidence: 'high' | 'medium' | 'low' | 'none';
  unverified_quotes: number;
  runs_used: number;
  eligibility_note: string;
  requirements: Array<{
    need: string;
    core: boolean;
    evidence_level: 'owned' | 'used' | 'mentioned' | 'none';
    quote: string | null;
    close_skill: string | null;
    accepted_alternative?: string | null;
    quote_verified?: boolean;
  }>;
  fit: {
    core_total: number;
    core_shown: number;
    core_only_listed: number;
    other_total: number;
    other_shown: number;
    could_not_confirm: number;
  };
  explanation: {
    summary: string;
    strict_reader?: string;
    lenient_reader?: string;
    strengths: Array<{ need: string; quote: string }>;
    gaps: Array<{ need: string; status: string; core: boolean }>;
    one_change?: string | null;
    tips: string[];
    not_checked?: string;
  } | null;
}

export interface Item1AssessmentResult {
  /** Strict and non-strict reading; absent when the AI was unavailable. */
  twoMode?: TwoModeResult;
  version: string;
  state: 'SCORED' | 'ABSTAIN';
  score: number | null;
  raw_score: string | null;
  capped_score: string | null;
  verdict: 'No Fit' | 'Potential Fit' | 'Good Fit' | null;
  confidence: 'Low' | 'Medium' | 'High';
  verdict_withheld: boolean;
  withheld_reason: string | null;
  score_range: [number, number] | null;
  components: Record<string, string>;
  coverage: {
    assessable?: number;
    total?: number | null;
    total_units?: number;
    ratio: number | null;
    recognized_units?: number;
    note?: string;
  } | null;
  confidence_reasons?: string[];
  /** Firm and Tentative show a band; Comparison only shows a score without a band; Abstain shows neither. */
  tier?: 'Firm' | 'Tentative' | 'Comparison only' | 'Abstain';
  /** Bands of the low and high scenario scores, e.g. ['Potential Fit', 'Good Fit']. */
  band_range?: [string, string] | null;
  engine?: { extraction: string; idf_corpus: string; coverage_curve: string; curve_fitted: boolean };
  /** How the job's role relates to the resume's recent roles (O*NET occupations). */
  role_fit?: {
    relation: 'same role' | 'related role' | 'same field' | 'different field' | 'unknown';
    note: string | null;
    source: string;
    jd_role: { title: string; occupation: string; soc: string; field: string; confidence: number } | null;
    resume_role: { title: string; occupation: string; soc: string; field: string; confidence: number } | null;
  };
  /** Soft-skill lines in the job text: shown as feedback, never scored. */
  soft_skills_not_scored?: string[];
  signals?: {
    jd_level: string | null;
    resume_level: string | null;
    level_gap: number | null;
    must_haves_missing: string[];
  };
  component_points?: Record<string, number>;
  gate_cap?: 'none' | 'observed' | 'low_only';
  /** Fix tips: points the score would gain if each gap were closed. */
  gaps?: Array<{ requirement: string; kind: string; points_if_closed: number; tip: string }>;
  /** Items the resume does not state; shown as "please confirm". */
  confirm?: Array<{ requirement: string; reason: string }>;
  skill_units: Array<Record<string, unknown>>;
  gate_units: Array<Record<string, unknown>>;
  years: Record<string, unknown>;
  confirm_only: Array<Record<string, unknown>>;
  public_sector_cue: string | null;
  stuffing_guard_applied: boolean;
  limitations: string[];
  guidance: string;
}

export interface QueuedJobResponse {
  statusCode: number;
  message: string;
  jobId: string;
  resumeId: string;
  status: 'QUEUED';
}

export interface ContentFinding {
  type: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  message: string;
  startChar: number;
  endChar: number;
  quote: string;
}

export interface SuggestedRole {
  title: string;
  similarityScore: number;
  matchedSkills: string[];
  missingSkills: string[];
}

export interface LLMExplanation {
  summary: string;
  prioritizedNextSteps: string[];
}

export interface ImprovementsResponse {
  contentFindings: ContentFinding[];
  suggestedRoles: SuggestedRole[];
  explanation: LLMExplanation | null;
  llmStatus: 'SUCCESS' | 'UNAVAILABLE';
  provider?: string | null;
  model?: string | null;
  tokensPrompt?: number | null;
  tokensCompletion?: number | null;
  latencyMs?: number | null;
}

export interface AnalysisStrength {
  claim: string;
  evidence: string;
}

export interface AnalysisImprovement {
  priority: number;
  action: string;
  evidence?: string;
  /** Why this step matters (the worker's `reason`) */
  reason?: string;
}

export interface StructuredAnalysisData {
  summary: string;
  strengths: Array<AnalysisStrength | string>;
  gaps: Array<{ gap: string; severity?: string; recommendation?: string } | string>;
  prioritized_improvements: Array<AnalysisImprovement | string>;
  match_score: number;
  verdict_band: 'strong' | 'medium' | 'weak';
  matched_skills: string[];
  missing_skills: string[];
  partial_skills: string[];
}

/**
 * The backend stores and returns the analysis in camelCase (verdictBand, matchScore,
 * prioritizedImprovements, ...), while the components read snake_case. Accept both, so a
 * result is shown correctly whichever form it was saved in.
 */
export function normalizeAnalysisData(raw: unknown): StructuredAnalysisData {
  const r = (raw ?? {}) as Record<string, unknown>;
  const pick = <T,>(camel: string, snake: string, fallback: T): T =>
    (r[camel] ?? r[snake] ?? fallback) as T;
  // Item shapes as the ML worker writes them (see contracts/analysis-result.json); objects that
  // already use the UI's field names pass through unchanged
  type Item = Record<string, unknown> | string;
  const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
  // A stored result can hold null, a single object or junk where a list belongs, and
  // null entries inside a list; keep only strings and objects so .map never throws
  const items = (camel: string, snake: string): Item[] => {
    const v = pick<unknown>(camel, snake, []);
    return (Array.isArray(v) ? v : []).filter(
      (x): x is Item => typeof x === 'string' || (typeof x === 'object' && x !== null && !Array.isArray(x))
    );
  };
  const strings = (camel: string, snake: string): string[] => {
    const v = pick<unknown>(camel, snake, []);
    return (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === 'string');
  };
  const strengths = items('strengths', 'strengths').map((s) =>
    typeof s === 'string'
      ? s
      : {
          claim: str(s.claim) ?? str(s.point) ?? '',
          evidence: str(s.evidence) ?? str(s.evidenceQuote) ?? str(s.evidence_quote) ?? '',
        }
  );
  const gaps = items('gaps', 'gaps').map((g) =>
    typeof g === 'string'
      ? g
      : {
          gap: str(g.gap) ?? str(g.requirement) ?? '',
          severity: str(g.severity) ?? str(g.importance),
          recommendation:
            str(g.recommendation) ?? str(g.suggestedFix) ?? str(g.suggested_fix) ?? str(g.explanation),
        }
  );
  const improvements = items('prioritizedImprovements', 'prioritized_improvements').map(
    (imp, idx) =>
      typeof imp === 'string'
        ? imp
        : {
            priority: typeof imp.priority === 'number' ? imp.priority : idx + 1,
            action: str(imp.action) ?? '',
            evidence: str(imp.evidence),
            reason: str(imp.reason),
          }
  );
  return {
    summary: str(pick<unknown>('summary', 'summary', '')) ?? '',
    strengths,
    gaps,
    prioritized_improvements: improvements,
    match_score: pick('matchScore', 'match_score', undefined as unknown as number),
    verdict_band: pick('verdictBand', 'verdict_band', undefined as unknown as 'medium'),
    matched_skills: strings('matchedSkills', 'matched_skills'),
    missing_skills: strings('missingSkills', 'missing_skills'),
    partial_skills: strings('partialSkills', 'partial_skills'),
  };
}

/** What the result routes return while the job that produces the result is still running */
export interface PendingResult {
  status: 'PENDING';
}

function isPending(r: unknown): r is PendingResult {
  return (
    typeof r === 'object' && r !== null && (r as { status?: unknown }).status === 'PENDING' &&
    !('id' in r)
  );
}

export interface AnalysisResult {
  id: string;
  resumeId: string;
  jobId: string;
  status: string;
  llmStatus: 'SUCCESS' | 'UNAVAILABLE' | string;
  score: number;
  result: StructuredAnalysisData;
  provider?: string | null;
  model?: string | null;
  promptVersion?: string | null;
  tokensPrompt?: number | null;
  tokensCompletion?: number | null;
  latencyMs?: number | null;
  fabricatedEvidenceRate?: number;
  injectionSuspected?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScoredJobSuggestion {
  title: string;
  company: string;
  location: string | null;
  sourceUrl: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  fetchedAt: string;
}

export interface JobSuggestionsResponse {
  resumeId: string;
  totalFound: number;
  source: 'mock' | 'firecrawl';
  isSample: boolean;
  suggestions: ScoredJobSuggestion[];
  message?: string;
}

export interface EvidenceSpan {
  startChar: number;
  endChar: number;
  quote: string;
}

export interface VerifiedRewriteOption {
  text: string;
  evidenceSpans: EvidenceSpan[];
  needsUserInput?: boolean;
}

export interface RewriterResponse {
  status: 'SUCCESS' | 'HALLUCINATION_DETECTED';
  originalBullet: string;
  options: VerifiedRewriteOption[];
  provider?: string | null;
  model?: string | null;
  tokensPrompt?: number;
  tokensCompletion?: number;
  latencyMs?: number;
}

export interface ResumeMatchHistoryItem {
  id: string;
  resumeId: string;
  jobId: string;
  job: {
    id: string;
    title: string;
    company: string;
    location?: string | null;
  };
  matchScore: number | null;
  item1Result?: Item1AssessmentResult | null;
  subScores: {
    bm25Score?: number | null;
    vectorScore?: number | null;
    rrfScore?: number | null;
    crossEncoderScore?: number | null;
  };
  explanation?: MatchExplanation | null;
  createdAt: string;
  updatedAt: string;
  analysis?: {
    status: string;
    llmStatus?: string | null;
    score?: number | null;
    createdAt?: string;
  } | null;
}

export interface ResumeMatchesListResponse {
  matches: ResumeMatchHistoryItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface JobListResponse {
  jobs: JobSummary[];
  total: number;
  limit: number;
  offset: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function getCsrfTokenFromCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function getBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return '/api/backend';
  }
  return process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:4000';
}

// ---------------------------------------------------------------------------
// Single-Flight Refresh Queue
// ---------------------------------------------------------------------------

let refreshPromise: Promise<void> | null = null;

export async function singleFlightRefresh(): Promise<void> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const csrf = getCsrfTokenFromCookie();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (csrf) {
        headers['x-csrf-token'] = csrf;
      }

      const res = await fetch(`${getBaseUrl()}/v1/auth/refresh`, {
        method: 'POST',
        headers,
        credentials: 'include',
      });

      if (!res.ok) {
        let errJson: ProblemDetails = {};
        try {
          errJson = await res.json();
        } catch {
          // ignore non-json
        }
        throw new ApiProblemError(res.status, errJson);
      }
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/** For calls that wait for an AI answer. Must stay longer than proxyTimeout in next.config.mjs. */
export const AI_TIMEOUT_MS = 90_000;

export interface RequestOptions extends RequestInit {
  timeoutMs?: number;
  _isRetry?: boolean;
}

export async function apiClientRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const baseUrl = getBaseUrl();
  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const method = (options.method || 'GET').toUpperCase();
  const isMutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  const headers: Record<string, string> = {};
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  // Attach CSRF token on mutating calls if available
  if (isMutating) {
    const csrfToken = getCsrfTokenFromCookie();
    if (csrfToken) {
      headers['x-csrf-token'] = csrfToken;
    }
  }

  if (options.headers) {
    Object.assign(headers, options.headers);
  }

  const timeoutMs = options.timeoutMs ?? 30000;
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'include',
      signal: options.signal || abortController.signal,
    });

    clearTimeout(timeoutId);

    // Handle 401 Unauthorized with single-flight automatic refresh
    const isAuthRoute =
      endpoint.includes('/v1/auth/login') ||
      endpoint.includes('/v1/auth/register') ||
      endpoint.includes('/v1/auth/refresh') ||
      endpoint.includes('/v1/auth/recover');

    if (res.status === 401 && !options._isRetry && !isAuthRoute) {
      try {
        await singleFlightRefresh();
        // Retry the original request exactly once
        return await apiClientRequest<T>(endpoint, {
          ...options,
          _isRetry: true,
        });
      } catch {
        // Refresh failed: fall through to throw original or refresh error
      }
    }

    if (!res.ok) {
      let problem: ProblemDetails = {};
      try {
        problem = await res.json();
      } catch {
        // Response was not JSON
      }

      const retryAfterHeader = res.headers.get('Retry-After');
      const retryAfter = retryAfterHeader ? parseInt(retryAfterHeader, 10) : undefined;

      throw new ApiProblemError(res.status, problem, retryAfter);
    }

    // Handle 204 No Content
    if (res.status === 204) {
      return {} as T;
    }

    return (await res.json()) as T;
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if (err instanceof ApiProblemError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiProblemError(408, {
        title: 'Request Timeout',
        detail: `The request timed out after ${timeoutMs}ms. Please try again.`,
      });
    }
    throw new ApiProblemError(503, {
      title: 'Network Error',
      detail: err instanceof Error ? err.message : 'Network request failed',
    });
  }
}

// ---------------------------------------------------------------------------
// High-level API Methods
// ---------------------------------------------------------------------------

export const apiClient = {
  // Auth endpoints
  auth: {
    login: (credentials: { username: string; password: string }) =>
      apiClientRequest<AuthSuccessResponse>('/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials),
      }),

    register: (data: { username: string; password: string }) =>
      apiClientRequest<AuthSuccessResponse>('/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    refresh: () => singleFlightRefresh(),

    logout: () =>
      apiClientRequest<{ message: string }>('/v1/auth/logout', {
        method: 'POST',
      }),

    getMe: () =>
      apiClientRequest<{ user: UserSummary }>('/v1/auth/me'),

    setAiPrivacy: (sharePersonalInfoWithAi: boolean) =>
      apiClientRequest<{ sharePersonalInfoWithAi: boolean }>('/v1/account/ai-privacy', {
        method: 'PUT',
        body: JSON.stringify({ sharePersonalInfoWithAi }),
      }),

    deleteAccount: (data: { password: string }) =>
      apiClientRequest<{ message: string }>('/v1/account', {
        method: 'DELETE',
        body: JSON.stringify(data),
      }),
  },

  // Usage endpoints
  // Admin only: the server refuses everyone else
  admin: {
    summary: () => apiClientRequest<AdminSummary>('/v1/admin/summary'),
    users: (params: { search?: string; sort?: AdminSort; show?: AdminShow; offset?: number; limit?: number }) => {
      const q = new URLSearchParams();
      if (params.search) q.set('search', params.search);
      if (params.sort) q.set('sort', params.sort);
      if (params.show) q.set('show', params.show);
      if (params.offset) q.set('offset', String(params.offset));
      if (params.limit) q.set('limit', String(params.limit));
      return apiClientRequest<AdminUserList>(`/v1/admin/users?${q.toString()}`);
    },
    user: (id: string) => apiClientRequest<AdminUserDetails>(`/v1/admin/users/${encodeURIComponent(id)}`),
    setBlocked: (id: string, blocked: boolean) =>
      apiClientRequest(`/v1/admin/users/${encodeURIComponent(id)}/blocked`, { method: 'PUT', body: JSON.stringify({ blocked }) }),
    setPlan: (id: string, planKey: string) =>
      apiClientRequest(`/v1/admin/users/${encodeURIComponent(id)}/plan`, { method: 'PUT', body: JSON.stringify({ planKey }) }),
    logOut: (id: string) =>
      apiClientRequest(`/v1/admin/users/${encodeURIComponent(id)}/logout`, { method: 'POST', body: '{}' }),
    deleteUser: (id: string) => apiClientRequest(`/v1/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    deleteResume: (id: string, resumeId: string) =>
      apiClientRequest(`/v1/admin/users/${encodeURIComponent(id)}/resumes/${resumeId}`, { method: 'DELETE' }),
    deleteJob: (id: string, jobId: string) =>
      apiClientRequest(`/v1/admin/users/${encodeURIComponent(id)}/jobs/${jobId}`, { method: 'DELETE' }),
  },

  usage: {
    get: () => apiClientRequest<UserUsageResponse>('/v1/usage'),
  },

  // Resumes endpoints
  resumes: {
    list: () => apiClientRequest<{ resumes: ResumeSummary[] }>('/v1/resumes'),

    get: (id: string) => apiClientRequest<ResumeDetailsResponse>(`/v1/resumes/${id}`),

    requestUploadUrl: (data: UploadUrlRequest) =>
      apiClientRequest<UploadUrlResponse>('/v1/resumes/upload-url', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    completeUpload: (id: string, body?: { sha256?: string }) =>
      apiClientRequest<CompleteUploadResponse>(`/v1/resumes/${id}/complete`, {
        method: 'POST',
        body: JSON.stringify(body || {}),
      }),

    delete: (id: string) =>
      apiClientRequest<{ statusCode: number; message: string; id: string }>(`/v1/resumes/${id}`, {
        method: 'DELETE',
      }),

    /**
     * Direct presigned upload to object storage (MinIO/R2).
     * Bypasses Fastify backend, includes progress callbacks and cancel support.
     */
    uploadToStorage: (
      uploadUrl: string,
      file: File,
      headers: Record<string, string>,
      onProgress?: (percent: number) => void,
      onCancelRef?: { current: (() => void) | null }
    ): Promise<void> => {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        if (onCancelRef) {
          onCancelRef.current = () => {
            xhr.abort();
            reject(new ApiProblemError(499, { title: 'Upload Cancelled', detail: 'Upload was cancelled by the user.' }));
          };
        }

        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable && onProgress) {
            onProgress(Math.round((e.loaded / e.total) * 100));
          }
        });

        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(
              new ApiProblemError(xhr.status, {
                title: 'Storage Upload Failed',
                detail: `Direct storage upload failed with status ${xhr.status}`,
              })
            );
          }
        });

        xhr.addEventListener('error', () => {
          reject(
            new ApiProblemError(503, {
              title: 'Storage Network Error',
              detail: 'Storage network connection failed during upload',
            })
          );
        });

        xhr.addEventListener('timeout', () => {
          reject(
            new ApiProblemError(408, {
              title: 'Storage Timeout',
              detail: 'Storage upload timed out',
            })
          );
        });

        xhr.addEventListener('abort', () => {
          reject(
            new ApiProblemError(499, {
              title: 'Upload Cancelled',
              detail: 'Upload cancelled',
            })
          );
        });

        xhr.open('PUT', uploadUrl);
        for (const [k, v] of Object.entries(headers)) {
          xhr.setRequestHeader(k, v);
        }
        xhr.timeout = 5 * 60 * 1000;
        xhr.send(file);
      });
    },

    getImprovements: (resumeId: string) =>
      apiClientRequest<ImprovementsResponse>(`/v1/resumes/${resumeId}/improvements`, {
        method: 'POST',
        timeoutMs: AI_TIMEOUT_MS,
        body: JSON.stringify({}),
      }),

    getSuggestions: (
      resumeId: string,
      params?: { limit?: number; location?: string; seniority?: string; jobId?: string }
    ) =>
      apiClientRequest<JobSuggestionsResponse>(`/v1/resumes/${resumeId}/suggestions`, {
        method: 'POST',
        body: JSON.stringify(params || {}),
      }),

    getMatches: (resumeId: string, params?: { limit?: number; offset?: number }) => {
      const q = new URLSearchParams();
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.offset) q.set('offset', String(params.offset));
      const qs = q.toString() ? `?${q.toString()}` : '';
      return apiClientRequest<ResumeMatchesListResponse>(`/v1/resumes/${resumeId}/matches${qs}`);
    },
  },

  jobs: {
    list: (params?: { limit?: number; offset?: number }) => {
      const q = new URLSearchParams();
      if (params?.limit) q.set('limit', String(params.limit));
      if (params?.offset) q.set('offset', String(params.offset));
      const qs = q.toString() ? `?${q.toString()}` : '';
      return apiClientRequest<JobListResponse>(`/v1/jobs${qs}`);
    },

    create: (data: CreateJobRequest) =>
      apiClientRequest<JobSummary>('/v1/jobs', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    get: (id: string) =>
      apiClientRequest<JobDetails>(`/v1/jobs/${id}`),

    match: (jobId: string, resumeId: string) =>
      apiClientRequest<QueuedJobResponse>(`/v1/jobs/${jobId}/match`, {
        method: 'POST',
        body: JSON.stringify({ resumeId }),
      }),

    // 202 { status: 'PENDING' } while the scoring job is queued or running -> null (keep polling)
    getMatch: (jobId: string, resumeId: string) =>
      apiClientRequest<MatchResult | PendingResult>(`/v1/jobs/${jobId}/matches/${resumeId}`).then(
        (r) => (isPending(r) ? null : r)
      ),

    createAnalysis: (jobId: string, resumeId: string) =>
      apiClientRequest<QueuedJobResponse>(`/v1/jobs/${jobId}/analysis`, {
        method: 'POST',
        body: JSON.stringify({ resumeId }),
      }),

    getAnalysis: (jobId: string, resumeId: string) =>
      apiClientRequest<AnalysisResult | PendingResult>(`/v1/jobs/${jobId}/analysis/${resumeId}`).then(
        (analysis) =>
          isPending(analysis) ? null : { ...analysis, result: normalizeAnalysisData(analysis.result) }
      ),
  },

  rewriter: {
    rewriteBullet: (params: RewriteBulletRequest) =>
      apiClientRequest<RewriterResponse>('/v1/rewriter/bullet', {
        method: 'POST',
        timeoutMs: AI_TIMEOUT_MS,
        body: JSON.stringify(params),
      }),
  },
};
