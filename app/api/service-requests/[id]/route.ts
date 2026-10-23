import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { updateServiceRequestStatus } from "@/lib/mongo-store";
import type { ServiceRequestStatus } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    // BUG-025: Service request status updates require authenticated staff
    await requireStaff(request, ["manager", "kitchen"]);

    const { id } = await context.params;
    const body = await request.json();
    const { status } = body;
    const validStatuses: ServiceRequestStatus[] = ["pending", "acknowledged", "resolved", "cancelled"];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
    }

    const updated = await updateServiceRequestStatus(id, status);
    return NextResponse.json({ request: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update service request" },
      { status: authErrorStatus(error, 400) }
    );
  }
}
