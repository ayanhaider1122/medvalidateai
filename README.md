# MedValidateAI - Healthcare Startup Validation Platform

An AI-powered web platform that helps founders validate healthcare startup ideas in Pakistan. MedValidateAI analyzes ideas against local market dynamics, regulatory considerations, and competitive landscapes, then delivers structured scores, insights, and downloadable reports.

## Live Demo
[MedValidateAI](https://medvalidateai.vercel.app) - Deployed on Vercel for instant access

## Features

### AI-Powered Idea Validation
- **Feasibility Scoring**: Generates quantitative scores for feasibility, compliance, market demand, cultural acceptance, cost viability, and readiness.
- **Pakistan-Aware Insights**: Tailors recommendations to local regulatory and market realities.
- **Competitor Analysis**: Suggests comparable solutions and positioning gaps.
- **Compliance Checks**: Highlights key DRAP/data privacy concerns with pass/fail guidance.

### Results & Reporting
- **Results Dashboard**: View all submitted ideas and their scores.
- **Full Analysis Page**: Deep-dive breakdown with market, risk, and funding insights.
- **PDF Report Generation**: Download shareable analysis reports.
- **Reanalyze & History**: Re-run analysis and keep idea history organized.

### Auth & User Management
- **Supabase Auth**: Email/password + Google OAuth.
- **Profile Settings**: Update name, avatar, and preferences.
- **Protected Routes**: Dashboard access via auth-aware middleware.

### Modern UI/UX
- **Responsive Layout**: Clean experience across desktop and mobile.
- **Dashboard Sidebar**: Collapsible navigation with quick access to features.
- **Accessible Components**: Built with Radix/shadcn UI and Tailwind CSS.

## Technology Stack

### Frontend
- **Next.js (App Router)**
- **React 19** + **TypeScript**
- **Tailwind CSS 4**
- **Radix UI / shadcn UI**
- **Lucide React**
- **React Query**

### Backend & AI
- **Supabase** (PostgreSQL, Auth, Storage, RLS)
- **Groq API** via OpenAI-compatible SDK (LLM analysis)
- **Embedding API Route** using Azure OpenAI-compatible endpoint

### Tooling
- **ESLint**
- **Zod** + **React Hook Form**
- **PDFKit / pdf-lib** for report generation

## Project Structure

```
 medvalidate/
|-- app/
|   |-- (public)/            # Public marketing/auth pages
|   |-- (authenticated)/     # Dashboard and protected pages
|   |-- api/                 # API routes (embedding, docs, account)
|   |-- layout.tsx           # Root layout
|   |-- page.tsx             # Landing page
|   |-- header.tsx           # Global header
|   `-- footer.tsx           # Global footer
|-- actions/                 # Server actions (AI, reports, auth)
|-- components/              # Shared UI components
|-- hooks/                   # Custom hooks (auth, mobile)
|-- lib/                     # Utilities and Supabase helpers
|-- providers/               # React Query provider
|-- public/                  # Static assets
|-- types/                   # Shared TypeScript types
`-- help.md                  # Detailed architecture/workflows
```

## Getting Started

### Prerequisites
- Node.js 18+
- PNPM or npm
- Supabase project (Auth, Database, Storage)
- Groq API key (LLM analysis)
- Azure OpenAI-compatible embedding token

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/medvalidateai.git
cd  medvalidateai
```

2. **Install dependencies**
```bash
pnpm install
```

3. **Configure environment variables**
Create a `.env.local` file in the project root:
```env
# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# LLM (Groq API via OpenAI-compatible SDK)
OPENAI_API_KEY=your_groq_api_key

# Embeddings (Azure OpenAI-compatible endpoint)
TOKEN_OPENAI_AZURE=your_azure_embedding_token

# Optional: override default match function
SUPABASE_RAG_MATCH_FUNCTION=match_documents
```

4. **Run the development server**
```bash
pnpm dev
```

5. **Open the app**
Navigate to `http://localhost:3000`.

## How It Works

### 1) Idea Submission Pipeline
```
Submit Idea -> Server Action -> LLM Analysis -> Supabase Storage
```
- `createIdeaWithAnalysis` stores the idea.
- `generateIdeaAnalysis` calls Groq LLM with Pakistan-specific prompts.
- Results are saved across `scores`, `ai_insights`, and `compliance_checks`.

### 2) Full Analysis Pipeline
```
Full Analysis Page -> Deep AI Analysis -> Multi-table Storage
```
The full analysis stores extended insights across multiple tables like
`market_trends`, `funding_sources`, `risk_profiles`, and more.

### 3) Report Generation
```
Results Page -> PDF Generation -> Supabase Storage -> Download
```
PDFs are generated on-demand and stored in Supabase Storage.

## Key Routes

### Public
- `/` - Landing page
- `/about` - About the project
- `/contact` - Contact page
- `/login` - Sign in
- `/register` - Sign up

### Dashboard (Authenticated)
- `/dashboard` - Overview
- `/dashboard/submit` - Submit an idea
- `/dashboard/results` - Analysis results
- `/dashboard/results/full-analysis/[ideaId]` - Deep analysis
- `/dashboard/settings` - Profile and preferences
- `/dashboard/startups-explore` - Browse startup cards

## API Routes

- `POST /api/embed` - Generate embeddings for search queries
- `GET /api/startup-docs` - List startup documents
- `POST /api/startup-docs/embed` - Embed a startup doc
- `POST /api/startup-docs/store` - Store embeddings
- `POST /api/startup-ingest` - Ingest startup docs
- `POST /api/account/delete` - Delete user account

## Testing & Scripts

```bash
pnpm lint
pnpm build
pnpm start
```

## Known Caveats
- `app/api/startup-ingest/route.ts` references `ragServerAction`, which is currently missing.
- `/dashboard/med-assistant` and `/dashboard/pitch-deck-gen` are placeholders.

## Contributing
1. Fork the repo
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m "Add amazing feature"`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License
This project is licensed under the MIT License.

## Acknowledgments
- **Groq** for low-latency LLM inference
- **Supabase** for database, auth, and storage
- **Next.js** for the App Router framework

---

**Built for Pakistan-focused healthcare innovation**
