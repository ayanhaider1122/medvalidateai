import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = await supabaseServer();

    const { id, dataId }: { id?: string | number; dataId?: string } = await req.json();

    if (!id && !dataId) {
      return NextResponse.json({ error: "id or dataId is required" }, { status: 400 });
    }

    const query = supabase
      .from("startup_documents")
      .select("id, content, metadata")
      .limit(1);

    if (id) {
      query.eq("id", id);
    } else if (dataId) {
      query.eq("metadata->>dataId", dataId);
    }

    const { data, error } = await query.single();
    if (error) throw error;

    const content = data?.content;
    if (!content) {
      return NextResponse.json({ error: "Document content not found" }, { status: 404 });
    }

    // Call internal embed API to keep model details centralized
    const embedRes = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: content }),
    });

    if (!embedRes.ok) {
      const body = await embedRes.json().catch(() => ({}));
      throw new Error(body?.error || `Embed API failed (${embedRes.status})`);
    }

    const embedData = await embedRes.json();

    return NextResponse.json({ embedding: embedData.embedding, id: data.id, dataId: data?.metadata?.dataId });
  } catch (err: any) {
    console.error("startup-docs/embed error", err);
    return NextResponse.json(
      { error: err?.message || "Failed to generate embedding" },
      { status: 500 }
    );
  }
}
