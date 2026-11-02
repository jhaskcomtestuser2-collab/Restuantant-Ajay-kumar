import { NextResponse } from "next/server";
import { requireStaff, authErrorStatus } from "@/lib/auth";
import { recordPrebookingPayment, updatePrebookingStatus } from "@/lib/mongo-store";
import { PrebookingValidationError, prebookingStatuses } from "@/lib/prebooking";
import type { PaymentMethod, PrebookingStatus } from "@/lib/types";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireStaff(request, ["manager"]);
    const { id } = await context.params;
    const body = await request.json() as { status?: unknown; action?: unknown; amount?: unknown; method?: unknown; kind?: unknown; note?: unknown };
    if (body.action === "payment") {
      const method = body.method as PaymentMethod;
      if (!(["cash", "upi", "card"] as PaymentMethod[]).includes(method)) return NextResponse.json({ error: "Select a valid payment method." }, { status: 400 });
      return NextResponse.json({ prebooking: await recordPrebookingPayment(id, { amount: body.amount, method, kind: body.kind === "refund" ? "refund" : "payment", note: body.note }) });
    }
    const status = String(body.status ?? "") as PrebookingStatus;
    if (!prebookingStatuses.includes(status) || status === "pending") {
      return NextResponse.json({ error: "Select a valid next status." }, { status: 400 });
    }
    const prebooking = await updatePrebookingStatus(id, status);
    return NextResponse.json({ prebooking });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid update request." }, { status: 400 });
    }
    if (error instanceof PrebookingValidationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Failed to update pre-booking", { error: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update pre-booking." },
      { status: authErrorStatus(error, 500) },
    );
  }
}
