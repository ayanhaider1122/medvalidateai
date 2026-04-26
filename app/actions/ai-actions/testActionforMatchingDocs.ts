'use server'

import { supabaseServer } from '@/lib/supabase/server'

export interface IdeaMatchPayload {
  title?: string
  description?: string
  problem_statement?: string
  target_audience?: string
  unique_value_proposition?: string
  category?: string
  domain?: string
  stage?: string
}

export interface MatchedDoc {
  id: number
  content: string
  metadata?: Record<string, any>
  similarity?: number | null
}

interface EmbedResponse {
  embedding?: number[]
  error?: string
}

/**
 * Embeds a draft startup idea and returns top matching startup documents by vector similarity.
 * Frontend usage: app/(authenticated)/dashboard/submit/page.tsx.
 */
export async function testActionforMatchingDocs(payload: IdeaMatchPayload) {
  const supabase = await supabaseServer()

  console.log('\n\n ---------------------------------------------------------TEST ACTION MATC DOCS \N\Nmatch: payload keys', Object.keys(payload).filter((k) => (payload as any)[k]))

  const parts = [
    payload.title,
    payload.description,
    payload.problem_statement,
    payload.target_audience,
    payload.unique_value_proposition,
  ].filter(Boolean)

  const queryText = parts.join('\n\n').trim()
  if (!queryText) {
    console.warn('match: empty query text')
    return { matches: [], error: 'No content to embed' }
  }

  console.log('match: query length', queryText.length, 'sample', queryText.slice(0, 160))

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

  const embedRes = await fetch(`${baseUrl}/api/embed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: queryText }),
  })

  if (!embedRes.ok) {
    const body = await embedRes.json().catch(() => ({}))
    console.error('match: embed API failed', { status: embedRes.status, body })
    return { matches: [], error: body?.error || 'Embed API failed' }
  }
  type EmbedRes = { embedding?: number[]; error?: string }
  const embedData: EmbedRes = await embedRes.json()
  console.log("\n\n ",{embedData},"\n\n")
  const embedding: number[] | undefined = embedData?.embedding
  if (!embedding || !Array.isArray(embedding) || embedding.length === 0) {
    console.error('match: invalid embedding', { hasEmbedding: !!embedding, length: embedding?.length })
    return { matches: [], error: 'Invalid embedding returned' }
  }

  console.log('match: embedding length', embedding.length)
  console.log('match: embedding sample', embedding.slice(0, 8))

  const matchFn = 'match_documents'

  const { data, error } = await supabase.rpc(matchFn, {
    query_embedding: embedding,
    match_count: 5,
  })

  if (error) {
    console.error('match_documents error', error)

    // Fallback: if the RPC references a missing column (e.g., source_type), compute similarity in app layer
    const isMissingColumn = error.code === '42703' || (error.message || '').toLowerCase().includes('source_type')
    if (!isMissingColumn) {
      return { matches: [], error: error.message || 'Match query failed' }
    }

    console.warn('match: falling back to local similarity because RPC failed (missing column)')

    const { data: docs, error: fetchErr } = await supabase
      .from('startup_documents')
      .select('id, content, metadata, embedding')
      .not('embedding', 'is', null)

    if (fetchErr) {
      console.error('match: fallback fetch error', fetchErr)
      return { matches: [], error: fetchErr.message || 'Fallback fetch failed' }
    }

    console.log('match: fallback docs fetched', (docs || []).length)

    // Inspect embedding dimensions to debug mismatches
    const dimCounts: Record<string, number> = {}
    ;(docs || []).forEach((d: any) => {
      const len = Array.isArray(d.embedding) ? d.embedding.length : 0
      dimCounts[len] = (dimCounts[len] || 0) + 1
    })
    console.log('match: fallback embedding dimension counts', dimCounts)
    const sampleNonMatching = (docs || []).find((d: any) => Array.isArray(d.embedding) && d.embedding.length !== embedding.length)
    if (sampleNonMatching) {
      console.log('match: sample non-matching dim', Array.isArray(sampleNonMatching.embedding) ? sampleNonMatching.embedding.length : null, 'id', sampleNonMatching.id)
    }

    const safeDocs = (docs || []).filter((d: any) => Array.isArray(d.embedding) && d.embedding.length === embedding.length)

    console.log('match: fallback docs with matching dim', safeDocs.length)

    const withScores = safeDocs.map((d: any) => {
      const sim = cosineSim(embedding, d.embedding as number[])
      return {
        id: d.id,
        content: d.content,
        metadata: d.metadata,
        similarity: sim,
      } as MatchedDoc
    })

    const top = withScores.sort((a, b) => (b.similarity ?? -1) - (a.similarity ?? -1)).slice(0, 5)
    console.log('match: fallback rows returned', top.length)
    if (top[0]) {
      console.log('match: top similarity', top[0].similarity, 'top id', top[0].id)
    }

    return { matches: top }
  }

  console.log('match: rows returned', (data || []).length)
  if (data && data[0]) {
    console.log('match: first row keys', Object.keys(data[0]))
    console.log('match: first row similarity', (data[0] as any).similarity ?? (data[0] as any).score ?? null)
  }

  const matches = (data || []).map((row: any) => ({
    id: row.id,
    content: row.content,
    metadata: row.metadata,
    similarity: row.similarity ?? row.score ?? null,
  })) as MatchedDoc[]

  console.log("\n\n ---------------------------------------------------------TEST ACTION MATC DOCS \N\N")
  return { matches }
}

/**
 * Computes cosine similarity for two embedding vectors used in local fallback ranking.
 * Frontend usage: internal helper for testActionforMatchingDocs in this file only.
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
