import { NextResponse } from "next/server";
import { authErrorStatus, requireStaff } from "@/lib/auth";
import { createCategory, getCategories } from "@/lib/mongo-store";
export async function GET() { try { return NextResponse.json({ categories: await getCategories(false) }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch categories" }, { status: 500 }); } }
export async function POST(request: Request) { try { await requireStaff(request, ["manager"]); const body = await request.json(); if (!String(body.name || "").trim()) return NextResponse.json({ error: "Category name is required" }, { status: 400 }); return NextResponse.json({ category: await createCategory(String(body.name).trim(), body.display_order) }, { status: 201 }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to create category" }, { status: authErrorStatus(error, 500) }); } }
