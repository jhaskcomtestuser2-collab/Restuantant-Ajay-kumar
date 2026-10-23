import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { getSessions } from "@/lib/mongo-store";
export async function GET(request: Request) { try { await requireStaff(request); return NextResponse.json({ sessions: await getSessions() }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch sessions" }, { status: authErrorStatus(error, 500) }); } }
