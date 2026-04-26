import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await supabaseServer();

    const { data, error } = await supabase
      .from("startup_documents")
      .select("id, content, metadata, embedding")
      .order("id", { ascending: true });

    if (error) throw error;

    return NextResponse.json({ documents: data ?? [] });
  } catch (err: any) {
    console.error("startup-docs/list error", err);
    return NextResponse.json(
      { error: err?.message || "Failed to fetch startup documents" },
      { status: 500 }
    );
  }
}
