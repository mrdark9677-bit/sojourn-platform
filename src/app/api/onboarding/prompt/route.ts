import { NextResponse } from "next/server";
import { buildSojournPrompt } from "@/lib/ai-engine";
import { getAuthContext } from "@/lib/auth";

export async function GET() {
  const ctx = await getAuthContext();
  const prompt = buildSojournPrompt(ctx.user?.full_name);
  return NextResponse.json({ prompt });
}
