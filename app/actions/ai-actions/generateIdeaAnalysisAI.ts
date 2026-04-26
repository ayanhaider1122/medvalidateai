
'use server'

import OpenAI from "openai";
import { StartupIdeaBase } from "../fullIdeaAnalysis";
import { supabaseServer } from "@/lib/supabase/server";



// const EMBEDDING_MODEL =
//   process.env.GROQ_EMBEDDING_MODEL ||
//   process.env.EMBEDDING_MODEL ||
//   "text-embedding-3-small";

export interface RetrievedDocument {
  content: string;
  source_type: string;
}

interface EmbedResponse {
  embedding?: number[];
  error?: string;
}

// Define the structure of AI-generated analysis
export interface AIIdeaAnalysis {
  scores: {
    feasibility: number;
    compliance_score: number;
    market_demand: number;
    cultural_acceptance: number;
    cost_viability: number;
    readiness_score: number;
  };
  compliance_checks: Array<{
    rule_name: string;
    rule_description: string;
    passed: boolean;
    recommendations?: string;
  }>;
  ai_insights: {
    market_size: string;
    growth_rate: string;
    target_potential: string;
    key_risks: string[];
    competitive_advantages: string[];
    regulatory_considerations: string[];
  };
  competitors: Array<{
    name: string;
    strength: string;
    weakness?: string;
    market_position?: string;
  }>;
  recommendations: string[];
}

/**
 * Retrieves top-K relevant documents from Supabase using pgvector similarity search.
 * Returns only content and source_type fields for prompt injection.
 * Frontend usage: indirect via createIdeaWithAnalysis in app/(authenticated)/dashboard/submit/page.tsx and full-analysis flows.
 */
export async function retrieveRelevantDocuments(
  query: string
): Promise<RetrievedDocument[]> {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    return [];
  }

  const supabase = await supabaseServer();

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

  // Generate embedding using the same shape as testAction
  const embeddingRes = await fetch(`${baseUrl}/api/embed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: trimmedQuery }),
  })

  if (!embeddingRes.ok) {
    const body = await embeddingRes.json().catch(() => ({}))
    console.error('retrieval: embed API failed', { status: embeddingRes.status, body })
    return []
  }

  const embedData: EmbedResponse = await embeddingRes.json()
  const embedding: number[] | undefined = embedData?.embedding

  if (!embedding || !Array.isArray(embedding) || embedding.length === 0) {
    console.error('retrieval: invalid embedding', { hasEmbedding: !!embedding, length: embedding?.length })
    return []
  }

  console.log('retrieval: embedding len', embedding.length, 'sample', embedding.slice(0, 6))

  const matchFunctionName = process.env.SUPABASE_RAG_MATCH_FUNCTION || 'match_documents'

  const { data, error } = await supabase.rpc(matchFunctionName, {
    query_embedding: embedding,
    match_count: 5,
  })

  if (error) {
    console.error('retrieval: match_documents error', error)

    const isMissingColumn = error.code === '42703' || (error.message || '').toLowerCase().includes('source_type')
    if (!isMissingColumn) {
      return []
    }

    console.warn('retrieval: falling back to local similarity because RPC failed (missing column)')

    const { data: docs, error: fetchErr } = await supabase
      .from('startup_documents')
      .select('id, content, metadata, embedding')
      .not('embedding', 'is', null)

    if (fetchErr) {
      console.error('retrieval: fallback fetch error', fetchErr)
      return []
    }

    console.log('retrieval: fallback docs fetched', (docs || []).length)

    const dimCounts: Record<string, number> = {}
      ; (docs || []).forEach((d: any) => {
        const len = Array.isArray(d.embedding) ? d.embedding.length : 0
        dimCounts[len] = (dimCounts[len] || 0) + 1
      })
    console.log('retrieval: fallback embedding dimension counts', dimCounts)
    const sampleNonMatching = (docs || []).find((d: any) => Array.isArray(d.embedding) && d.embedding.length !== embedding.length)
    if (sampleNonMatching) {
      console.log('retrieval: sample non-matching dim', Array.isArray(sampleNonMatching.embedding) ? sampleNonMatching.embedding.length : null, 'id', sampleNonMatching.id)
    }

    const safeDocs = (docs || []).filter((d: any) => Array.isArray(d.embedding) && d.embedding.length === embedding.length)

    console.log('retrieval: fallback docs with matching dim', safeDocs.length)

    const scored = safeDocs.map((d: any) => ({
      id: d.id,
      content: d.content as string,
      source_type: (d.metadata as any)?.source_type || 'unknown',
      similarity: cosineSim(embedding, d.embedding as number[]),
    }))

    const top = scored.sort((a, b) => (b.similarity ?? -1) - (a.similarity ?? -1)).slice(0, 5)
    if (top[0]) {
      console.log('retrieval: top fallback similarity', top[0].similarity, 'id', top[0].id)
    }

    return top
      .filter((d) => typeof d.content === 'string' && d.content.trim().length > 0)
      .map((d) => ({ content: d.content, source_type: d.source_type }))
  }

  if (!data || !Array.isArray(data)) {
    return []
  }

  const rows = (data as any[]).slice(0, 5)
  if (rows[0]) {
    console.log('retrieval: first match keys', Object.keys(rows[0]))
  }

  return rows
    .map((row) => {
      const content = typeof row.content === 'string' ? row.content : ''
      const sourceType = typeof row.source_type === 'string'
        ? row.source_type
        : typeof row.metadata?.source_type === 'string'
          ? row.metadata.source_type
          : 'unknown'

      return { content, source_type: sourceType } as RetrievedDocument
    })
    .filter((doc) => doc.content.trim().length > 0)
}
/**
 * Generates comprehensive AI-powered analysis for a startup idea
 * Returns structured data ready for database insertion
 * Frontend usage: indirect via createIdeaWithAnalysis in app/(authenticated)/dashboard/submit/page.tsx.
 */
export async function generateIdeaAnalysis(idea: StartupIdeaBase): Promise<AIIdeaAnalysis> {
  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: "https://api.groq.com/openai/v1",
  });
  const searchParts: string[] = [];

  if (idea.description) searchParts.push(idea.description);
  if (idea.problem_statement) searchParts.push(idea.problem_statement);
  if (idea.category) searchParts.push(idea.category);

  const searchQuery = searchParts.join(" \n\n");

  let retrievedDocs = await retrieveRelevantDocuments(searchQuery) || undefined;

  const prompt = constructAnalysisPrompt(idea, retrievedDocs || []);

  const response = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile", // or "mixtral-8x7b-32768"
    messages: [
      {
        role: "system",
        content: `You are an expert healthcare startup analyst specializing in the Pakistani/South Asian medical technology market. 
You analyze healthcare startup ideas with deep knowledge of:
- DRAP (Drug Regulatory Authority of Pakistan) regulations
- Pakistani healthcare infrastructure and market dynamics
- Cultural factors affecting healthcare adoption in Pakistan
- Funding landscape for healthcare startups in the region
- Technical feasibility of medical solutions

Your analysis must be realistic, data-driven, and culturally informed.
CRITICAL: You MUST respond ONLY with valid JSON. No markdown, no code blocks, no explanations—just pure JSON.`
      },
      {
        role: "user",
        content: prompt
      }
    ],
    temperature: 0.7,
    response_format: { type: "json_object" }
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error("No response from AI");
  }

  // Parse and validate the response
  const analysis = JSON.parse(content) as AIIdeaAnalysis;

  // Validate and clamp scores
  analysis.scores = validateScores(analysis.scores);

  return analysis;
}

/**
 * Constructs a detailed prompt for AI analysis
 * Frontend usage: internal helper for generateIdeaAnalysis in this file only.
 */
function constructAnalysisPrompt(
  idea: StartupIdeaBase,
  retrievedDocs: RetrievedDocument[]
): string {
  const relevantDataSection =
    retrievedDocs.length === 0
      ? `RELEVANT DATA (FOR CONTEXT ONLY):\nNo relevant prior documents found.\n`
      :
      "RELEVANT DATA (FOR CONTEXT ONLY):\n" +
      retrievedDocs
        .slice(0, 5)
        .map(
          (doc, index) =>
            `Doc ${index + 1} [${doc.source_type}]: ${doc.content}`
        )
        .join("\n") +
      "\n";

  return `Analyze the following healthcare startup idea for the Pakistani market and return a comprehensive, realistic analysis.

You MUST return ONLY a valid JSON object. No markdown, no explanations, no extra text.

STARTUP IDEA:
- Title: ${idea.title}
- Description: ${idea.description}
- Problem Statement: ${idea.problem_statement || "Not specified"}
- Target Audience: ${idea.target_audience || "Not specified"}
- Unique Value Proposition: ${idea.unique_value_proposition || "Not specified"}
- Category: ${idea.category || "Not specified"}
- Stage: ${idea.stage || "Not specified"}
- Team Size: ${idea.team_size || "Not specified"}
- Funding Needed: ${idea.funding_needed || "Not specified"}
- Domain: ${idea.domain || "Healthcare"}
- Subdomain: ${idea.subdomain || "General"}

${relevantDataSection}

RETURN JSON WITH EXACT STRUCTURE:

{
  "scores": {
    "feasibility": <number 0-100>,
    "compliance_score": <number 0-100>,
    "market_demand": <number 0-100>,
    "cultural_acceptance": <number 0-100>,
    "cost_viability": <number 0-100>,
    "readiness_score": <number 0-100, average of above five>
  },

  "compliance_checks": [
    {
      "rule_name": "DRAP Regulatory Approval",
      "rule_description": "<Assessment specific to this idea>",
      "passed": <true|false>,
      "recommendations": "<Concrete action items>"
    },
    {
      "rule_name": "Data Privacy & Security (PECA 2016)",
      "rule_description": "<Data handling and privacy assessment>",
      "passed": <true|false>,
      "recommendations": "<Compliance requirements>"
    },
    {
      "rule_name": "Medical Practice Licensing",
      "rule_description": "<Practitioner or facility licensing needs>",
      "passed": <true|false>,
      "recommendations": "<Licensing steps or N/A>"
    },
    {
      "rule_name": "Clinical Trial Requirements",
      "rule_description": "<Clinical validation needs if applicable>",
      "passed": <true|false>,
      "recommendations": "<Trial requirements or N/A>"
    }
  ],

  "ai_insights": {
    "market_size": "<Pakistan-specific estimate with numbers>",
    "growth_rate": "<Projected CAGR with timeframe and reasoning>",
    "target_potential": "<Clear target segment analysis>",
    "key_risks": [
      "<Risk specific to this idea>",
      "<Second risk>",
      "<Third risk>"
    ],
    "competitive_advantages": [
      "<Advantage in Pakistani context>",
      "<Second advantage>",
      "<Third advantage>"
    ],
    "regulatory_considerations": [
      "<Key regulatory consideration>",
      "<Second consideration>",
      "<Third consideration>"
    ]
  },

  "competitors": [
    {
      "name": "<Actual competitor operating in Pakistan>",
      "strength": "<Specific strength>",
      "weakness": "<Gap or weakness>",
      "market_position": "<Leader | Challenger | Niche>"
    },
    {
      "name": "<Second competitor>",
      "strength": "<Strength>",
      "weakness": "<Weakness>",
      "market_position": "<Position>"
    },
    {
      "name": "<Third competitor>",
      "strength": "<Strength>",
      "weakness": "<Weakness>",
      "market_position": "<Position>"
    }
  ],

  "recommendations": [
    "<Actionable recommendation based on analysis>",
    "<Second actionable step>",
    "<Third actionable step>",
    "<Immediate next step based on startup stage>"
  ]
}

ANALYSIS RULES:
- Be realistic; do not inflate scores
- Account for Pakistan-specific constraints (infrastructure, internet access, payments)
- Consider cultural factors (gender-sensitive care, family involvement, trust in digital health)
- Assess DRAP requirements accurately
- Reflect the local funding landscape (VCs, grants, bootstrapping)
- Use real competitors where possible
- Recommendations must be concrete and executable
- Use RELEVANT DATA only as supporting context
- Do NOT fabricate facts not present in RELEVANT DATA or the startup idea
- If RELEVANT DATA is insufficient, state conservative assumptions
- Maintain Pakistan-specific analysis
- Return ONLY the JSON object as valid JSON
- Do NOT reference documents explicitly in the output

Return ONLY the JSON object.
You must assume the current date is ${new Date().toISOString().split('T')[0]}.
If exact figures are uncertain, provide conservative estimates and explicitly signal assumptions.
`;
}

/**
 * Validates and clamps scores to 0-100 range
 * Frontend usage: internal helper for generateIdeaAnalysis in this file only.
 */
function validateScores(scores: AIIdeaAnalysis['scores']): AIIdeaAnalysis['scores'] {
  const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)));

  return {
    feasibility: clamp(scores.feasibility || 50),
    compliance_score: clamp(scores.compliance_score || 50),
    market_demand: clamp(scores.market_demand || 50),
    cultural_acceptance: clamp(scores.cultural_acceptance || 50),
    cost_viability: clamp(scores.cost_viability || 50),
    readiness_score: clamp(scores.readiness_score || 50)
  };
}

/**
 * Computes cosine similarity for embedding fallback retrieval ranking.
 * Frontend usage: internal helper for retrieveRelevantDocuments in this file only.
 */
function cosineSim(a: number[], b: number[]) {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    const va = a[i]
    const vb = b[i]
    dot += va * vb
    na += va * va
    nb += vb * vb
  }
  if (!na || !nb) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

/**
 * Example usage:
 * 
 * const idea = {
 *   title: "AI-Powered Mental Health Chatbot",
 *   description: "Urdu/English chatbot for mental health support",
 *   category: "mental-health",
 *   target_audience: "Young adults 18-35",
 *   stage: "idea",
 *   funding_needed: "under-1m"
 * };
 * 
 * const analysis = await generateIdeaAnalysis(idea);
 * // Insert analysis.scores into scores table
 * // Insert analysis.compliance_checks into compliance_checks table
 * // Insert analysis.ai_insights into ai_insights table
 */
