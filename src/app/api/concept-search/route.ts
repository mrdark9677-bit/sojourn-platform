import { NextResponse } from "next/server";
import { runConceptSearch } from "@/lib/ai-engine";
import { getAuthContext } from "@/lib/auth";

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  const body = (await req.json().catch(() => ({}))) as {
    query?: string;
    region?: string;
    category?: string;
  };

  const result = await runConceptSearch({
    query: body.query || "",
    region: body.region || "All",
    category: body.category || "All",
    userId: ctx.user?.id ?? null,
  });

  return NextResponse.json(result);
}

export async function GET(req: Request) {
  const ctx = await getAuthContext();
  const { searchParams } = new URL(req.url);
  const result = await runConceptSearch({
    query: searchParams.get("q") || "",
    region: searchParams.get("region") || "All",
    category: searchParams.get("category") || "All",
    userId: ctx.user?.id ?? null,
  });
  return NextResponse.json(result);
}
