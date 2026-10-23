import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { resetDemoDatabase } from "@/lib/mongo-store";
export async function POST(request: Request) { try { await requireStaff(request, ["manager"]); const result = await resetDemoDatabase(); return NextResponse.json({ success: true, message: "MongoDB demo data reset. Tables and queues cleared.", ...result }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to reset database" }, { status: authErrorStatus(error, 500) }); } }
