import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { getSessionDetails } from "@/lib/mongo-store";
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) { try { await requireStaff(request); const session = await getSessionDetails((await context.params).id); return session ? NextResponse.json({ session }) : NextResponse.json({ error: "Session not found" }, { status: 404 }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch session details" }, { status: authErrorStatus(error, 500) }); } }
