import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { createServiceRequest, getServiceRequests } from "@/lib/mongo-store";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { ServiceRequestStatus, ServiceRequestType } from "@/lib/types";

export async function GET(request: Request) {
  try {
    // BUG-005: Service requests listing requires staff auth
    await requireStaff(request, ["manager", "kitchen"]);

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as ServiceRequestStatus | "active" | null;
    const table_id = searchParams.get("table_id") || undefined;
    const requests = await getServiceRequests({
      status: status || undefined,
      table_id,
    });
    return NextResponse.json({ requests });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch service requests" },
      { status: authErrorStatus(error, 500) }
    );
  }
}

export async function POST(request: Request) {
  try {
    // BUG-004: Rate limiting waiter/service calls (max 10 requests / minute per IP)
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`service_req_${clientIp}`, { limit: 10, windowMs: 60_000 });
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: `Too many service calls. Please wait ${rateCheck.retryAfterSeconds} seconds before requesting again.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { table_token, type, notes } = body;
    if (!table_token || !type) {
      return NextResponse.json({ error: "Table identifier and request type are required." }, { status: 400 });
    }
    const validTypes: ServiceRequestType[] = ["server", "water", "cutlery", "bill", "cleaning"];
    if (!validTypes.includes(type)) {
      return NextResponse.json({ error: "Invalid service request type." }, { status: 400 });
    }

    const serviceRequest = await createServiceRequest(table_token, type, notes);
    return NextResponse.json({ request: serviceRequest }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to record service request" },
      { status: 400 }
    );
  }
}
