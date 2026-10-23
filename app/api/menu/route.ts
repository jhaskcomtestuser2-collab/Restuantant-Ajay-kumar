import { NextResponse } from "next/server";
import { getCategories, getMenuItems, getSettings } from "@/lib/mongo-store";

export async function GET(request: Request) { try { const all = new URL(request.url).searchParams.get("all") === "true"; const [categories, items, settings] = await Promise.all([getCategories(!all), getMenuItems(!all), getSettings()]); return NextResponse.json({ categories, items, settings: { name: settings.name, tagline: settings.tagline, logo: settings.logo, currency: settings.currency } }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch menu" }, { status: 500 }); } }
