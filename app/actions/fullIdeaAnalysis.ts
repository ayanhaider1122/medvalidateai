'use server'

import { supabaseServer } from '@/lib/supabase/server'
import { CompetitorAnalysis, CustomerSegment, DetailedReport, FailureCase, FundingSource, RiskProfile,   SuccessCase } from './TYPES_FULLANALYSIS'

// ---------------------------
// Types
// ---------------------------
export type IdeaStatus = 'pending' | 'processed'

export interface StartupIdeaBase {
  id?: string
  user_id: string
  title: string
  description: string
  domain: string
  subdomain: string
  problem_statement: string
  target_audience: string
  unique_value_proposition: string
  category: string
  stage: string
  team_size?: string
  funding_needed?: string
  status?: IdeaStatus
  submitted_at?: string
}

export interface StartupIdea extends StartupIdeaBase {
  id: string
  submitted_at: string
}



// ---------------------------
// Compute demo scores
// ---------------------------




export interface FullIdeaAnalysis {
  idea: StartupIdea
  competitors: any[]
  marketData: any | null
  failureCases: any[]
  successCases: any[]
  regulatoryItems: any[]
  marketTrends: any[]
  fundingSources: any[]
  risks: any[]
  aiInsights: any[]
  strategicRecommendations: any[]
  customerSegments: any[]
  benchmarks: any[]
  detailedReports: any[]
}

