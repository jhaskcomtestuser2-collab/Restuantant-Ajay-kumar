import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { createExpense, deleteExpense, getExpenses, updateExpense } from "@/lib/mongo-store";
import { rangeFromSearchParams } from "@/lib/report-range";

async function manager(request: Request) {
  const staff = await requireStaff(request, ["manager"]);
  return { id: staff.user.id, name: staff.profile.full_name || staff.user.email };
}

function fail(error: unknown, fallback = 400) {
  return NextResponse.json({ error: error instanceof Error ? error.message : "Expense request failed" }, { status: authErrorStatus(error, fallback) });
}

export async function GET(request: Request) {
  try {
    await manager(request);
    const range = rangeFromSearchParams(new URL(request.url).searchParams);
    return NextResponse.json({ expenses: await getExpenses(range ?? undefined) });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await manager(request);
    return NextResponse.json({ expense: await createExpense(await request.json(), actor) });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await manager(request);
    const body = await request.json();
    if (!body?.id) return NextResponse.json({ error: "id is required" }, { status: 400 });
    return NextResponse.json({ expense: await updateExpense(String(body.id), body, actor) });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await manager(request);
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
    return NextResponse.json(await deleteExpense(id));
  } catch (error) {
    return fail(error);
  }
}
