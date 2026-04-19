import { NextResponse } from "next/server";

import type { ApiResponse } from "@/lib/types";
import type { PolyTrade } from "@/lib/watcher";
import type { CopyConfig } from "@/lib/executor";
import { executeCopyTrade, getUsdcBalance } from "@/lib/executor";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { trade: PolyTrade; config: CopyConfig };
    const balance = await getUsdcBalance();
    const result = await executeCopyTrade(body.trade, balance, body.config);
    const payload: ApiResponse<{ result: typeof result }> = { success: true, data: { result } };
    return NextResponse.json(payload);
  } catch (e) {
    const payload: ApiResponse<never> = {
      success: false,
      error: e instanceof Error ? e.message : "Trade failed",
    };
    return NextResponse.json(payload, { status: 500 });
  }
}

