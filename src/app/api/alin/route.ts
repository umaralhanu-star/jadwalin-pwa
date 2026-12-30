import { NextRequest, NextResponse } from "next/server";
import { AlinRequestBody, runAlinCompletion } from "@/lib/alin/engine";

export async function POST(req: NextRequest) {
  let body: AlinRequestBody;
  try {
    body = (await req.json()) as AlinRequestBody;
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const result = await runAlinCompletion(body);
  return NextResponse.json(result);
}
