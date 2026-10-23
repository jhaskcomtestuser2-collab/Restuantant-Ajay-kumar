import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { getCustomers, updateCustomer } from "@/lib/mongo-store";

export async function GET(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    return NextResponse.json({ customers: await getCustomers(new URL(request.url).searchParams.get("search") || undefined) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch customers" }, { status: authErrorStatus(error, 500) });
  }
}

export async function PATCH(request: Request) {
  try {
    await requireStaff(request, ["manager"]);
    const body = await request.json();
    if (!body.id || typeof body.name !== "string") return NextResponse.json({ error: "Customer id and name are required." }, { status: 400 });
    return NextResponse.json({ customer: await updateCustomer(String(body.id), body.name) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to update customer" }, { status: authErrorStatus(error, 400) });
  }
}
