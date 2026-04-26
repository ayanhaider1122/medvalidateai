# MedValidateAI Help Guide

This document explains what each page does and how the main app workflows run end-to-end.

## 1) High-Level Architecture

MedValidateAI is a Next.js App Router app with:

- Public pages for marketing and auth entry points.
- Authenticated dashboard pages for idea submission, scoring, reports, and deep analysis.
- Server actions in `app/actions/**` for Supabase reads/writes and AI processing.
- API routes in `app/api/**` for embedding and startup-document utility endpoints.
- Supabase as the primary data store (tables + storage bucket for PDF reports).

## 2) Page-by-Page Guide

## Public Pages

| Route | File | Purpose |
|---|---|---|
| `/` | `app/page.tsx` | Landing page with product messaging, features, and CTA links to register/login/about. |
| `/about` | `app/(public)/about/page.tsx` | Team, mission, timeline, and value proposition content. |
| `/contact` | `app/(public)/contact/page.tsx` | Contact form UI and FAQ (currently front-end simulated submit). |
| `/login` | `app/(public)/login/page.tsx` + `app/(public)/login/LoginPage.tsx` | Login form + Google OAuth trigger via auth hook. |
| `/register` | `app/(public)/register/page.tsx` | Registration form + Google OAuth sign-up path via auth hook. |
| `404` | `app/not-found.tsx` | Not-found fallback page and route logging. |

## Authenticated Dashboard Pages

Dashboard routes are wrapped by `app/(authenticated)/layout.tsx` (sidebar, desktop/mobile nav, and main content shell).

| Route | File | Purpose |
|---|---|---|
| `/dashboard` | `app/(authenticated)/dashboard/page.tsx` | Overview cards and recent ideas; uses `getCurrentUserIdeasResults` and supports delete. |
| `/dashboard/submit` | `app/(authenticated)/dashboard/submit/page.tsx` | Multi-step idea form. Calls AI analysis action on submit; also has doc-matching preview action. |
| `/dashboard/results` | `app/(authenticated)/dashboard/results/page.tsx` | Completed/pending idea tabs, score details, reanalyze, delete, download report, navigate to full analysis. |
| `/dashboard/results/full-analysis/[ideaId]` | `app/(authenticated)/dashboard/results/full-analysis/[ideaId]/page.tsx` + `FullAnalysis.tsx` | Loads deep analysis for one idea, shows market/competitor/risk/funding/benchmark insights. |
| `/dashboard/settings` | `app/(authenticated)/dashboard/settings/page.tsx` | Profile updates, avatar upload, notification preferences, security actions, account delete path. |
| `/dashboard/startups-explore` | `app/(authenticated)/dashboard/startups-explore/page.tsx` | Browses enriched local startup intelligence cards from static dataset (`data.js`). |
| `/dashboard/med-assistant` | `app/(authenticated)/dashboard/med-assistant/page.tsx` | UI placeholder for future conversational assistant (no active backend calls). |
| `/dashboard/pitch-deck-gen` | `app/(authenticated)/dashboard/pitch-deck-gen/page.tsx` | UI placeholder for future pitch-deck generation module. |

## Utility/Test Page

| Route | File | Purpose |
|---|---|---|
| `/test` | `app/test/page.tsx` | Developer/test console for startup document ingestion/listing/embedding/store actions. |

## Shared Layout Components

- `app/layout.tsx`: global root layout, header/footer, auth/query providers, toaster.
- `app/header.tsx`: top nav, auth-aware menu, profile/logout controls.
- `app/footer.tsx`: footer links and branding.

## 3) Core Workflows

## A) Idea Submission and Initial AI Analysis

Entry point:

- Page: `app/(authenticated)/dashboard/submit/page.tsx`
- Form submit handler: `onSubmit`
- Primary action called: `createIdeaWithAnalysis` from `app/actions/ai-actions/ideaAnalysisCreationAndResults.ts`

Flow:

1. User completes multi-step form in `/dashboard/submit`.
2. `createIdeaWithAnalysis(idea)` validates auth with Supabase.
3. Inserts new row into `startup_ideas` with:
   - `status: 'pending'`
   - `fully_analyzed: false`
   - `full_analysis_done: false`
4. Calls internal helper `runAIAnalysis(ideaId, ideaData)`.
5. `runAIAnalysis` calls `generateIdeaAnalysis(ideaData)` from `generateIdeaAnalysisAI.ts`.
6. `generateIdeaAnalysis` builds a search query from idea text and calls `retrieveRelevantDocuments(searchQuery)`.
7. `retrieveRelevantDocuments`:
   - Calls `/api/embed` to generate embedding for query text.
   - Calls Supabase RPC `match_documents` (or env-defined function name) with `query_embedding`.
   - If RPC fails due missing `source_type` column path, falls back to client-side cosine similarity against `startup_documents.embedding`.
8. Retrieved docs are injected into AI prompt (`constructAnalysisPrompt`) and sent to LLM (Groq OpenAI-compatible endpoint).
9. Parsed AI output is validated and scores are clamped.
10. `runAIAnalysis` stores outputs into:
    - `scores`
    - `compliance_checks`
    - `ai_insights` (including competitors + recommendations JSON)
11. Updates `startup_ideas` to `status: 'processed'`, `fully_analyzed: true`.
12. Submit page redirects user to `/dashboard/results` on success.

## Optional Matching Preview in Submit Page

Before final submit, the page can call:

- `testActionforMatchingDocs(payload)` from `app/actions/ai-actions/testActionforMatchingDocs.ts`

This flow:

1. Builds query text from current form fields.
2. Calls `/api/embed` for embedding.
3. Calls Supabase RPC `match_documents`.
4. If RPC path fails for known missing-column case, computes local cosine similarity fallback.
5. Returns top matches for user preview.

## B) Results Page Load, Reanalyze, and Delete

Entry point:

- Page: `app/(authenticated)/dashboard/results/page.tsx`

Data load:

- Calls `getAllUserIdeaResults()` from `ideaAnalysisCreationAndResults.ts`.
- For each idea, helper `processIdeaResult` joins/parses:
  - `scores`
  - `ai_insights`
  - `compliance_checks`

Reanalyze:

- Triggered from pending tab via `reanalyzeIdea(ideaId)`.
- Deletes prior idea-specific analysis rows (`scores`, `compliance_checks`, `ai_insights`).
- Resets idea status, then re-runs `runAIAnalysis` pipeline.

Delete:

- Uses `deleteIdeaFully(ideaId)` from `app/actions/ideaDeletionFully.ts`.
- Removes idea and dependent records across many related tables.

## C) Report Generation and Download

Entry point:

- Results page action button: Download Report
- Calls wrapper `getOrCreateIdeaReportPDF(ideaId)` in `lib/api.ts`
- Which calls `getOrCreateReport(ideaId)` in `app/actions/report/reportActions.ts`

Flow:

1. Check if report row already exists for this idea.
2. If exists and owned by current user, return it.
3. If not, `generateReportForIdea(ideaId)` runs:
   - Verifies user ownership of idea.
   - Fetches full analysis object via `getFullIdeaAnalysisAI(ideaId)`.
   - Generates PDF bytes via `generatePDFBuffer(fullAnalysis)` from `reportPDFgenerator.ts`.
   - Uploads PDF to Supabase Storage bucket `reports`.
   - Creates DB row in `reports` table with public URL.
4. Frontend fetches report URL as blob and triggers browser download.

## D) Full Analysis AI Workflow (Deep Analysis)

Entry point:

- Page: `/dashboard/results/full-analysis/[ideaId]`
- Main query function: `getFullIdeaAnalysisAI(ideaId)` in `newIdeaAnalysisFull.ts`

Flow:

1. Load idea row from `startup_ideas`.
2. If `full_analysis_done` is false:
   - Call `runFullAIAnalysis(ideaId)`.
3. `runFullAIAnalysis` does:
   - `generateFullAnalysis(idea)` (LLM call using prompt + retrieved docs).
   - Validation via `validateFullAnalysis`.
   - Stores expanded outputs across many tables:
     - `competitor_analyses`
     - `healthcare_market_data`
     - `failure_analyses`
     - `success_analyses`
     - `regulatory_frameworks`
     - `market_trends`
     - `funding_sources`
     - `risk_profiles`
     - `strategic_recommendations`
     - `customer_segments`
     - `benchmark_data`
     - `detailed_analysis_reports`
   - Sets `startup_ideas.full_analysis_done = true`.
4. `getFullIdeaAnalysisAI` returns a normalized object for UI:
   - If analysis just ran, maps AI payload directly to UI shape.
   - Else reads existing records with `Promise.all` and parses JSON fields.

## E) Embedding + Retrieval Pipeline

Embedding API:

- Route: `app/api/embed/route.ts`
- Uses Azure-hosted OpenAI-compatible endpoint (`models.inference.ai.azure.com`)
- Model: `text-embedding-3-small`
- Input: `{ text }`
- Output: `{ embedding }`

Retrieval in analysis actions:

- `retrieveRelevantDocuments` and `testActionforMatchingDocs` both:
  - call `/api/embed`
  - query Supabase `match_documents` RPC
  - include fallback cosine-sim logic if RPC path is incompatible with current schema

Supabase retrieval target:

- Primary source table: `startup_documents`
- Expected vector field: `embedding`
- Expected metadata field usage: `source_type` (or fallback from metadata JSON)

## F) Startup Document Utility APIs

Routes:

- `GET /api/startup-docs` -> list documents and embeddings.
- `POST /api/startup-docs/embed` -> generate embedding for one doc by `id` or `dataId`.
- `POST /api/startup-docs/store` -> persist embedding back to `startup_documents`.
- `POST /api/startup-ingest` -> attempts to ingest startup docs via `ingestStartupDocuments`.

## 4) Authentication and Account Lifecycle

- OAuth callback: `app/(public)/auth/callback/route.ts`
  - exchanges auth code for session
  - upserts user row via service-role client
  - redirects to `/dashboard`

- Account deletion API: `app/api/account/delete/route.ts`
  - validates current session
  - deletes auth user via Supabase Admin API
  - attempts deletion from `users` table

## 5) Data Source Notes

- `startups-explore` does not query Supabase by default.
- It uses local enriched dataset export:
  - `startupDocumentsData` from `app/actions/ai-actions/data.js`

That dataset is transformed into scorecards/strengths/weaknesses/opportunities/threats for a research-style browsing UI.

## 6) Environment Variables You Need

At minimum for the AI and storage paths used here:

- `OPENAI_API_KEY` (Groq-compatible chat calls in analysis actions)
- `TOKEN_OPENAI_AZURE` (embedding API route)
- `NEXT_PUBLIC_APP_URL` (internal fetch target for embedding calls)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (OAuth upsert and account delete admin flows)
- Optional: `SUPABASE_RAG_MATCH_FUNCTION` (defaults to `match_documents`)

## 7) Known Caveats in Current Code

1. `app/api/startup-ingest/route.ts` imports `@/app/actions/ai-actions/ragServerAction`, but that file is not present in `app/actions/ai-actions` right now.
2. Some dashboard modules are intentionally non-functional placeholders:
   - `/dashboard/med-assistant`
   - `/dashboard/pitch-deck-gen`

## 8) Quick Function Call Chains

## Submit -> Initial analysis

`/dashboard/submit` -> `createIdeaWithAnalysis` -> `runAIAnalysis` -> `generateIdeaAnalysis` -> `retrieveRelevantDocuments` -> `/api/embed` + Supabase `match_documents` -> LLM -> write `scores/compliance_checks/ai_insights`.

## Results -> Report PDF

`/dashboard/results` -> `getOrCreateIdeaReportPDF` -> `getOrCreateReport` -> `generateReportForIdea` -> `getFullIdeaAnalysisAI` -> `generatePDFBuffer` -> upload to Supabase Storage -> report URL download.

## Full analysis page

`/dashboard/results/full-analysis/[ideaId]` -> `getFullIdeaAnalysisAI` -> (if needed) `runFullAIAnalysis` -> `generateFullAnalysis` -> store expanded tables -> render deep analysis UI.
