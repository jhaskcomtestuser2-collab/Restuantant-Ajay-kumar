import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { updateOrderStatus } from "@/lib/mongo-store";
import type { OrderStatus } from "@/lib/types";
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) { try { await requireStaff(request); const status = (await request.json()).status as OrderStatus; const valid: OrderStatus[] = ["placed", "accepted", "sent_to_kitchen", "preparing", "ready", "completed", "rejected"]; if (!valid.includes(status)) return NextResponse.json({ error: `Invalid status. Must be one of: ${valid.join(", ")}` }, { status: 400 }); return NextResponse.json({ order: await updateOrderStatus((await context.params).id, status) }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to update order status" }, { status: authErrorStatus(error, 400) }); } }
