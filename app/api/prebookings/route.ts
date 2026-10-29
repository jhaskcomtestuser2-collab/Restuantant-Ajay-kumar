import { NextResponse } from "next/server";
import { requireStaff, authErrorStatus } from "@/lib/auth";
import { createPrebooking, getPrebookings } from "@/lib/mongo-store";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  PrebookingValidationError,
  prebookingStatuses,
  validatePrebookingInput,
} from "@/lib/prebooking";
import type { PrebookingStatus } from "@/lib/types";

export async function GET(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const params = new URL(request.url).searchParams;
    const rawStatus = params.get("status");
    const status = rawStatus && prebookingStatuses.includes(rawStatus as PrebookingStatus)
      ? rawStatus as PrebookingStatus
      : undefined;
    if (rawStatus && !status) {
      return NextResponse.json({ error: "Invalid pre-booking status." }, { status: 400 });
    }
    const requestedLimit = Number(params.get("limit") || 50);
    const limit = Number.isFinite(requestedLimit) ? Math.min(100, Math.max(1, Math.floor(requestedLimit))) : 50;
    const prebookings = await getPrebookings({ status, limit, before: params.get("before") || undefined });
    return NextResponse.json({
      prebookings,
      next_cursor: prebookings.length === limit ? prebookings.at(-1)?.created_at ?? null : null,
    });
  } catch (error) {
    console.error("Failed to list pre-bookings", { error: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to list pre-bookings." },
      { status: authErrorStatus(error, 500) },
    );
  }
}

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(`prebookings:${getClientIp(request)}`, { limit: 5, windowMs: 60 * 60 * 1000 });
  if (!rateLimit.success) {
    return NextResponse.json(
      { error: "Too many booking attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds ?? 60) } },
    );
  }

  try {
    const input = validatePrebookingInput(await request.json());
    const prebooking = await createPrebooking(input);
    return NextResponse.json({ prebooking }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid booking request." }, { status: 400 });
    }
    if (error instanceof PrebookingValidationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Failed to create pre-booking", { error: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json({ error: "Could not save the booking. Please try again." }, { status: 500 });
  }
}
