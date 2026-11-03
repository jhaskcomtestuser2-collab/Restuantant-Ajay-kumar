import { NextResponse } from "next/server";
import { getCategories, getMenuItems } from "@/lib/mongo-store";

export async function GET(request: Request) {
  try {
    const all = new URL(request.url).searchParams.get("all") === "true";
    const [categories, items] = await Promise.all([getCategories(!all), getMenuItems(!all)]);

    return NextResponse.json(
      { categories, items },
      // Menu availability and newly added categories must appear on the next QR scan.
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch menu" },
      { status: 500 },
    );
  }
}
