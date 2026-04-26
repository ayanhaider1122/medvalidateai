import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = await supabaseServer();

    const { id, dataId, embedding }: { id?: string | number; dataId?: string; embedding?: number[] } = await req.json();

    if (!embedding || !Array.isArray(embedding) || embedding.length === 0) {
      return NextResponse.json({ error: "embedding array is required" }, { status: 400 });
    }
    if (!id && !dataId) {
      return NextResponse.json({ error: "id or dataId is required" }, { status: 400 });
    }

    const updateQuery = supabase.from("startup_documents").update({ embedding });

    if (id) {
      updateQuery.eq("id", id);
    } else if (dataId) {
      updateQuery.eq("metadata->>dataId", dataId);
    }

    const { error } = await updateQuery;
    if (error) throw error;

    return NextResponse.json({ stored: true });
  } catch (err: any) {
    console.error("startup-docs/store error", err);
    return NextResponse.json(
      { error: err?.message || "Failed to store embedding" },
      { status: 500 }
    );
  }
}
