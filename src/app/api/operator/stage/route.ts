import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import {
  getStageState,
  refreshStageResults,
  resetStage,
  setStageShowAllRanks,
  skipStageToResults,
  startStageAnnouncement,
  updateStageConfig,
} from "@/lib/stage-store";

export const dynamic = "force-dynamic";

const stageActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_config"),
    countdownSeconds: z.number().int().min(0).max(120).optional(),
    revealDurationMs: z.number().int().min(1000).max(10000).optional(),
  }),
  z.object({
    action: z.literal("start"),
    countdownSeconds: z.number().int().min(0).max(120).optional(),
    revealDurationMs: z.number().int().min(1000).max(10000).optional(),
  }),
  z.object({
    action: z.literal("show_results"),
  }),
  z.object({
    action: z.literal("toggle_all_ranks"),
    showAllRanks: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("refresh_results"),
  }),
  z.object({
    action: z.literal("reset"),
  }),
]);

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  return NextResponse.json(
    {
      ...getStageState(),
      serverNow: Date.now(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function POST(request: NextRequest) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON tidak valid." }, { status: 400 });
  }

  const parsed = stageActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Perintah panggung tidak valid.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const payload = parsed.data;

  switch (payload.action) {
    case "set_config": {
      const state = updateStageConfig({
        countdownSeconds: payload.countdownSeconds,
        revealDurationMs: payload.revealDurationMs,
      });
      return NextResponse.json(
        { ...state, serverNow: Date.now() },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    case "start": {
      const result = await startStageAnnouncement({
        countdownSeconds: payload.countdownSeconds,
        revealDurationMs: payload.revealDurationMs,
      });
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json(
        { ...result.state, serverNow: Date.now() },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    case "show_results": {
      const state = skipStageToResults();
      return NextResponse.json(
        { ...state, serverNow: Date.now() },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    case "toggle_all_ranks": {
      const state = setStageShowAllRanks(payload.showAllRanks);
      return NextResponse.json(
        { ...state, serverNow: Date.now() },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    case "refresh_results": {
      const result = await refreshStageResults();
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json(
        { ...result.state, serverNow: Date.now() },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    case "reset": {
      const state = resetStage();
      return NextResponse.json(
        { ...state, serverNow: Date.now() },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
  }
}
