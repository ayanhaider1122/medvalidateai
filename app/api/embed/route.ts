import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const client = new OpenAI({
      baseURL: "https://models.inference.ai.azure.com",
      apiKey: process.env.TOKEN_OPENAI_AZURE
    });

    const { text } = await req.json();

    if (!text) {
      return NextResponse.json({ error: "No text provided" }, { status: 400 });
    }

    const response = await client.embeddings.create({
      model: "text-embedding-3-small",
      input: text
    });

    const embedding = response.data[0].embedding;

    return NextResponse.json({ embedding });

  } catch (err: any) {
    console.error("embed error", err);

    return NextResponse.json(
      { error: err.message || "Unknown error" },
      { status: 500 }
    );
  }
}